import assert from "node:assert/strict";
import {
  formatAuthErrorMessage,
  isUpstreamAuthNetworkError,
  isValidEmail,
  isValidGstin,
  isValidOtpCode,
  isValidPinCode,
  normalizeEmail,
  normalizeIndianPhoneE164,
  sanitizeRedirectPath,
  validatePassword,
} from "../src/lib/auth/validation";

let passed = 0;
function test(name: string, fn: () => void) {
  fn();
  passed++;
  console.log(`PASS: ${name}`);
}

test("normalizeEmail trims and lowercases", () => {
  assert.equal(normalizeEmail("  User@Example.IN "), "user@example.in");
});

test("isValidEmail validates basic email format", () => {
  assert.equal(isValidEmail("priya@example.in"), true);
  assert.equal(isValidEmail("bad-email"), false);
  assert.equal(isValidEmail("a@b"), false);
});

test("normalizeIndianPhoneE164 normalizes valid Indian mobiles", () => {
  assert.equal(normalizeIndianPhoneE164("9845011223"), "+919845011223");
  assert.equal(normalizeIndianPhoneE164("+91 98450 11223"), "+919845011223");
  assert.equal(normalizeIndianPhoneE164("919845011223"), "+919845011223");
  assert.equal(normalizeIndianPhoneE164("09845011223"), "+919845011223");
});

test("normalizeIndianPhoneE164 rejects invalid mobiles", () => {
  assert.equal(normalizeIndianPhoneE164("5123456789"), null);
  assert.equal(normalizeIndianPhoneE164("98450"), null);
  assert.equal(normalizeIndianPhoneE164("abcdefghij"), null);
});

test("OTP, PIN, and GSTIN validators work", () => {
  assert.equal(isValidOtpCode("123456"), true);
  assert.equal(isValidOtpCode("12345"), false);
  assert.equal(isValidOtpCode("12ab56"), false);
  assert.equal(isValidPinCode("560038"), true);
  assert.equal(isValidPinCode("56003"), false);
  assert.equal(isValidGstin("29ABCDE1234F1Z5"), true);
  assert.equal(isValidGstin("INVALID"), false);
});

test("validatePassword enforces min 8 chars", () => {
  assert.equal(validatePassword("short"), "Password must be at least 8 characters long.");
  assert.equal(validatePassword("StrongPass@2026"), null);
});

test("sanitizeRedirectPath blocks open redirects", () => {
  assert.equal(sanitizeRedirectPath("/admin", "/home"), "/admin");
  assert.equal(sanitizeRedirectPath("/orders/AB-1046", "/home"), "/orders/AB-1046");
  assert.equal(sanitizeRedirectPath("//evil.com", "/home"), "/home");
  assert.equal(sanitizeRedirectPath("https://evil.com", "/home"), "/home");
  assert.equal(sanitizeRedirectPath("/\\evil.com", "/home"), "/home");
  assert.equal(sanitizeRedirectPath(null, "/home"), "/home");
});

test("formatAuthErrorMessage maps Supabase errors safely", () => {
  assert.match(
    formatAuthErrorMessage({ message: "Invalid login credentials" }),
    /incorrect email or password/i
  );
  assert.match(
    formatAuthErrorMessage({ message: "Email not confirmed" }),
    /verify your email/i
  );
  assert.match(
    formatAuthErrorMessage({ message: "over_email_send_rate_limit" }),
    /too many requests/i
  );
  assert.match(
    formatAuthErrorMessage({ message: "Unsupported phone provider" }),
    /phone otp sign-in is not yet enabled/i
  );
  assert.match(
    formatAuthErrorMessage({ message: "Token has expired or is invalid" }),
    /invalid or expired verification code/i
  );
});

test("isUpstreamAuthNetworkError distinguishes outages from invalid sessions", () => {
  assert.equal(
    isUpstreamAuthNetworkError({ name: "AuthRetryableFetchError", message: "fetch failed" }),
    true
  );
  assert.equal(
    isUpstreamAuthNetworkError({ name: "TypeError", message: "getaddrinfo ENOTFOUND example.supabase.co" }),
    true
  );
  assert.equal(
    isUpstreamAuthNetworkError({ name: "AuthApiError", message: "Invalid JWT" }),
    false
  );
  assert.equal(
    isUpstreamAuthNetworkError({ name: "AuthSessionMissingError", message: "Auth session missing!" }),
    false
  );
});

console.log(`\nUnit tests passed: ${passed}/${passed}`);
