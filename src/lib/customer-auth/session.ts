import "server-only";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import type { AppRole, AuthenticatedAccount } from "@/lib/auth/types";
import {
  CUSTOMER_SESSION_COOKIE_NAME,
  computeSlidingSessionRenewal,
  createSessionToken,
  hashOpaqueToken,
  isSessionActive,
  isValidOpaqueTokenFormat,
} from "./tokens";
import {
  clearCustomerSessionCookie,
  readCustomerSessionCookieFromRequest,
  setCustomerSessionCookie,
} from "./http";

export interface AuthenticatedCustomerContext {
  appUserId: string;
  customerProfileId: string;
  customerCode: string;
  fullName: string;
  displayName: string;
  email: string | null;
  phone: string | null;
  isVerified: boolean;
  recoveryEmail: string | null;
  recoveryEmailVerified: boolean;
  roles: AppRole[];
  locationLabel: string | null;
  locationArea: string | null;
  locationCity: string | null;
  locationPin: string | null;
  sessionId: string;
  expiresAt: Date;
  absoluteExpiresAt: Date;
  renewed: boolean;
}

export function mapCustomerContextToAccount(
  ctx: AuthenticatedCustomerContext
): AuthenticatedAccount {
  return {
    appUserId: ctx.appUserId,
    authUserId: `customer-pin:${ctx.appUserId}`,
    email: ctx.email ?? ctx.recoveryEmail,
    phone: ctx.phone,
    emailVerified: ctx.recoveryEmailVerified,
    phoneVerified: Boolean(ctx.phone && ctx.isVerified),
    displayName: ctx.displayName || ctx.fullName,
    roles: ctx.roles,
    customer: {
      id: ctx.customerProfileId,
      customerCode: ctx.customerCode,
      fullName: ctx.fullName,
      locationLabel: ctx.locationLabel,
      locationArea: ctx.locationArea,
      locationCity: ctx.locationCity,
      locationPin: ctx.locationPin,
    },
    retailer: null,
  };
}

export async function createCustomerDbSession(
  tx: Prisma.TransactionClient,
  params: {
    userId: string;
    customerProfileId: string;
    ipHash: string | null;
    userAgent: string | null;
    now?: Date;
  }
) {
  const token = createSessionToken(params.now);
  const session = await tx.customerSession.create({
    data: {
      userId: params.userId,
      customerProfileId: params.customerProfileId,
      tokenHash: token.tokenHash,
      expiresAt: token.expiresAt,
      absoluteExpiresAt: token.absoluteExpiresAt,
      lastSeenAt: token.lastSeenAt,
      ipHash: params.ipHash,
      userAgent: params.userAgent,
      createdAt: token.createdAt,
    },
    select: {
      id: true,
      expiresAt: true,
      absoluteExpiresAt: true,
      revokedAt: true,
    },
  });
  return { rawToken: token.rawToken, session };
}

/**
 * Authoritative DB-backed customer session validation.
 * - Stores/queries ONLY SHA-256 token hash.
 * - Revoked or expired sessions are NEVER valid and NEVER revived.
 * - Sliding idle renewal uses an atomic conditional SQL UPDATE capped at
 *   `absolute_expires_at` (30 days from creation) so concurrent logout/reset
 *   cannot be overwritten by a racing renewal.
 */
