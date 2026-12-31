import { NextResponse } from "next/server";
import {
  AuthServiceUnavailableError,
  getVerifiedAuthContext,
} from "@/lib/auth/guards";
import { mapAuthUserToVerifiedFlags } from "@/lib/auth/provisioning";
import {
  clearCustomerSessionCookie,
  readCustomerSessionCookieFromRequest,
  setCustomerSessionCookie,
} from "@/lib/customer-auth/http";
import {
  getVerifiedCustomerSessionByToken,
  mapCustomerContextToAccount,
} from "@/lib/customer-auth/session";

/**
 * Dual-mode authoritative session endpoint (strictly isolated):
 * 1. Customer ID + PIN opaque DB-backed session (`ab_customer_session`).
 * 2. Supabase Auth JWT session (Retailers, Admins, legacy unmigrated Customers).
 * NEVER auto-creates a customer or retailer row on read.
 */
export async function GET(request: Request) {
  const rawCustomerToken = readCustomerSessionCookieFromRequest(request);
  let clearedStaleCustomerCookie = false;

  if (rawCustomerToken) {
    const customerCtx = await getVerifiedCustomerSessionByToken(rawCustomerToken, {
      renew: true,
    });
    if (customerCtx) {
      const response = NextResponse.json({
        authenticated: true,
        authSource: "customer_pin",
        account: mapCustomerContextToAccount(customerCtx),
        recoveryEmailVerified: customerCtx.recoveryEmailVerified,
        needsProvisioning: false,
      });
      if (customerCtx.renewed) {
        setCustomerSessionCookie(response, rawCustomerToken, {
          expiresAt: customerCtx.expiresAt,
          absoluteExpiresAt: customerCtx.absoluteExpiresAt,
          revokedAt: null,
        });
      }
      return response;
    }
    clearedStaleCustomerCookie = true;
  }

  let ctx;
  try {
    ctx = await getVerifiedAuthContext();
  } catch (err) {
    if (err instanceof AuthServiceUnavailableError) {
      const res = NextResponse.json(
        { authenticated: false, account: null, error: err.message },
        { status: 503 }
      );
      if (clearedStaleCustomerCookie) clearCustomerSessionCookie(res);
      return res;
    }
    throw err;
  }

  if (!ctx) {
    const res = NextResponse.json({ authenticated: false, account: null }, { status: 401 });
    if (clearedStaleCustomerCookie) clearCustomerSessionCookie(res);
    return res;
  }

  const flags = mapAuthUserToVerifiedFlags(ctx.authUser);

  const response = NextResponse.json({
    authenticated: true,
    authSource: "supabase",
    authUser: {
      id: ctx.authUser.id,
      email: flags.email,
      phone: flags.phone,
      emailVerified: flags.emailVerified,
      phoneVerified: flags.phoneVerified,
    },
    account: ctx.account,
    needsProvisioning: ctx.account === null,
  });
  if (clearedStaleCustomerCookie) clearCustomerSessionCookie(response);
  return response;
}
