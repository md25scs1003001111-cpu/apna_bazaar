import "server-only";
import { prisma } from "@/lib/db";
import type { Prisma } from "@prisma/client";
import type { AuthenticatedAccount } from "@/lib/auth/types";
import {
  EmailConfigurationError,
  buildCustomerEmailVerifiedEmail,
  buildCustomerPinResetEmail,
  buildCustomerVerificationEmail,
  buildCustomerWelcomeEmail,
  sendCustomerEmail,
  type EmailSendResult,
} from "@/lib/email/sendEmail";
import {
  allocateCustomerCode,
  withCustomerCodeAllocationRetry,
} from "./customer-code";
import { buildServerAppUrl } from "./http";
import {
  classifyUniqueConstraintConflict,
  isValidCustomerCode,
  normalizeCustomerCode,
  normalizeCustomerEmailStrict,
  normalizeCustomerMobileStrict,
} from "./normalization";
import {
  buildAtomicPepperRehashUpdate,
  hashCustomerPin,
  runDummyPinVerification,
  validateCustomerPinPolicy,
  verifyCustomerPin,
} from "./pin";
import {
  DISTRIBUTED_ATTACK_WINDOW_MS,
  IP_ACTION_LIMITS,
  PAIR_FAILURE_WINDOW_MS,
  evaluateDistributedRiskSignal,
  evaluateIpActionLimit,
  evaluatePairThrottle,
  type RateLimitedAction,
} from "./rate-limit";
import type { ClientIpBucket, EnvLike } from "./secrets";
import {
  createCustomerDbSession,
  revokeAllCustomerSessionsForUser,
  type AuthenticatedCustomerContext,
} from "./session";
import {
  createActionToken,
  hashOpaqueToken,
  isValidOpaqueTokenFormat,
} from "./tokens";

export class CustomerAuthError extends Error {
  status: number;
  retryAfterSeconds?: number;

