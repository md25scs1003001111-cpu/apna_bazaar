import assert from "node:assert/strict";
import {
  EmailConfigurationError,
  EmailValidationError,
  buildCustomerWelcomeEmail,
  resetEmailIdempotencyCacheForTests,
  resolveEmailAdapter,
  sendCustomerEmail,
} from "../src/lib/email/sendEmail";
import { buildServerAppUrl } from "../src/lib/customer-auth/http";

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

const PROD_BREVO_ENV = {
  NODE_ENV: "production",
  EMAIL_PROVIDER: "brevo",
  BREVO_API_KEY: "test_only_not_real_brevo_key",
  EMAIL_FROM: "Apna Bazaar <no-reply@apnabazaar.in>",
  APP_ORIGIN: "https://apnabazaar.in",
};

async function main() {
  resetEmailIdempotencyCacheForTests();

  await test("buildCustomerWelcomeEmail contains required fields, brand copy, and zero secrets/tokens", () => {
    const secretPin = "482917";
    const msg = buildCustomerWelcomeEmail({
      to: "  Priya@Example.IN ",
      customerName: "Priya Sharma",
      customerCode: "AB-CUS-873532",
      loginUrl: "https://apnabazaar.in/auth/customer/login",
      env: { NODE_ENV: "production", APP_ORIGIN: "https://apnabazaar.in" },
    });

    assert.equal(msg.category, "welcome");
    assert.equal(msg.to, "priya@example.in");
    assert.equal(msg.subject, "Welcome to Apna Bazaar! Your Customer ID is ready.");
    assert.equal(msg.idempotencyKey, "welcome:AB-CUS-873532");

    assert.match(msg.text, /Hello Priya Sharma,/);
    assert.match(msg.text, /AB-CUS-873532/);
    assert.match(msg.text, /six-digit PIN/i);
    assert.match(msg.text, /password manager/i);
    assert.match(msg.text, /https:\/\/apnabazaar\.in\/auth\/customer\/login/);
    assert.match(msg.text, /never ask you to share it/i);

    assert.match(msg.html, /#14532d/);
    assert.match(msg.html, /Login to Apna Bazaar/);
    assert.match(msg.html, /AB-CUS-873532/);
    assert.equal(msg.html.includes("<img"), false);

    assert.equal(msg.text.includes(secretPin), false);
    assert.equal(msg.html.includes(secretPin), false);
    assert.equal(msg.text.includes("token="), false);
    assert.equal(msg.html.includes("token="), false);
    assert.equal(msg.text.includes("$argon2id$"), false);
    assert.equal(msg.html.includes("$argon2id$"), false);
  });

  await test("HTML escaping, CRLF rejection, origin check, and invalid sender email rejection", () => {
    const xssMsg = buildCustomerWelcomeEmail({
      to: "user@example.in",
      customerName: `<img src=x onerror="alert(1)"><b>Ravi</b>`,
      customerCode: "AB-CUS-873533",
      loginUrl: "http://localhost:3000/auth/customer/login",
      env: { NODE_ENV: "development" },
    });
    assert.equal(xssMsg.html.includes("<img"), false);
    assert.equal(xssMsg.html.includes("<b>Ravi</b>"), false);
    assert.match(xssMsg.html, /&lt;img src=x onerror=&quot;alert\(1\)&quot;&gt;/);

    assert.throws(
      () =>
        buildCustomerWelcomeEmail({
          to: "user@example.in",
          customerName: "Ravi\r\nBcc: evil@example.com",
          customerCode: "AB-CUS-873534",
          loginUrl: "http://localhost:3000/auth/customer/login",
          env: { NODE_ENV: "development" },
        }),
      EmailValidationError
    );

    assert.throws(
      () =>
        buildCustomerWelcomeEmail({
          to: "user@example.in",
          customerName: "Ravi",
          customerCode: "AB-CUS-873535",
          loginUrl: "https://evil.example/auth/customer/login",
          env: { NODE_ENV: "production", APP_ORIGIN: "https://apnabazaar.in" },
        }),
      EmailValidationError
    );

    // Invalid sender email rejected for both Resend and Brevo
    assert.throws(
      () => resolveEmailAdapter({ ...PROD_RESEND_ENV, EMAIL_FROM: "Apna Bazaar <not-an-email>" }),
      EmailConfigurationError
    );
    assert.throws(
      () => resolveEmailAdapter({ ...PROD_BREVO_ENV, EMAIL_FROM: "bad-sender" }),
      EmailConfigurationError
    );
    assert.throws(
      () => resolveEmailAdapter({ ...PROD_BREVO_ENV, EMAIL_FROM: "Apna <a@b.in>\r\nX: 1" }),
      EmailConfigurationError
    );
  });

  await test("sendCustomerEmail suppresses duplicate welcome previews via in-process idempotencyKey", async () => {
    resetEmailIdempotencyCacheForTests();
    const msg = buildCustomerWelcomeEmail({
      to: "dedupe@example.in",
      customerName: "Dedupe User",
      customerCode: "AB-CUS-873536",
      loginUrl: "http://localhost:3000/auth/customer/login",
      env: { NODE_ENV: "development" },
    });

    let loggedCount = 0;
    const origInfo = console.info;
    console.info = () => {
      loggedCount++;
    };
    try {
      const first = await sendCustomerEmail(msg, {
        NODE_ENV: "development",
        EMAIL_PROVIDER: "console",
      });
      const second = await sendCustomerEmail(msg, {
        NODE_ENV: "development",
        EMAIL_PROVIDER: "console",
      });
      assert.equal(first.sent, false);
      assert.equal(first.previewOnly, true);
      assert.equal(second.duplicateSuppressed, true);
      assert.equal(loggedCount, 1);
    } finally {
      console.info = origInfo;
    }
  });

  await test("production fail-closed behavior for unconfigured console, resend, brevo, and smtp", () => {
    assert.throws(
      () => resolveEmailAdapter({ NODE_ENV: "production", EMAIL_PROVIDER: "console" }),
      EmailConfigurationError
    );
    assert.throws(
      () => resolveEmailAdapter({ NODE_ENV: "production", EMAIL_PROVIDER: "resend" }),
      EmailConfigurationError
    );
    assert.throws(
      () =>
        resolveEmailAdapter({
          NODE_ENV: "production",
          EMAIL_PROVIDER: "resend",
          RESEND_API_KEY: "test_key",
        }),
      EmailConfigurationError
    );
    assert.throws(
      () => resolveEmailAdapter({ NODE_ENV: "production", EMAIL_PROVIDER: "brevo" }),
      EmailConfigurationError
    );
    assert.throws(
      () => resolveEmailAdapter({ NODE_ENV: "production", EMAIL_PROVIDER: "smtp" }),
      EmailConfigurationError
    );
  });

  await test("Resend adapter validates id, handles 5xx and network failures safely, and caches success", async () => {
    resetEmailIdempotencyCacheForTests();
    const origFetch = globalThis.fetch;
    let calls = 0;
    let capturedKey = "";

    const msg = buildCustomerWelcomeEmail({
      to: "inbox@example.in",
      customerName: "Inbox User",
      customerCode: "AB-CUS-873537",
      loginUrl: "https://apnabazaar.in/auth/customer/login",
      env: PROD_RESEND_ENV,
    });

    try {
      globalThis.fetch = (async (_url: RequestInfo | URL, init?: RequestInit) => {
        calls++;
        capturedKey = ((init?.headers ?? {}) as Record<string, string>)["Idempotency-Key"] ?? "";
        if (calls === 1) throw new TypeError("fetch failed");
        if (calls === 2) return new Response("upstream error", { status: 502 });
        if (calls === 3) return new Response(JSON.stringify({}), { status: 200 });
        if (calls === 4) return new Response("not-json", { status: 200 });
        if (calls === 5) return new Response(JSON.stringify({ id: "   " }), { status: 200 });
        return new Response(JSON.stringify({ id: "msg_resend_1" }), { status: 200 });
      }) as typeof fetch;

      assert.equal((await sendCustomerEmail(msg, PROD_RESEND_ENV)).sent, false); // network error
      assert.equal((await sendCustomerEmail(msg, PROD_RESEND_ENV)).sent, false); // 502
      assert.equal((await sendCustomerEmail(msg, PROD_RESEND_ENV)).sent, false); // missing id
      assert.equal((await sendCustomerEmail(msg, PROD_RESEND_ENV)).sent, false); // non-JSON 200
      assert.equal((await sendCustomerEmail(msg, PROD_RESEND_ENV)).sent, false); // blank id

      const okRes = await sendCustomerEmail(msg, PROD_RESEND_ENV);
      assert.equal(okRes.sent, true);
      assert.equal(okRes.provider, "resend");
      assert.equal(capturedKey, "welcome:AB-CUS-873537");

      const dupRes = await sendCustomerEmail(msg, PROD_RESEND_ENV);
      assert.equal(dupRes.duplicateSuppressed, true);
      assert.equal(calls, 6);
    } finally {
      globalThis.fetch = origFetch;
      resetEmailIdempotencyCacheForTests();
    }
  });

  await test("Brevo adapter validates messageId, handles 500 and network failures safely", async () => {
    resetEmailIdempotencyCacheForTests();
    const origFetch = globalThis.fetch;
    let calls = 0;

    const msg = buildCustomerWelcomeEmail({
      to: "brevo@example.in",
      customerName: "Brevo User",
      customerCode: "AB-CUS-873538",
      loginUrl: "https://apnabazaar.in/auth/customer/login",
      env: PROD_BREVO_ENV,
    });

    try {
      globalThis.fetch = (async () => {
        calls++;
        if (calls === 1) throw new TypeError("network down");
        if (calls === 2) return new Response("server error", { status: 500 });
        if (calls === 3) return new Response(JSON.stringify({}), { status: 201 });
        if (calls === 4) return new Response("<html>ok</html>", { status: 200 });
        if (calls === 5) return new Response(JSON.stringify({ messageId: "" }), { status: 200 });
        return new Response(JSON.stringify({ messageId: "<brevo-msg-1@example.in>" }), {
          status: 201,
        });
      }) as typeof fetch;

      assert.equal((await sendCustomerEmail(msg, PROD_BREVO_ENV)).sent, false); // network failure
      assert.equal((await sendCustomerEmail(msg, PROD_BREVO_ENV)).sent, false); // 500
      assert.equal((await sendCustomerEmail(msg, PROD_BREVO_ENV)).sent, false); // missing messageId
      assert.equal((await sendCustomerEmail(msg, PROD_BREVO_ENV)).sent, false); // malformed 200 body
      assert.equal((await sendCustomerEmail(msg, PROD_BREVO_ENV)).sent, false); // blank messageId

      const okRes = await sendCustomerEmail(msg, PROD_BREVO_ENV);
      assert.equal(okRes.sent, true);
      assert.equal(okRes.provider, "brevo");
      assert.equal(okRes.previewOnly, false);
    } finally {
      globalThis.fetch = origFetch;
      resetEmailIdempotencyCacheForTests();
    }
  });

  await test("Missing/invalid APP_ORIGIN inside protected builder path fails safely without throwing", async () => {
    const runProtected = async (builder: () => Promise<unknown> | unknown) => {
      try {
        await builder();
        return { sent: true, provider: "ok" };
      } catch {
        return { sent: false, previewOnly: false, provider: "unavailable" };
      }
    };

    const missingOriginRes = await runProtected(() => {
      const url = buildServerAppUrl("/auth/customer/login", undefined, { NODE_ENV: "production" });
      return buildCustomerWelcomeEmail({
        to: "safe@example.in",
        customerName: "Safe User",
        customerCode: "AB-CUS-873539",
        loginUrl: url,
        env: { NODE_ENV: "production" },
      });
    });
    assert.equal(missingOriginRes.sent, false);
    assert.equal(missingOriginRes.provider, "unavailable");

    const badOriginRes = await runProtected(() => {
      const url = buildServerAppUrl("/auth/customer/login", undefined, {
        NODE_ENV: "production",
        APP_ORIGIN: "not-a-valid-url",
      });
      return buildCustomerWelcomeEmail({
        to: "safe@example.in",
        customerName: "Safe User",
        customerCode: "AB-CUS-873540",
        loginUrl: url,
        env: { NODE_ENV: "production", APP_ORIGIN: "not-a-valid-url" },
      });
    });
    assert.equal(badOriginRes.sent, false);
    assert.equal(badOriginRes.provider, "unavailable");
  });

  console.log(`\nWelcome email unit tests passed: ${passed}/${passed}`);
}

main().catch((err) => {
  console.error("Welcome email tests failed:", err);
  process.exit(1);
});
