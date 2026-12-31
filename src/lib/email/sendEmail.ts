import crypto from "node:crypto";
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
  category: "welcome" | "email_verify" | "email_verified" | "pin_reset" | "security_alert";
  idempotencyKey?: string;
}

export interface EmailSendResult {
  provider: EmailProviderMode | "unavailable";
  sent: boolean;
  previewOnly: boolean;
  duplicateSuppressed?: boolean;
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

// IDEMPOTENCY LIMITATIONS (HONEST SEMANTICS — NOT EXACTLY-ONCE):
// - `dispatchedIdempotencyKeys` is an in-process bounded Map only.
//   It resets on server restarts and is NOT shared across serverless instances.
// - Resend receives `Idempotency-Key` for provider-side deduplication within
//   Resend's retention window.
// - Brevo's `/v3/smtp/email` API has no equivalent idempotency header in this
//   implementation; delivery semantics across restarts/instances are
//   AT-LEAST-ONCE (not exactly-once).
const MAX_IDEMPOTENCY_CACHE = 500;
const dispatchedIdempotencyKeys = new Map<string, EmailSendResult>();

function recordIdempotentDispatch(key: string, result: EmailSendResult): void {
  if (dispatchedIdempotencyKeys.size >= MAX_IDEMPOTENCY_CACHE) {
    const oldest = dispatchedIdempotencyKeys.keys().next().value;
    if (oldest) dispatchedIdempotencyKeys.delete(oldest);
  }
  dispatchedIdempotencyKeys.set(key, result);
}

/**
 * Clears the in-process idempotency cache (intended strictly for unit tests).
 */
export function resetEmailIdempotencyCacheForTests(): void {
  dispatchedIdempotencyKeys.clear();
}

interface ParsedEmailSender {
  raw: string;
  name: string;
  email: string;
}

function getValidatedEmailFrom(env: EnvLike): ParsedEmailSender {
  const from = env.EMAIL_FROM?.trim();
  if (!from || CRLF_OR_NULL_RE.test(from)) {
    throw new EmailConfigurationError(
      "EMAIL_FROM must be configured with a verified sender address (e.g. \"Apna Bazaar <no-reply@yourdomain.com>\")."
    );
  }
  const match = from.match(/^(.+?)\s*<([^>]+)>$/);
  const name = match ? match[1].trim().replace(/^"|"$/g, "") || "Apna Bazaar" : "Apna Bazaar";
  const rawEmail = match ? match[2].trim() : from;
  const normalizedEmail = normalizeCustomerEmailStrict(rawEmail);
  if (!normalizedEmail) {
    throw new EmailConfigurationError(
      "EMAIL_FROM must contain a valid sender email address."
    );
  }
  return {
    raw: match ? `${name} <${normalizedEmail}>` : normalizedEmail,
    name,
    email: normalizedEmail,
  };
}

function extractNonEmptyStringField(
  payload: unknown,
  field: "id" | "messageId"
): string | null {
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    return null;
  }
  const val = (payload as Record<string, unknown>)[field];
  if (typeof val !== "string" || val.trim().length === 0) {
    return null;
  }
  return val.trim();
}

