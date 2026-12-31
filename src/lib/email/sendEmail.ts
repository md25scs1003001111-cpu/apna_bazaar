import { isDeployedEnvironment, type EnvLike } from "@/lib/customer-auth/secrets";
import { normalizeCustomerEmailStrict } from "@/lib/customer-auth/normalization";

/**
 * Server-only EmailAdapter for Apna Bazaar Customer ID + PIN verification
 * and recovery emails.
 *
 * IMPORTANT:
 * - Console previews do NOT prove inbox delivery, SPF/DKIM/DMARC alignment,
 *   spam score, or mobile email link compatibility.
 * - `EMAIL_PROVIDER=console` FAILS CLOSED in deployed/production environments.
 * - Verification and recovery URLs MUST match the server-configured origin
 *   (`APP_ORIGIN` or `NEXT_PUBLIC_APP_URL`), never browser-supplied origins.
 */

export type EmailProviderMode = "console" | "resend" | "brevo" | "smtp";

export interface EmailMessage {
  to: string;
  subject: string;
  text: string;
  html: string;
  category: "email_verify" | "pin_reset" | "security_alert";
}

export interface EmailSendResult {
  provider: EmailProviderMode;
  sent: boolean;
  previewOnly: boolean;
  notice?: string;
}

export interface EmailAdapter {
  readonly provider: EmailProviderMode;
  send(message: EmailMessage): Promise<EmailSendResult>;
}

export class EmailConfigurationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "EmailConfigurationError";
  }
}

export class EmailValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "EmailValidationError";
  }
}

const CRLF_OR_NULL_RE = /[\r\n\0]/;
const LOCAL_DEV_HOSTS = new Set(["localhost", "127.0.0.1", "::1"]);

function rejectHeaderInjection(field: string, value: string): string {
  if (CRLF_OR_NULL_RE.test(value)) {
    throw new EmailValidationError(
      `Invalid control characters detected in email ${field}.`
    );
  }
  const trimmed = value.trim();
  if (!trimmed) {
    throw new EmailValidationError(`Email ${field} cannot be empty.`);
  }
  return trimmed;
}

function validateRecipientEmail(raw: string): string {
  if (CRLF_OR_NULL_RE.test(raw)) {
    throw new EmailValidationError(
      "Invalid control characters detected in email recipient."
    );
  }
  const normalized = normalizeCustomerEmailStrict(raw);
  if (!normalized) {
    throw new EmailValidationError("Invalid recipient email address.");
  }
  return normalized;
}

function resolveConfiguredAppOrigin(env: EnvLike = process.env): string {
  const raw = env.APP_ORIGIN?.trim() || env.NEXT_PUBLIC_APP_URL?.trim();
  const deployed = isDeployedEnvironment(env);

  if (!raw) {
    if (deployed) {
      throw new EmailConfigurationError(
        "APP_ORIGIN (or NEXT_PUBLIC_APP_URL) must be configured in deployed environments before building email links."
      );
    }
    return "http://localhost:3000";
  }

  if (CRLF_OR_NULL_RE.test(raw)) {
    throw new EmailConfigurationError("Configured APP_ORIGIN contains invalid control characters.");
  }

  let parsed: URL;
  try {
    parsed = new URL(raw);
  } catch {
    throw new EmailConfigurationError("Configured APP_ORIGIN is not a valid URL.");
  }

  if (parsed.username || parsed.password) {
    throw new EmailConfigurationError("Configured APP_ORIGIN must not include credentials.");
  }

  if (deployed && parsed.protocol !== "https:") {
    throw new EmailConfigurationError("APP_ORIGIN must use HTTPS in deployed environments.");
  }

  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    throw new EmailConfigurationError("APP_ORIGIN must use http or https protocol.");
  }

  return parsed.origin;
}

/**
 * Validates that a verification/recovery URL matches the server-configured app origin,
 * contains no CRLF/credentials, and uses HTTPS in deployed environments.
 * Never pass browser-supplied URLs or request Host headers.
 */
export function validateServerEmailUrl(
  rawUrl: string,
  options?: { expectedOrigin?: string; env?: EnvLike }
): string {
  if (CRLF_OR_NULL_RE.test(rawUrl)) {
    throw new EmailValidationError("Email URL contains invalid control characters.");
  }
  const env = options?.env ?? process.env;
  const deployed = isDeployedEnvironment(env);
  const expectedOrigin = options?.expectedOrigin
    ? new URL(options.expectedOrigin).origin
    : resolveConfiguredAppOrigin(env);

  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new EmailValidationError("Email URL is malformed.");
  }

  if (parsed.username || parsed.password) {
    throw new EmailValidationError("Email URL must not embed credentials.");
  }

  if (deployed && parsed.protocol !== "https:") {
    throw new EmailValidationError("Email URL must use HTTPS in deployed environments.");
  }

  if (
    !deployed &&
    parsed.protocol === "http:" &&
    !LOCAL_DEV_HOSTS.has(parsed.hostname) &&
    parsed.origin !== expectedOrigin
  ) {
    throw new EmailValidationError("Email URL host is not allowed.");
  }

  if (parsed.origin !== expectedOrigin) {
    throw new EmailValidationError(
      "Email URL origin does not match the server-configured application origin."
    );
  }

  return parsed.toString();
}

