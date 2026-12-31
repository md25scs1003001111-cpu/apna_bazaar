import assert from "node:assert/strict";
import crypto from "node:crypto";
import {
  formatCustomerCodeFromSequence,
  normalizeCustomerCode,
  isValidCustomerCode,
  normalizeCustomerEmailStrict,
  normalizeCustomerMobileStrict,
  extractIndianMobileLast10,
  classifyUniqueConstraintConflict,
  isSafeToRetryCustomerCodeAllocation,
} from "../src/lib/customer-auth/normalization";
import {
  MissingSecretError,
  MissingClientIpError,
  resolvePinPepper,
  resolveIpHashSecret,
  assertCustomerAuthSecretsConfigured,
  extractTrustedClientIp,
  hashIpAddress,
  resolveClientIpBucket,
} from "../src/lib/customer-auth/secrets";
import {
  validateCustomerPinPolicy,
  hashCustomerPin,
  verifyCustomerPin,
  buildAtomicPepperRehashUpdate,
  runDummyPinVerification,
} from "../src/lib/customer-auth/pin";
import {
  generateOpaqueToken,
  hashOpaqueToken,
  isValidOpaqueTokenFormat,
  timingSafeHexEqual,
  createSessionToken,
  isSessionActive,
  computeSlidingSessionRenewal,
  computeSessionCookieMaxAgeSeconds,
  createActionToken,
  isActionTokenUsable,
  SESSION_IDLE_MS,
  SESSION_ABSOLUTE_MS,
  EMAIL_VERIFY_TTL_MS,
  PIN_RESET_TTL_MS,
} from "../src/lib/customer-auth/tokens";
import {
  evaluatePairThrottle,
  evaluateIpActionLimit,
  evaluateDistributedRiskSignal,
  canSendSecurityAlertEmail,
} from "../src/lib/customer-auth/rate-limit";
import { withCustomerCodeAllocationRetry } from "../src/lib/customer-auth/customer-code";
import {
  EmailConfigurationError,
  EmailValidationError,
  getEmailProviderMode,
  resolveEmailAdapter,
  validateServerEmailUrl,
  sendCustomerEmail,
  buildCustomerVerificationEmail,
  buildCustomerPinResetEmail,
} from "../src/lib/email/sendEmail";

let passed = 0;

async function test(name: string, fn: () => void | Promise<void>) {
  await fn();
  passed++;
  console.log(`PASS: ${name}`);
}

const TEST_PEPPER_1 = crypto.randomBytes(32).toString("base64url");
const TEST_PEPPER_2 = crypto.randomBytes(32).toString("base64url");
const TEST_PEPPER_3 = crypto.randomBytes(32).toString("base64url");
const TEST_IP_SECRET = crypto.randomBytes(32).toString("base64url");

