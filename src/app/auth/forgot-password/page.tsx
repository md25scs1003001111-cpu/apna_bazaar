"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowLeft, CheckCircle2, Mail } from "lucide-react";
import { BrandLogo } from "@/components/ui/BrandLogo";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import {
  formatAuthErrorMessage,
  isValidEmail,
  normalizeEmail,
} from "@/lib/auth/validation";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;

    const normalized = normalizeEmail(email);
    if (!isValidEmail(normalized)) {
      setError("Enter a valid registered email address.");
      return;
    }

    setError("");
    setIsSubmitting(true);
    try {
      const supabase = createSupabaseBrowserClient();
      const redirectTo = `${window.location.origin}/auth/confirm?type=recovery&next=/auth/reset-password`;
      const { error: resetError } = await supabase.auth.resetPasswordForEmail(
        normalized,
        { redirectTo }
      );
      if (resetError) {
        setError(formatAuthErrorMessage(resetError));
        return;
      }
      setSent(true);
    } catch (err) {
      setError(formatAuthErrorMessage(err));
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
            Password Recovery
          </span>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center p-page-margin">
        <section className="w-full max-w-md glass-strong rounded-2xl p-gutter-lg sm:p-gutter-xl flex flex-col gap-gutter-lg floating-elevation">
          <div className="flex flex-col items-center text-center gap-gutter-sm">
            <BrandLogo size="lg" />
            <h1 className="font-headline text-headline-md text-on-surface">
              Reset Your Password
            </h1>
            <p className="font-body text-body-md text-on-surface-variant">
              Enter your registered email address and we&apos;ll send a secure
              password reset link via Supabase Auth.
            </p>
          </div>

          {sent ? (
            <div className="rounded-xl bg-success-container border border-outline-variant p-gutter-md flex flex-col items-center text-center gap-gutter-sm">
              <CheckCircle2 className="w-8 h-8 text-on-success-container" strokeWidth={1.9} aria-hidden="true" />
              <p className="font-body text-body-md text-on-success-container">
                If an account exists for <strong>{normalizeEmail(email)}</strong>,
                a password reset link has been sent. Please check your inbox and
                spam folder.
              </p>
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
                  Registered Email Address
                </span>
                <div className="relative flex items-center">
                  <Mail
                    className="w-[18px] h-[18px] text-on-surface-variant absolute left-3 pointer-events-none"
                    strokeWidth={1.9}
                    aria-hidden="true"
                  />
                  <input
                    type="email"
                    autoComplete="email"
                    enterKeyHint="done"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.in"
                    className="w-full min-h-[44px] rounded border border-outline-variant bg-surface pl-10 pr-gutter-md py-gutter-sm text-base md:text-body-md text-on-surface focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                  />
                </div>
              </label>

              {error && (
                <p role="alert" className="font-body text-body-sm text-error">
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full min-h-[44px] inline-flex items-center justify-center rounded bg-primary text-on-primary font-label text-label-lg hover:opacity-90 disabled:opacity-60 disabled:cursor-not-allowed"
              >
                {isSubmitting ? "Sending reset link..." : "Send Reset Link"}
              </button>
            </form>
          )}
        </section>
      </main>
    </div>
  );
}
