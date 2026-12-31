import {
  isValidEmail,
  normalizeEmail,
  normalizeIndianPhoneE164,
} from "@/lib/auth/validation";

/**
 * Canonical normalization & PostgreSQL/Prisma unique-conflict classification
 * for Customer ID + PIN authentication.
 */

const CUSTOMER_CODE_RE = /^AB-CUS-\d{6,10}$/;
const MAX_EMAIL_LENGTH = 254;

export function normalizeCustomerCode(raw: string): string {
  return raw.trim().toUpperCase();
}

export function isValidCustomerCode(raw: string): boolean {
  return CUSTOMER_CODE_RE.test(normalizeCustomerCode(raw));
}

export function formatCustomerCodeFromSequence(seq: bigint | number | string): string {
  const str = String(seq).trim();
  if (!/^\d+$/.test(str)) {
    throw new Error(`Invalid customer_code_seq value: ${str}`);
  }
  const value = BigInt(str);
  if (value <= BigInt(0)) {
    throw new Error(`customer_code_seq must be positive, got: ${str}`);
  }
  const code = `AB-CUS-${value.toString()}`;
  if (!CUSTOMER_CODE_RE.test(code)) {
    throw new Error(`Generated customer code out of supported range: ${code}`);
  }
  return code;
}

/**
 * Canonicalizes customer email (`trim().toLowerCase()`) and enforces format + length.
 */
export function normalizeCustomerEmailStrict(raw: string): string | null {
  const normalized = normalizeEmail(raw);
  if (!normalized || normalized.length > MAX_EMAIL_LENGTH) {
    return null;
  }
  if (!isValidEmail(normalized)) {
    return null;
  }
  return normalized;
}

/**
 * Returns strict Indian E.164 (`+91XXXXXXXXXX`) or null.
 */
export function normalizeCustomerMobileStrict(raw: string): string | null {
  return normalizeIndianPhoneE164(raw);
}

/**
 * Extracts the normalized 10-digit Indian mobile body used by idx_users_phone_last10_unique.
 */
export function extractIndianMobileLast10(raw: string): string | null {
  const e164 = normalizeIndianPhoneE164(raw);
  return e164 ? e164.slice(3) : null;
}

export type UniqueConflictKind = "email" | "phone" | "customer_code" | "unknown";

function extractConstraintSignal(error: unknown): { code: string; detail: string } | null {
  if (!error || typeof error !== "object") return null;
  const err = error as {
    code?: unknown;
    message?: unknown;
    constraint?: unknown;
    meta?: { target?: unknown; constraint?: unknown; message?: unknown };
  };

  const code = typeof err.code === "string" ? err.code : "";
  if (code !== "P2002" && code !== "23505") {
    return null;
  }

  const parts: string[] = [];
  if (typeof err.constraint === "string") parts.push(err.constraint);
  if (err.meta) {
    if (Array.isArray(err.meta.target)) {
      parts.push(...err.meta.target.map(String));
    } else if (typeof err.meta.target === "string") {
      parts.push(err.meta.target);
    }
    if (typeof err.meta.constraint === "string") parts.push(err.meta.constraint);
    if (typeof err.meta.message === "string") parts.push(err.meta.message);
  }
  if (typeof err.message === "string") parts.push(err.message);

  return { code, detail: parts.join(" ").toLowerCase() };
}

/**
 * Maps Prisma P2002 / PostgreSQL 23505 unique violations to exact business conflicts.
 * Never auto-merge conflicting accounts.
 */
export function classifyUniqueConstraintConflict(error: unknown): UniqueConflictKind | null {
  const signal = extractConstraintSignal(error);
  if (!signal) return null;

  const { detail } = signal;
  if (
    detail.includes("idx_users_email_lower_unique") ||
    detail.includes("users_email_key") ||
    detail.includes("idx_customer_credentials_recovery_email_lower_unique") ||
    detail.includes("recovery_email") ||
    /\bemail\b/.test(detail)
  ) {
    return "email";
  }
  if (
    detail.includes("idx_users_phone_last10_unique") ||
    detail.includes("users_phone_key") ||
    /\bphone\b/.test(detail)
  ) {
    return "phone";
  }
  if (
    detail.includes("customer_profiles_customer_code_key") ||
    detail.includes("customer_code")
  ) {
    return "customer_code";
  }
  return "unknown";
}

export function isSafeToRetryCustomerCodeAllocation(error: unknown): boolean {
  return classifyUniqueConstraintConflict(error) === "customer_code";
}
