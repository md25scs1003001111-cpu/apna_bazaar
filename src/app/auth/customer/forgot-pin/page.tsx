"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowLeft, CheckCircle2, Info } from "lucide-react";
import { BrandLogo } from "@/components/ui/BrandLogo";

export default function CustomerForgotPinPage() {
  const [customerCode, setCustomerCode] = useState("");
  const [error, setError] = useState("");
  const [submittedMessage, setSubmittedMessage] = useState("");
  const [devNotice, setDevNotice] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;

    const cleanCode = customerCode.trim().toUpperCase();
    if (!cleanCode) {
      setError("Enter your Customer ID (for example, AB-CUS-873532).");
      return;
    }

    setError("");
    setIsSubmitting(true);
    try {
      const res = await fetch("/api/auth/customer/forgot-pin", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ customerCode: cleanCode }),
      });
      const data = (await res.json()) as {
        message?: string;
        devPreviewOnly?: boolean;
        notice?: string;
        error?: string;
      };
      if (!res.ok) {
        setError(data.error || "Could not process your request right now.");
        return;
      }
      setSubmittedMessage(
        data.message ||
          "If an account with a verified recovery email matches that Customer ID, a PIN reset link has been prepared."
      );
      setDevNotice(data.devPreviewOnly && data.notice ? data.notice : "");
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
            PIN Recovery
          </span>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center p-page-margin">
        <section className="w-full max-w-md glass-strong rounded-2xl p-gutter-lg sm:p-gutter-xl flex flex-col gap-gutter-lg floating-elevation">
          <div className="flex flex-col items-center text-center gap-gutter-sm">
            <BrandLogo size="lg" />
            <h1 className="font-headline text-headline-md text-on-surface">
              Forgot Your PIN?
            </h1>
            <p className="font-body text-body-md text-on-surface-variant">
              Enter your Customer ID. If it has a verified recovery email, we will
              prepare a single-use reset link valid for 15 minutes.
            </p>
          </div>

          {submittedMessage ? (
            <div className="rounded-xl bg-surface-container border border-outline-variant p-gutter-md flex flex-col items-center text-center gap-gutter-sm">
              <CheckCircle2
                className="w-8 h-8 text-primary"
                strokeWidth={1.9}
                aria-hidden="true"
              />
              <p className="font-body text-body-md text-on-surface">
                {submittedMessage}
              </p>
              {devNotice && (
                <div className="w-full rounded-lg bg-secondary-container p-gutter-sm flex items-start gap-2 text-left">
                  <Info className="w-4 h-4 text-on-secondary-container shrink-0 mt-0.5" aria-hidden="true" />
                  <p className="font-body text-body-sm text-on-secondary-container">
                    {devNotice}
                  </p>
                </div>
              )}
              <Link
                href="/auth/customer/login"
                className="min-h-[44px] w-full inline-flex items-center justify-center rounded bg-primary text-on-primary font-label text-label-lg hover:opacity-90 mt-2"
              >
                Return to Sign In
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
                  Customer ID
                </span>
                <input
                  type="text"
                  autoCapitalize="characters"
                  autoCorrect="off"
                  spellCheck={false}
                  enterKeyHint="done"
                  value={customerCode}
                  onChange={(e) => setCustomerCode(e.target.value.toUpperCase())}
                  placeholder="AB-CUS-873532"
                  className="w-full min-h-[44px] rounded border border-outline-variant bg-surface px-gutter-md py-gutter-sm text-base md:text-body-md font-mono tracking-wide text-on-surface focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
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
                {isSubmitting ? "Processing..." : "Request PIN Reset Link"}
              </button>
            </form>
          )}
        </section>
      </main>
    </div>
  );
}