function createResendAdapter(env: EnvLike): EmailAdapter {
  const apiKey = env.RESEND_API_KEY?.trim();
  if (!apiKey || apiKey.startsWith("<")) {
    throw new EmailConfigurationError(
      "EMAIL_PROVIDER=resend requires a valid RESEND_API_KEY."
    );
  }
  const sender = getValidatedEmailFrom(env);

  return {
    provider: "resend",
    async send(message: EmailMessage): Promise<EmailSendResult> {
      const headers: Record<string, string> = {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      };
      if (message.idempotencyKey) {
        headers["Idempotency-Key"] = message.idempotencyKey.slice(0, 256);
      }

      let res: Response;
      try {
        res = await fetch("https://api.resend.com/emails", {
          method: "POST",
          headers,
          body: JSON.stringify({
            from: sender.raw,
            to: [message.to],
            subject: message.subject,
            html: message.html,
            text: message.text,
          }),
          signal: AbortSignal.timeout(10_000),
        });
      } catch (err) {
        const isTimeout = err instanceof Error && err.name === "TimeoutError";
        return {
          provider: "resend",
          sent: false,
          previewOnly: false,
          notice: isTimeout
            ? "Email provider timed out before confirming delivery."
            : "Network error while contacting email provider.",
        };
      }

      if (!res.ok) {
        return {
          provider: "resend",
          sent: false,
          previewOnly: false,
          notice: `Email provider rejected delivery (HTTP ${res.status}).`,
        };
      }

      let body: unknown;
      try {
        body = await res.json();
      } catch {
        return {
          provider: "resend",
          sent: false,
          previewOnly: false,
          notice: "Email provider returned an unreadable confirmation response.",
        };
      }

      if (!extractNonEmptyStringField(body, "id")) {
        return {
          provider: "resend",
          sent: false,
          previewOnly: false,
          notice: "Email provider returned an invalid confirmation response (missing id).",
        };
      }

      return {
        provider: "resend",
        sent: true,
        previewOnly: false,
      };
    },
  };
}

function createBrevoAdapter(env: EnvLike): EmailAdapter {
  const apiKey = env.BREVO_API_KEY?.trim();
  if (!apiKey || apiKey.startsWith("<")) {
    throw new EmailConfigurationError(
      "EMAIL_PROVIDER=brevo requires a valid BREVO_API_KEY."
    );
  }
  const sender = getValidatedEmailFrom(env);

  return {
    provider: "brevo",
    async send(message: EmailMessage): Promise<EmailSendResult> {
      let res: Response;
      try {
        res = await fetch("https://api.brevo.com/v3/smtp/email", {
          method: "POST",
          headers: {
            "api-key": apiKey,
            "Content-Type": "application/json",
            Accept: "application/json",
          },
          body: JSON.stringify({
            sender: { name: sender.name, email: sender.email },
            to: [{ email: message.to }],
            subject: message.subject,
            htmlContent: message.html,
            textContent: message.text,
          }),
          signal: AbortSignal.timeout(10_000),
        });
      } catch (err) {
        const isTimeout = err instanceof Error && err.name === "TimeoutError";
        return {
          provider: "brevo",
          sent: false,
          previewOnly: false,
          notice: isTimeout
            ? "Email provider timed out before confirming delivery."
            : "Network error while contacting email provider.",
        };
      }

      if (!res.ok) {
        return {
          provider: "brevo",
          sent: false,
          previewOnly: false,
          notice: `Email provider rejected delivery (HTTP ${res.status}).`,
        };
      }

      let body: unknown;
      try {
        body = await res.json();
      } catch {
        return {
          provider: "brevo",
          sent: false,
          previewOnly: false,
          notice: "Email provider returned an unreadable confirmation response.",
        };
      }

      if (!extractNonEmptyStringField(body, "messageId")) {
        return {
          provider: "brevo",
          sent: false,
          previewOnly: false,
          notice:
            "Email provider returned an invalid confirmation response (missing messageId).",
        };
      }

      return {
        provider: "brevo",
        sent: true,
        previewOnly: false,
      };
    },
  };
}

