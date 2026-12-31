import crypto from "node:crypto";

/**
 * Opaque cryptographically random session & recovery token helpers.
 * Raw tokens are NEVER stored in PostgreSQL — only SHA-256 hex digests.
 */

export const CUSTOMER_SESSION_COOKIE_NAME = "ab_customer_session";

export const SESSION_IDLE_MS = 7 * 24 * 60 * 60 * 1000; // 7-day sliding idle window
export const SESSION_ABSOLUTE_MS = 30 * 24 * 60 * 60 * 1000; // 30-day hard ceiling
export const SESSION_RENEW_INTERVAL_MS = 5 * 60 * 1000; // Throttle writes to once per 5 min

export const EMAIL_VERIFY_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours
export const PIN_RESET_TTL_MS = 15 * 60 * 1000; // 15 minutes

const OPAQUE_TOKEN_RE = /^[A-Za-z0-9_-]{43}$/;

export type ActionTokenPurpose = "email_verify" | "pin_reset";

export function generateOpaqueToken(): string {
  return crypto.randomBytes(32).toString("base64url");
}

export function isValidOpaqueTokenFormat(raw: string): boolean {
  return OPAQUE_TOKEN_RE.test(raw.trim());
}

export function hashOpaqueToken(rawToken: string): string {
  return crypto.createHash("sha256").update(rawToken.trim(), "utf8").digest("hex");
}

const HEX_EVEN_RE = /^(?:[0-9a-fA-F]{2})+$/;

/**
 * Byte-length-validated constant-time comparison for even-length hex digests.
 * Rejects empty, odd-length, non-hex, and mismatched UTF-8 byte-length inputs
 * without throwing RangeError.
 */
export function timingSafeHexEqual(a: string, b: string): boolean {
  const rawBytesA = Buffer.from(a, "utf8");
  const rawBytesB = Buffer.from(b, "utf8");
  if (rawBytesA.byteLength === 0 || rawBytesA.byteLength !== rawBytesB.byteLength) {
    return false;
  }
  if (!HEX_EVEN_RE.test(a) || !HEX_EVEN_RE.test(b)) {
    return false;
  }
  const bytesA = Buffer.from(a, "hex");
  const bytesB = Buffer.from(b, "hex");
  if (bytesA.byteLength === 0 || bytesA.byteLength !== bytesB.byteLength) {
    return false;
  }
  return crypto.timingSafeEqual(bytesA, bytesB);
}

export function computeNewSessionExpiries(now: Date = new Date()): {
  createdAt: Date;
  expiresAt: Date;
  absoluteExpiresAt: Date;
} {
  const t0 = now.getTime();
  return {
    createdAt: new Date(t0),
    expiresAt: new Date(t0 + SESSION_IDLE_MS),
    absoluteExpiresAt: new Date(t0 + SESSION_ABSOLUTE_MS),
  };
}

export interface SessionExpiryState {
  expiresAt: Date;
  absoluteExpiresAt: Date;
  lastSeenAt: Date;
  revokedAt: Date | null;
}

/**
 * Revoked or expired sessions are NEVER valid and NEVER revived.
 */
export function isSessionActive(
  session: Pick<SessionExpiryState, "expiresAt" | "absoluteExpiresAt" | "revokedAt">,
  now: Date = new Date()
): boolean {
  if (session.revokedAt !== null) return false;
  const nowMs = now.getTime();
  return nowMs < session.expiresAt.getTime() && nowMs < session.absoluteExpiresAt.getTime();
}

/**
 * Computes throttled sliding idle renewal strictly capped at absoluteExpiresAt
 * (30 days from session creation). Activity can never extend past that ceiling.
 */
export function computeSlidingSessionRenewal(
  session: SessionExpiryState,
  now: Date = new Date()
): { shouldRenew: boolean; nextExpiresAt: Date | null } {
  if (!isSessionActive(session, now)) {
    return { shouldRenew: false, nextExpiresAt: null };
  }
  const nowMs = now.getTime();
  if (nowMs - session.lastSeenAt.getTime() < SESSION_RENEW_INTERVAL_MS) {
    return { shouldRenew: false, nextExpiresAt: null };
  }
  const nextMs = Math.min(nowMs + SESSION_IDLE_MS, session.absoluteExpiresAt.getTime());
  return { shouldRenew: true, nextExpiresAt: new Date(nextMs) };
}

/**
 * Clamps the cookie Max-Age (seconds) to whichever deadline arrives first.
 */
export function computeSessionCookieMaxAgeSeconds(
  session: Pick<SessionExpiryState, "expiresAt" | "absoluteExpiresAt" | "revokedAt">,
  now: Date = new Date()
): number {
  if (!isSessionActive(session, now)) return 0;
  const effectiveEndMs = Math.min(
    session.expiresAt.getTime(),
    session.absoluteExpiresAt.getTime()
  );
  return Math.max(0, Math.floor((effectiveEndMs - now.getTime()) / 1000));
}

export function createSessionToken(now: Date = new Date()) {
  const rawToken = generateOpaqueToken();
  const tokenHash = hashOpaqueToken(rawToken);
  const { createdAt, expiresAt, absoluteExpiresAt } = computeNewSessionExpiries(now);
  return {
    rawToken,
    tokenHash,
    createdAt,
    expiresAt,
    absoluteExpiresAt,
    lastSeenAt: createdAt,
  };
}

export function createActionToken(
  purpose: ActionTokenPurpose,
  now: Date = new Date()
) {
  const rawToken = generateOpaqueToken();
  const tokenHash = hashOpaqueToken(rawToken);
  const ttlMs = purpose === "email_verify" ? EMAIL_VERIFY_TTL_MS : PIN_RESET_TTL_MS;
  return {
    purpose,
    rawToken,
    tokenHash,
    createdAt: new Date(now.getTime()),
    expiresAt: new Date(now.getTime() + ttlMs),
  };
}

export function isActionTokenUsable(
  token: { usedAt: Date | null; expiresAt: Date },
  now: Date = new Date()
): boolean {
  return token.usedAt === null && now.getTime() < token.expiresAt.getTime();
}
