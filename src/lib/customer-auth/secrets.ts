import crypto from "node:crypto";

/**
 * Server-only secret validation & privacy-safe IP hashing helpers.
 * NEVER import this file into Client Components ("use client").
 */

const MIN_SECRET_BYTES = 32;
const PLACEHOLDER_RE = /^<.*>$/;
const BASE64URL_RE = /^[A-Za-z0-9+/_-]+={0,2}$/;

let warnedPinPepperDevFallback = false;
let warnedIpHashDevFallback = false;
let devEphemeralPinPepper: string | null = null;
let devEphemeralIpHashSecret: string | null = null;

export type EnvLike = Readonly<Record<string, string | undefined>>;

export class MissingSecretError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "MissingSecretError";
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

function parsePepperVersion(raw: string | undefined): number {
  if (!raw?.trim()) return 1;
  const parsed = Number.parseInt(raw.trim(), 10);
  if (!Number.isInteger(parsed) || parsed < 1) {
    throw new MissingSecretError("PIN_PEPPER_VERSION must be a positive integer.");
  }
  return parsed;
}

export interface ResolvedPinPepper {
  pepper: string;
  version: number;
  previousPepper?: string;
  isDevFallback: boolean;
}

/**
 * Resolves PIN_PEPPER with strict fail-closed validation in deployed environments.
 * Local non-deployed dev emits a one-time warning and uses an ephemeral random
 * secret if PIN_PEPPER is not yet set in .env.local.
 */
export function resolvePinPepper(env: EnvLike = process.env): ResolvedPinPepper {
  const version = parsePepperVersion(env.PIN_PEPPER_VERSION);
  const rawPrevious = env.PIN_PEPPER_PREVIOUS?.trim();
  const previousPepper = rawPrevious
    ? validateHighEntropySecret("PIN_PEPPER_PREVIOUS", rawPrevious)
    : undefined;

  if (env.PIN_PEPPER?.trim() || isDeployedEnvironment(env)) {
    const pepper = validateHighEntropySecret("PIN_PEPPER", env.PIN_PEPPER);
    return { pepper, version, previousPepper, isDevFallback: false };
  }

  if (!devEphemeralPinPepper) {
    devEphemeralPinPepper = crypto.randomBytes(32).toString("base64url");
  }
  if (!warnedPinPepperDevFallback) {
    warnedPinPepperDevFallback = true;
    console.warn(
      "[customer-auth] WARNING: PIN_PEPPER is unset in local dev; using an ephemeral in-memory secret. Set PIN_PEPPER in .env.local for persistent PIN hashes."
    );
  }
  return {
    pepper: devEphemeralPinPepper,
    version,
    previousPepper,
    isDevFallback: true,
  };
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

/**
 * Privacy-safe one-way HMAC-SHA256 digest of a client IP address.
 * Never store raw IP addresses in customer_auth_attempts or customer_sessions.
 */
export function hashIpAddress(rawIp: string, secretOverride?: string): string {
  const normalizedIp = rawIp.trim().toLowerCase() || "unknown";
  const secret = secretOverride ?? getIpHashSecret();
  return crypto
    .createHmac("sha256", secret)
    .update(normalizedIp, "utf8")
    .digest("hex");
}

/**
 * Fail-closed startup assertion for deployed environments.
 */
export function assertCustomerAuthSecretsConfigured(env: EnvLike = process.env): void {
  if (!isDeployedEnvironment(env)) return;
  resolvePinPepper(env);
  resolveIpHashSecret(env);
}
