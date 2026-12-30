"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Eye, EyeOff } from "lucide-react";
import { useRouter } from "next/navigation";
import { BrandLogo } from "@/components/ui/BrandLogo";
import { RoleGuard } from "@/components/ui/RoleGuard";
import { useStore } from "@/context/StoreContext";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { getPhoneOtpMode } from "@/lib/supabase/config";
import type { AuthenticatedAccount } from "@/lib/auth/types";
import {
  formatAuthErrorMessage,
  isValidEmail,
  isValidOtpCode,
  normalizeEmail,
  normalizeIndianPhoneE164,
} from "@/lib/auth/validation";

export default function OwnerLoginPage() {
  const router = useRouter();
  const { syncAuthenticatedAccount } = useStore();
  const otpMode = getPhoneOtpMode();

  const [loginMode, setLoginMode] = useState<"password" | "otp">("password");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const [phoneInput, setPhoneInput] = useState("");
  const [normalizedPhone, setNormalizedPhone] = useState<string | null>(null);
  const [otpSent, setOtpSent] = useState(false);
  const [otpInput, setOtpInput] = useState("");
  const [resendSeconds, setResendSeconds] = useState(0);

  const [error, setError] = useState("");
  const [infoNotice, setInfoNotice] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (resendSeconds <= 0) return;
    const t = window.setTimeout(
      () => setResendSeconds((s) => Math.max(0, s - 1)),
      1000
    );
    return () => window.clearTimeout(t);
  }, [resendSeconds]);

  const finishRetailerSignIn = async () => {
    const res = await fetch("/api/auth/me", { credentials: "include" });
    if (!res.ok) {
      let errMsg = "Could not verify your retailer session.";
      try {
        const errBody = (await res.json()) as { error?: string };
        if (errBody.error) errMsg = errBody.error;
      } catch {
        // Keep fallback message
      }
      throw new Error(errMsg);
    }
    const data = (await res.json()) as {
      authenticated?: boolean;
      account?: AuthenticatedAccount | null;
    };

    if (!data.authenticated || !data.account) {
      setError(
        "No Retailer profile is linked to this account yet. Complete the retailer registration wizard first."
      );
      return;
    }

    if (!data.account.roles.includes("retailer") && !data.account.roles.includes("admin")) {
      setError(
        "This account is registered as a Customer. Please sign in through the Customer portal."
      );
      await fetch("/api/auth/logout", { method: "POST", credentials: "include", keepalive: true });
      const supabase = createSupabaseBrowserClient();
      await supabase.auth.signOut({ scope: "local" });
      syncAuthenticatedAccount(null);
      return;
    }

    syncAuthenticatedAccount(data.account, "retailer");
    router.push("/owner");
    router.refresh();
  };

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;

    const cleanEmail = normalizeEmail(email);
    if (!isValidEmail(cleanEmail)) {
      setError("Enter a valid registered email address.");
      return;
    }
    if (password.length < 6) {
      setError("Enter your password (at least 6 characters).");
      return;
    }

    setError("");
    setInfoNotice("");
    setIsSubmitting(true);
    try {
      const supabase = createSupabaseBrowserClient();
      const { error: signInError } = await supabase.auth.signInWithPassword({
        email: cleanEmail,
        password,
      });
      if (signInError) {
        setError(formatAuthErrorMessage(signInError));
        return;
      }
      await finishRetailerSignIn();
    } catch (err) {
      setError(formatAuthErrorMessage(err));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSendOtp = async () => {
    if (isSubmitting || resendSeconds > 0) return;

    const e164 = normalizeIndianPhoneE164(phoneInput);
    if (!e164) {
      setError("Enter a valid 10-digit Indian mobile number.");
      return;
    }

    setError("");
    setInfoNotice("");
    setIsSubmitting(true);
    try {
      const supabase = createSupabaseBrowserClient();
      const { error: otpError } = await supabase.auth.signInWithOtp({
        phone: e164,
        options: { shouldCreateUser: false },
      });
      if (otpError) {
        setError(formatAuthErrorMessage(otpError));
        return;
      }
      setNormalizedPhone(e164);
      setOtpSent(true);
      setResendSeconds(60);
      setInfoNotice(
        otpMode === "test"
          ? "Test OTP mode active: no real SMS was sent. Use the OTP configured for this test number in Supabase Auth."
          : "A 6-digit OTP has been sent to your registered mobile number."
      );
    } catch (err) {
      setError(formatAuthErrorMessage(err));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleOtpSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;

    const e164 = normalizedPhone ?? normalizeIndianPhoneE164(phoneInput);
    if (!e164) {
      setError("Enter a valid 10-digit Indian mobile number.");
      return;
    }
    if (!isValidOtpCode(otpInput)) {
      setError("Enter a 6-digit OTP code.");
      return;
    }

    setError("");
    setIsSubmitting(true);
    try {
      const supabase = createSupabaseBrowserClient();
      const { error: verifyError } = await supabase.auth.verifyOtp({
        phone: e164,
        token: otpInput.trim(),
        type: "sms",
      });
      if (verifyError) {
        setError(formatAuthErrorMessage(verifyError));
        return;
      }
      await finishRetailerSignIn();
    } catch (err) {
      setError(formatAuthErrorMessage(err));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <RoleGuard allowedRole="retailer">
      <div className="min-h-screen text-on-background font-body flex flex-col">
        <header className="px-3 pt-3">
          <div className="max-w-3xl mx-auto glass-strong rounded-2xl px-4 py-2.5 flex items-center justify-between gap-gutter-sm">
            <Link
              href="/auth/retailer"
              className="flex items-center gap-gutter-xs text-on-surface hover:text-primary"
            >
              <ArrowLeft className="w-[18px] h-[18px]" strokeWidth={1.9} aria-hidden="true" />
              <span className="font-label text-label-md">Retailer options</span>
            </Link>
            <span className="px-gutter-sm py-0.5 rounded-full bg-accent-container text-on-accent-container font-label text-label-sm">
              Retailer Sign In
            </span>
          </div>
        </header>

        <main className="flex-1 flex items-center justify-center p-page-margin">
          <div className="w-full max-w-md glass-strong rounded-2xl p-gutter-lg sm:p-gutter-xl flex flex-col gap-gutter-lg floating-elevation">
            <div className="flex flex-col items-center text-center gap-gutter-sm">
              <BrandLogo size="lg" />
              <h1 className="font-headline text-headline-md text-on-surface">
                Apna Bazaar · Store Owner
              </h1>
              <p className="font-body text-body-md text-on-surface-variant">
                Sign in to manage orders, daily sabzi arrivals, and shop
                inventory.
              </p>
              <span className="px-gutter-sm py-0.5 rounded-full bg-secondary-container text-on-secondary-container font-label text-label-sm">
                Supabase Auth · {otpMode === "test" ? "Test OTP Mode" : "Live SMS Mode"}
              </span>
            </div>

            <div className="grid grid-cols-2 rounded bg-surface-container p-1 border border-outline-variant">
              <button
                type="button"
                onClick={() => {
                  setLoginMode("password");
                  setError("");
                  setInfoNotice("");
                }}
                className={`min-h-[44px] py-gutter-xs rounded font-label text-label-md ${
                  loginMode === "password"
                    ? "bg-surface text-primary border border-outline-variant"
                    : "text-on-surface-variant"
                }`}
              >
                Email &amp; Password
              </button>
              <button
                type="button"
                onClick={() => {
                  setLoginMode("otp");
                  setError("");
                  setInfoNotice("");
                }}
                className={`min-h-[44px] py-gutter-xs rounded font-label text-label-md ${
                  loginMode === "otp"
                    ? "bg-surface text-primary border border-outline-variant"
                    : "text-on-surface-variant"
                }`}
              >
                Mobile OTP
              </button>
            </div>

            {loginMode === "password" ? (
              <form
                className="flex flex-col gap-gutter-md"
                onSubmit={handlePasswordSubmit}
                noValidate
              >
                <label className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-md text-on-surface">
                    Registered email address
                  </span>
                  <input
                    type="email"
                    autoComplete="email"
                    enterKeyHint="next"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="owner@yourkirana.in"
                    className="w-full min-h-[44px] rounded border border-outline-variant bg-surface px-gutter-md py-gutter-sm text-base md:text-body-md text-on-surface focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                  />
                </label>

                <div className="flex flex-col gap-gutter-xs">
                  <div className="flex items-center justify-between">
                    <label
                      htmlFor="retailer-password"
                      className="font-label text-label-md text-on-surface"
                    >
                      Password
                    </label>
                    <Link
                      href="/auth/forgot-password"
                      className="font-label text-label-sm text-primary hover:underline"
                    >
                      Forgot password?
                    </Link>
                  </div>
                  <div className="relative flex items-center">
                    <input
                      id="retailer-password"
                      type={showPassword ? "text" : "password"}
                      autoComplete="current-password"
                      enterKeyHint="done"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Enter your password"
                      className="w-full min-h-[44px] rounded border border-outline-variant bg-surface pl-gutter-md pr-12 py-gutter-sm text-base md:text-body-md text-on-surface focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((s) => !s)}
                      aria-label={showPassword ? "Hide password" : "Show password"}
                      className="absolute right-0 w-11 h-11 flex items-center justify-center text-on-surface-variant hover:text-primary"
                    >
                      {showPassword ? (
                        <EyeOff className="w-[18px] h-[18px]" strokeWidth={1.9} aria-hidden="true" />
                      ) : (
                        <Eye className="w-[18px] h-[18px]" strokeWidth={1.9} aria-hidden="true" />
                      )}
                    </button>
                  </div>
                </div>

                {error && (
                  <p role="alert" className="font-body text-body-sm text-error">
                    {error}
                  </p>
                )}

                {infoNotice && (
                  <div
                    role="status"
                    className="rounded bg-surface-container border border-outline-variant p-gutter-sm font-body text-body-sm text-on-surface-variant"
                  >
                    {infoNotice}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full inline-flex items-center justify-center min-h-[44px] rounded bg-primary text-on-primary font-label text-label-lg hover:opacity-90 disabled:opacity-60 disabled:cursor-not-allowed"
                >
                  {isSubmitting ? "Signing in..." : "Login to Retailer Dashboard"}
                </button>
              </form>
            ) : (
              <form
                className="flex flex-col gap-gutter-md"
                onSubmit={handleOtpSubmit}
                noValidate
              >
                <label className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-md text-on-surface">
                    Registered Indian mobile number
                  </span>
                  <div className="flex items-center gap-2">
                    <span className="min-h-[44px] px-3 rounded border border-outline-variant bg-surface-container flex items-center font-mono text-body-md text-on-surface shrink-0">
                      +91
                    </span>
                    <input
                      type="tel"
                      inputMode="tel"
                      autoComplete="tel-national"
                      value={phoneInput}
                      onChange={(e) => setPhoneInput(e.target.value)}
                      placeholder="10-digit mobile number"
                      className="w-full min-h-[44px] rounded border border-outline-variant bg-surface px-gutter-md py-gutter-sm text-base md:text-body-md text-on-surface tabular-nums focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                    />
                  </div>
                </label>

                {otpMode === "test" && (
                  <div className="rounded bg-surface-container border border-outline-variant p-gutter-sm font-body text-body-sm text-on-surface-variant">
                    Development test OTP mode: no real SMS is sent. Use a test
                    number configured in Supabase Dashboard.
                  </div>
                )}

                {!otpSent ? (
                  <button
                    type="button"
                    disabled={isSubmitting}
                    onClick={() => void handleSendOtp()}
                    className="w-full inline-flex items-center justify-center min-h-[44px] rounded bg-primary text-on-primary font-label text-label-lg hover:opacity-90 disabled:opacity-60"
                  >
                    {isSubmitting ? "Requesting OTP..." : "Send Verification Code"}
                  </button>
                ) : (
                  <>
                    <label className="flex flex-col gap-gutter-xs">
                      <div className="flex items-center justify-between">
                        <span className="font-label text-label-md text-on-surface">
                          6-digit OTP
                        </span>
                        <button
                          type="button"
                          disabled={resendSeconds > 0 || isSubmitting}
                          onClick={() => void handleSendOtp()}
                          className="font-label text-label-sm text-primary hover:underline disabled:text-on-surface-variant"
                        >
                          {resendSeconds > 0
                            ? `Resend in ${resendSeconds}s`
                            : "Resend OTP"}
                        </button>
                      </div>
                      <input
                        type="text"
                        inputMode="numeric"
                        autoComplete="one-time-code"
                        enterKeyHint="done"
                        maxLength={6}
                        value={otpInput}
                        onChange={(e) =>
                          setOtpInput(e.target.value.replace(/\D/g, ""))
                        }
                        className="w-full min-h-[44px] rounded border border-outline-variant bg-surface px-gutter-md py-gutter-sm font-mono text-base md:text-mono-md text-on-surface tracking-widest"
                      />
                    </label>

                    <button
                      type="submit"
                      disabled={isSubmitting}
                      className="w-full inline-flex items-center justify-center min-h-[44px] rounded bg-primary text-on-primary font-label text-label-lg hover:opacity-90 disabled:opacity-60 disabled:cursor-not-allowed"
                    >
                      {isSubmitting ? "Verifying..." : "Verify & Login"}
                    </button>
                  </>
                )}

                {error && (
                  <p role="alert" className="font-body text-body-sm text-error">
                    {error}
                  </p>
                )}

                {infoNotice && (
                  <p role="status" className="font-body text-body-sm text-on-surface-variant">
                    {infoNotice}
                  </p>
                )}
              </form>
            )}

            <div className="pt-gutter-sm border-t border-outline-variant flex flex-wrap items-center justify-between gap-gutter-sm">
              <Link
                href="/auth/retailer/register"
                className="min-h-[40px] inline-flex items-center font-label text-label-md text-primary hover:underline"
              >
                Create Retailer Account
              </Link>
              <Link
                href="/"
                className="min-h-[40px] inline-flex items-center font-label text-label-sm text-on-surface-variant hover:text-primary"
              >
                Role selection
              </Link>
            </div>
          </div>
        </main>
      </div>
    </RoleGuard>
  );
}
