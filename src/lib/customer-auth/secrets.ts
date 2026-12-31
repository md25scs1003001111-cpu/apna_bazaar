import crypto from "node:crypto";
import net from "node:net";

/**
 * Server-only secret validation & privacy-safe IP hashing helpers.
 * NEVER import this file into Client Components ("use client").
 *
 * PEPPER ROTATION PROCEDURE (SINGLE PREVIOUS HOP ONLY):
 * - This module supports ONLY one previous pepper (`PIN_PEPPER_PREVIOUS`) alongside
 *   the active `PIN_PEPPER`. It does NOT support unlimited simultaneous rotations.
 * - Safe rotation steps:
 *     1. Generate a new >= 32-byte random secret (`openssl rand -base64 32`).
 *     2. Set `PIN_PEPPER=<new>`, `PIN_PEPPER_VERSION=<current+1>`,
 *        `PIN_PEPPER_PREVIOUS=<old>`, `PIN_PEPPER_PREVIOUS_VERSION=<current>`.
 *     3. Deploy. Logins matching `PIN_PEPPER_PREVIOUS_VERSION` lazily rehash using
 *        an atomic compare-and-swap update (`WHERE id AND pin_pepper_version AND pin_hash`).
 *     4. Do NOT start another rotation until:
 *        `SELECT COUNT(*) FROM customer_credentials WHERE pin_pepper_version < <current+1>` is 0.
 *     5. Remove `PIN_PEPPER_PREVIOUS` and `PIN_PEPPER_PREVIOUS_VERSION` once count = 0.
 */

const MIN_SECRET_BYTES = 32;
const PLACEHOLDER_RE = /^<.*>$/;
const BASE64URL_RE = /^[A-Za-z0-9+/_-]+={0,2}$/;

let warnedPinPepperDevFallback = false;
let warnedIpHashDevFallback = false;
let devEphemeralPinPepper: string | null = null;
let devEphemeralIpHashSecret: string | null = null;

export type EnvLike = Readonly<Record<string, string | undefined>>;
export type TrustedProxyMode = "vercel" | "cloudflare" | "nginx-real-ip" | "none";

export class MissingSecretError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "MissingSecretError";
  }
}

export class MissingClientIpError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "MissingClientIpError";
  }
}

export function isDeployedEnvironment(env: EnvLike = process.env): boolean {
  return (
    env.NODE_ENV === "production" ||
    env.VERCEL_ENV === "production" ||
    env.VERCEL_ENV === "preview"
  );
}

function getEffectiveByteLength(value: string): number {
  if (value.length >= 43 && BASE64URL_RE.test(value)) {
    const normalized = value.replace(/-/g, "+").replace(/_/g, "/");
    return Buffer.from(normalized, "base64").byteLength;
  }
  return Buffer.byteLength(value, "utf8");
}

function hasTrivialEntropy(value: string): boolean {
  return new Set(value).size < 6;
}