export function getEmailProviderMode(env: EnvLike = process.env): EmailProviderMode {
  const raw = env.EMAIL_PROVIDER?.trim().toLowerCase();
  const deployed = isDeployedEnvironment(env);

  if (!raw) {
    if (deployed) {
      throw new EmailConfigurationError(
        "EMAIL_PROVIDER must be explicitly configured in deployed environments. Console preview mode is disallowed."
      );
    }
    return "console";
  }

  if (raw === "console") {
    if (deployed) {
      throw new EmailConfigurationError(
        "EMAIL_PROVIDER=console is strictly forbidden in production/preview deployments. Configure a verified transactional email provider (resend, brevo, or smtp)."
      );
    }
    return "console";
  }

  if (raw === "resend" || raw === "brevo" || raw === "smtp") {
    return raw;
  }

  throw new EmailConfigurationError(`Unsupported EMAIL_PROVIDER: ${raw}`);
}

function createConsoleDevAdapter(): EmailAdapter {
  return {
    provider: "console",
    async send(message: EmailMessage): Promise<EmailSendResult> {
      // Strictly local development terminal preview — NEVER returned in HTTP JSON.
      console.info(
        [
          "==================================================================",
          "[DEV EMAIL PREVIEW — NOT SENT]",
          `Category: ${message.category}`,
          `To:       ${message.to}`,
          `Subject:  ${message.subject}`,
          "------------------------------------------------------------------",
          message.text,
          "==================================================================",
        ].join("\n")
      );
      return {
        provider: "console",
        sent: false,
        previewOnly: true,
        notice:
          "Development console preview only — no real email was sent.",
      };
    },
  };
}

export function resolveEmailAdapter(env: EnvLike = process.env): EmailAdapter {
  const mode = getEmailProviderMode(env);

  if (mode === "console") {
    return createConsoleDevAdapter();
  }

  // Real provider integrations are intentionally fail-closed until verified
  // domain + API credentials are configured in a later launch gate.
  throw new EmailConfigurationError(
    `Email provider "${mode}" is selected but not yet wired with verified credentials and sending domain.`
  );
}

export async function sendCustomerEmail(
  message: EmailMessage,
  env: EnvLike = process.env
): Promise<EmailSendResult> {
  const sanitizedMessage: EmailMessage = {
    ...message,
    to: validateRecipientEmail(message.to),
    subject: rejectHeaderInjection("subject", message.subject),
  };
  const adapter = resolveEmailAdapter(env);
  return adapter.send(sanitizedMessage);
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function buildCustomerVerificationEmail(params: {
  to: string;
  customerCode: string;
  verifyUrl: string;
  env?: EnvLike;
}): EmailMessage {
  const safeTo = validateRecipientEmail(params.to);
  const safeSubject = rejectHeaderInjection(
    "subject",
    `Verify your recovery email — Apna Bazaar (${params.customerCode})`
  );
  const validatedUrl = validateServerEmailUrl(params.verifyUrl, { env: params.env });
  const safeCode = escapeHtml(params.customerCode);
  const safeUrl = escapeHtml(validatedUrl);
  return {
    to: safeTo,
    category: "email_verify",
    subject: safeSubject,
    text: [
      `Namaste!`,
      ``,
      `Your Apna Bazaar Customer ID is: ${params.customerCode}`,
      ``,
      `Verify this email address to enable Forgot PIN recovery (valid for 24 hours):`,
      validatedUrl,
      ``,
      `If you did not create this account, you can safely ignore this email.`,
    ].join("\n"),
    html: `<p>Namaste!</p><p>Your Apna Bazaar Customer ID is <strong>${safeCode}</strong>.</p><p>Verify this email address to enable Forgot PIN recovery (valid for 24 hours):</p><p><a href="${safeUrl}">Verify Recovery Email</a></p><p>If you did not create this account, you can safely ignore this email.</p>`,
  };
}

export function buildCustomerPinResetEmail(params: {
  to: string;
  customerCode: string;
  resetUrl: string;
  env?: EnvLike;
}): EmailMessage {
  const safeTo = validateRecipientEmail(params.to);
  const safeSubject = rejectHeaderInjection(
    "subject",
    `Reset your Apna Bazaar PIN (${params.customerCode})`
  );
  const validatedUrl = validateServerEmailUrl(params.resetUrl, { env: params.env });
  const safeCode = escapeHtml(params.customerCode);
  const safeUrl = escapeHtml(validatedUrl);
  return {
    to: safeTo,
    category: "pin_reset",
    subject: safeSubject,
    text: [
      `Namaste!`,
      ``,
      `A PIN reset was requested for Customer ID: ${params.customerCode}`,
      ``,
      `Create a new 6-digit PIN using this single-use link (valid for 15 minutes):`,
      validatedUrl,
      ``,
      `If you did not request this reset, ignore this email — your existing PIN stays active.`,
    ].join("\n"),
    html: `<p>Namaste!</p><p>A PIN reset was requested for Customer ID <strong>${safeCode}</strong>.</p><p>Create a new 6-digit PIN using this single-use link (valid for 15 minutes):</p><p><a href="${safeUrl}">Reset My PIN</a></p><p>If you did not request this reset, ignore this email — your existing PIN stays active.</p>`,
  };
}
