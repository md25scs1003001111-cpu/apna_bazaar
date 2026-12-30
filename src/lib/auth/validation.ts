/**
 * Shared authentication input validation and normalization helpers.
 * Safe for both browser and server usage.
 */

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const INDIAN_MOBILE_RE = /^[6-9]\d{9}$/;
const OTP_RE = /^\d{6}$/;
const PIN_RE = /^\d{6}$/;
const GSTIN_RE = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/i;

export function normalizeEmail(raw: string): string {
  return raw.trim().toLowerCase();
}

export function isValidEmail(raw: string): boolean {
  return EMAIL_RE.test(normalizeEmail(raw));
}

/**
 * Accepts Indian 10-digit numbers (with optional spaces/dashes/+91/91 prefix)
 * and normalizes them to E.164 (`+91XXXXXXXXXX`), or returns null if invalid.
 */
export function normalizeIndianPhoneE164(raw: string): string | null {
  const digits = raw.replace(/\D/g, "");
  const ten =
    digits.length === 12 && digits.startsWith("91")
      ? digits.slice(2)
      : digits.length === 11 && digits.startsWith("0")
        ? digits.slice(1)
        : digits;

  if (!INDIAN_MOBILE_RE.test(ten)) {
    return null;
  }
  return `+91${ten}`;
}

export function formatIndianPhoneDisplay(e164OrRaw: string): string {
  const e164 = normalizeIndianPhoneE164(e164OrRaw);
  if (!e164) return e164OrRaw.trim();
  const ten = e164.slice(3);
  return `+91 ${ten.slice(0, 5)} ${ten.slice(5)}`;
}

export function isValidOtpCode(raw: string): boolean {
  return OTP_RE.test(raw.trim());
}

export function isValidPinCode(raw: string): boolean {
  return PIN_RE.test(raw.trim());
}

export function isValidGstin(raw: string): boolean {
  return GSTIN_RE.test(raw.trim());
}

export function validatePassword(password: string): string | null {
  if (password.length < 8) {
    return "Password must be at least 8 characters long.";
  }
  if (password.length > 128) {
    return "Password must be 128 characters or fewer.";
  }
  return null;
}

export function getPasswordStrength(password: string): {
  label: "" | "Weak" | "Fair" | "Strong";
  tone: string;
} {
  if (!password) return { label: "", tone: "" };
  let score = 0;
  if (password.length >= 8) score++;
  if (/[A-Z]/.test(password)) score++;
  if (/[0-9]/.test(password)) score++;
  if (/[^A-Za-z0-9]/.test(password)) score++;
  if (score <= 1) return { label: "Weak", tone: "text-error" };
  if (score <= 2) return { label: "Fair", tone: "text-warning" };
  return { label: "Strong", tone: "text-success" };
}

/**
 * Only allow relative internal redirect targets to prevent open-redirect attacks.
 */
export function sanitizeRedirectPath(
  raw: string | null | undefined,
  fallback: string
): string {
  if (!raw) return fallback;
  const trimmed = raw.trim();
  if (!trimmed.startsWith("/") || trimmed.startsWith("//") || trimmed.includes("\\")) {
    return fallback;
  }
  return trimmed;
}

/**
 * Detects upstream network/DNS failures from Supabase Auth so API routes
 * can return HTTP 503 instead of misreporting an outage as HTTP 401.
 */
export function isUpstreamAuthNetworkError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const name = "name" in error ? String((error as { name: unknown }).name) : "";
  const message =
    "message" in error ? String((error as { message: unknown }).message) : "";
  const lower = message.toLowerCase();
  return (
    name === "AuthRetryableFetchError" ||
    lower.includes("fetch failed") ||
    lower.includes("enotfound") ||
    lower.includes("econnrefused") ||
    lower.includes("etimedout")
  );
}

/**
 * Maps Supabase Auth errors to user-friendly, non-leaking messages.
 */
export function formatAuthErrorMessage(err: unknown): string {
  const raw =
    err && typeof err === "object" && "message" in err
      ? String((err as { message: unknown }).message)
      : "";
  const lower = raw.toLowerCase();

  if (lower.includes("invalid login credentials")) {
    return "Incorrect email or password. Please check your details and try again.";
  }
  if (lower.includes("email not confirmed")) {
    return "Please verify your email address using the confirmation link sent to your inbox before signing in.";
  }
  if (lower.includes("user already registered") || lower.includes("already exists")) {
    return "An account already exists with this email or mobile number. Please sign in instead.";
  }
  if (lower.includes("rate limit") || lower.includes("over_email_send_rate_limit") || lower.includes("over_sms_send_rate_limit")) {
    return "Too many requests right now. Please wait a moment before trying again.";
  }
  if (lower.includes("token has expired") || lower.includes("otp_expired") || lower.includes("invalid otp")) {
    return "Invalid or expired verification code. Please request a new code and try again.";
  }
  if (lower.includes("phone provider") || lower.includes("unsupported phone") || lower.includes("sms")) {
    return "Phone OTP sign-in is not yet enabled in Supabase Dashboard. Configure test phone numbers to test OTP without SMS charges.";
  }
  if (lower.includes("same password")) {
    return "Your new password must be different from your current password.";
  }
  if (raw.trim()) {
    return raw.trim();
  }
  return "Authentication request failed. Please try again.";
}
