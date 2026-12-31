import { isDeployedEnvironment, type EnvLike } from "@/lib/customer-auth/secrets";

/**
 * Server-only EmailAdapter for Apna Bazaar Customer ID + PIN verification
 * and recovery emails.
 *
 * IMPORTANT:
 * - Console previews do NOT prove inbox delivery, SPF/DKIM/DMARC alignment,
 *   spam score, or mobile email link compatibility.
 * - `EMAIL_PROVIDER=console` FAILS CLOSED in deployed/production environments.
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
  const adapter = resolveEmailAdapter(env);
  return adapter.send(message);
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
}): EmailMessage {
  const safeCode = escapeHtml(params.customerCode);
  const safeUrl = escapeHtml(params.verifyUrl);
  return {
    to: params.to,
    category: "email_verify",
    subject: `Verify your recovery email — Apna Bazaar (${params.customerCode})`,
    text: [
      `Namaste!`,
      ``,
      `Your Apna Bazaar Customer ID is: ${params.customerCode}`,
      ``,
      `Verify this email address to enable Forgot PIN recovery (valid for 24 hours):`,
      params.verifyUrl,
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
}): EmailMessage {
  const safeCode = escapeHtml(params.customerCode);
  const safeUrl = escapeHtml(params.resetUrl);
  return {
    to: params.to,
    category: "pin_reset",
    subject: `Reset your Apna Bazaar PIN (${params.customerCode})`,
    text: [
      `Namaste!`,
      ``,
      `A PIN reset was requested for Customer ID: ${params.customerCode}`,
      ``,
      `Create a new 6-digit PIN using this single-use link (valid for 15 minutes):`,
      params.resetUrl,
      ``,
      `If you did not request this reset, ignore this email — your existing PIN stays active.`,
    ].join("\n"),
    html: `<p>Namaste!</p><p>A PIN reset was requested for Customer ID <strong>${safeCode}</strong>.</p><p>Create a new 6-digit PIN using this single-use link (valid for 15 minutes):</p><p><a href="${safeUrl}">Reset My PIN</a></p><p>If you did not request this reset, ignore this email — your existing PIN stays active.</p>`,
  };
}