export async function getVerifiedCustomerSessionByToken(
  rawToken: string | null | undefined,
  options?: { renew?: boolean; now?: Date }
): Promise<AuthenticatedCustomerContext | null> {
  if (!rawToken || !isValidOpaqueTokenFormat(rawToken)) {
    return null;
  }

  const now = options?.now ?? new Date();
  const tokenHash = hashOpaqueToken(rawToken);

  const session = await prisma.customerSession.findUnique({
    where: { tokenHash },
    include: {
      user: {
        include: {
          profile: true,
          roles: true,
          customerProfile: true,
          customerCredential: {
            select: {
              recoveryEmail: true,
              recoveryEmailVerifiedAt: true,
            },
          },
        },
      },
    },
  });

  if (!session) return null;
  if (!isSessionActive(session, now)) return null;
  if (!session.user.isActive || !session.user.customerProfile) return null;
  if (session.customerProfileId !== session.user.customerProfile.id) return null;

  const roles = session.user.roles.map((r) => r.role as AppRole);
  if (!roles.includes("customer")) return null;

  let expiresAt = session.expiresAt;
  let absoluteExpiresAt = session.absoluteExpiresAt;
  let renewed = false;

  if (options?.renew !== false) {
    const decision = computeSlidingSessionRenewal(session, now);
    if (decision.shouldRenew && decision.nextExpiresAt) {
      // Atomic conditional UPDATE prevents reviving a session revoked by a
      // concurrent logout or PIN reset between SELECT and UPDATE.
      const rows = await prisma.$queryRaw<
        Array<{ expires_at: Date; absolute_expires_at: Date }>
      >`
        UPDATE public.customer_sessions
        SET
          last_seen_at = ${now},
          expires_at = LEAST(${decision.nextExpiresAt}, absolute_expires_at)
        WHERE id = ${session.id}::uuid
          AND revoked_at IS NULL
          AND ${now} < expires_at
          AND ${now} < absolute_expires_at
        RETURNING expires_at, absolute_expires_at
      `;
      if (rows.length === 0) {
        return null;
      }
      expiresAt = new Date(rows[0].expires_at);
      absoluteExpiresAt = new Date(rows[0].absolute_expires_at);
      renewed = true;
    }
  }

  const cp = session.user.customerProfile;
  const cred = session.user.customerCredential;
  return {
    appUserId: session.user.id,
    customerProfileId: cp.id,
    customerCode: cp.customerCode,
    fullName: cp.fullName,
    displayName: session.user.profile?.displayName ?? cp.fullName,
    email: session.user.email,
    phone: session.user.phone,
    isVerified: session.user.isVerified,
    recoveryEmail: cred?.recoveryEmail ?? null,
    recoveryEmailVerified: Boolean(cred?.recoveryEmailVerifiedAt),
    roles,
    locationLabel: cp.locationLabel,
    locationArea: cp.locationArea,
    locationCity: cp.locationCity,
    locationPin: cp.locationPin,
    sessionId: session.id,
    expiresAt,
    absoluteExpiresAt,
    renewed,
  };
}

export async function revokeCustomerSessionByToken(
  rawToken: string | null | undefined,
  reason = "logout"
): Promise<number> {
  if (!rawToken || !isValidOpaqueTokenFormat(rawToken)) {
    return 0;
  }
  const tokenHash = hashOpaqueToken(rawToken);
  const result = await prisma.customerSession.updateMany({
    where: {
      tokenHash,
      revokedAt: null,
    },
    data: {
      revokedAt: new Date(),
      revokedReason: reason,
    },
  });
  return result.count;
}

export async function revokeAllCustomerSessionsForUser(
  tx: Prisma.TransactionClient,
  userId: string,
  reason: string,
  exceptSessionId?: string
): Promise<number> {
  const result = await tx.customerSession.updateMany({
    where: {
      userId,
      revokedAt: null,
      ...(exceptSessionId ? { id: { not: exceptSessionId } } : {}),
    },
    data: {
      revokedAt: new Date(),
      revokedReason: reason,
    },
  });
  return result.count;
}

export async function requireApiCustomer(request?: Request): Promise<
  | {
      ok: true;
      ctx: AuthenticatedCustomerContext;
      rawToken: string;
      applyRenewedCookie: (response: NextResponse) => void;
    }
  | { ok: false; response: NextResponse }
> {
  let rawToken: string | null = null;
  if (request) {
    rawToken = readCustomerSessionCookieFromRequest(request);
  } else {
    const cookieStore = await cookies();
    rawToken = cookieStore.get(CUSTOMER_SESSION_COOKIE_NAME)?.value ?? null;
  }

  if (!rawToken) {
    return {
      ok: false,
      response: NextResponse.json({ error: "Authentication required." }, { status: 401 }),
    };
  }

  const ctx = await getVerifiedCustomerSessionByToken(rawToken, { renew: true });
  if (!ctx) {
    const res = NextResponse.json(
      { error: "Session expired or invalid. Please sign in again." },
      { status: 401 }
    );
    clearCustomerSessionCookie(res);
    return { ok: false, response: res };
  }

  return {
    ok: true,
    ctx,
    rawToken,
    applyRenewedCookie(response: NextResponse) {
      if (ctx.renewed) {
        setCustomerSessionCookie(response, rawToken, {
          expiresAt: ctx.expiresAt,
          absoluteExpiresAt: ctx.absoluteExpiresAt,
          revokedAt: null,
        });
      }
    },
  };
}
