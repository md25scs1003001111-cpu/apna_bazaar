import assert from "node:assert/strict";
import crypto from "node:crypto";
import { prisma } from "../src/lib/db";
import {
  registerCustomerWithPin,
  loginCustomerWithPin,
  verifyCustomerEmailToken,
  resendCustomerEmailVerification,
  resetCustomerPinWithToken,
  changeCustomerPin,
  requestCustomerPinReset,
  CustomerAuthError,
} from "../src/lib/customer-auth/service";
import {
  getVerifiedCustomerSessionByToken,
  revokeCustomerSessionByToken,
} from "../src/lib/customer-auth/session";
import { hashIpAddress } from "../src/lib/customer-auth/secrets";
import { createActionToken, hashOpaqueToken } from "../src/lib/customer-auth/tokens";
import { hashCustomerPin } from "../src/lib/customer-auth/pin";

/**
 * Live integration test suite against apna-bazaar-development PostgreSQL.
 * Strictly creates synthetic `@test-phase2b2.invalid` records, cleans EVERY
 * synthetic row in `finally`, and restores `customer_code_seq` to 873532
 * (verified no real customer exists above 873531).
 */

const TEST_TAG = crypto.randomBytes(4).toString("hex");
const TEST_SECRET = crypto.randomBytes(32).toString("base64url");
const TEST_PIN_1 = "482917";
const TEST_PIN_2 = "739154";
const createdUserIds: string[] = [];
const usedIpHashes: string[] = [];
const usedCodes: string[] = [];

function makeBucket(ip: string) {
  const ipHash = hashIpAddress(ip, TEST_SECRET);
  usedIpHashes.push(ipHash);
  return { mode: "ip" as const, ipHash, isTrustedIp: true as const };
}

let passed = 0;
async function test(name: string, fn: () => Promise<void>) {
  await fn();
  passed++;
  console.log(`PASS: ${name}`);
}

