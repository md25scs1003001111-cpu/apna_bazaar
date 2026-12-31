"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, CheckCircle2, Eye, EyeOff, Info } from "lucide-react";
import { BrandLogo } from "@/components/ui/BrandLogo";
import type { AuthenticatedAccount } from "@/lib/auth/types";

export default function MigrateCustomerPinPage() {
  const [checking, setChecking] = useState(true);
  const [legacyAccount, setLegacyAccount] = useState<AuthenticatedAccount | null>(null);
  const [authSource, setAuthSource] = useState<string>("");

  const [pin, setPin] = useState("");
  const [confirmPin, setConfirmPin] = useState("");
  const [recoveryEmail, setRecoveryEmail] = useState("");
  const [mobile, setMobile] = useState("");
  const [showPin, setShowPin] = useState(false);

  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [doneCode, setDoneCode] = useState("");
  const [doneNotice, setDoneNotice] = useState("");

  useEffect(() => {
    fetch("/api/auth/me", { credentials: "include" })
      .then(async (res) => {
        if (!res.ok) return;
        const data = (await res.json()) as {
          authenticated?: boolean;
          authSource?: string;
          account?: AuthenticatedAccount | null;
        };
        if (data.authenticated && data.account?.customer) {
          setLegacyAccount(data.account);
          setAuthSource(data.authSource ?? "");
          if (data.account.email) setRecoveryEmail(data.account.email);
          if (data.account.phone) setMobile(data.account.phone);
        }
      })
      .finally(() => setChecking(false));
  }, []);

  const handleMigrate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;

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
      const res = await fetch("/api/auth/customer/migrate-pin", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          pin,
          recoveryEmail: recoveryEmail.trim() || undefined,
          mobile: mobile.trim() || undefined,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        customerCode?: string;
        recoveryEmailVerified?: boolean;
        emailDelivery?: { notice?: string } | null;
        error?: string;
      };
      if (!res.ok || !data.ok || !data.customerCode) {
        setError(data.error || "Could not migrate your account right now.");
        return;
      }
      setPin("");
      setConfirmPin("");
      setDoneCode(data.customerCode);
      setDoneNotice(
        data.recoveryEmailVerified
          ? "Your verified email is linked for Forgot PIN recovery."
          : data.emailDelivery?.notice ||
              "Verify your recovery email to enable Forgot PIN recovery."
      );
    } catch {
      setError("Unable to reach the server right now. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen text-on-background flex flex-col">
      <header className="px-3 pt-3">
        <div className="max-w-3xl mx-auto glass-strong rounded-2xl px-4 py-2.5 flex items-center justify-between gap-gutter-sm">
          <Link
            href="/auth/customer/login"
            className="flex items-center gap-gutter-xs text-on-surface hover:text-primary"
          >
            <ArrowLeft className="w-[18px] h-[18px]" strokeWidth={1.9} aria-hidden="true" />
            <span className="font-label text-label-md">Back to Sign In</span>
          </Link>
          <span className="px-gutter-sm py-0.5 rounded-full bg-secondary-container text-on-secondary-container font-label text-label-sm">
            Account Transition
          </span>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center p-page-margin">
        <section className="w-full max-w-md glass-strong rounded-2xl p-gutter-lg sm:p-gutter-xl flex flex-col gap-gutter-lg floating-elevation">
          <div className="flex flex-col items-center text-center gap-gutter-sm">
            <BrandLogo size="lg" />
            <h1 className="font-headline text-headline-md text-on-surface">
              Set Up Customer ID + PIN
            </h1>
            <p className="font-body text-body-md text-on-surface-variant">
              Keep your existing Customer ID, addresses, and history when moving
              from Supabase email/phone login to a 6-digit PIN.
            </p>
          </div>

          {doneCode ? (
            <div className="rounded-xl bg-success-container border border-outline-variant p-gutter-md flex flex-col items-center text-center gap-gutter-sm">
              <CheckCircle2
                className="w-8 h-8 text-on-success-container"
                strokeWidth={1.9}
                aria-hidden="true"
              />
              <p className="font-mono text-title-lg font-semibold text-on-success-container">
                {doneCode}
              </p>
              <p className="font-body text-body-sm text-on-success-container">
                {doneNotice}
              </p>
              <Link
                href="/home"
                className="w-full min-h-[44px] inline-flex items-center justify-center rounded bg-primary text-on-primary font-label text-label-lg hover:opacity-90 mt-2"
              >
                Continue to Apna Bazaar
              </Link>
            </div>
          ) : checking ? (
            <p className="text-center font-body text-body-md text-on-surface-variant">
              Checking your current session...
            </p>
          ) : !legacyAccount || authSource !== "supabase" ? (
            <div className="rounded-xl bg-surface-container border border-outline-variant p-gutter-md flex flex-col gap-gutter-sm text-center">
              <Info className="w-6 h-6 text-primary mx-auto" aria-hidden="true" />
              <p className="font-body text-body-sm text-on-surface-variant">
                {authSource === "customer_pin"
                  ? "You are already signed in with Customer ID + PIN."
                  : "Sign in with your existing legacy Supabase Auth customer session first to set up a 6-digit PIN without losing your Customer ID or addresses."}
              </p>
              <Link
                href="/auth/customer/login"
                className="w-full min-h-[44px] inline-flex items-center justify-center rounded bg-primary text-on-primary font-label text-label-lg hover:opacity-90"
              >
                Return to Sign In
              </Link>
            </div>
          ) : (
            <form
              onSubmit={handleMigrate}
              className="flex flex-col gap-gutter-md"
              noValidate
            >
              <div className="rounded-lg bg-secondary-container p-gutter-sm text-center">
                <span className="font-body text-body-sm text-on-secondary-container">
                  Preserving Customer ID:{" "}
                  <strong className="font-mono">
                    {legacyAccount.customer?.customerCode}
                  </strong>
                </span>
              </div>

              {!legacyAccount.emailVerified && (
                <label className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-md text-on-surface">
                    Recovery Email Address
                  </span>
                  <input
                    type="email"
                    value={recoveryEmail}
                    onChange={(e) => setRecoveryEmail(e.target.value)}
                    placeholder="you@example.in"
                    className="w-full min-h-[44px] rounded border border-outline-variant bg-surface px-gutter-md py-gutter-sm text-base md:text-body-md text-on-surface"
                  />
                </label>
              )}

              {!legacyAccount.phone && (
                <label className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-md text-on-surface">
                    Mobile Number (optional)
                  </span>
                  <input
                    type="tel"
                    inputMode="tel"
                    value={mobile}
                    onChange={(e) => setMobile(e.target.value)}
                    placeholder="98450 11223"
                    className="w-full min-h-[44px] rounded border border-outline-variant bg-surface px-gutter-md py-gutter-sm text-base md:text-body-md text-on-surface"
                  />
                </label>
              )}

              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-on-surface">
                  New 6-Digit Secret PIN
                </span>
                <div className="relative flex items-center">
                  <input
                    type={showPin ? "text" : "password"}
                    inputMode="numeric"
                    pattern="[0-9]*"
                    maxLength={6}
                    value={pin}
                    onChange={(e) =>
                      setPin(e.target.value.replace(/\D/g, "").slice(0, 6))
                    }
                    placeholder="••••••"
                    className="w-full min-h-[44px] rounded border border-outline-variant bg-surface px-gutter-md py-gutter-sm pr-12 text-base md:text-body-md font-mono tracking-[0.25em] text-on-surface"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPin((v) => !v)}
                    aria-label={showPin ? "Hide PIN" : "Show PIN"}
                    className="absolute right-0 w-[44px] h-[44px] flex items-center justify-center text-on-surface-variant"
                  >
                    {showPin ? <EyeOff className="w-[18px] h-[18px]" /> : <Eye className="w-[18px] h-[18px]" />}
                  </button>
                </div>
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
                  value={confirmPin}
                  onChange={(e) =>
                    setConfirmPin(e.target.value.replace(/\D/g, "").slice(0, 6))
                  }
                  placeholder="••••••"
                  className="w-full min-h-[44px] rounded border border-outline-variant bg-surface px-gutter-md py-gutter-sm text-base md:text-body-md font-mono tracking-[0.25em] text-on-surface"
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
                {isSubmitting ? "Saving PIN..." : "Activate Customer ID + PIN"}
              </button>
            </form>
          )}
        </section>
      </main>
    </div>
  );
}