async function main() {
  // 1. Secrets validation & single-hop pepper rotation checks
  await test("PIN_PEPPER fails closed in production/preview and rejects invalid/duplicate rotation config", () => {
    assert.throws(() => resolvePinPepper({ NODE_ENV: "production" }), MissingSecretError);
    assert.throws(() => resolvePinPepper({ VERCEL_ENV: "preview" }), MissingSecretError);
    assert.throws(
      () => resolvePinPepper({ NODE_ENV: "production", PIN_PEPPER: "short" }),
      MissingSecretError
    );
    assert.throws(
      () =>
        resolvePinPepper({
          NODE_ENV: "production",
          PIN_PEPPER: "<RANDOM_32_BYTE_BASE64URL_SECRET>",
        }),
      MissingSecretError
    );
    assert.throws(
      () => resolvePinPepper({ NODE_ENV: "production", PIN_PEPPER: "a".repeat(48) }),
      MissingSecretError
    );
    // Duplicate current & previous pepper rejected
    assert.throws(
      () =>
        resolvePinPepper({
          NODE_ENV: "production",
          PIN_PEPPER: TEST_PEPPER_1,
          PIN_PEPPER_VERSION: "2",
          PIN_PEPPER_PREVIOUS: TEST_PEPPER_1,
          PIN_PEPPER_PREVIOUS_VERSION: "1",
        }),
      MissingSecretError
    );
    // Previous pepper with version = 1 rejected
    assert.throws(
      () =>
        resolvePinPepper({
          NODE_ENV: "production",
          PIN_PEPPER: TEST_PEPPER_2,
          PIN_PEPPER_VERSION: "1",
          PIN_PEPPER_PREVIOUS: TEST_PEPPER_1,
        }),
      MissingSecretError
    );
    // previousVersion >= current version rejected
    assert.throws(
      () =>
        resolvePinPepper({
          NODE_ENV: "production",
          PIN_PEPPER: TEST_PEPPER_2,
          PIN_PEPPER_VERSION: "2",
          PIN_PEPPER_PREVIOUS: TEST_PEPPER_1,
          PIN_PEPPER_PREVIOUS_VERSION: "2",
        }),
      MissingSecretError
    );
    // previousVersion without previousPepper rejected
    assert.throws(
      () =>
        resolvePinPepper({
          NODE_ENV: "production",
          PIN_PEPPER: TEST_PEPPER_2,
          PIN_PEPPER_VERSION: "2",
          PIN_PEPPER_PREVIOUS_VERSION: "1",
        }),
      MissingSecretError
    );
    // Non-numeric version rejected
    assert.throws(
      () =>
        resolvePinPepper({
          NODE_ENV: "production",
          PIN_PEPPER: TEST_PEPPER_2,
          PIN_PEPPER_VERSION: "2abc",
        }),
      MissingSecretError
    );

    const ok = resolvePinPepper({
      NODE_ENV: "production",
      PIN_PEPPER: TEST_PEPPER_2,
      PIN_PEPPER_VERSION: "2",
      PIN_PEPPER_PREVIOUS: TEST_PEPPER_1,
    });
    assert.equal(ok.version, 2);
    assert.equal(ok.previousVersion, 1);
    assert.equal(ok.isDevFallback, false);
  });

  // 2. Missing & spoofed IP handling
  await test("IP_HASH_SECRET fails closed and missing/spoofed IPs never collapse to shared 'unknown'", () => {
    assert.throws(() => resolveIpHashSecret({ NODE_ENV: "production" }), MissingSecretError);
    assert.throws(
      () =>
        assertCustomerAuthSecretsConfigured({
          NODE_ENV: "production",
          PIN_PEPPER: TEST_PEPPER_1,
        }),
      MissingSecretError
    );
    assert.doesNotThrow(() =>
      assertCustomerAuthSecretsConfigured({
        NODE_ENV: "production",
        PIN_PEPPER: TEST_PEPPER_1,
        IP_HASH_SECRET: TEST_IP_SECRET,
      })
    );

    // Valid IP hashing
    const h1 = hashIpAddress("103.21.244.10", TEST_IP_SECRET);
    const h2 = hashIpAddress(" 103.21.244.10 ", TEST_IP_SECRET);
    const h3 = hashIpAddress("103.21.244.11", TEST_IP_SECRET);
    assert.equal(h1, h2);
    assert.notEqual(h1, h3);
    assert.equal(h1.length, 64);
    assert.equal(h1.includes("103.21"), false);

    // Missing/invalid IPs rejected loudly (never hashed as "unknown")
    assert.throws(() => hashIpAddress("", TEST_IP_SECRET), MissingClientIpError);
    assert.throws(() => hashIpAddress("   ", TEST_IP_SECRET), MissingClientIpError);
    assert.throws(() => hashIpAddress("unknown", TEST_IP_SECRET), MissingClientIpError);
    assert.throws(() => hashIpAddress("not-an-ip", TEST_IP_SECRET), MissingClientIpError);

    // Spoofed leftmost X-Forwarded-For ignored in favor of rightmost proxy-appended IP
    const spoofedHeaders = new Headers({
      "x-forwarded-for": "1.2.3.4, 203.0.113.50",
    });
    assert.equal(
      extractTrustedClientIp(spoofedHeaders, { trustedProxyMode: "none" }),
      null
    );
    assert.equal(
      extractTrustedClientIp(spoofedHeaders, { trustedProxyMode: "vercel" }),
      "203.0.113.50"
    );
    assert.equal(
      extractTrustedClientIp(
        new Headers({ "cf-connecting-ip": "198.51.100.7", "x-forwarded-for": "1.1.1.1" }),
        { trustedProxyMode: "cloudflare" }
      ),
      "198.51.100.7"
    );
    assert.equal(
      extractTrustedClientIp(
        new Headers({ "x-real-ip": "2001:db8::1", "x-forwarded-for": "1.1.1.1" }),
        { trustedProxyMode: "nginx-real-ip" }
      ),
      "2001:db8::1"
    );

    // Bucket resolution: fail closed in production, explicit conservative mode in dev
    assert.throws(
      () => resolveClientIpBucket(null, { env: { NODE_ENV: "production" } }),
      MissingClientIpError
    );
    assert.deepEqual(
      resolveClientIpBucket(null, { env: { NODE_ENV: "development" } }),
      { mode: "missing_ip_conservative", ipHash: null, isTrustedIp: false }
    );
    const trustedBucket = resolveClientIpBucket("103.21.244.10", {
      secret: TEST_IP_SECRET,
      env: { NODE_ENV: "production" },
    });
    assert.equal(trustedBucket.mode, "ip");
    assert.equal(trustedBucket.ipHash, h1);
  });

  // 3. PIN policy & version-strict Argon2id hashing/verification
  await test("validateCustomerPinPolicy enforces 6 digits and rejects weak/phone-matching PINs", () => {
    assert.ok(validateCustomerPinPolicy("12345"));
    assert.ok(validateCustomerPinPolicy("1234567"));
    assert.ok(validateCustomerPinPolicy("12ab56"));
    assert.ok(validateCustomerPinPolicy("000000"));
    assert.ok(validateCustomerPinPolicy("999999"));
    assert.ok(validateCustomerPinPolicy("123456"));
    assert.ok(validateCustomerPinPolicy("654321"));
    assert.ok(validateCustomerPinPolicy("112233"));
    assert.ok(validateCustomerPinPolicy("121212"));
    assert.ok(validateCustomerPinPolicy("543219", "+91 98455 43219"));
    assert.equal(validateCustomerPinPolicy("482917", "+919845543219"), null);
  });

  await test("Argon2id strictly respects storedPepperVersion and atomic CAS rehash contract", async () => {
    const v1Hash = await hashCustomerPin("482917", { pepper: TEST_PEPPER_1, pepperVersion: 1 });
    const v1Hash2 = await hashCustomerPin("482917", { pepper: TEST_PEPPER_1, pepperVersion: 1 });

    assert.equal(v1Hash.pinAlgorithm, "argon2id");
    assert.equal(v1Hash.pinPepperVersion, 1);
    assert.ok(v1Hash.pinHash.startsWith("$argon2id$"));
    assert.notEqual(v1Hash.pinHash, v1Hash2.pinHash, "Per-user salts must differ");
    assert.equal(v1Hash.pinHash.includes("482917"), false);

    // Matching version v1 succeeds
    assert.deepEqual(
      await verifyCustomerPin("482917", v1Hash.pinHash, {
        storedPepperVersion: 1,
        pepper: TEST_PEPPER_1,
        pepperVersion: 1,
      }),
      {
        valid: true,
        usedPreviousPepper: false,
        rehashRequired: false,
        matchedPepperVersion: 1,
      }
    );

    // Wrong PIN fails
    assert.deepEqual(
      await verifyCustomerPin("918273", v1Hash.pinHash, {
        storedPepperVersion: 1,
        pepper: TEST_PEPPER_1,
        pepperVersion: 1,
      }),
      {
        valid: false,
        usedPreviousPepper: false,
        rehashRequired: false,
        matchedPepperVersion: null,
      }
    );

    // Stored version 1 with active v2 + previous v1 matches previous pepper & requires rehash
    assert.deepEqual(
      await verifyCustomerPin("482917", v1Hash.pinHash, {
        storedPepperVersion: 1,
        pepper: TEST_PEPPER_2,
        pepperVersion: 2,
        previousPepper: TEST_PEPPER_1,
        previousVersion: 1,
      }),
      {
        valid: true,
        usedPreviousPepper: true,
        rehashRequired: true,
        matchedPepperVersion: 1,
      }
    );

    // Retired version (v1 when active is v3 and previous is v2) FAILS CLOSED
    assert.deepEqual(
      await verifyCustomerPin("482917", v1Hash.pinHash, {
        storedPepperVersion: 1,
        pepper: TEST_PEPPER_3,
        pepperVersion: 3,
        previousPepper: TEST_PEPPER_2,
        previousVersion: 2,
      }),
      {
        valid: false,
        usedPreviousPepper: false,
        rehashRequired: false,
        matchedPepperVersion: null,
      }
    );

    // Mismatched stored version (claims v2 for a v1 hash) does NOT try previousPepper v1!
    assert.deepEqual(
      await verifyCustomerPin("482917", v1Hash.pinHash, {
        storedPepperVersion: 2,
        pepper: TEST_PEPPER_2,
        pepperVersion: 2,
        previousPepper: TEST_PEPPER_1,
        previousVersion: 1,
      }),
      {
        valid: false,
        usedPreviousPepper: false,
        rehashRequired: false,
        matchedPepperVersion: null,
      }
    );

    // Duplicate peppers throw
    await assert.rejects(() =>
      verifyCustomerPin("482917", v1Hash.pinHash, {
        storedPepperVersion: 1,
        pepper: TEST_PEPPER_1,
        pepperVersion: 2,
        previousPepper: TEST_PEPPER_1,
        previousVersion: 1,
      })
    );

    // Malformed hash or invalid stored version fails closed
    assert.equal(
      (
        await verifyCustomerPin("482917", "not-a-hash", {
          storedPepperVersion: 1,
          pepper: TEST_PEPPER_1,
          pepperVersion: 1,
        })
      ).valid,
      false
    );
    assert.equal(
      (
        await verifyCustomerPin("482917", v1Hash.pinHash, {
          storedPepperVersion: 0,
          pepper: TEST_PEPPER_1,
          pepperVersion: 1,
        })
      ).valid,
      false
    );

    // Atomic CAS rehash update payload check
    const v2Hash = await hashCustomerPin("482917", { pepper: TEST_PEPPER_2, pepperVersion: 2 });
    const cas = buildAtomicPepperRehashUpdate({
      credentialId: "cred-1",
      previousPinHash: v1Hash.pinHash,
      previousPepperVersion: 1,
      rehashed: v2Hash,
    });
    assert.deepEqual(cas.where, {
      id: "cred-1",
      pinPepperVersion: 1,
      pinHash: v1Hash.pinHash,
    });
    assert.equal(cas.data.pinPepperVersion, 2);

    await runDummyPinVerification("482917");
  });

  // 4. Opaque tokens + byte-length-safe timingSafeHexEqual + expiry math
  await test("opaque tokens and timingSafeHexEqual handle edge cases safely", () => {
    const t1 = generateOpaqueToken();
    const t2 = generateOpaqueToken();
    assert.notEqual(t1, t2);
    assert.equal(isValidOpaqueTokenFormat(t1), true);
    assert.equal(isValidOpaqueTokenFormat("short"), false);

    const h1 = hashOpaqueToken(t1);
    assert.equal(h1.length, 64);
    assert.notEqual(h1, t1);
    assert.equal(timingSafeHexEqual(h1, hashOpaqueToken(t1)), true);
    assert.equal(timingSafeHexEqual(h1, h1.toUpperCase()), true);
    assert.equal(timingSafeHexEqual(h1, hashOpaqueToken(t2)), false);
    assert.equal(timingSafeHexEqual("", ""), false);
    assert.equal(timingSafeHexEqual("abc", "abc"), false, "Odd-length hex must return false");
    assert.equal(timingSafeHexEqual("zzzz", "zzzz"), false, "Non-hex must return false");
    // Multi-byte UTF-8 vs ASCII (JS .length=2 vs .length=2, byteLength=4 vs 2)
    assert.equal(timingSafeHexEqual("éa", "aa"), false);
  });

  await test("session expiry strictly enforces 7-day sliding idle & 30-day hard ceiling", () => {
    const t0 = new Date("2026-12-01T00:00:00.000Z");
    const session = createSessionToken(t0);

    assert.equal(session.expiresAt.getTime() - t0.getTime(), SESSION_IDLE_MS);
    assert.equal(session.absoluteExpiresAt.getTime() - t0.getTime(), SESSION_ABSOLUTE_MS);
    assert.equal(isSessionActive({ ...session, revokedAt: null }, t0), true);

    const min2 = new Date(t0.getTime() + 2 * 60 * 1000);
    assert.deepEqual(computeSlidingSessionRenewal({ ...session, revokedAt: null }, min2), {
      shouldRenew: false,
      nextExpiresAt: null,
    });

    const day26 = new Date(t0.getTime() + 26 * 24 * 60 * 60 * 1000);
    const extendedWindowSession = {
      expiresAt: new Date(t0.getTime() + 28 * 24 * 60 * 60 * 1000),
      absoluteExpiresAt: session.absoluteExpiresAt,
      lastSeenAt: new Date(day26.getTime() - 10 * 60 * 1000),
      revokedAt: null,
    };
    const renewal = computeSlidingSessionRenewal(extendedWindowSession, day26);
    assert.equal(renewal.shouldRenew, true);
    assert.equal(renewal.nextExpiresAt?.getTime(), session.absoluteExpiresAt.getTime());

    assert.equal(
      computeSessionCookieMaxAgeSeconds(
        {
          expiresAt: renewal.nextExpiresAt!,
          absoluteExpiresAt: session.absoluteExpiresAt,
          revokedAt: null,
        },
        day26
      ),
      4 * 24 * 60 * 60
    );

    const day30 = new Date(t0.getTime() + 30 * 24 * 60 * 60 * 1000);
    assert.equal(
      isSessionActive({ ...extendedWindowSession, expiresAt: session.absoluteExpiresAt }, day30),
      false
    );
    assert.deepEqual(
      computeSlidingSessionRenewal(
        { ...extendedWindowSession, expiresAt: session.absoluteExpiresAt },
        day30
      ),
      { shouldRenew: false, nextExpiresAt: null }
    );

    const revoked = { ...session, revokedAt: min2 };
    assert.equal(isSessionActive(revoked, min2), false);
    assert.equal(computeSessionCookieMaxAgeSeconds(revoked, min2), 0);
    assert.deepEqual(computeSlidingSessionRenewal(revoked, day26), {
      shouldRenew: false,
      nextExpiresAt: null,
    });
  });

  await test("action token TTLs and single-use checks work", () => {
    const t0 = new Date("2026-12-01T00:00:00.000Z");
    const verifyTok = createActionToken("email_verify", t0);
    const resetTok = createActionToken("pin_reset", t0);
    assert.equal(verifyTok.expiresAt.getTime() - t0.getTime(), EMAIL_VERIFY_TTL_MS);
    assert.equal(resetTok.expiresAt.getTime() - t0.getTime(), PIN_RESET_TTL_MS);
    assert.equal(isActionTokenUsable({ usedAt: null, expiresAt: resetTok.expiresAt }, t0), true);
    assert.equal(isActionTokenUsable({ usedAt: t0, expiresAt: resetTok.expiresAt }, t0), false);
    assert.equal(
      isActionTokenUsable(
        { usedAt: null, expiresAt: resetTok.expiresAt },
        new Date(t0.getTime() + PIN_RESET_TTL_MS)
      ),
      false
    );
  });

  // 5. Normalization & misleading conflict message regressions
  await test("normalization handles Customer IDs, emails, and Indian mobiles", () => {
    assert.equal(normalizeCustomerCode("  ab-cus-873532 "), "AB-CUS-873532");
    assert.equal(isValidCustomerCode("AB-CUS-873532"), true);
    assert.equal(isValidCustomerCode("AB-CUS-1000000"), true);
    assert.equal(isValidCustomerCode("AB-CUS-12345"), false);
    assert.equal(formatCustomerCodeFromSequence(BigInt(873532)), "AB-CUS-873532");
    assert.equal(
      normalizeCustomerEmailStrict("  Customer@ApnaBazaar.IN "),
      "customer@apnabazaar.in"
    );
    assert.equal(normalizeCustomerEmailStrict("not-an-email"), null);
    assert.equal(normalizeCustomerEmailStrict(`${"a".repeat(250)}@b.in`), null);
    assert.equal(normalizeCustomerMobileStrict("+91 98450 11223"), "+919845011223");
    assert.equal(extractIndianMobileLast10("+91 98450 11223"), "9845011223");
    assert.equal(normalizeCustomerMobileStrict("5551234567"), null);
  });

  await test("conflict classifier prioritizes exact constraints over misleading messages", async () => {
    assert.equal(
      classifyUniqueConstraintConflict({
        code: "23505",
        constraint: "idx_users_email_lower_unique",
      }),
      "email"
    );
    assert.equal(
      classifyUniqueConstraintConflict({
        code: "P2002",
        meta: { target: ["recovery_email"] },
      }),
      "email"
    );
    // Regression: misleading message mentions "email" while failing on customer_code
    assert.equal(
      classifyUniqueConstraintConflict({
        code: "23505",
        constraint: "customer_profiles_customer_code_key",
        message: "Duplicate insert during email verification signup flow",
      }),
      "customer_code"
    );
    // Regression: misleading message mentions "email" while meta.target is ["phone"]
    assert.equal(
      classifyUniqueConstraintConflict({
        code: "P2002",
        meta: { target: ["phone"] },
        message: "Unique constraint failed while creating user email profile",
      }),
      "phone"
    );
    // Ambiguous fallback message mentioning both email and phone -> "unknown"
    assert.equal(
      classifyUniqueConstraintConflict({
        code: "P2002",
        message: "Unique constraint failed on email or phone column",
      }),
      "unknown"
    );
    assert.equal(
      isSafeToRetryCustomerCodeAllocation({
        code: "23505",
        constraint: "idx_users_email_lower_unique",
      }),
      false
    );

    let codeAttempts = 0;
    const result = await withCustomerCodeAllocationRetry(async () => {
      codeAttempts++;
      if (codeAttempts < 2) {
        throw { code: "P2002", meta: { target: ["customer_code"] } };
      }
      return "AB-CUS-873533";
    });
    assert.equal(result, "AB-CUS-873533");
    assert.equal(codeAttempts, 2);

    let emailAttempts = 0;
    await assert.rejects(() =>
      withCustomerCodeAllocationRetry(async () => {
        emailAttempts++;
        throw { code: "23505", constraint: "idx_users_email_lower_unique" };
      })
    );
    assert.equal(emailAttempts, 1, "Email conflicts must NEVER retry");
  });

  // 6. DoS-safe rate limiting
  await test("per-pair throttle scales 5->5m, 10->15m, 20->1h cleanly", () => {
    const now = new Date("2026-12-31T10:00:00.000Z");
    const makeFailures = (n: number, agoMs = 10_000) =>
      Array.from({ length: n }, (_, i) => new Date(now.getTime() - agoMs - i * 1000));

    assert.equal(evaluatePairThrottle(makeFailures(4), now).throttled, false);
    const t1 = evaluatePairThrottle(makeFailures(5), now);
    assert.equal(t1.throttled, true);
    assert.equal(t1.tier, 1);
    assert.ok(t1.retryAfterSeconds <= 300 && t1.retryAfterSeconds > 280);

    const t2 = evaluatePairThrottle(makeFailures(10), now);
    assert.equal(t2.tier, 2);
    assert.ok(t2.retryAfterSeconds > 800 && t2.retryAfterSeconds <= 900);

    const t3 = evaluatePairThrottle(makeFailures(20), now);
    assert.equal(t3.tier, 3);
    assert.ok(t3.retryAfterSeconds > 3500 && t3.retryAfterSeconds <= 3600);

    assert.equal(evaluatePairThrottle(makeFailures(5, 6 * 60 * 1000), now).throttled, false);
  });

  await test("global IP action limits and distributed multi-IP risk signal behave DoS-safely", () => {
    const now = new Date("2026-12-31T10:00:00.000Z");
    const recent5 = Array.from({ length: 5 }, (_, i) => new Date(now.getTime() - (i + 1) * 1000));
    assert.equal(evaluateIpActionLimit("forgot_pin", recent5, now).throttled, true);
    assert.equal(evaluateIpActionLimit("register", recent5, now).throttled, true);
    assert.equal(evaluateIpActionLimit("login", recent5, now).throttled, false);

    const distributed = Array.from({ length: 15 }, (_, i) => ({
      ipHash: `ip-${i % 3}`,
      createdAt: new Date(now.getTime() - (i + 1) * 10_000),
    }));
    const unknownCaller = evaluateDistributedRiskSignal(distributed, {
      hasKnownSuccessfulLoginFromIp: false,
      now,
    });
    assert.equal(unknownCaller.isDistributedAttack, true);
    assert.equal(unknownCaller.distinctIpCount, 3);
    assert.equal(unknownCaller.requireUnknownIpStepUp, true);

    const knownCaller = evaluateDistributedRiskSignal(distributed, {
      hasKnownSuccessfulLoginFromIp: true,
      now,
    });
    assert.equal(knownCaller.requireUnknownIpStepUp, false);

    assert.equal(canSendSecurityAlertEmail(null, now), true);
    assert.equal(
      canSendSecurityAlertEmail(new Date(now.getTime() - 2 * 60 * 60 * 1000), now),
      false
    );
    assert.equal(
      canSendSecurityAlertEmail(new Date(now.getTime() - 7 * 60 * 60 * 1000), now),
      true
    );
  });

  // 7. EmailAdapter origin validation, HTTPS enforcement & CRLF injection protection
  await test("EmailAdapter enforces HTTPS/origin allow-list and blocks CRLF injection", async () => {
    assert.throws(() => getEmailProviderMode({ NODE_ENV: "production" }), EmailConfigurationError);
    assert.throws(
      () => getEmailProviderMode({ NODE_ENV: "production", EMAIL_PROVIDER: "console" }),
      EmailConfigurationError
    );
    assert.throws(
      () => resolveEmailAdapter({ VERCEL_ENV: "preview", EMAIL_PROVIDER: "console" }),
      EmailConfigurationError
    );
    assert.throws(
      () => resolveEmailAdapter({ NODE_ENV: "production", EMAIL_PROVIDER: "resend" }),
      EmailConfigurationError
    );

    // URL origin & HTTPS validation
    assert.throws(
      () =>
        validateServerEmailUrl("https://evil.example/reset?token=xyz", {
          env: { NODE_ENV: "production", APP_ORIGIN: "https://apnabazaar.in" },
        }),
      EmailValidationError
    );
    assert.throws(
      () =>
        validateServerEmailUrl("http://apnabazaar.in/reset?token=xyz", {
          env: { NODE_ENV: "production", APP_ORIGIN: "https://apnabazaar.in" },
        }),
      EmailValidationError
    );
    assert.throws(
      () =>
        validateServerEmailUrl("https://user:pass@apnabazaar.in/reset?token=xyz", {
          env: { NODE_ENV: "production", APP_ORIGIN: "https://apnabazaar.in" },
        }),
      EmailValidationError
    );
    assert.throws(
      () =>
        validateServerEmailUrl("https://apnabazaar.in/reset?token=xyz", {
          env: { NODE_ENV: "production" },
        }),
      EmailConfigurationError
    );
    assert.equal(
      validateServerEmailUrl("https://apnabazaar.in/auth/customer/reset-pin?token=xyz", {
        env: { NODE_ENV: "production", APP_ORIGIN: "https://apnabazaar.in" },
      }),
      "https://apnabazaar.in/auth/customer/reset-pin?token=xyz"
    );

    // CRLF header injection rejected in recipient, subject, and URL
    assert.throws(
      () =>
        buildCustomerVerificationEmail({
          to: "priya@example.in\r\nBcc: evil@example.com",
          customerCode: "AB-CUS-873532",
          verifyUrl: "http://localhost:3000/auth/customer/verify-email?token=abc",
          env: { NODE_ENV: "development" },
        }),
      EmailValidationError
    );
    assert.throws(
      () =>
        buildCustomerPinResetEmail({
          to: "priya@example.in",
          customerCode: "AB-CUS-873532\r\nBcc: evil@example.com",
          resetUrl: "http://localhost:3000/auth/customer/reset-pin?token=xyz",
          env: { NODE_ENV: "development" },
        }),
      EmailValidationError
    );
    assert.throws(
      () =>
        validateServerEmailUrl("http://localhost:3000/reset\r\nInjected: 1", {
          env: { NODE_ENV: "development" },
        }),
      EmailValidationError
    );

    // sendCustomerEmail rejects CRLF even if message object bypassed builders
    await assert.rejects(
      () =>
        sendCustomerEmail(
          {
            to: "priya@example.in",
            subject: "Reset\nInjected: header",
            text: "hi",
            html: "<p>hi</p>",
            category: "pin_reset",
          },
          { NODE_ENV: "development", EMAIL_PROVIDER: "console" }
        ),
      EmailValidationError
    );

    const devAdapter = resolveEmailAdapter({ NODE_ENV: "development", EMAIL_PROVIDER: "console" });
    const verifyMsg = buildCustomerVerificationEmail({
      to: "priya@example.in",
      customerCode: "AB-CUS-873532",
      verifyUrl: "http://localhost:3000/auth/customer/verify-email?token=abc",
      env: { NODE_ENV: "development" },
    });
    const resetMsg = buildCustomerPinResetEmail({
      to: "priya@example.in",
      customerCode: "AB-CUS-873532<script>",
      resetUrl: "http://localhost:3000/auth/customer/reset-pin?token=xyz",
      env: { NODE_ENV: "development" },
    });
    assert.equal(resetMsg.html.includes("<script>"), false, "HTML must be escaped");

    const origInfo = console.info;
    console.info = () => {};
    try {
      const result = await devAdapter.send(verifyMsg);
      assert.equal(result.sent, false);
      assert.equal(result.previewOnly, true);
      assert.equal(result.provider, "console");
    } finally {
      console.info = origInfo;
    }
  });

  console.log(`\nPhase 2B-1 hardened unit tests passed: ${passed}/${passed}`);
}

main().catch((err) => {
  console.error("Test suite failed:", err);
  process.exit(1);
});