async function run() {
  const origConsoleInfo = console.info;
  console.info = () => {}; // Silence dev console email preview banners

  const emailA = `phase2b2-a-${TEST_TAG}@test-phase2b2.invalid`;
  const emailB = `phase2b2-b-${TEST_TAG}@test-phase2b2.invalid`;
  const phoneA = `+9199001${Math.floor(10000 + Math.random() * 89999)}`;
  const phoneB = `+9199002${Math.floor(10000 + Math.random() * 89999)}`;

  const env = {
    NODE_ENV: "development",
    EMAIL_PROVIDER: "console",
    APP_ORIGIN: "http://localhost:3000",
  };

  let codeA = "";
  let codeB = "";
  let userIdA = "";
  let userIdB = "";
  let sessionTokenA = "";

  try {
    await test("1. Register Customer A & Customer B with normalized email/mobile and honest preview notice", async () => {
      const regA = await registerCustomerWithPin(
        {
          fullName: "Test Customer A",
          mobile: phoneA.replace("+91", "+91 "),
          email: `  ${emailA.toUpperCase()}  `,
          pin: TEST_PIN_1,
        },
        { ipBucket: makeBucket("198.51.100.10"), userAgent: "integration-test", env }
      );
      codeA = regA.customerCode;
      userIdA = regA.account.appUserId;
      sessionTokenA = regA.rawSessionToken;
      createdUserIds.push(userIdA);
      usedCodes.push(codeA);

      assert.match(codeA, /^AB-CUS-\d{6,}$/);
      assert.equal(regA.account.email, emailA);
      assert.equal(regA.account.phone, phoneA);
      assert.equal(regA.emailDelivery.sent, false);
      assert.equal(regA.emailDelivery.previewOnly, true);
      assert.ok(regA.account.customer?.id);

      // Raw token must NOT be stored in DB — only SHA-256 hash
      const storedSession = await prisma.customerSession.findFirst({
        where: { userId: userIdA },
      });
      assert.ok(storedSession);
      assert.equal(storedSession.tokenHash, hashOpaqueToken(sessionTokenA));
      assert.notEqual(storedSession.tokenHash, sessionTokenA);

      // Register Customer B
      const regB = await registerCustomerWithPin(
        {
          fullName: "Test Customer B",
          mobile: phoneB,
          email: emailB,
          pin: TEST_PIN_1,
        },
        { ipBucket: makeBucket("198.51.100.11"), userAgent: "integration-test", env }
      );
      codeB = regB.customerCode;
      userIdB = regB.account.appUserId;
      createdUserIds.push(userIdB);
      usedCodes.push(codeB);
      assert.notEqual(codeA, codeB);
    });

    await test("2. Duplicate email (case-variant) & mobile (formatted) return 409 conflicts", async () => {
      await assert.rejects(
        () =>
          registerCustomerWithPin(
            {
              fullName: "Dup Email",
              mobile: `+9199003${Math.floor(10000 + Math.random() * 89999)}`,
              email: `  ${emailA.toUpperCase()} `,
              pin: TEST_PIN_1,
            },
            { ipBucket: makeBucket("198.51.100.12"), userAgent: "test", env }
          ),
        (err: unknown) => err instanceof CustomerAuthError && err.status === 409
      );

      await assert.rejects(
        () =>
          registerCustomerWithPin(
            {
              fullName: "Dup Phone",
              mobile: `0${phoneA.slice(3)}`,
              email: `dup-phone-${TEST_TAG}@test-phase2b2.invalid`,
              pin: TEST_PIN_1,
            },
            { ipBucket: makeBucket("198.51.100.13"), userAgent: "test", env }
          ),
        (err: unknown) => err instanceof CustomerAuthError && err.status === 409
      );
    });

    await test("3. Unknown Customer ID & wrong PIN return identical generic 401 message", async () => {
      let unknownErr: CustomerAuthError | null = null;
      let wrongErr: CustomerAuthError | null = null;

      try {
        await loginCustomerWithPin(
          { customerCode: "AB-CUS-999999", pin: TEST_PIN_1 },
          { ipBucket: makeBucket("198.51.100.20"), userAgent: "test" }
        );
      } catch (e) {
        unknownErr = e as CustomerAuthError;
      }

      try {
        await loginCustomerWithPin(
          { customerCode: codeA, pin: "918273" },
          { ipBucket: makeBucket("198.51.100.21"), userAgent: "test" }
        );
      } catch (e) {
        wrongErr = e as CustomerAuthError;
      }

      assert.equal(unknownErr?.status, 401);
      assert.equal(wrongErr?.status, 401);
      assert.equal(unknownErr?.message, wrongErr?.message);
    });

    await test("4. Concurrent burst login failures trigger atomic IP throttle (429) without locking other IPs", async () => {
      const burstIp = makeBucket("198.51.100.30");
      const results = await Promise.allSettled(
        Array.from({ length: 10 }, () =>
          loginCustomerWithPin(
            { customerCode: codeA, pin: "918273" },
            { ipBucket: burstIp, userAgent: "burst-test" }
          )
        )
      );
      const statuses = results.map((r) => {
        if (r.status === "fulfilled") return 200;
        if (r.reason instanceof CustomerAuthError) return r.reason.status;
        return `ERR:${r.reason instanceof Error ? r.reason.message.slice(0, 120) : String(r.reason)}`;
      });
      const count401 = statuses.filter((s) => s === 401).length;
      const count429 = statuses.filter((s) => s === 429).length;
      assert.equal(count401, 5, `Expected exactly 5 wrong-PIN 401s before throttle, got ${JSON.stringify(statuses)}`);
      assert.equal(count429, 5, `Expected exactly 5 throttled 429s, got ${JSON.stringify(statuses)}`);

      // Legitimate login from a DIFFERENT IP still succeeds & resets failure count
      const legit = await loginCustomerWithPin(
        { customerCode: codeA, pin: TEST_PIN_1 },
        { ipBucket: makeBucket("198.51.100.31"), userAgent: "legit-test" }
      );
      assert.equal(legit.account.customer?.customerCode, codeA);

      const credAfter = await prisma.customerCredential.findUnique({
        where: { userId: userIdA },
      });
      assert.equal(credAfter?.failedAttempts, 0);
    });

    await test("5. Email verification handles invalid, expired, concurrent replay, already-verified, and provider failure safely", async () => {
      // 5a. Invalid token rejected
      await assert.rejects(
        () =>
          verifyCustomerEmailToken("invalid-token-format", {
            ipBucket: makeBucket("198.51.100.38"),
            env,
          }),
        (e: unknown) => e instanceof CustomerAuthError && e.status === 400
      );

      // 5b. Expired email_verify token rejected
      const cpA = await prisma.customerProfile.findUniqueOrThrow({ where: { userId: userIdA } });
      const expiredVerify = createActionToken(
        "email_verify",
        new Date(Date.now() - 25 * 60 * 60 * 1000)
      );
      await prisma.customerActionToken.create({
        data: {
          userId: userIdA,
          customerProfileId: cpA.id,
          purpose: "email_verify",
          tokenHash: expiredVerify.tokenHash,
          targetEmail: emailA,
          expiresAt: expiredVerify.expiresAt,
          createdAt: expiredVerify.createdAt,
        },
      });
      await assert.rejects(
        () =>
          verifyCustomerEmailToken(expiredVerify.rawToken, {
            ipBucket: makeBucket("198.51.100.39"),
            env,
          }),
        (e: unknown) => e instanceof CustomerAuthError && e.status === 400
      );

      // 5c. Concurrent replay of valid token allows strictly 1 success & fires confirmation preview once
      const verifyTok = createActionToken("email_verify");
      await prisma.customerActionToken.create({
        data: {
          userId: userIdA,
          customerProfileId: cpA.id,
          purpose: "email_verify",
          tokenHash: verifyTok.tokenHash,
          targetEmail: emailA,
          expiresAt: verifyTok.expiresAt,
        },
      });

      const replay = await Promise.allSettled([
        verifyCustomerEmailToken(verifyTok.rawToken, { ipBucket: makeBucket("198.51.100.40"), env }),
        verifyCustomerEmailToken(verifyTok.rawToken, { ipBucket: makeBucket("198.51.100.41"), env }),
      ]);
      const fulfilled = replay.filter(
        (r): r is PromiseFulfilledResult<Awaited<ReturnType<typeof verifyCustomerEmailToken>>> =>
          r.status === "fulfilled"
      );
      const rejected = replay.filter((r) => r.status === "rejected");
      assert.equal(fulfilled.length, 1);
      assert.equal(rejected.length, 1);
      assert.equal(fulfilled[0].value.verified, true);
      assert.equal(fulfilled[0].value.confirmationEmailDelivery?.provider, "console");
      assert.equal(fulfilled[0].value.confirmationEmailDelivery?.previewOnly, true);
      assert.equal(fulfilled[0].value.confirmationEmailDelivery?.sent, false);

      const cred = await prisma.customerCredential.findUniqueOrThrow({ where: { userId: userIdA } });
      assert.ok(cred.recoveryEmailVerifiedAt);

      // 5d. Reused token rejected
      await assert.rejects(
        () =>
          verifyCustomerEmailToken(verifyTok.rawToken, {
            ipBucket: makeBucket("198.51.100.42"),
            env,
          }),
        (e: unknown) => e instanceof CustomerAuthError && e.status === 400
      );

      // 5e. Already-verified account consuming another token does NOT trigger another confirmation email
      const extraTok = createActionToken("email_verify");
      await prisma.customerActionToken.create({
        data: {
          userId: userIdA,
          customerProfileId: cpA.id,
          purpose: "email_verify",
          tokenHash: extraTok.tokenHash,
          targetEmail: emailA,
          expiresAt: extraTok.expiresAt,
        },
      });
      const alreadyVerifiedRes = await verifyCustomerEmailToken(extraTok.rawToken, {
        ipBucket: makeBucket("198.51.100.43"),
        env,
      });
      assert.equal(alreadyVerifiedRes.verified, true);
      assert.equal(alreadyVerifiedRes.confirmationEmailDelivery, null);

      // 5f. Notification failure (fail-closed prod/console) NEVER reverses successful verification
      const cpB = await prisma.customerProfile.findUniqueOrThrow({ where: { userId: userIdB } });
      const failTokB = createActionToken("email_verify");
      await prisma.customerActionToken.create({
        data: {
          userId: userIdB,
          customerProfileId: cpB.id,
          purpose: "email_verify",
          tokenHash: failTokB.tokenHash,
          targetEmail: emailB,
          expiresAt: failTokB.expiresAt,
        },
      });
      const failNotifyRes = await verifyCustomerEmailToken(failTokB.rawToken, {
        ipBucket: makeBucket("198.51.100.44"),
        env: { NODE_ENV: "production", EMAIL_PROVIDER: "console" },
      });
      assert.equal(failNotifyRes.verified, true);
      assert.equal(failNotifyRes.confirmationEmailDelivery?.provider, "unavailable");
      assert.equal(failNotifyRes.confirmationEmailDelivery?.sent, false);
      const credB = await prisma.customerCredential.findUniqueOrThrow({ where: { userId: userIdB } });
      assert.ok(credB.recoveryEmailVerifiedAt);
      // Reset B back to unverified so test #6 still tests unverified forgot-pin anti-enumeration
      await prisma.customerCredential.update({
        where: { userId: userIdB },
        data: { recoveryEmailVerifiedAt: null },
      });
    });

    await test("6. Forgot PIN returns identical generic response; concurrent reset-pin replay consumes token once and revokes all sessions", async () => {
      const resUnknown = await requestCustomerPinReset("AB-CUS-999999", {
        ipBucket: makeBucket("198.51.100.50"),
        env,
      });
      const resUnverifiedB = await requestCustomerPinReset(codeB, {
        ipBucket: makeBucket("198.51.100.51"),
        env,
      });
      assert.equal(resUnknown.message, resUnverifiedB.message);

      // Issue a fresh reset token for verified Customer A
      const resetTok = createActionToken("pin_reset");
      const cpA = await prisma.customerProfile.findUniqueOrThrow({ where: { userId: userIdA } });
      await prisma.customerActionToken.create({
        data: {
          userId: userIdA,
          customerProfileId: cpA.id,
          purpose: "pin_reset",
          tokenHash: resetTok.tokenHash,
          targetEmail: emailA,
          expiresAt: resetTok.expiresAt,
        },
      });

      const resetReplay = await Promise.allSettled([
        resetCustomerPinWithToken(resetTok.rawToken, TEST_PIN_2, {
          ipBucket: makeBucket("198.51.100.52"),
        }),
        resetCustomerPinWithToken(resetTok.rawToken, TEST_PIN_2, {
          ipBucket: makeBucket("198.51.100.53"),
        }),
      ]);
      assert.equal(resetReplay.filter((r) => r.status === "fulfilled").length, 1);
      assert.equal(resetReplay.filter((r) => r.status === "rejected").length, 1);

      // Previous session A MUST now be revoked
      const oldSession = await getVerifiedCustomerSessionByToken(sessionTokenA);
      assert.equal(oldSession, null);

      // Old PIN fails; new PIN works
      await assert.rejects(
        () =>
          loginCustomerWithPin(
            { customerCode: codeA, pin: TEST_PIN_1 },
            { ipBucket: makeBucket("198.51.100.54"), userAgent: "test" }
          ),
        (e: unknown) => e instanceof CustomerAuthError && e.status === 401
      );
      const loginNew = await loginCustomerWithPin(
        { customerCode: codeA, pin: TEST_PIN_2 },
        { ipBucket: makeBucket("198.51.100.55"), userAgent: "test" }
      );
      sessionTokenA = loginNew.rawSessionToken;
      assert.equal(loginNew.account.customer?.customerCode, codeA);
    });

    await test("7. Expired reset token rejected; logout vs renewal never revives revoked session", async () => {
      const cpA = await prisma.customerProfile.findUniqueOrThrow({ where: { userId: userIdA } });
      const expired = createActionToken("pin_reset", new Date(Date.now() - 20 * 60 * 1000));
      await prisma.customerActionToken.create({
        data: {
          userId: userIdA,
          customerProfileId: cpA.id,
          purpose: "pin_reset",
          tokenHash: expired.tokenHash,
          targetEmail: emailA,
          expiresAt: expired.expiresAt,
          createdAt: expired.createdAt,
        },
      });
      await assert.rejects(
        () =>
          resetCustomerPinWithToken(expired.rawToken, "519283", {
            ipBucket: makeBucket("198.51.100.60"),
          }),
        (e: unknown) => e instanceof CustomerAuthError && e.status === 400
      );

      // Backdate lastSeenAt to trigger sliding renewal, then race with logout
      const sHash = hashOpaqueToken(sessionTokenA);
      await prisma.customerSession.update({
        where: { tokenHash: sHash },
        data: { lastSeenAt: new Date(Date.now() - 10 * 60 * 1000) },
      });
      await Promise.all([
        revokeCustomerSessionByToken(sessionTokenA, "logout"),
        getVerifiedCustomerSessionByToken(sessionTokenA, { renew: true }),
      ]);
      // Regardless of race ordering, session MUST be unusable after logout finishes
      const afterLogout = await getVerifiedCustomerSessionByToken(sessionTokenA, { renew: true });
      assert.equal(afterLogout, null);
    });

    await test("8. Change PIN isolates Customer A, revokes other sessions, and rate-limits across sessions", async () => {
      const login1 = await loginCustomerWithPin(
        { customerCode: codeA, pin: TEST_PIN_2 },
        { ipBucket: makeBucket("198.51.100.70"), userAgent: "device-1" }
      );
      const login2 = await loginCustomerWithPin(
        { customerCode: codeA, pin: TEST_PIN_2 },
        { ipBucket: makeBucket("198.51.100.71"), userAgent: "device-2" }
      );
      const ctx1 = await getVerifiedCustomerSessionByToken(login1.rawSessionToken, { renew: false });
      const ctx2 = await getVerifiedCustomerSessionByToken(login2.rawSessionToken, { renew: false });
      assert.ok(ctx1 && ctx2);
      assert.equal(ctx1.appUserId, userIdA);
      assert.notEqual(ctx1.appUserId, userIdB);

      // Legitimate change PIN succeeds & revokes other session
      await changeCustomerPin(ctx1, { currentPin: TEST_PIN_2, newPin: "628491" }, {
        ipBucket: makeBucket("198.51.100.70"),
      });
      assert.ok(await getVerifiedCustomerSessionByToken(login1.rawSessionToken, { renew: false }));
      assert.equal(await getVerifiedCustomerSessionByToken(login2.rawSessionToken, { renew: false }), null);

      // Create a second active session after PIN change to test cross-session rate limiting (B-3)
      const login3 = await loginCustomerWithPin(
        { customerCode: codeA, pin: "628491" },
        { ipBucket: makeBucket("198.51.100.72"), userAgent: "device-3" }
      );
      const ctx3 = await getVerifiedCustomerSessionByToken(login3.rawSessionToken, { renew: false });
      assert.ok(ctx3);

      // 8 concurrent wrong currentPin attempts split across TWO different sessions & IPs
      const burst = await Promise.allSettled(
        Array.from({ length: 8 }, (_, i) =>
          changeCustomerPin(
            i % 2 === 0 ? ctx1 : ctx3,
            { currentPin: "918273", newPin: "519284" },
            { ipBucket: makeBucket(i % 2 === 0 ? "198.51.100.73" : "198.51.100.74") }
          )
        )
      );
      const statuses = burst.map((r) =>
        r.status === "rejected" && r.reason instanceof CustomerAuthError ? r.reason.status : 200
      );
      assert.equal(statuses.filter((s) => s === 401).length, 5, `Expected 5 wrong-PIN 401s, got ${statuses}`);
      assert.equal(statuses.filter((s) => s === 429).length, 3, `Expected 3 throttled 429s, got ${statuses}`);

      // B-2: Missing APP_ORIGIN in prod does NOT throw from requestCustomerPinReset or resendCustomerEmailVerification
      const badProdEnv = { NODE_ENV: "production", EMAIL_PROVIDER: "console" };
      const forgotSafe = await requestCustomerPinReset(codeA, {
        ipBucket: makeBucket("198.51.100.75"),
        env: badProdEnv,
      });
      assert.equal(forgotSafe.ok, true);

      // Backdate B's token so 60s resend cooldown doesn't mask B-2 test
      const cpB = await prisma.customerProfile.findUniqueOrThrow({ where: { userId: userIdB } });
      await prisma.customerActionToken.updateMany({
        where: { customerProfileId: cpB.id, purpose: "email_verify" },
        data: { createdAt: new Date(Date.now() - 5 * 60 * 1000) },
      });
      const loginB = await loginCustomerWithPin(
        { customerCode: codeB, pin: TEST_PIN_1 },
        { ipBucket: makeBucket("198.51.100.76"), userAgent: "device-b" }
      );
      const ctxB = await getVerifiedCustomerSessionByToken(loginB.rawSessionToken, { renew: false });
      assert.ok(ctxB);
      const resendSafe = await resendCustomerEmailVerification(ctxB, {
        ipBucket: makeBucket("198.51.100.77"),
        env: badProdEnv,
      });
      assert.equal(resendSafe.alreadyVerified, false);
      assert.equal(resendSafe.emailDelivery?.provider, "unavailable");
      assert.equal(resendSafe.emailDelivery?.sent, false);
    });

    await test("9. Absolute 30-day session expiry prevents sliding renewal past ceiling", async () => {
      const t0 = new Date(Date.now() - 31 * 24 * 60 * 60 * 1000);
      const cpA = await prisma.customerProfile.findUniqueOrThrow({ where: { userId: userIdA } });
      const tok = crypto.randomBytes(32).toString("base64url");
      await prisma.customerSession.create({
        data: {
          userId: userIdA,
          customerProfileId: cpA.id,
          tokenHash: hashOpaqueToken(tok),
          createdAt: t0,
          lastSeenAt: new Date(Date.now() - 10 * 60 * 1000),
          expiresAt: new Date(t0.getTime() + 30 * 24 * 60 * 60 * 1000),
          absoluteExpiresAt: new Date(t0.getTime() + 30 * 24 * 60 * 60 * 1000),
        },
      });
      const verified = await getVerifiedCustomerSessionByToken(tok, { renew: true });
      assert.equal(verified, null);
    });

    await test("10. Customer ID + PIN login fails closed if stored pepper version mismatches", async () => {
      const wrongVerHash = await hashCustomerPin("628491");
      assert.equal(wrongVerHash.pinPepperVersion, 1);
      await prisma.customerCredential.update({
        where: { userId: userIdA },
        data: { pinPepperVersion: 99 },
      });
      await assert.rejects(
        () =>
          loginCustomerWithPin(
            { customerCode: codeA, pin: "628491" },
            { ipBucket: makeBucket("198.51.100.80"), userAgent: "test" }
          ),
        (e: unknown) => e instanceof CustomerAuthError && e.status === 401
      );
    });

    console.log(`\nPhase 2B-2 live integration tests passed: ${passed}/${passed}`);
  } finally {
    console.info = origConsoleInfo;

    if (createdUserIds.length > 0) {
      await prisma.user.deleteMany({
        where: { id: { in: createdUserIds } },
      });
    }
    if (usedIpHashes.length > 0 || usedCodes.length > 0) {
      await prisma.customerAuthAttempt.deleteMany({
        where: {
          OR: [
            ...(usedIpHashes.length > 0 ? [{ ipHash: { in: usedIpHashes } }] : []),
            ...(usedCodes.length > 0 ? [{ customerCode: { in: usedCodes } }] : []),
          ],
        },
      });
    }

    // Safely reset customer_code_seq back to 1 + max remaining real customer code (873532)
    await prisma.$executeRaw`
      DO $$
      DECLARE
        v_max BIGINT;
      BEGIN
        SELECT COALESCE(MAX(regexp_replace(customer_code, '^AB-CUS-', '')::BIGINT), 100000)
        INTO v_max
        FROM public.customer_profiles
        WHERE customer_code ~ '^AB-CUS-[0-9]+$';
        PERFORM setval('public.customer_code_seq', v_max + 1, false);
      END $$;
    `;

    await prisma.$disconnect();
  }
}

run().catch((err) => {
  console.error("Integration tests failed:", err);
  process.exit(1);
});