  constructor(message: string, status: number, retryAfterSeconds?: number) {
    super(message);
    this.name = "CustomerAuthError";
    this.status = status;
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

const GENERIC_LOGIN_ERROR = "Invalid Customer ID or PIN.";
const GENERIC_FORGOT_PIN_MESSAGE =
  "If an account with a verified recovery email matches that Customer ID, a PIN reset link has been prepared.";
const RESEND_VERIFY_COOLDOWN_MS = 60 * 1000;

/**
 * Maps a ClientIpBucket to the DB ip_hash identifier used strictly for rate-limit
 * accounting. Never hashes missing IPs to a shared "unknown" user identity.
 */
function getRateLimitKey(bucket: ClientIpBucket): string {
  return bucket.mode === "ip" ? bucket.ipHash : "local_dev_no_trusted_proxy";
}

function getSessionIpHash(bucket: ClientIpBucket): string | null {
  return bucket.mode === "ip" ? bucket.ipHash : null;
}

/**
 * Acquires a transaction-local PostgreSQL advisory lock so concurrent burst
 * requests for the same IP/action pair cannot bypass rate limits via TOCTOU.
 */
async function acquireAdvisoryLock(
  tx: Prisma.TransactionClient,
  lockKey: string
): Promise<Date> {
  const rows = await tx.$queryRaw<Array<{ db_now: Date }>>`
    SELECT pg_advisory_xact_lock(hashtextextended(${lockKey}, 0))::text AS locked, now() AS db_now
  `;
  return new Date(rows[0].db_now);
}

async function checkAndReserveIpActionLimit(
  action: RateLimitedAction,
  bucket: ClientIpBucket,
  explicitNow?: Date
): Promise<{ attemptId: string; ipKey: string; now: Date }> {
  const ipKey = getRateLimitKey(bucket);
  const windowMs = IP_ACTION_LIMITS[action].windowMs;

  return prisma.$transaction(
    async (tx) => {
      const dbNow = await acquireAdvisoryLock(tx, `customer_auth:${action}:${ipKey}`);
      const now = explicitNow ?? dbNow;
      const cutoff = new Date(now.getTime() - windowMs);

      const recent = await tx.customerAuthAttempt.findMany({
        where: {
          ipHash: ipKey,
          action,
          createdAt: { gte: cutoff },
        },
        select: { createdAt: true },
        orderBy: { createdAt: "desc" },
      });

      const check = evaluateIpActionLimit(
        action,
        recent.map((r) => r.createdAt),
        now
      );
      if (check.throttled) {
        throw new CustomerAuthError(
          "Too many attempts. Please wait a moment and try again.",
          429,
          check.retryAfterSeconds
        );
      }

      const row = await tx.customerAuthAttempt.create({
        data: {
          ipHash: ipKey,
          action,
          succeeded: false,
          createdAt: now,
        },
        select: { id: true },
      });

      return { attemptId: row.id, ipKey, now };
    },
    { maxWait: 15000, timeout: 15000 }
  );
}

async function deliverEmailSafely(
  builder: () => ReturnType<typeof buildCustomerVerificationEmail>,
  env?: EnvLike
): Promise<EmailSendResult | { provider: "unavailable"; sent: false; previewOnly: false; notice: string }> {
  try {
    return await sendCustomerEmail(builder(), env);
  } catch (err) {
    if (err instanceof EmailConfigurationError) {
      return {
        provider: "unavailable",
        sent: false,
        previewOnly: false,
        notice: "Email delivery is not configured yet. No email was sent.",
      };
    }
    console.error("[customer-auth] Email dispatch failed:", err instanceof Error ? err.name : "Error");
    return {
      provider: "unavailable",
      sent: false,
      previewOnly: false,
      notice: "Could not deliver email right now. Please try again later.",
    };
  }
}

export interface RegisterCustomerPinInput {
  fullName: string;
  mobile: string;
  email: string;
  pin: string;
  location?: {
    label?: string;
    area?: string;
    city?: string;
    pinCode?: string;
    lat?: number;
    lng?: number;
    source?: string;
  };
}

export async function registerCustomerWithPin(
  input: RegisterCustomerPinInput,
  meta: { ipBucket: ClientIpBucket; userAgent: string | null; env?: EnvLike; now?: Date }
) {
  const now = meta.now ?? new Date();
  const fullName = input.fullName.trim();
  if (fullName.length < 2 || fullName.length > 100) {
    throw new CustomerAuthError("Enter your full name (2–100 characters).", 400);
  }

  const mobile = normalizeCustomerMobileStrict(input.mobile);
  if (!mobile) {
    throw new CustomerAuthError(
      "Enter a valid 10-digit Indian mobile number starting with 6–9.",
      400
    );
  }

  const email = normalizeCustomerEmailStrict(input.email);
  if (!email) {
    throw new CustomerAuthError("Enter a valid recovery email address.", 400);
  }

  const pinError = validateCustomerPinPolicy(input.pin, mobile);
  if (pinError) {
    throw new CustomerAuthError(pinError, 400);
  }

  const { attemptId, ipKey } = await checkAndReserveIpActionLimit(
    "register",
    meta.ipBucket,
    meta.now
  );

  // Hash PIN with Argon2id + active server pepper BEFORE opening DB transaction
  const hashed = await hashCustomerPin(input.pin);
  const verifyToken = createActionToken("email_verify", now);
  const initials = fullName
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("");

  let created;
  try {
    created = await withCustomerCodeAllocationRetry(
      () =>
        prisma.$transaction(async (tx) => {
          const customerCode = await allocateCustomerCode(tx);

          const user = await tx.user.create({
            data: {
              phone: mobile,
              email,
              isVerified: false,
              isActive: true,
            },
          });

          await tx.userProfile.create({
            data: {
              userId: user.id,
              displayName: fullName,
              initials: initials || "C",
              preferredLanguage: "en",
            },
          });

          await tx.userRoleAssignment.create({
            data: {
              userId: user.id,
              role: "customer",
            },
          });

          const customerProfile = await tx.customerProfile.create({
            data: {
              userId: user.id,
              customerCode,
              fullName,
              locationLabel: input.location?.label?.trim() || null,
              locationArea: input.location?.area?.trim() || null,
              locationCity: input.location?.city?.trim() || null,
              locationPin: input.location?.pinCode?.trim() || null,
              locationLat:
                typeof input.location?.lat === "number" ? input.location.lat : null,
              locationLng:
                typeof input.location?.lng === "number" ? input.location.lng : null,
              locationSource: input.location?.source?.trim() || null,
            },
          });

          await tx.customerCredential.create({
            data: {
              userId: user.id,
              customerProfileId: customerProfile.id,
              pinHash: hashed.pinHash,
              pinAlgorithm: hashed.pinAlgorithm,
              pinPepperVersion: hashed.pinPepperVersion,
              pinUpdatedAt: now,
              recoveryEmail: email,
              recoveryEmailVerifiedAt: null,
            },
          });

          await tx.customerActionToken.create({
            data: {
              userId: user.id,
              customerProfileId: customerProfile.id,
              purpose: "email_verify",
              tokenHash: verifyToken.tokenHash,
              targetEmail: email,
              expiresAt: verifyToken.expiresAt,
              createdAt: verifyToken.createdAt,
            },
          });

          const sessionData = await createCustomerDbSession(tx, {
            userId: user.id,
            customerProfileId: customerProfile.id,
            ipHash: getSessionIpHash(meta.ipBucket),
            userAgent: meta.userAgent,
            now,
          });

          return { user, customerProfile, customerCode, sessionData };
        }),
      3
    );
  } catch (error) {
    const conflict = classifyUniqueConstraintConflict(error);
    if (conflict === "email") {
      throw new CustomerAuthError(
        "An account already exists with this email address. Please sign in with your Customer ID.",
        409
      );
    }
    if (conflict === "phone") {
      throw new CustomerAuthError(
        "An account already exists with this mobile number. Please sign in with your Customer ID.",
        409
      );
    }
    throw error;
  }

  await prisma.customerAuthAttempt
    .update({
      where: { id: attemptId },
      data: { succeeded: true, customerCode: created.customerCode },
    })
    .catch(() => undefined);

  // Dispatch welcome email strictly AFTER DB transaction commits.
  // Both URL building and sending execute inside deliverEmailSafely() so a
  // missing/invalid APP_ORIGIN or email outage can NEVER invalidate registration.
  // Never marks recovery_email_verified_at verified.
  const committedName = created.customerProfile.fullName;
  const committedEmail = created.user.email ?? email;
  const committedCode = created.customerProfile.customerCode;

  const welcomeEmailDelivery = await deliverEmailSafely(
    () => {
      const loginUrl = buildServerAppUrl("/auth/customer/login", undefined, meta.env);
      return buildCustomerWelcomeEmail({
        to: committedEmail,
        customerName: committedName,
        customerCode: committedCode,
        loginUrl,
        env: meta.env,
      });
    },
    meta.env
  );
  console.info(
    `[customer-auth] Welcome email status (${committedCode}): provider=${welcomeEmailDelivery.provider} sent=${welcomeEmailDelivery.sent} previewOnly=${welcomeEmailDelivery.previewOnly}`
  );

  const emailDelivery = await deliverEmailSafely(
    () => {
      const verifyUrl = buildServerAppUrl(
        "/auth/customer/verify-email",
        { token: verifyToken.rawToken },
        meta.env
      );
      return buildCustomerVerificationEmail({
        to: committedEmail,
        customerCode: committedCode,
        verifyUrl,
        env: meta.env,
      });
    },
    meta.env
  );

  // Never include raw tokens, pinHash, or pepper details in response
  return {
    customerCode: committedCode,
    ipKey,
    rawSessionToken: created.sessionData.rawToken,
    session: created.sessionData.session,
    account: {
      appUserId: created.user.id,
      authUserId: `customer-pin:${created.user.id}`,
      email: committedEmail,
      phone: mobile,
      emailVerified: false,
      phoneVerified: false,
      displayName: committedName,
      roles: ["customer"],
      customer: {
        id: created.customerProfile.id,
        customerCode: committedCode,
        fullName: committedName,
        locationLabel: created.customerProfile.locationLabel,
        locationArea: created.customerProfile.locationArea,
        locationCity: created.customerProfile.locationCity,
        locationPin: created.customerProfile.locationPin,
      },
      retailer: null,
    } satisfies AuthenticatedAccount,
    welcomeEmailDelivery,
    emailDelivery,
  };
}

export async function loginCustomerWithPin(
  input: { customerCode: string; pin: string },
  meta: { ipBucket: ClientIpBucket; userAgent: string | null; now?: Date }
) {
  const now = meta.now ?? new Date();
  const normalizedCode = normalizeCustomerCode(input.customerCode);
  const pin = input.pin.trim();

  if (!isValidCustomerCode(normalizedCode) || !/^\d{6}$/.test(pin)) {
    throw new CustomerAuthError(GENERIC_LOGIN_ERROR, 401);
  }

  const ipKey = getRateLimitKey(meta.ipBucket);

  // Serialized, concurrency-safe rate-limit check + attempt reservation using Postgres clock
  const reserved = await prisma.$transaction(
    async (tx) => {
      const dbNow = await acquireAdvisoryLock(tx, `customer_auth:login:${ipKey}`);
      await acquireAdvisoryLock(tx, `customer_auth:pair:${ipKey}:${normalizedCode}`);
      const txNow = meta.now ?? dbNow;
      const ipWindowCutoff = new Date(txNow.getTime() - IP_ACTION_LIMITS.login.windowMs);
      const pairCutoff = new Date(txNow.getTime() - PAIR_FAILURE_WINDOW_MS);

      const ipAttempts = await tx.customerAuthAttempt.findMany({
        where: {
          ipHash: ipKey,
          action: "login",
          createdAt: { gte: ipWindowCutoff },
        },
        select: { createdAt: true },
        orderBy: { createdAt: "desc" },
      });

      const ipLimit = evaluateIpActionLimit(
        "login",
        ipAttempts.map((a) => a.createdAt),
        txNow
      );
      if (ipLimit.throttled) {
        throw new CustomerAuthError(
          "Too many login attempts right now. Please wait and try again.",
          429,
          ipLimit.retryAfterSeconds
        );
      }

      // Only count failures AFTER the most recent successful login from this IP
      const lastSuccess = await tx.customerAuthAttempt.findFirst({
        where: {
          ipHash: ipKey,
          customerCode: normalizedCode,
          action: "login",
          succeeded: true,
          createdAt: { gte: pairCutoff },
        },
        orderBy: { createdAt: "desc" },
        select: { createdAt: true },
      });

      const failureSince = lastSuccess ? lastSuccess.createdAt : pairCutoff;
      const pairFailures = await tx.customerAuthAttempt.findMany({
        where: {
          ipHash: ipKey,
          customerCode: normalizedCode,
          action: "login",
          succeeded: false,
          createdAt: { gte: failureSince },
        },
        select: { createdAt: true },
        orderBy: { createdAt: "desc" },
      });

      const pairThrottle = evaluatePairThrottle(
        pairFailures.map((f) => f.createdAt),
        txNow
      );
      if (pairThrottle.throttled) {
        throw new CustomerAuthError(
          "Too many incorrect attempts for this Customer ID from your network. Please wait before trying again.",
          429,
          pairThrottle.retryAfterSeconds
        );
      }

      // Reserve failure row BEFORE Argon2id using exact authoritative clock
      const attemptRow = await tx.customerAuthAttempt.create({
        data: {
          ipHash: ipKey,
          customerCode: normalizedCode,
          action: "login",
          succeeded: false,
          createdAt: txNow,
        },
        select: { id: true },
      });

      return {
        attemptId: attemptRow.id,
        hasPriorSuccessFromIp: Boolean(lastSuccess),
        txNow,
      };
    },
    { maxWait: 15000, timeout: 15000 }
  );

  const customerProfile = await prisma.customerProfile.findUnique({
    where: { customerCode: normalizedCode },
    include: {
      user: {
        include: {
          profile: true,
          roles: true,
          customerCredential: true,
        },
      },
    },
  });

  const credential = customerProfile?.user.customerCredential;
  const roles = customerProfile?.user.roles.map((r) => r.role) ?? [];

  if (
    !customerProfile ||
    !customerProfile.user.isActive ||
    !roles.includes("customer") ||
    !credential
  ) {
    await runDummyPinVerification(pin);
    throw new CustomerAuthError(GENERIC_LOGIN_ERROR, 401);
  }

  // Strictly respects stored pinPepperVersion — retired/unknown versions fail closed
  const verifyResult = await verifyCustomerPin(pin, credential.pinHash, {
    storedPepperVersion: credential.pinPepperVersion,
  });

  if (!verifyResult.valid) {
    await prisma.customerCredential
      .update({
        where: { id: credential.id },
        data: {
          failedAttempts: { increment: 1 },
          lastFailedAt: now,
        },
      })
      .catch(() => undefined);

    // Check distributed multi-IP risk signal (log only — NO blind account-wide hard lock)
    const distCutoff = new Date(now.getTime() - DISTRIBUTED_ATTACK_WINDOW_MS);
    const distFailures = await prisma.customerAuthAttempt.findMany({
      where: {
        customerCode: normalizedCode,
        action: "login",
        succeeded: false,
        createdAt: { gte: distCutoff },
      },
      select: { ipHash: true, createdAt: true },
      take: 100,
    });
    const risk = evaluateDistributedRiskSignal(distFailures, {
      hasKnownSuccessfulLoginFromIp: reserved.hasPriorSuccessFromIp,
      now,
    });
    if (risk.isDistributedAttack) {
      console.warn(
        `[customer-auth] Distributed login failures detected for ${normalizedCode} (${risk.failureCount} failures across ${risk.distinctIpCount} IPs in 1h).`
      );
    }

    throw new CustomerAuthError(GENERIC_LOGIN_ERROR, 401);
  }

  // Atomic CAS lazy pepper rehash when verified against previous pepper version
  if (verifyResult.rehashRequired) {
    try {
      const rehashed = await hashCustomerPin(pin);
      const cas = buildAtomicPepperRehashUpdate({
        credentialId: credential.id,
        previousPinHash: credential.pinHash,
        previousPepperVersion: credential.pinPepperVersion,
        rehashed,
      });
      await prisma.customerCredential.updateMany(cas);
    } catch {
      // Never block legitimate login if concurrent update already rehashed
    }
  }

  const sessionData = await prisma.$transaction(async (tx) => {
    await tx.customerAuthAttempt.update({
      where: { id: reserved.attemptId },
      data: { succeeded: true },
    });

    await tx.customerCredential.update({
      where: { id: credential.id },
      data: {
        failedAttempts: 0,
        lastFailedAt: null,
      },
    });

    return createCustomerDbSession(tx, {
      userId: customerProfile.user.id,
      customerProfileId: customerProfile.id,
      ipHash: getSessionIpHash(meta.ipBucket),
      userAgent: meta.userAgent,
      now,
    });
  });

  const account: AuthenticatedAccount = {
    appUserId: customerProfile.user.id,
    authUserId: `customer-pin:${customerProfile.user.id}`,
    email: customerProfile.user.email ?? credential.recoveryEmail,
    phone: customerProfile.user.phone,
    emailVerified: Boolean(credential.recoveryEmailVerifiedAt),
    phoneVerified: Boolean(customerProfile.user.phone && customerProfile.user.isVerified),
    displayName: customerProfile.user.profile?.displayName ?? customerProfile.fullName,
    roles: roles as AuthenticatedAccount["roles"],
    customer: {
      id: customerProfile.id,
      customerCode: customerProfile.customerCode,
      fullName: customerProfile.fullName,
      locationLabel: customerProfile.locationLabel,
      locationArea: customerProfile.locationArea,
      locationCity: customerProfile.locationCity,
      locationPin: customerProfile.locationPin,
    },
    retailer: null,
  };

  return {
    rawSessionToken: sessionData.rawToken,
    session: sessionData.session,
    account,
  };
}

export async function verifyCustomerEmailToken(
  rawToken: string,
  meta: { ipBucket: ClientIpBucket; env?: EnvLike; now?: Date }
) {
  if (!isValidOpaqueTokenFormat(rawToken)) {
    throw new CustomerAuthError("Invalid or expired verification link.", 400);
  }

  const ipKey = getRateLimitKey(meta.ipBucket);
  await prisma.$transaction(
    async (tx) => {
      const dbNow = await acquireAdvisoryLock(tx, `customer_auth:verify_email:${ipKey}`);
      const txNow = meta.now ?? dbNow;
      const cutoff = new Date(txNow.getTime() - 15 * 60 * 1000);
      const count = await tx.customerAuthAttempt.count({
        where: { ipHash: ipKey, action: "verify_email", createdAt: { gte: cutoff } },
      });
      if (count >= 20) {
        throw new CustomerAuthError("Too many verification attempts. Please wait.", 429, 900);
      }
      await tx.customerAuthAttempt.create({
        data: { ipHash: ipKey, action: "verify_email", succeeded: false, createdAt: txNow },
      });
    },
    { maxWait: 15000, timeout: 15000 }
  );

  const tokenHash = hashOpaqueToken(rawToken);

  const result = await prisma.$transaction(async (tx) => {
    // Atomic single-use consumption using PostgreSQL authoritative now() (when meta.now not injected).
    // Prevents clock-skew issues, concurrent replay, and duplicate confirmation emails.
    const consumed = meta.now
      ? await tx.$queryRaw<
          Array<{
            id: string;
            user_id: string;
            customer_profile_id: string;
            target_email: string;
            used_at: Date;
          }>
        >`
          UPDATE public.customer_action_tokens
          SET used_at = ${meta.now}
          WHERE token_hash = ${tokenHash}
            AND purpose = 'email_verify'::"CustomerTokenPurpose"
            AND used_at IS NULL
            AND expires_at > ${meta.now}
          RETURNING id, user_id, customer_profile_id, target_email, used_at
        `
      : await tx.$queryRaw<
          Array<{
            id: string;
            user_id: string;
            customer_profile_id: string;
            target_email: string;
            used_at: Date;
          }>
        >`
          UPDATE public.customer_action_tokens
          SET used_at = now()
          WHERE token_hash = ${tokenHash}
            AND purpose = 'email_verify'::"CustomerTokenPurpose"
            AND used_at IS NULL
            AND expires_at > now()
          RETURNING id, user_id, customer_profile_id, target_email, used_at
        `;

    if (consumed.length === 0) {
      return null;
    }

    const row = consumed[0];
    const verifiedAt = new Date(row.used_at);
    const cred = await tx.customerCredential.findUnique({
      where: { customerProfileId: row.customer_profile_id },
      select: {
        id: true,
        recoveryEmail: true,
        recoveryEmailVerifiedAt: true,
        customerProfile: {
          select: {
            fullName: true,
            customerCode: true,
          },
        },
      },
    });
    if (!cred) return null;

    let newlyVerified = false;
    if (
      cred.recoveryEmail &&
      cred.recoveryEmail.trim().toLowerCase() === row.target_email.trim().toLowerCase()
    ) {
      newlyVerified = cred.recoveryEmailVerifiedAt === null;
      await tx.customerCredential.update({
        where: { id: cred.id },
        data: { recoveryEmailVerifiedAt: verifiedAt },
      });
      await tx.user.update({
        where: { id: row.user_id },
        data: { isVerified: true },
      });
    }

    return {
      verified: true,
      newlyVerified,
      customerProfileId: row.customer_profile_id,
      committedName: cred.customerProfile.fullName,
      committedCode: cred.customerProfile.customerCode,
      committedEmail: cred.recoveryEmail,
    };
  });

  if (!result) {
    throw new CustomerAuthError(
      "This verification link is invalid, expired, or has already been used.",
      400
    );
  }

  // Send confirmation email strictly AFTER DB commit, ONLY when newly verified.
  // URL building and send execute inside deliverEmailSafely() so provider or
  // APP_ORIGIN failures NEVER reverse successful email verification.
  let confirmationEmailDelivery: EmailSendResult | null = null;
  if (result.newlyVerified && result.committedEmail) {
    confirmationEmailDelivery = await deliverEmailSafely(
      () => {
        const loginUrl = buildServerAppUrl("/auth/customer/login", undefined, meta.env);
        return buildCustomerEmailVerifiedEmail({
          to: result.committedEmail!,
          customerName: result.committedName,
          customerCode: result.committedCode,
          loginUrl,
          env: meta.env,
        });
      },
      meta.env
    );
    console.info(
      `[customer-auth] Email verified confirmation status (${result.committedCode}): provider=${confirmationEmailDelivery.provider} sent=${confirmationEmailDelivery.sent} previewOnly=${confirmationEmailDelivery.previewOnly}`
    );
  }

  return { verified: true, confirmationEmailDelivery };
}

export async function resendCustomerEmailVerification(
  ctx: AuthenticatedCustomerContext,
  meta: { ipBucket: ClientIpBucket; env?: EnvLike; now?: Date }
) {
  const now = meta.now ?? new Date();
  if (!ctx.recoveryEmail) {
    throw new CustomerAuthError("No recovery email is set on this account.", 400);
  }
  if (ctx.recoveryEmailVerified) {
    return { alreadyVerified: true, emailDelivery: null };
  }

  await checkAndReserveIpActionLimit("forgot_pin", meta.ipBucket, now);

  // Per-account 60s resend cooldown
  const recent = await prisma.customerActionToken.findFirst({
    where: {
      userId: ctx.appUserId,
      purpose: "email_verify",
      createdAt: { gte: new Date(now.getTime() - RESEND_VERIFY_COOLDOWN_MS) },
    },
    select: { id: true },
  });
  if (recent) {
    throw new CustomerAuthError(
      "Please wait 60 seconds before requesting another verification link.",
      429,
      60
    );
  }

  const token = createActionToken("email_verify", now);
  await prisma.$transaction(async (tx) => {
    await tx.customerActionToken.updateMany({
      where: {
        userId: ctx.appUserId,
        purpose: "email_verify",
        usedAt: null,
      },
      data: { usedAt: now },
    });

    await tx.customerActionToken.create({
      data: {
        userId: ctx.appUserId,
        customerProfileId: ctx.customerProfileId,
        purpose: "email_verify",
        tokenHash: token.tokenHash,
        targetEmail: ctx.recoveryEmail!,
        expiresAt: token.expiresAt,
        createdAt: token.createdAt,
      },
    });
  });

  const emailDelivery = await deliverEmailSafely(
    () => {
      const verifyUrl = buildServerAppUrl(
        "/auth/customer/verify-email",
        { token: token.rawToken },
        meta.env
      );
      return buildCustomerVerificationEmail({
        to: ctx.recoveryEmail!,
        customerCode: ctx.customerCode,
        verifyUrl,
        env: meta.env,
      });
    },
    meta.env
  );
  console.info(
    `[customer-auth] Verification resend status (${ctx.customerCode}): provider=${emailDelivery.provider} sent=${emailDelivery.sent} previewOnly=${emailDelivery.previewOnly}`
  );

  return { alreadyVerified: false, emailDelivery };
}

export async function requestCustomerPinReset(
  customerCodeRaw: string,
  meta: { ipBucket: ClientIpBucket; env?: EnvLike; now?: Date }
) {
  const now = meta.now ?? new Date();
  await checkAndReserveIpActionLimit("forgot_pin", meta.ipBucket, now);

  const normalizedCode = normalizeCustomerCode(customerCodeRaw);
  if (!isValidCustomerCode(normalizedCode)) {
    return {
      ok: true,
      message: GENERIC_FORGOT_PIN_MESSAGE,
      emailDelivery: null,
    };
  }

  const profile = await prisma.customerProfile.findUnique({
    where: { customerCode: normalizedCode },
    include: {
      user: {
        include: {
          roles: true,
          customerCredential: true,
        },
      },
    },
  });

  const cred = profile?.user.customerCredential;
  const roles = profile?.user.roles.map((r) => r.role) ?? [];
  const eligible = Boolean(
    profile &&
      profile.user.isActive &&
      roles.includes("customer") &&
      cred &&
      cred.recoveryEmail &&
      cred.recoveryEmailVerifiedAt
  );

  if (!eligible || !profile || !cred?.recoveryEmail) {
    // Generic non-enumerating 200 response
    return {
      ok: true,
      message: GENERIC_FORGOT_PIN_MESSAGE,
      emailDelivery: null,
    };
  }

  const token = createActionToken("pin_reset", now);
  await prisma.$transaction(async (tx) => {
    await tx.customerActionToken.updateMany({
      where: {
        userId: profile.user.id,
        purpose: "pin_reset",
        usedAt: null,
      },
      data: { usedAt: now },
    });

    await tx.customerActionToken.create({
      data: {
        userId: profile.user.id,
        customerProfileId: profile.id,
        purpose: "pin_reset",
        tokenHash: token.tokenHash,
        targetEmail: cred.recoveryEmail!,
        expiresAt: token.expiresAt,
        createdAt: token.createdAt,
      },
    });
  });

  const emailDelivery = await deliverEmailSafely(
    () => {
      const resetUrl = buildServerAppUrl(
        "/auth/customer/reset-pin",
        { token: token.rawToken },
        meta.env
      );
      return buildCustomerPinResetEmail({
        to: cred.recoveryEmail!,
        customerCode: profile.customerCode,
        resetUrl,
        env: meta.env,
      });
    },
    meta.env
  );
  console.info(
    `[customer-auth] PIN reset email status (${profile.customerCode}): provider=${emailDelivery.provider} sent=${emailDelivery.sent} previewOnly=${emailDelivery.previewOnly}`
  );

  // Never reveal raw token, email address, or whether the account exists
  return {
    ok: true,
    message: GENERIC_FORGOT_PIN_MESSAGE,
    // Only surface honest preview-mode notice in non-deployed local dev
    ...(emailDelivery.previewOnly
      ? {
          devPreviewOnly: true,
          notice: "Development console preview only — no real email was sent.",
        }
      : {}),
  };
}

export async function resetCustomerPinWithToken(
  rawToken: string,
  newPin: string,
  meta: { ipBucket: ClientIpBucket; now?: Date }
) {
  if (!isValidOpaqueTokenFormat(rawToken)) {
    throw new CustomerAuthError("Invalid or expired PIN reset link.", 400);
  }

  const basicPolicyErr = validateCustomerPinPolicy(newPin);
  if (basicPolicyErr) {
    throw new CustomerAuthError(basicPolicyErr, 400);
  }

  const ipKey = getRateLimitKey(meta.ipBucket);
  await prisma.$transaction(
    async (tx) => {
      const dbNow = await acquireAdvisoryLock(tx, `customer_auth:reset_pin:${ipKey}`);
      const txNow = meta.now ?? dbNow;
      const cutoff = new Date(txNow.getTime() - 15 * 60 * 1000);
      const count = await tx.customerAuthAttempt.count({
        where: { ipHash: ipKey, action: "reset_pin", createdAt: { gte: cutoff } },
      });
      if (count >= 15) {
        throw new CustomerAuthError("Too many reset attempts. Please wait.", 429, 900);
      }
      await tx.customerAuthAttempt.create({
        data: { ipHash: ipKey, action: "reset_pin", succeeded: false, createdAt: txNow },
      });
    },
    { maxWait: 15000, timeout: 15000 }
  );

  const tokenHash = hashOpaqueToken(rawToken);
  const hashed = await hashCustomerPin(newPin);

  const outcome = await prisma.$transaction(async (tx) => {
    // Atomic single-use token consumption using PostgreSQL authoritative now() (when meta.now not injected).
    // Check phone-matching policy BEFORE consuming token so user can fix input.
    const existing = await tx.customerActionToken.findUnique({
      where: { tokenHash },
      include: {
        user: { select: { phone: true } },
      },
    });
    const dbClockRows = meta.now
      ? [{ db_now: meta.now }]
      : await tx.$queryRaw<Array<{ db_now: Date }>>`SELECT now() AS db_now`;
    const checkNow = new Date(dbClockRows[0].db_now);

    if (
      !existing ||
      existing.purpose !== "pin_reset" ||
      existing.usedAt !== null ||
      checkNow.getTime() >= existing.expiresAt.getTime()
    ) {
      return { status: "invalid_token" as const };
    }

    const phoneErr = validateCustomerPinPolicy(newPin, existing.user.phone);
    if (phoneErr) {
      return { status: "weak_pin" as const, message: phoneErr };
    }

    // Atomic single-use token consumption — only 1 concurrent request succeeds!
    const consumed = meta.now
      ? await tx.$queryRaw<
          Array<{ id: string; user_id: string; customer_profile_id: string; used_at: Date }>
        >`
          UPDATE public.customer_action_tokens
          SET used_at = ${meta.now}
          WHERE token_hash = ${tokenHash}
            AND purpose = 'pin_reset'::"CustomerTokenPurpose"
            AND used_at IS NULL
            AND expires_at > ${meta.now}
          RETURNING id, user_id, customer_profile_id, used_at
        `
      : await tx.$queryRaw<
          Array<{ id: string; user_id: string; customer_profile_id: string; used_at: Date }>
        >`
          UPDATE public.customer_action_tokens
          SET used_at = now()
          WHERE token_hash = ${tokenHash}
            AND purpose = 'pin_reset'::"CustomerTokenPurpose"
            AND used_at IS NULL
            AND expires_at > now()
          RETURNING id, user_id, customer_profile_id, used_at
        `;
    if (consumed.length === 0) {
      return { status: "invalid_token" as const };
    }

    const row = consumed[0];
    await tx.customerCredential.update({
      where: { customerProfileId: row.customer_profile_id },
      data: {
        pinHash: hashed.pinHash,
        pinAlgorithm: hashed.pinAlgorithm,
        pinPepperVersion: hashed.pinPepperVersion,
        pinUpdatedAt: new Date(row.used_at),
        failedAttempts: 0,
        lastFailedAt: null,
      },
    });

    // Revoke ALL active customer sessions immediately on PIN reset
    await revokeAllCustomerSessionsForUser(tx, row.user_id, "pin_reset");

    return { status: "ok" as const };
  });

  if (outcome.status === "weak_pin") {
    throw new CustomerAuthError(outcome.message, 400);
  }
  if (outcome.status === "invalid_token") {
    throw new CustomerAuthError(
      "This PIN reset link is invalid, expired, or has already been used.",
      400
    );
  }

  return { ok: true, message: "Your PIN has been updated. Please sign in with your new PIN." };
}

const CHANGE_PIN_WINDOW_MS = 15 * 60 * 1000;
const CHANGE_PIN_MAX_ACCOUNT_FAILURES = 5;
const CHANGE_PIN_MAX_IP_ATTEMPTS = 15;

export async function changeCustomerPin(
  ctx: AuthenticatedCustomerContext,
  input: { currentPin: string; newPin: string },
  meta?: { ipBucket?: ClientIpBucket; now?: Date }
) {
  if (!/^\d{6}$/.test(input.currentPin.trim())) {
    throw new CustomerAuthError("Enter your current 6-digit PIN.", 400);
  }
  if (input.currentPin.trim() === input.newPin.trim()) {
    throw new CustomerAuthError("Your new PIN must be different from your current PIN.", 400);
  }

  const policyErr = validateCustomerPinPolicy(input.newPin, ctx.phone);
  if (policyErr) {
    throw new CustomerAuthError(policyErr, 400);
  }

  const ipKey = meta?.ipBucket
    ? getRateLimitKey(meta.ipBucket)
    : `session_fallback:${ctx.sessionId}`;

  // Account-level AND IP-level concurrency-safe throttling (blocks guessing across sessions!)
  const reserved = await prisma.$transaction(
    async (tx) => {
      const dbNow = await acquireAdvisoryLock(
        tx,
        `customer_auth:change_pin:acct:${ctx.customerCode}`
      );
      await acquireAdvisoryLock(tx, `customer_auth:change_pin:ip:${ipKey}`);
      const txNow = meta?.now ?? dbNow;
      const cutoff = new Date(txNow.getTime() - CHANGE_PIN_WINDOW_MS);

      const lastSuccess = await tx.customerAuthAttempt.findFirst({
        where: {
          customerCode: ctx.customerCode,
          action: "change_pin",
          succeeded: true,
          createdAt: { gte: cutoff },
        },
        orderBy: { createdAt: "desc" },
        select: { createdAt: true },
      });
      const acctSince = lastSuccess ? lastSuccess.createdAt : cutoff;

      const acctFailures = await tx.customerAuthAttempt.count({
        where: {
          customerCode: ctx.customerCode,
          action: "change_pin",
          succeeded: false,
          createdAt: { gte: acctSince },
        },
      });
      if (acctFailures >= CHANGE_PIN_MAX_ACCOUNT_FAILURES) {
        throw new CustomerAuthError(
          "Too many incorrect current PIN attempts. Please wait 15 minutes or use Forgot PIN.",
          429,
          900
        );
      }

      const ipAttempts = await tx.customerAuthAttempt.count({
        where: {
          ipHash: ipKey,
          action: "change_pin",
          createdAt: { gte: cutoff },
        },
      });
      if (ipAttempts >= CHANGE_PIN_MAX_IP_ATTEMPTS) {
        throw new CustomerAuthError(
          "Too many PIN change attempts from your network. Please wait before trying again.",
          429,
          900
        );
      }

      // Reserve failure row BEFORE Argon2id verification so concurrent bursts cannot bypass limits
      const row = await tx.customerAuthAttempt.create({
        data: {
          ipHash: ipKey,
          customerCode: ctx.customerCode,
          action: "change_pin",
          succeeded: false,
          createdAt: txNow,
        },
        select: { id: true },
      });

      return { attemptId: row.id, txNow };
    },
    { maxWait: 15000, timeout: 15000 }
  );

  const cred = await prisma.customerCredential.findUnique({
    where: { customerProfileId: ctx.customerProfileId },
  });
  if (!cred) {
    throw new CustomerAuthError("Customer credentials not found.", 404);
  }

  const verified = await verifyCustomerPin(input.currentPin, cred.pinHash, {
    storedPepperVersion: cred.pinPepperVersion,
  });
  if (!verified.valid) {
    throw new CustomerAuthError("Current PIN is incorrect.", 401);
  }

  const hashed = await hashCustomerPin(input.newPin);
  await prisma.$transaction(async (tx) => {
    await tx.customerAuthAttempt.update({
      where: { id: reserved.attemptId },
      data: { succeeded: true },
    });
    await tx.customerCredential.update({
      where: { id: cred.id },
      data: {
        pinHash: hashed.pinHash,
        pinAlgorithm: hashed.pinAlgorithm,
        pinPepperVersion: hashed.pinPepperVersion,
        pinUpdatedAt: reserved.txNow,
        failedAttempts: 0,
        lastFailedAt: null,
      },
    });
    // Revoke all OTHER sessions (keep caller's active session)
    await revokeAllCustomerSessionsForUser(
      tx,
      ctx.appUserId,
      "pin_changed",
      ctx.sessionId
    );
  });

  return { ok: true, message: "PIN updated. Other active sessions have been signed out." };
}

/**
 * One-time non-destructive migration bridge for existing verified Supabase Auth
 * customers (e.g. AB-CUS-873531 verified email, AB-CUS-342597 verified phone).
 * Preserves customerCode, UUID, addresses, orders, lists, and auth.users row.
 */
export async function migrateLegacySupabaseCustomerToPin(
  params: {
    appUserId: string;
    customerProfileId: string;
    customerCode: string;
    supabaseEmail: string | null;
    supabaseEmailConfirmedAt: string | null;
    supabasePhoneConfirmedAt: string | null;
    phone: string | null;
  },
  input: { pin: string; recoveryEmail?: string; mobile?: string },
  meta: { ipBucket: ClientIpBucket; userAgent: string | null; env?: EnvLike; now?: Date }
) {
  const now = meta.now ?? new Date();
  if (!params.supabaseEmailConfirmedAt && !params.supabasePhoneConfirmedAt) {
    throw new CustomerAuthError(
      "Your legacy email or mobile number must be verified before setting up a Customer PIN.",
      403
    );
  }

  const existingCred = await prisma.customerCredential.findUnique({
    where: { customerProfileId: params.customerProfileId },
    select: { id: true },
  });
  if (existingCred) {
    throw new CustomerAuthError(
      "This customer account already has a Customer ID + PIN configured.",
      409
    );
  }

  const effectivePhone = params.phone
    ? params.phone
    : input.mobile
      ? normalizeCustomerMobileStrict(input.mobile)
      : null;

  if (input.mobile && !effectivePhone) {
    throw new CustomerAuthError(
      "Enter a valid 10-digit Indian mobile number starting with 6–9.",
      400
    );
  }

  const pinError = validateCustomerPinPolicy(input.pin, effectivePhone);
  if (pinError) {
    throw new CustomerAuthError(pinError, 400);
  }

  // Verified email from Supabase Auth can immediately serve as verified recovery email;
  // a newly supplied recovery email stays UNVERIFIED until the email_verify link is clicked.
  const hasVerifiedSupabaseEmail = Boolean(
    params.supabaseEmail && params.supabaseEmailConfirmedAt
  );
  const recoveryEmail = hasVerifiedSupabaseEmail
    ? normalizeCustomerEmailStrict(params.supabaseEmail!)
    : input.recoveryEmail
      ? normalizeCustomerEmailStrict(input.recoveryEmail)
      : null;

  if (!recoveryEmail) {
    throw new CustomerAuthError(
      "Enter a valid recovery email address to complete Customer ID + PIN setup.",
      400
    );
  }

  const hashed = await hashCustomerPin(input.pin);
  const needsEmailVerify = !hasVerifiedSupabaseEmail;
  const verifyToken = needsEmailVerify ? createActionToken("email_verify", now) : null;

  let migrated;
  try {
    migrated = await prisma.$transaction(async (tx) => {
      if (!params.phone && effectivePhone) {
        await tx.user.update({
          where: { id: params.appUserId },
          data: { phone: effectivePhone },
        });
      }

      await tx.customerCredential.create({
        data: {
          userId: params.appUserId,
          customerProfileId: params.customerProfileId,
          pinHash: hashed.pinHash,
          pinAlgorithm: hashed.pinAlgorithm,
          pinPepperVersion: hashed.pinPepperVersion,
          pinUpdatedAt: now,
          recoveryEmail,
          recoveryEmailVerifiedAt: hasVerifiedSupabaseEmail
            ? new Date(params.supabaseEmailConfirmedAt!)
            : null,
        },
      });

      if (verifyToken) {
        await tx.customerActionToken.create({
          data: {
            userId: params.appUserId,
            customerProfileId: params.customerProfileId,
            purpose: "email_verify",
            tokenHash: verifyToken.tokenHash,
            targetEmail: recoveryEmail,
            expiresAt: verifyToken.expiresAt,
            createdAt: verifyToken.createdAt,
          },
        });
      }

      const sessionData = await createCustomerDbSession(tx, {
        userId: params.appUserId,
        customerProfileId: params.customerProfileId,
        ipHash: getSessionIpHash(meta.ipBucket),
        userAgent: meta.userAgent,
        now,
      });

      return { sessionData };
    });
  } catch (error) {
    const conflict = classifyUniqueConstraintConflict(error);
    if (conflict === "email") {
      throw new CustomerAuthError(
        "This recovery email is already linked to another account.",
        409
      );
    }
    if (conflict === "phone") {
      throw new CustomerAuthError(
        "This mobile number is already linked to another account.",
        409
      );
    }
    throw error;
  }

  let emailDelivery = null;
  if (verifyToken) {
    emailDelivery = await deliverEmailSafely(
      () => {
        const verifyUrl = buildServerAppUrl(
          "/auth/customer/verify-email",
          { token: verifyToken.rawToken },
          meta.env
        );
        return buildCustomerVerificationEmail({
          to: recoveryEmail,
          customerCode: params.customerCode,
          verifyUrl,
          env: meta.env,
        });
      },
      meta.env
    );
    console.info(
      `[customer-auth] Migration verification email status (${params.customerCode}): provider=${emailDelivery.provider} sent=${emailDelivery.sent} previewOnly=${emailDelivery.previewOnly}`
    );
  }

  return {
    customerCode: params.customerCode,
    recoveryEmailVerified: hasVerifiedSupabaseEmail,
    rawSessionToken: migrated.sessionData.rawToken,
    session: migrated.sessionData.session,
    emailDelivery,
  };
}
