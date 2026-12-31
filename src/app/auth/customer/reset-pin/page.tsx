"use client";

import React, { Suspense, useState } from "react";
import Link from "next/link";
import { ArrowLeft, CheckCircle2, Eye, EyeOff } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { BrandLogo } from "@/components/ui/BrandLogo";

function CustomerResetPinContent() {
  const searchParams = useSearchParams();
  const token = searchParams.get("token")?.trim() ?? "";

  const [newPin, setNewPin] = useState("");
  const [confirmPin, setConfirmPin] = useState("");
  const [showPin, setShowPin] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;

    if (!token) {
      setError("Reset token is missing from the link.");
      return;
    }
    if (!/^\d{6}$/.test(newPin)) {
      setError("Enter a 6-digit numeric PIN.");
      return;
    }
    if (newPin !== confirmPin) {
      setError("PIN and confirm PIN do not match.");
      return;
    }

    setError("");
    setIsSubmitting(true);
    try {
      const res = await fetch("/api/auth/customer/reset-pin", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, newPin }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        setError(
          data.error || "This reset link is invalid, expired, or has already been used."
        );
        return;
      }
      setNewPin("");
      setConfirmPin("");
      setSuccess(true);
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
            Reset PIN
          </span>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center p-page-margin">
        <section className="w-full max-w-md glass-strong rounded-2xl p-gutter-lg sm:p-gutter-xl flex flex-col gap-gutter-lg floating-elevation">
          <div className="flex flex-col items-center text-center gap-gutter-sm">
            <BrandLogo size="lg" />
            <h1 className="font-headline text-headline-md text-on-surface">
              Set a New 6-Digit PIN
            </h1>
            <p className="font-body text-body-md text-on-surface-variant">
              Resetting your PIN will sign out all existing customer sessions.
            </p>
          </div>

          {success ? (
            <div className="rounded-xl bg-success-container border border-outline-variant p-gutter-md flex flex-col items-center text-center gap-gutter-sm">
              <CheckCircle2
                className="w-8 h-8 text-on-success-container"
                strokeWidth={1.9}
                aria-hidden="true"
              />
              <p className="font-body text-body-md text-on-success-container">
                Your PIN has been updated and previous sessions were revoked.
              </p>
              <Link
                href="/auth/customer/login"
                className="min-h-[44px] w-full inline-flex items-center justify-center rounded bg-primary text-on-primary font-label text-label-lg hover:opacity-90 mt-2"
              >
                Sign In with New PIN
              </Link>
            </div>
          ) : (
            <form
              onSubmit={handleSubmit}
              className="flex flex-col gap-gutter-md"
              noValidate
            >
              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-on-surface">
                  New 6-Digit PIN
                </span>
                <div className="relative flex items-center">
                  <input
                    type={showPin ? "text" : "password"}
                    inputMode="numeric"
                    pattern="[0-9]*"
                    maxLength={6}
                    autoComplete="new-password"
                    value={newPin}
                    onChange={(e) =>
                      setNewPin(e.target.value.replace(/\D/g, "").slice(0, 6))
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
              </label>

              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-on-surface">
                  Confirm New PIN
                </span>
                <input
                  type={showPin ? "text" : "password"}
                  inputMode="numeric"
                  pattern="[0-9]*"
                  maxLength={6}
                  autoComplete="new-password"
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
                disabled={isSubmitting || !token}
                className="w-full min-h-[44px] rounded bg-primary text-on-primary font-label text-label-lg hover:opacity-90 disabled:opacity-60"
              >
                {isSubmitting ? "Updating PIN..." : "Update PIN"}
              </button>
            </form>
          )}
        </section>
      </main>
    </div>
  );
}

export default function CustomerResetPinPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-background" />}>
      <CustomerResetPinContent />
    </Suspense>
  );
}
