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

const EXACT_CONSTRAINT_MAP = new Map<string, Exclude<UniqueConflictKind, "unknown">>([
  ["idx_users_email_lower_unique", "email"],
  ["users_email_key", "email"],
  ["idx_customer_credentials_recovery_email_lower_unique", "email"],
  ["idx_users_phone_last10_unique", "phone"],
  ["users_phone_key", "phone"],
  ["customer_profiles_customer_code_key", "customer_code"],
]);

const EXACT_TARGET_FIELD_MAP = new Map<string, Exclude<UniqueConflictKind, "unknown">>([
  ["email", "email"],
  ["recovery_email", "email"],
  ["recoveryemail", "email"],
  ["phone", "phone"],
  ["customer_code", "customer_code"],
  ["customercode", "customer_code"],
]);

function matchExactConstraintName(value: string): Exclude<UniqueConflictKind, "unknown"> | null {
  const normalized = value.trim().toLowerCase().replace(/^"+|"+$/g, "");
  return EXACT_CONSTRAINT_MAP.get(normalized) ?? null;
}

function classifyTargets(target: unknown): Exclude<UniqueConflictKind, "unknown"> | null {
  const items = Array.isArray(target)
    ? target.map(String)
    : typeof target === "string"
      ? [target]
      : [];

  if (items.length === 0) return null;

  // Check exact constraint names first (Prisma sometimes puts index name in meta.target)
  for (const item of items) {
    const exact = matchExactConstraintName(item);
    if (exact) return exact;
  }

  // Then check exact field names
  const matchedKinds = new Set<Exclude<UniqueConflictKind, "unknown">>();
  for (const item of items) {
    const normalized = item.trim().toLowerCase().replace(/^"+|"+$/g, "");
    const fieldKind = EXACT_TARGET_FIELD_MAP.get(normalized);
    if (fieldKind) matchedKinds.add(fieldKind);
  }
  return matchedKinds.size === 1 ? [...matchedKinds][0] : null;
}

function classifyMessageFallback(message: string): UniqueConflictKind {
  const lower = message.toLowerCase();

  // First check exact PostgreSQL constraint/index names mentioned verbatim
  const exactHits = new Set<Exclude<UniqueConflictKind, "unknown">>();
  for (const [name, kind] of EXACT_CONSTRAINT_MAP.entries()) {
    if (lower.includes(name)) {
      exactHits.add(kind);
    }
  }
  if (exactHits.size === 1) {
    return [...exactHits][0];
  }

  // Final fallback: generic field-name tokens — return "unknown" if ambiguous
  const genericHits = new Set<Exclude<UniqueConflictKind, "unknown">>();
  if (/\bcustomer_code\b/.test(lower)) genericHits.add("customer_code");
  if (/\bphone\b/.test(lower)) genericHits.add("phone");
  if (/\brecovery_email\b|\bemail\b/.test(lower)) genericHits.add("email");

  return genericHits.size === 1 ? [...genericHits][0] : "unknown";
}

/**
 * Maps Prisma P2002 / PostgreSQL 23505 unique violations to exact business conflicts.
 * Precedence:
 *   1. Exact PostgreSQL constraint/index name (`constraint` / `meta.constraint`).
 *   2. Exact Prisma `meta.target` constraint or field name.
 *   3. Message fallback (exact constraint names first, then unambiguous field regex).
 * Never auto-merge conflicting accounts.
 */
export function classifyUniqueConstraintConflict(error: unknown): UniqueConflictKind | null {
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

  // 1. Exact constraint/index names from PostgreSQL or Prisma metadata
  const constraintCandidates = [err.constraint, err.meta?.constraint];
  for (const candidate of constraintCandidates) {
    if (typeof candidate === "string") {
      const hit = matchExactConstraintName(candidate);
      if (hit) return hit;
    }
  }

  // 2. Prisma meta.target
  const targetHit = classifyTargets(err.meta?.target);
  if (targetHit) return targetHit;

  // 3. Final fallback: error message text (exact names before generic tokens)
  const fallbackMessages = [err.meta?.message, err.message]
    .filter((m): m is string => typeof m === "string" && m.trim().length > 0)
    .join(" ");

  if (!fallbackMessages) return "unknown";
  return classifyMessageFallback(fallbackMessages);
}

export function isSafeToRetryCustomerCodeAllocation(error: unknown): boolean {
  return classifyUniqueConstraintConflict(error) === "customer_code";
}
