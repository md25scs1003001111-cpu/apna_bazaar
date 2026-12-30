"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CheckCircle2, Eye, EyeOff, Lock } from "lucide-react";
import { BrandLogo } from "@/components/ui/BrandLogo";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import {
  formatAuthErrorMessage,
  getPasswordStrength,
  validatePassword,
} from "@/lib/auth/validation";

export default function ResetPasswordPage() {
  const router = useRouter();
  const [hasSession, setHasSession] = useState<boolean | null>(null);
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    let active = true;
    const supabase = createSupabaseBrowserClient();
    supabase.auth.getUser().then(({ data }) => {
      if (active) setHasSession(Boolean(data.user));
    });
    return () => {
      active = false;
    };
  }, []);

  const strength = getPasswordStrength(password);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;

    const pwError = validatePassword(password);
    if (pwError) {
      setError(pwError);
      return;
    }
    if (password !== confirmPassword) {
      setError("Password and confirm password do not match.");
      return;
    }

    setError("");
    setIsSubmitting(true);
    try {
      const supabase = createSupabaseBrowserClient();
      const { error: updateError } = await supabase.auth.updateUser({
        password,
      });
      if (updateError) {
        setError(formatAuthErrorMessage(updateError));
        return;
      }
      setPassword("");
      setConfirmPassword("");
      setDone(true);
    } catch (err) {
      setError(formatAuthErrorMessage(err));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen text-on-background flex flex-col">
      <main className="flex-1 flex items-center justify-center p-page-margin">
        <section className="w-full max-w-md glass-strong rounded-2xl p-gutter-lg sm:p-gutter-xl flex flex-col gap-gutter-lg floating-elevation">
          <div className="flex flex-col items-center text-center gap-gutter-sm">
            <BrandLogo size="lg" />
            <h1 className="font-headline text-headline-md text-on-surface">
              Set a New Password
            </h1>
            <p className="font-body text-body-md text-on-surface-variant">
              Choose a strong new password for your Apna Bazaar account.
            </p>
          </div>

          {hasSession === null ? (
            <p className="text-center font-body text-body-sm text-on-surface-variant">
              Verifying your recovery session...
            </p>
          ) : !hasSession && !done ? (
            <div className="rounded-xl bg-warning-container border border-outline-variant p-gutter-md flex flex-col items-center text-center gap-gutter-sm">
              <Lock className="w-7 h-7 text-on-warning-container" strokeWidth={1.9} aria-hidden="true" />
              <p className="font-body text-body-sm text-on-warning-container">
                This recovery link is missing, invalid, or expired. Request a
                fresh password reset email to continue.
              </p>
              <Link
                href="/auth/forgot-password"
                className="min-h-[44px] w-full inline-flex items-center justify-center rounded bg-primary text-on-primary font-label text-label-lg hover:opacity-90"
              >
                Request New Reset Link
              </Link>
            </div>
          ) : done ? (
            <div className="rounded-xl bg-success-container border border-outline-variant p-gutter-md flex flex-col items-center text-center gap-gutter-sm">
              <CheckCircle2 className="w-8 h-8 text-on-success-container" strokeWidth={1.9} aria-hidden="true" />
              <p className="font-body text-body-md text-on-success-container">
                Your password has been updated securely.
              </p>
              <button
                type="button"
                onClick={() => router.push("/auth/customer/login")}
                className="min-h-[44px] w-full inline-flex items-center justify-center rounded bg-primary text-on-primary font-label text-label-lg hover:opacity-90"
              >
                Sign In with New Password
              </button>
            </div>
          ) : (
            <form
              onSubmit={handleSubmit}
              className="flex flex-col gap-gutter-md"
              noValidate
            >
              <label className="flex flex-col gap-gutter-xs">
                <div className="flex items-center justify-between">
                  <span className="font-label text-label-md text-on-surface">
                    New Password
                  </span>
                  {strength.label && (
                    <span className={`font-label text-label-sm ${strength.tone}`}>
                      {strength.label}
                    </span>
                  )}
                </div>
                <div className="relative flex items-center">
                  <input
                    type={showPassword ? "text" : "password"}
                    autoComplete="new-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Min 8 characters"
                    className="w-full min-h-[44px] rounded border border-outline-variant bg-surface pl-gutter-md pr-12 py-gutter-sm text-base md:text-body-md text-on-surface focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((s) => !s)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    className="absolute right-0 w-11 h-11 flex items-center justify-center text-on-surface-variant"
                  >
                    {showPassword ? (
                      <EyeOff className="w-[18px] h-[18px]" strokeWidth={1.9} aria-hidden="true" />
                    ) : (
                      <Eye className="w-[18px] h-[18px]" strokeWidth={1.9} aria-hidden="true" />
                    )}
                  </button>
                </div>
              </label>

              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-on-surface">
                  Confirm New Password
                </span>
                <input
                  type={showPassword ? "text" : "password"}
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter new password"
                  className="w-full min-h-[44px] rounded border border-outline-variant bg-surface px-gutter-md py-gutter-sm text-base md:text-body-md text-on-surface focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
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
                className="w-full min-h-[44px] inline-flex items-center justify-center rounded bg-primary text-on-primary font-label text-label-lg hover:opacity-90 disabled:opacity-60 disabled:cursor-not-allowed"
              >
                {isSubmitting ? "Updating password..." : "Update Password"}
              </button>
            </form>
          )}
        </section>
      </main>
    </div>
  );
}