function secretsEqualConstantTime(a: string, b: string): boolean {
  const hashA = crypto.createHash("sha256").update(a, "utf8").digest();
  const hashB = crypto.createHash("sha256").update(b, "utf8").digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

export function validateHighEntropySecret(
  name: string,
  raw: string | undefined
): string {
  const trimmed = raw?.trim() ?? "";
  if (!trimmed) {
    throw new MissingSecretError(
      `Missing required server secret: ${name}. Generate at least 32 random bytes (e.g. openssl rand -base64 32).`
    );
  }
  if (PLACEHOLDER_RE.test(trimmed)) {
    throw new MissingSecretError(
      `Server secret ${name} contains a placeholder value. Replace it with a cryptographically random secret.`
    );
  }
  if (getEffectiveByteLength(trimmed) < MIN_SECRET_BYTES || hasTrivialEntropy(trimmed)) {
    throw new MissingSecretError(
      `Server secret ${name} must provide at least ${MIN_SECRET_BYTES} bytes of entropy (e.g. 43+ base64url chars from openssl rand -base64 32).`
    );
  }
  return trimmed;
}

function parsePositiveIntEnv(name: string, raw: string | undefined): number | null {
  if (!raw?.trim()) return null;
  if (!/^\d+$/.test(raw.trim())) {
    throw new MissingSecretError(`${name} must be a positive integer.`);
  }
  const parsed = Number.parseInt(raw.trim(), 10);
  if (!Number.isSafeInteger(parsed) || parsed < 1) {
    throw new MissingSecretError(`${name} must be a positive integer.`);
  }
  return parsed;
}

export interface ResolvedPinPepper {
  pepper: string;
  version: number;
  previousPepper?: string;
  previousVersion?: number;
  isDevFallback: boolean;
}

/**
 * Resolves PIN_PEPPER (and optional single-hop PIN_PEPPER_PREVIOUS) with strict
 * fail-closed validation in deployed environments.
 * Rejects duplicate current/previous pepper values and invalid version ordering.
 */
export function resolvePinPepper(env: EnvLike = process.env): ResolvedPinPepper {
  const version = parsePositiveIntEnv("PIN_PEPPER_VERSION", env.PIN_PEPPER_VERSION) ?? 1;
  const rawPrevious = env.PIN_PEPPER_PREVIOUS?.trim();
  const explicitPrevVersion = parsePositiveIntEnv(
    "PIN_PEPPER_PREVIOUS_VERSION",
    env.PIN_PEPPER_PREVIOUS_VERSION
  );

  if (!rawPrevious && explicitPrevVersion !== null) {
    throw new MissingSecretError(
      "PIN_PEPPER_PREVIOUS_VERSION is set without PIN_PEPPER_PREVIOUS."
    );
  }

  let pepper: string;
  let isDevFallback = false;
  if (env.PIN_PEPPER?.trim() || isDeployedEnvironment(env)) {
    pepper = validateHighEntropySecret("PIN_PEPPER", env.PIN_PEPPER);
  } else {
    if (!devEphemeralPinPepper) {
      devEphemeralPinPepper = crypto.randomBytes(32).toString("base64url");
    }
    if (!warnedPinPepperDevFallback) {
      warnedPinPepperDevFallback = true;
      console.warn(
        "[customer-auth] WARNING: PIN_PEPPER is unset in local dev; using an ephemeral in-memory secret. Set PIN_PEPPER in .env.local for persistent PIN hashes."
      );
    }
    pepper = devEphemeralPinPepper;
    isDevFallback = true;
  }

  let previousPepper: string | undefined;
  let previousVersion: number | undefined;
  if (rawPrevious) {
    previousPepper = validateHighEntropySecret("PIN_PEPPER_PREVIOUS", rawPrevious);
    if (secretsEqualConstantTime(pepper, previousPepper)) {
      throw new MissingSecretError(
        "PIN_PEPPER_PREVIOUS must be different from PIN_PEPPER."
      );
    }
    if (version <= 1) {
      throw new MissingSecretError(
        "PIN_PEPPER_VERSION must be >= 2 when PIN_PEPPER_PREVIOUS is configured."
      );
    }
    previousVersion = explicitPrevVersion ?? version - 1;
    if (previousVersion >= version) {
      throw new MissingSecretError(
        "PIN_PEPPER_PREVIOUS_VERSION must be strictly less than PIN_PEPPER_VERSION."
      );
    }
  }

  return { pepper, version, previousPepper, previousVersion, isDevFallback };
}

export function getPinPepper(): ResolvedPinPepper {
  return resolvePinPepper(process.env);
}

/**
 * Resolves IP_HASH_SECRET with strict fail-closed validation in deployed environments.
 */
export function resolveIpHashSecret(env: EnvLike = process.env): {
  secret: string;
  isDevFallback: boolean;
} {
  if (env.IP_HASH_SECRET?.trim() || isDeployedEnvironment(env)) {
    return {
      secret: validateHighEntropySecret("IP_HASH_SECRET", env.IP_HASH_SECRET),
      isDevFallback: false,
    };
  }

  if (!devEphemeralIpHashSecret) {
    devEphemeralIpHashSecret = crypto.randomBytes(32).toString("base64url");
  }
  if (!warnedIpHashDevFallback) {
    warnedIpHashDevFallback = true;
    console.warn(
      "[customer-auth] WARNING: IP_HASH_SECRET is unset in local dev; using an ephemeral in-memory secret."
    );
  }
  return { secret: devEphemeralIpHashSecret, isDevFallback: true };
}

export function getIpHashSecret(): string {
  return resolveIpHashSecret(process.env).secret;
}

function readHeaderValue(
  headers: Headers | Readonly<Record<string, string | string[] | undefined>>,
  name: string
): string | null {
  if (headers instanceof Headers) {
    const val = headers.get(name);
    return val ? val.trim() : null;
  }
  const lowerName = name.toLowerCase();
  for (const [k, v] of Object.entries(headers)) {
    if (k.toLowerCase() !== lowerName) continue;
    if (Array.isArray(v)) {
      return v.length > 0 ? v[v.length - 1].trim() : null;
    }
    return typeof v === "string" ? v.trim() : null;
  }
  return null;
}

function normalizeValidIp(raw: string | null): string | null {
  if (!raw) return null;
  const trimmed = raw.trim().toLowerCase();
  if (!trimmed || trimmed === "unknown") return null;
  return net.isIP(trimmed) !== 0 ? trimmed : null;
}

function getRightmostValidIp(headerVal: string | null): string | null {
  if (!headerVal) return null;
  const parts = headerVal.split(",");
  for (let i = parts.length - 1; i >= 0; i--) {
    const valid = normalizeValidIp(parts[i]);
    if (valid) return valid;
  }
  return null;
}

export function getTrustedProxyMode(env: EnvLike = process.env): TrustedProxyMode {
  const raw = env.TRUSTED_PROXY_MODE?.trim().toLowerCase();
  if (raw === "vercel" || raw === "cloudflare" || raw === "nginx-real-ip" || raw === "none") {
    return raw;
  }
  if (env.VERCEL_ENV === "production" || env.VERCEL_ENV === "preview") {
    return "vercel";
  }
  return "none";
}

/**
 * Extracts client IP strictly from the configured trusted reverse proxy header.
 * Never blindly trusts the leftmost (client-spoofable) entry of X-Forwarded-For.
 * Returns null if no trusted proxy header is configured or the value is invalid.
 */
export function extractTrustedClientIp(
  headers: Headers | Readonly<Record<string, string | string[] | undefined>>,
  options?: { trustedProxyMode?: TrustedProxyMode; env?: EnvLike }
): string | null {
  const mode = options?.trustedProxyMode ?? getTrustedProxyMode(options?.env);

  switch (mode) {
    case "vercel":
      return (
        getRightmostValidIp(readHeaderValue(headers, "x-vercel-forwarded-for")) ??
        normalizeValidIp(readHeaderValue(headers, "x-real-ip")) ??
        getRightmostValidIp(readHeaderValue(headers, "x-forwarded-for"))
      );
    case "cloudflare":
      return normalizeValidIp(readHeaderValue(headers, "cf-connecting-ip"));
    case "nginx-real-ip":
      return normalizeValidIp(readHeaderValue(headers, "x-real-ip"));
    case "none":
      return null;
  }
}

/**
 * Privacy-safe one-way HMAC-SHA256 digest of a validated IPv4/IPv6 address.
 * Never silently collapses missing or invalid IPs to a shared "unknown" identity.
 */
export function hashIpAddress(rawIp: string, secretOverride?: string): string {
  const normalizedIp = normalizeValidIp(rawIp);
  if (!normalizedIp) {
    throw new MissingClientIpError(
      "Cannot hash missing or invalid client IP address. Extract a validated IP from a trusted proxy."
    );
  }
  const secret = secretOverride ?? getIpHashSecret();
  return crypto
    .createHmac("sha256", secret)
    .update(normalizedIp, "utf8")
    .digest("hex");
}

export type ClientIpBucket =
  | { mode: "ip"; ipHash: string; isTrustedIp: true }
  | { mode: "missing_ip_conservative"; ipHash: null; isTrustedIp: false };

/**
 * Resolves a rate-limit IP bucket conservatively:
 * - Valid trusted IP -> HMAC-SHA256 hash (`mode: "ip"`).
 * - Missing/invalid IP in deployed envs -> throws MissingClientIpError (fail closed).
 * - Missing/invalid IP in local dev -> explicit conservative mode (`ipHash: null`),
 *   never silently merged into a shared "unknown" identity hash.
 */
export function resolveClientIpBucket(
  trustedIp: string | null,
  options?: { secret?: string; env?: EnvLike }
): ClientIpBucket {
  const valid = normalizeValidIp(trustedIp);
  if (valid) {
    return {
      mode: "ip",
      ipHash: hashIpAddress(valid, options?.secret),
      isTrustedIp: true,
    };
  }
  if (isDeployedEnvironment(options?.env)) {
    throw new MissingClientIpError(
      "Trusted client IP is unavailable in a deployed environment. Configure TRUSTED_PROXY_MODE or ensure proxy headers are set."
    );
  }
  return {
    mode: "missing_ip_conservative",
    ipHash: null,
    isTrustedIp: false,
  };
}

/**
 * Fail-closed startup assertion for deployed environments.
 */
export function assertCustomerAuthSecretsConfigured(env: EnvLike = process.env): void {
  if (!isDeployedEnvironment(env)) return;
  resolvePinPepper(env);
  resolveIpHashSecret(env);
}
