import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { NextResponse } from "next/server";
import {
  buildServerAppUrl,
  clearCustomerSessionCookie,
  readCustomerSessionCookieFromRequest,
  resolveRequestIpBucket,
  setCustomerSessionCookie,
  verifySameOriginRequest,
} from "../src/lib/customer-auth/http";
import {
  CUSTOMER_SESSION_COOKIE_NAME,
  createSessionToken,
} from "../src/lib/customer-auth/tokens";

let passed = 0;
function test(name: string, fn: () => void) {
  fn();
  passed++;
  console.log(`PASS: ${name}`);
}

test("CSRF same-origin check accepts same origin and rejects cross-origin", () => {
  const same = new Request("http://localhost:3000/api/auth/customer/login", {
    method: "POST",
    headers: { origin: "http://localhost:3000" },
  });
  assert.equal(verifySameOriginRequest(same), null);

  const cross = new Request("http://localhost:3000/api/auth/customer/login", {
    method: "POST",
    headers: { origin: "https://evil.example" },
  });
  assert.equal(verifySameOriginRequest(cross)?.status, 403);

  const noOrigin = new Request("http://localhost:3000/api/auth/customer/login", {
    method: "POST",
  });
  assert.equal(verifySameOriginRequest(noOrigin), null);
});

test("session cookie setter clamps Max-Age, sets HttpOnly/SameSite, and clears cleanly", () => {
  const now = new Date("2026-12-31T10:00:00.000Z");
  const tok = createSessionToken(now);
  const res = NextResponse.json({ ok: true });
  setCustomerSessionCookie(res, tok.rawToken, { ...tok, revokedAt: null }, now);
  const setCookie = res.headers.get("set-cookie") ?? "";
  assert.match(setCookie, new RegExp(`${CUSTOMER_SESSION_COOKIE_NAME}=`));
  assert.match(setCookie, /HttpOnly/i);
  assert.match(setCookie, /SameSite=lax/i);
  assert.match(setCookie, /Max-Age=604800/i);

  const readBack = readCustomerSessionCookieFromRequest(
    new Request("http://localhost:3000/api/auth/me", {
      headers: { cookie: `${CUSTOMER_SESSION_COOKIE_NAME}=${tok.rawToken}; other=1` },
    })
  );
  assert.equal(readBack, tok.rawToken);

  clearCustomerSessionCookie(res);
  assert.match(res.headers.get("set-cookie") ?? "", /Max-Age=0/i);
});

test("resolveRequestIpBucket fails closed in production without trusted proxy IP", () => {
  const req = new Request("https://apnabazaar.in/api/auth/customer/login", {
    method: "POST",
    headers: { "x-forwarded-for": "1.2.3.4" },
  });
  const prodRes = resolveRequestIpBucket(req, {
    NODE_ENV: "production",
    TRUSTED_PROXY_MODE: "none",
    IP_HASH_SECRET: crypto.randomBytes(32).toString("base64url"),
  });
  assert.equal(prodRes.ok, false);
  if (!prodRes.ok) {
    assert.equal(prodRes.response.status, 503);
  }

  const devRes = resolveRequestIpBucket(req, {
    NODE_ENV: "development",
    TRUSTED_PROXY_MODE: "none",
  });
  assert.equal(devRes.ok, true);
  if (devRes.ok) {
    assert.equal(devRes.bucket.mode, "missing_ip_conservative");
    assert.equal(devRes.bucket.ipHash, null);
  }

  const vercelRes = resolveRequestIpBucket(
    new Request("https://apnabazaar.in/api/auth/customer/login", {
      method: "POST",
      headers: { "x-forwarded-for": "1.2.3.4, 203.0.113.99" },
    }),
    {
      NODE_ENV: "production",
      VERCEL_ENV: "production",
      IP_HASH_SECRET: crypto.randomBytes(32).toString("base64url"),
    }
  );
  assert.equal(vercelRes.ok, true);
  if (vercelRes.ok) {
    assert.equal(vercelRes.bucket.mode, "ip");
    assert.ok(vercelRes.bucket.ipHash && vercelRes.bucket.ipHash.length === 64);
  }
});

test("buildServerAppUrl builds links strictly from server-configured origin", () => {
  const url = buildServerAppUrl(
    "/auth/customer/reset-pin",
    { token: "abc123" },
    { NODE_ENV: "production", APP_ORIGIN: "https://apnabazaar.in" }
  );
  assert.equal(url, "https://apnabazaar.in/auth/customer/reset-pin?token=abc123");
  assert.throws(() =>
    buildServerAppUrl("/auth/customer/reset-pin", { token: "abc" }, { NODE_ENV: "production" })
  );
});

test("B-1 regression: verify-email page requires explicit button click and guards double-submit", () => {
  const src = fs.readFileSync(
    path.join(process.cwd(), "src/app/auth/customer/verify-email/page.tsx"),
    "utf8"
  );
  assert.equal(src.includes("useEffect("), false, "Must NOT auto-POST verification on mount");
  assert.match(src, /inFlightRef\.current/);
  assert.match(src, /Confirm &amp; Verify Email/);
  assert.match(src, /onClick=\{handleConfirmVerify\}/);
});

test("B-4 regression: resend-verification and change-pin UI controls are wired", () => {
  const securityCard = fs.readFileSync(
    path.join(process.cwd(), "src/components/customer/CustomerSecurityCard.tsx"),
    "utf8"
  );
  const registerPage = fs.readFileSync(
    path.join(process.cwd(), "src/app/auth/customer/register/page.tsx"),
    "utf8"
  );
  assert.match(securityCard, /\/api\/auth\/customer\/resend-verification/);
  assert.match(securityCard, /\/api\/auth\/customer\/change-pin/);
  assert.match(registerPage, /\/api\/auth\/customer\/resend-verification/);
});

console.log(`\nPhase 2B-2 unit tests passed: ${passed}/${passed}`);