export function resolveEmailAdapter(env: EnvLike = process.env): EmailAdapter {
  const mode = getEmailProviderMode(env);

  if (mode === "console") {
    return createConsoleDevAdapter();
  }
  if (mode === "resend") {
    return createResendAdapter(env);
  }
  if (mode === "brevo") {
    return createBrevoAdapter(env);
  }

  // Generic SMTP requires an approved SMTP client dependency (e.g. nodemailer)
  // and verified provider credentials — fail closed until configured.
  throw new EmailConfigurationError(
    `Email provider "${mode}" is selected but not yet wired with SMTP transport credentials.`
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

  if (sanitizedMessage.idempotencyKey) {
    const existing = dispatchedIdempotencyKeys.get(sanitizedMessage.idempotencyKey);
    if (existing) {
      return { ...existing, duplicateSuppressed: true };
    }
  }

  const adapter = resolveEmailAdapter(env);
  const result = await adapter.send(sanitizedMessage);

  // Cache sent or previewed outcomes so retries cannot emit duplicate messages.
  // Transient delivery failures (sent=false && previewOnly=false) are NOT cached.
  if (sanitizedMessage.idempotencyKey && (result.sent || result.previewOnly)) {
    recordIdempotentDispatch(sanitizedMessage.idempotencyKey, result);
  }

  return result;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function buildCustomerWelcomeEmail(params: {
  to: string;
  customerName: string;
  customerCode: string;
  loginUrl: string;
  env?: EnvLike;
}): EmailMessage {
  const safeTo = validateRecipientEmail(params.to);
  const cleanName = rejectHeaderInjection("customer name", params.customerName);
  const cleanCode = rejectHeaderInjection("customer ID", params.customerCode);
  const validatedLoginUrl = validateServerEmailUrl(params.loginUrl, { env: params.env });

  const safeNameHtml = escapeHtml(cleanName);
  const safeCodeHtml = escapeHtml(cleanCode);
  const safeLoginUrlHtml = escapeHtml(validatedLoginUrl);

  const subject = "Welcome to Apna Bazaar! Your Customer ID is ready.";

  const text = [
    `Hello ${cleanName},`,
    ``,
    `Welcome to Apna Bazaar!`,
    ``,
    `Your customer account has been successfully created. You can now explore nearby grocery stores, compare prices and enjoy a simpler shopping experience.`,
    ``,
    `Your Customer ID:`,
    cleanCode,
    ``,
    `Use this Customer ID along with the six-digit PIN you created during registration whenever you log in.`,
    ``,
    `Please save your Customer ID and remember your PIN. We recommend storing your PIN in a trusted password manager.`,
    ``,
    `Login to Apna Bazaar:`,
    validatedLoginUrl,
    ``,
    `Security reminder:`,
    `Your PIN is private. Apna Bazaar will never ask you to share it with anyone.`,
    ``,
    `Thank you for joining Apna Bazaar!`,
    ``,
    `Team Apna Bazaar`,
  ].join("\n");

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(subject)}</title>
</head>
<body style="margin:0;padding:0;background-color:#f3f7f4;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#17251c;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#f3f7f4;padding:24px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:560px;background-color:#ffffff;border:1px solid #d7e4db;border-radius:14px;overflow:hidden;">
          <tr>
            <td style="background-color:#14532d;padding:24px 28px;text-align:left;">
              <div style="font-size:20px;font-weight:700;letter-spacing:0.2px;color:#ffffff;">Apna Bazaar</div>
              <div style="font-size:12px;color:#bbf7d0;margin-top:4px;">Your neighbourhood grocery marketplace</div>
            </td>
          </tr>
          <tr>
            <td style="padding:28px;">
              <h1 style="margin:0 0 12px 0;font-size:22px;line-height:1.3;color:#14532d;">Welcome to Apna Bazaar!</h1>
              <p style="margin:0 0 14px 0;font-size:15px;line-height:1.6;color:#1f2f25;">Hello <strong>${safeNameHtml}</strong>,</p>
              <p style="margin:0 0 18px 0;font-size:15px;line-height:1.6;color:#33463a;">
                Your customer account has been successfully created. You can now explore nearby grocery stores, compare prices and enjoy a simpler shopping experience.
              </p>
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#ecfdf5;border:1px solid #86efac;border-radius:10px;margin:0 0 20px 0;">
                <tr>
                  <td style="padding:18px 20px;text-align:center;">
                    <div style="font-size:12px;font-weight:600;text-transform:uppercase;letter-spacing:0.08em;color:#166534;margin-bottom:6px;">Your Customer ID</div>
                    <div style="font-family:ui-monospace,SFMono-Regular,Menlo,Monaco,Consolas,monospace;font-size:24px;font-weight:700;letter-spacing:0.06em;color:#14532d;">${safeCodeHtml}</div>
                  </td>
                </tr>
              </table>
              <p style="margin:0 0 14px 0;font-size:14px;line-height:1.6;color:#33463a;">
                Use this Customer ID along with the six-digit PIN you created during registration whenever you log in.
              </p>
              <p style="margin:0 0 22px 0;font-size:14px;line-height:1.6;color:#33463a;">
                Please save your Customer ID and remember your PIN. We recommend storing your PIN in a trusted password manager.
              </p>
              <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 24px 0;">
                <tr>
                  <td align="center" style="border-radius:8px;background-color:#15803d;">
                    <a href="${safeLoginUrlHtml}" target="_blank" rel="noopener noreferrer" style="display:inline-block;padding:13px 24px;font-size:15px;font-weight:600;color:#ffffff;text-decoration:none;border-radius:8px;">Login to Apna Bazaar</a>
                  </td>
                </tr>
              </table>
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#f8faf8;border-left:3px solid #15803d;border-radius:4px;margin:0 0 20px 0;">
                <tr>
                  <td style="padding:12px 14px;font-size:13px;line-height:1.5;color:#33463a;">
                    <strong style="color:#14532d;">Security reminder:</strong> Your PIN is private. Apna Bazaar will never ask you to share it with anyone.
                  </td>
                </tr>
              </table>
              <p style="margin:0;font-size:14px;line-height:1.6;color:#33463a;">
                Thank you for joining Apna Bazaar!<br />
                <strong style="color:#14532d;">Team Apna Bazaar</strong>
              </p>
            </td>
          </tr>
          <tr>
            <td style="padding:16px 28px;background-color:#f8faf8;border-top:1px solid #e2ebe5;font-size:12px;line-height:1.5;color:#5b6e62;">
              If the button above does not work, copy and open this link:<br />
              <span style="word-break:break-all;color:#166534;">${safeLoginUrlHtml}</span>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  return {
    to: safeTo,
    category: "welcome",
    subject,
    text,
    html,
    idempotencyKey: `welcome:${cleanCode}`,
  };
}

export function buildCustomerEmailVerifiedEmail(params: {
  to: string;
  customerName: string;
  customerCode: string;
  loginUrl: string;
  env?: EnvLike;
}): EmailMessage {
  const safeTo = validateRecipientEmail(params.to);
  const cleanName = rejectHeaderInjection("customer name", params.customerName);
  const cleanCode = rejectHeaderInjection("customer ID", params.customerCode);
  const validatedLoginUrl = validateServerEmailUrl(params.loginUrl, { env: params.env });

  const safeNameHtml = escapeHtml(cleanName);
  const safeCodeHtml = escapeHtml(cleanCode);
  const safeLoginUrlHtml = escapeHtml(validatedLoginUrl);

  const subject = "Email Verified! Your Apna Bazaar account is ready.";

  const text = [
    `Hello ${cleanName},`,
    ``,
    `Great news! Your recovery email address has been successfully verified.`,
    ``,
    `Your Apna Bazaar account is now ready.`,
    ``,
    `Your Customer ID: ${cleanCode}`,
    `Account status: Email Verified`,
    ``,
    `Your six-digit security PIN was successfully configured during registration. Use it along with your Customer ID whenever you log in.`,
    ``,
    `For your security, please keep your PIN private and save it in a trusted password manager.`,
    ``,
    `You can now log in and start exploring nearby grocery stores, comparing prices and shopping with Apna Bazaar.`,
    ``,
    `Login to Apna Bazaar: ${validatedLoginUrl}`,
    ``,
    `Thank you for being part of Apna Bazaar!`,
    ``,
    `Regards,`,
    `Team Apna Bazaar`,
  ].join("\n");

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(subject)}</title>
</head>
<body style="margin:0;padding:0;background-color:#f3f7f4;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#17251c;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#f3f7f4;padding:24px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:560px;background-color:#ffffff;border:1px solid #d7e4db;border-radius:14px;overflow:hidden;">
          <tr>
            <td style="background-color:#14532d;padding:24px 28px;text-align:left;">
              <div style="font-size:20px;font-weight:700;letter-spacing:0.2px;color:#ffffff;">Apna Bazaar</div>
              <div style="font-size:12px;color:#bbf7d0;margin-top:4px;">Your neighbourhood grocery marketplace</div>
            </td>
          </tr>
          <tr>
            <td style="padding:28px;">
              <h1 style="margin:0 0 12px 0;font-size:22px;line-height:1.3;color:#14532d;">Recovery Email Verified!</h1>
              <p style="margin:0 0 14px 0;font-size:15px;line-height:1.6;color:#1f2f25;">Hello <strong>${safeNameHtml}</strong>,</p>
              <p style="margin:0 0 12px 0;font-size:15px;line-height:1.6;color:#33463a;">
                Great news! Your recovery email address has been successfully verified.
              </p>
              <p style="margin:0 0 18px 0;font-size:15px;line-height:1.6;color:#33463a;">
                Your Apna Bazaar account is now ready.
              </p>
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#ecfdf5;border:1px solid #86efac;border-radius:10px;margin:0 0 20px 0;">
                <tr>
                  <td style="padding:18px 20px;text-align:center;">
                    <div style="font-size:12px;font-weight:600;text-transform:uppercase;letter-spacing:0.08em;color:#166534;margin-bottom:6px;">Your Customer ID</div>
                    <div style="font-family:ui-monospace,SFMono-Regular,Menlo,Monaco,Consolas,monospace;font-size:24px;font-weight:700;letter-spacing:0.06em;color:#14532d;margin-bottom:10px;">${safeCodeHtml}</div>
                    <span style="display:inline-block;padding:4px 12px;border-radius:999px;background-color:#15803d;color:#ffffff;font-size:12px;font-weight:600;">Account status: Email Verified</span>
                  </td>
                </tr>
              </table>
              <p style="margin:0 0 14px 0;font-size:14px;line-height:1.6;color:#33463a;">
                Your six-digit security PIN was successfully configured during registration. Use it along with your Customer ID whenever you log in.
              </p>
              <p style="margin:0 0 14px 0;font-size:14px;line-height:1.6;color:#33463a;">
                You can now log in and start exploring nearby grocery stores, comparing prices and shopping with Apna Bazaar.
              </p>
              <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 22px 0;">
                <tr>
                  <td align="center" style="border-radius:8px;background-color:#15803d;">
                    <a href="${safeLoginUrlHtml}" target="_blank" rel="noopener noreferrer" style="display:inline-block;padding:13px 24px;font-size:15px;font-weight:600;color:#ffffff;text-decoration:none;border-radius:8px;">Login to Apna Bazaar</a>
                  </td>
                </tr>
              </table>
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#f8faf8;border-left:3px solid #15803d;border-radius:4px;margin:0 0 20px 0;">
                <tr>
                  <td style="padding:12px 14px;font-size:13px;line-height:1.5;color:#33463a;">
                    <strong style="color:#14532d;">Security reminder:</strong> For your security, please keep your PIN private and save it in a trusted password manager.
                  </td>
                </tr>
              </table>
              <p style="margin:0;font-size:14px;line-height:1.6;color:#33463a;">
                Thank you for being part of Apna Bazaar!<br />
                Regards,<br />
                <strong style="color:#14532d;">Team Apna Bazaar</strong>
              </p>
            </td>
          </tr>
          <tr>
            <td style="padding:16px 28px;background-color:#f8faf8;border-top:1px solid #e2ebe5;font-size:12px;line-height:1.5;color:#5b6e62;">
              If the button above does not work, copy and open this link:<br />
              <span style="word-break:break-all;color:#166534;">${safeLoginUrlHtml}</span>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  const emailDigest = crypto
    .createHash("sha256")
    .update(safeTo, "utf8")
    .digest("hex")
    .slice(0, 12);

  return {
    to: safeTo,
    category: "email_verified",
    subject,
    text,
    html,
    // Primary duplicate guard is atomic single-use DB token consumption (`used_at IS NULL`).
    // This header/key provides supplementary in-process (restart-volatile) and Resend-side dedupe.
    idempotencyKey: `email-verified:${cleanCode}:${emailDigest}`,
  };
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
