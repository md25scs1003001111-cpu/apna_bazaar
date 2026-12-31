"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  CheckCircle2,
  Copy,
  Eye,
  EyeOff,
  Info,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { BrandLogo } from "@/components/ui/BrandLogo";
import { RoleGuard } from "@/components/ui/RoleGuard";
import { useStore } from "@/context/StoreContext";
import type { AuthenticatedAccount } from "@/lib/auth/types";
import {
  isValidEmail,
  normalizeEmail,
  normalizeIndianPhoneE164,
} from "@/lib/auth/validation";

interface EmailDeliveryState {
  provider: string;
  sent: boolean;
  previewOnly: boolean;
  notice?: string;
}

export default function CustomerRegisterPage() {
  const router = useRouter();
  const { syncAuthenticatedAccount } = useStore();

  const [fullName, setFullName] = useState("");
  const [mobile, setMobile] = useState("");
  const [email, setEmail] = useState("");
  const [pin, setPin] = useState("");
  const [confirmPin, setConfirmPin] = useState("");
  const [showPin, setShowPin] = useState(false);

  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [createdCustomerCode, setCreatedCustomerCode] = useState("");
  const [createdEmail, setCreatedEmail] = useState("");
  const [welcomeEmailDelivery, setWelcomeEmailDelivery] =
    useState<EmailDeliveryState | null>(null);
  const [emailDelivery, setEmailDelivery] = useState<EmailDeliveryState | null>(
    null
  );
  const [copied, setCopied] = useState(false);
  const [resending, setResending] = useState(false);
  const [resendMessage, setResendMessage] = useState("");
  const [resendError, setResendError] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;

    const cleanName = fullName.trim();
    const e164 = normalizeIndianPhoneE164(mobile);
    const cleanEmail = normalizeEmail(email);

    if (cleanName.length < 2) {
      setError("Enter your full name (at least 2 characters).");
      return;
    }
    if (!e164) {
      setError("Enter a valid 10-digit Indian mobile number starting with 6–9.");
      return;
    }
    if (!isValidEmail(cleanEmail)) {
      setError("Enter a valid recovery email address.");
      return;
    }
    if (!/^\d{6}$/.test(pin)) {
      setError("Choose a 6-digit numeric PIN.");
      return;
    }
    if (pin !== confirmPin) {
      setError("PIN and confirm PIN do not match.");
      return;
    }

    setError("");
    setIsSubmitting(true);
    try {
      const res = await fetch("/api/auth/customer/register", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: cleanName,
          mobile: e164,
          email: cleanEmail,
          pin,
        }),
      });
      const data = (await res.json()) as {
        customerCode?: string;
        account?: AuthenticatedAccount;
        welcomeEmailDelivery?: EmailDeliveryState;
        emailDelivery?: EmailDeliveryState;
        error?: string;
      };

      if (!res.ok || !data.customerCode || !data.account) {
        setError(data.error || "Could not create your account right now.");
        return;
      }

      setPin("");
      setConfirmPin("");
      setCreatedCustomerCode(data.customerCode);
      setCreatedEmail(data.account.email ?? normalizeEmail(email));
      setWelcomeEmailDelivery(data.welcomeEmailDelivery ?? null);
      setEmailDelivery(data.emailDelivery ?? null);
      syncAuthenticatedAccount(data.account, "customer");
    } catch {
      setError("Unable to reach the server right now. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCopyCode = async () => {
    if (!createdCustomerCode) return;
    try {
      await navigator.clipboard.writeText(createdCustomerCode);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard API may be blocked in insecure contexts
    }
  };

  const handleResendVerification = async () => {
    if (resending) return;
    setResending(true);
    setResendMessage("");
    setResendError("");
    try {
      const res = await fetch("/api/auth/customer/resend-verification", {
        method: "POST",
        credentials: "include",
      });
      const data = (await res.json()) as {
        alreadyVerified?: boolean;
        emailDelivery?: EmailDeliveryState | null;
        error?: string;
      };
      if (!res.ok) {
        setResendError(data.error || "Could not resend verification email right now.");
        return;
      }
      if (data.alreadyVerified) {
        setResendMessage("Your recovery email is already verified.");
        return;
      }
      if (data.emailDelivery?.sent) {
        setResendMessage("A fresh verification email has been sent.");
      } else if (data.emailDelivery?.previewOnly) {
        setResendMessage("Development preview only: no real email was sent.");
      } else {
        setResendError(
          data.emailDelivery?.notice || "Could not deliver the verification email right now."
        );
      }
    } catch {
      setResendError("Unable to reach the server right now. Please try again.");
    } finally {
      setResending(false);
    }
  };

  return (
    <RoleGuard allowedRole="customer">
      <div className="min-h-screen text-on-background flex flex-col">
        <header className="px-3 pt-3">
          <div className="max-w-3xl mx-auto glass-strong rounded-2xl px-4 py-2.5 flex items-center justify-between gap-gutter-sm">
            <Link
              href="/auth/customer"
              className="flex items-center gap-gutter-xs text-on-surface hover:text-primary"
            >
              <ArrowLeft className="w-[18px] h-[18px]" strokeWidth={1.9} aria-hidden="true" />
              <span className="font-label text-label-md">Customer options</span>
            </Link>
            <span className="px-gutter-sm py-0.5 rounded-full bg-secondary-container text-on-secondary-container font-label text-label-sm">
              New Customer
            </span>
          </div>
        </header>

        <main className="flex-1 flex items-center justify-center p-page-margin">
          <section className="w-full max-w-md glass-strong rounded-2xl p-gutter-lg sm:p-gutter-xl flex flex-col gap-gutter-lg floating-elevation">
            {createdCustomerCode ? (
              <div className="flex flex-col items-center text-center gap-gutter-md">
                <CheckCircle2
                  className="w-12 h-12 text-on-success-container"
                  strokeWidth={1.9}
                  aria-hidden="true"
                />
                <div className="flex flex-col gap-gutter-xs">
                  <h1 className="font-headline text-headline-md text-on-surface">
                    Account Created!
                  </h1>
                  <p className="font-body text-body-md text-on-surface-variant">
                    Save your permanent Customer ID below. Use it with your
                    6-digit PIN every time you sign in.
                  </p>
                </div>

                <div className="w-full rounded-xl border border-primary bg-secondary-container p-gutter-md flex items-center justify-between gap-gutter-sm">
                  <span className="font-mono text-title-lg font-semibold text-on-secondary-container tracking-wider">
                    {createdCustomerCode}
                  </span>
                  <button
                    type="button"
                    onClick={handleCopyCode}
                    className="min-h-[44px] px-3 rounded-lg bg-surface text-primary font-label text-label-sm inline-flex items-center gap-1 border border-outline-variant hover:bg-surface-container-low"
                  >
                    <Copy className="w-4 h-4" aria-hidden="true" />
                    <span>{copied ? "Copied" : "Copy"}</span>
                  </button>
                </div>

                <div className="w-full rounded-xl bg-surface-container border border-outline-variant p-gutter-md text-left flex flex-col gap-gutter-sm">
                  <div className="flex items-start gap-gutter-sm">
                    <Info
                      className="w-5 h-5 text-primary shrink-0 mt-0.5"
                      strokeWidth={1.9}
                      aria-hidden="true"
                    />
                    <div className="font-body text-body-sm text-on-surface-variant flex flex-col gap-1.5">
                      {welcomeEmailDelivery?.sent ? (
                        <p>
                          <strong className="text-on-surface">
                            Welcome email sent
                          </strong>{" "}
                          to{" "}
                          <strong className="text-on-surface">
                            {createdEmail || normalizeEmail(email)}
                          </strong>{" "}
                          with your Customer ID and login link.
                        </p>
                      ) : welcomeEmailDelivery?.previewOnly ? (
                        <p>
                          <strong className="text-on-surface">
                            Welcome email preview generated only.
                          </strong>{" "}
                          No real email was delivered in this development environment.
                        </p>
                      ) : (
                        <p>
                          <strong className="text-on-surface">
                            Account created, but welcome email could not be sent.
                          </strong>{" "}
                          Please save your Customer ID above — your account is ready to use.
                        </p>
                      )}

                      {emailDelivery?.sent ? (
                        <p>
                          A separate recovery-email verification link has been sent to{" "}
                          <strong className="text-on-surface">
                            {createdEmail || normalizeEmail(email)}
                          </strong>
                          . Open it to enable Forgot PIN recovery.
                        </p>
                      ) : (
                        <p>
                          <strong className="text-on-surface">
                            Recovery email is not verified yet.
                          </strong>{" "}
                          Forgot PIN recovery stays disabled until you verify it.
                        </p>
                      )}
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={resending}
                  onClick={handleResendVerification}
                  className="w-full min-h-[44px] rounded border border-primary text-primary font-label text-label-md hover:bg-secondary-container disabled:opacity-60"
                >
                  {resending ? "Resending verification..." : "Resend verification email"}
                </button>
                {resendMessage && (
                  <p className="font-body text-body-sm text-on-success-container">
                    {resendMessage}
                  </p>
                )}
                {resendError && (
                  <p role="alert" className="font-body text-body-sm text-error">
                    {resendError}
                  </p>
                )}

                <button
                  type="button"
                  onClick={() => {
                    router.push("/home");
                    router.refresh();
                  }}
                  className="w-full min-h-[44px] rounded bg-primary text-on-primary font-label text-label-lg hover:opacity-90"
                >
                  Continue to Apna Bazaar
                </button>
              </div>
            ) : (
              <>
                <div className="flex flex-col items-center text-center gap-gutter-sm">
                  <BrandLogo size="lg" />
                  <h1 className="font-headline text-headline-md text-on-surface">
                    Create Customer Account
                  </h1>
                  <p className="font-body text-body-md text-on-surface-variant">
                    Get your unique Customer ID and secure it with a 6-digit PIN.
                  </p>
                </div>

                <form
                  onSubmit={handleSubmit}
                  className="flex flex-col gap-gutter-md"
                  noValidate
                >
                  <label className="flex flex-col gap-gutter-xs">
                    <span className="font-label text-label-md text-on-surface">
                      Full Name
                    </span>
                    <input
                      type="text"
                      autoComplete="name"
                      enterKeyHint="next"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Priya Sharma"
                      className="w-full min-h-[44px] rounded border border-outline-variant bg-surface px-gutter-md py-gutter-sm text-base md:text-body-md text-on-surface focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                    />
                  </label>

                  <label className="flex flex-col gap-gutter-xs">
                    <span className="font-label text-label-md text-on-surface">
                      Mobile Number (+91)
                    </span>
                    <input
                      type="tel"
                      inputMode="tel"
                      autoComplete="tel-national"
                      enterKeyHint="next"
                      value={mobile}
                      onChange={(e) => setMobile(e.target.value)}
                      placeholder="98450 11223"
                      className="w-full min-h-[44px] rounded border border-outline-variant bg-surface px-gutter-md py-gutter-sm text-base md:text-body-md text-on-surface focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                    />
                  </label>

                  <label className="flex flex-col gap-gutter-xs">
                    <span className="font-label text-label-md text-on-surface">
                      Recovery Email Address
                    </span>
                    <input
                      type="email"
                      autoComplete="email"
                      enterKeyHint="next"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.in"
                      className="w-full min-h-[44px] rounded border border-outline-variant bg-surface px-gutter-md py-gutter-sm text-base md:text-body-md text-on-surface focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                    />
                    <span className="font-body text-body-sm text-on-surface-variant">
                      Used only for PIN recovery after verification.
                    </span>
                  </label>

                  <label className="flex flex-col gap-gutter-xs">
                    <span className="font-label text-label-md text-on-surface">
                      Choose a 6-Digit Secret PIN
                    </span>
                    <div className="relative flex items-center">
                      <input
                        type={showPin ? "text" : "password"}
                        inputMode="numeric"
                        pattern="[0-9]*"
                        maxLength={6}
                        autoComplete="new-password"
                        enterKeyHint="next"
                        value={pin}
                        onChange={(e) =>
                          setPin(e.target.value.replace(/\D/g, "").slice(0, 6))
                        }
                        placeholder="••••••"
                        className="w-full min-h-[44px] rounded border border-outline-variant bg-surface px-gutter-md py-gutter-sm pr-12 text-base md:text-body-md font-mono tracking-[0.25em] text-on-surface focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPin((v) => !v)}
                        aria-label={showPin ? "Hide PIN" : "Show PIN"}
                        className="absolute right-0 w-[44px] h-[44px] flex items-center justify-center text-on-surface-variant hover:text-on-surface"
                      >
                        {showPin ? (
                          <EyeOff className="w-[18px] h-[18px]" strokeWidth={1.9} />
                        ) : (
                          <Eye className="w-[18px] h-[18px]" strokeWidth={1.9} />
                        )}
                      </button>
                    </div>
                    <span className="font-body text-body-sm text-on-surface-variant">
                      Avoid repeated digits, sequences (123456), or last 6 digits of your mobile.
                    </span>
                  </label>

                  <label className="flex flex-col gap-gutter-xs">
                    <span className="font-label text-label-md text-on-surface">
                      Confirm 6-Digit PIN
                    </span>
                    <input
                      type={showPin ? "text" : "password"}
                      inputMode="numeric"
                      pattern="[0-9]*"
                      maxLength={6}
                      autoComplete="new-password"
                      enterKeyHint="done"
                      value={confirmPin}
                      onChange={(e) =>
                        setConfirmPin(e.target.value.replace(/\D/g, "").slice(0, 6))
                      }
                      placeholder="••••••"
                      className="w-full min-h-[44px] rounded border border-outline-variant bg-surface px-gutter-md py-gutter-sm text-base md:text-body-md font-mono tracking-[0.25em] text-on-surface focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                    />
                  </label>

                  {error && (
                    <p role="alert" className="font-body text-body-sm text-error">
                      {error}
                    </p>
                  )}

                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="w-full min-h-[44px] rounded bg-primary text-on-primary font-label text-label-lg hover:opacity-90 disabled:opacity-60"
                  >
                    {isSubmitting ? "Creating account..." : "Create Account"}
                  </button>

                  <p className="text-center font-body text-body-sm text-on-surface-variant">
                    Already have a Customer ID?{" "}
                    <Link
                      href="/auth/customer/login"
                      className="font-label text-primary hover:underline"
                    >
                      Sign In
                    </Link>
                  </p>
                </form>
              </>
            )}
          </section>
        </main>
      </div>
    </RoleGuard>
  );
}
