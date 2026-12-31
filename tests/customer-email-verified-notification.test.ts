import assert from "node:assert/strict";
import {
  EmailValidationError,
  buildCustomerEmailVerifiedEmail,
  resetEmailIdempotencyCacheForTests,
  sendCustomerEmail,
} from "../src/lib/email/sendEmail";

let passed = 0;

async function test(name: string, fn: () => void | Promise<void>) {
  await fn();
  passed++;
  console.log(`PASS: ${name}`);
}

const PROD_RESEND_ENV = {
  NODE_ENV: "production",
  EMAIL_PROVIDER: "resend",
  RESEND_API_KEY: "test_only_not_real_resend_key",
  EMAIL_FROM: "Apna Bazaar <no-reply@apnabazaar.in>",
  APP_ORIGIN: "https://apnabazaar.in",
};

async function main() {
  resetEmailIdempotencyCacheForTests();

  await test("buildCustomerEmailVerifiedEmail includes required copy, branding, and zero secrets/tokens", () => {
    const secretPin = "482917";
    const msg = buildCustomerEmailVerifiedEmail({
      to: "  Priya@Example.IN ",
      customerName: "Priya Sharma",
      customerCode: "AB-CUS-873532",
      loginUrl: "https://apnabazaar.in/auth/customer/login",
      env: PROD_RESEND_ENV,
    });

    assert.equal(msg.category, "email_verified");
    assert.equal(msg.to, "priya@example.in");
    assert.equal(msg.subject, "Email Verified! Your Apna Bazaar account is ready.");
    assert.match(msg.idempotencyKey ?? "", /^email-verified:AB-CUS-873532:[a-f0-9]{12}$/);
    assert.equal((msg.idempotencyKey ?? "").includes("priya@example.in"), false);

    // Plain text content
    assert.match(msg.text, /Hello Priya Sharma,/);
    assert.match(msg.text, /recovery email address has been successfully verified/i);
    assert.match(msg.text, /AB-CUS-873532/);
    assert.match(msg.text, /Account status: Email Verified/);
    assert.match(msg.text, /six-digit security PIN/i);
    assert.match(msg.text, /trusted password manager/i);
    assert.match(msg.text, /https:\/\/apnabazaar\.in\/auth\/customer\/login/);

    // HTML content
    assert.match(msg.html, /#14532d/);
    assert.match(msg.html, /Account status: Email Verified/);
    assert.match(msg.html, /Login to Apna Bazaar/);
    assert.match(msg.html, /AB-CUS-873532/);
    assert.equal(msg.html.includes("<img"), false);

    // Zero PIN / hash / token leaks
    assert.equal(msg.text.includes(secretPin), false);
    assert.equal(msg.html.includes(secretPin), false);
    assert.equal(msg.text.includes("token="), false);
    assert.equal(msg.html.includes("token="), false);
    assert.equal(msg.text.includes("$argon2id$"), false);
    assert.equal(msg.html.includes("$argon2id$"), false);
  });

  await test("escapes malicious customer names and rejects CRLF and invalid origins", () => {
    const xss = buildCustomerEmailVerifiedEmail({
      to: "user@example.in",
      customerName: `<script>alert(1)</script><b>Aman</b>`,
      customerCode: "AB-CUS-873533",
      loginUrl: "http://localhost:3000/auth/customer/login",
      env: { NODE_ENV: "development" },
    });
    assert.equal(xss.html.includes("<script>"), false);
    assert.equal(xss.html.includes("<b>Aman</b>"), false);
    assert.match(xss.html, /&lt;script&gt;alert\(1\)&lt;\/script&gt;/);

    assert.throws(
      () =>
        buildCustomerEmailVerifiedEmail({
          to: "user@example.in",
          customerName: "Aman\r\nBcc: evil@example.com",
          customerCode: "AB-CUS-873533",
          loginUrl: "http://localhost:3000/auth/customer/login",
          env: { NODE_ENV: "development" },
        }),
      EmailValidationError
    );

    assert.throws(
      () =>
        buildCustomerEmailVerifiedEmail({
          to: "user@example.in",
          customerName: "Aman",
          customerCode: "AB-CUS-873533",
          loginUrl: "https://evil.example/auth/customer/login",
          env: PROD_RESEND_ENV,
        }),
      EmailValidationError
    );
  });

  await test("Resend delivery sends Idempotency-Key, handles provider failure, and suppresses duplicates", async () => {
    resetEmailIdempotencyCacheForTests();
    const origFetch = globalThis.fetch;
    let calls = 0;
    let capturedKey = "";

    const msg = buildCustomerEmailVerifiedEmail({
      to: "verified@example.in",
      customerName: "Verified User",
      customerCode: "AB-CUS-873541",
      loginUrl: "https://apnabazaar.in/auth/customer/login",
      env: PROD_RESEND_ENV,
    });

    try {
      globalThis.fetch = (async (_url: RequestInfo | URL, init?: RequestInit) => {
        calls++;
        capturedKey = ((init?.headers ?? {}) as Record<string, string>)["Idempotency-Key"] ?? "";
        if (calls === 1) return new Response("error", { status: 500 });
        if (calls === 2) throw new TypeError("network down");
        return new Response(JSON.stringify({ id: "msg_verified_1" }), { status: 200 });
      }) as typeof fetch;

      assert.equal((await sendCustomerEmail(msg, PROD_RESEND_ENV)).sent, false);
      assert.equal((await sendCustomerEmail(msg, PROD_RESEND_ENV)).sent, false);

      const okRes = await sendCustomerEmail(msg, PROD_RESEND_ENV);
      assert.equal(okRes.sent, true);
      assert.equal(okRes.provider, "resend");
      assert.match(capturedKey, /^email-verified:AB-CUS-873541:[a-f0-9]{12}$/);

      const dupRes = await sendCustomerEmail(msg, PROD_RESEND_ENV);
      assert.equal(dupRes.duplicateSuppressed, true);
      assert.equal(calls, 3);
    } finally {
      globalThis.fetch = origFetch;
      resetEmailIdempotencyCacheForTests();
    }
  });

  await test("Different verified email for same Customer ID gets distinct idempotency key", () => {
    const m1 = buildCustomerEmailVerifiedEmail({
      to: "first@example.in",
      customerName: "User",
      customerCode: "AB-CUS-873542",
      loginUrl: "https://apnabazaar.in/auth/customer/login",
      env: PROD_RESEND_ENV,
    });
    const m2 = buildCustomerEmailVerifiedEmail({
      to: "second@example.in",
      customerName: "User",
      customerCode: "AB-CUS-873542",
      loginUrl: "https://apnabazaar.in/auth/customer/login",
      env: PROD_RESEND_ENV,
    });
    assert.notEqual(m1.idempotencyKey, m2.idempotencyKey);
  });

  console.log(`\nEmail verified notification unit tests passed: ${passed}/${passed}`);
}

main().catch((err) => {
  console.error("Email verified notification tests failed:", err);
  process.exit(1);
});
