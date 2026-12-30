"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Eye, EyeOff } from "lucide-react";
import { useRouter } from "next/navigation";
import { BrandLogo } from "@/components/ui/BrandLogo";
import { RoleGuard } from "@/components/ui/RoleGuard";
import { useStore } from "@/context/StoreContext";

export default function CustomerLoginPage() {
  const router = useRouter();
  const { loginCustomer } = useStore();

  const [loginMode, setLoginMode] = useState<"password" | "otp">("password");
  const [identifier, setIdentifier] = useState("+91 98204 51290");
  const [password, setPassword] = useState("Apna@2026");
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);

  const [otpSent, setOtpSent] = useState(false);
  const [otpInput, setOtpInput] = useState("");
  const [generatedMockOtp, setGeneratedMockOtp] = useState<string | null>(null);
  const [resendSeconds, setResendSeconds] = useState(0);

  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (resendSeconds <= 0) return;
    const timer = window.setTimeout(() => {
      setResendSeconds((s) => Math.max(0, s - 1));
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [resendSeconds]);

  const validateIdentifier = (val: string) => {
    const trimmed = val.trim();
    if (!trimmed) return false;
    if (trimmed.includes("@")) {
      return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed);
    }
    const digits = trimmed.replace(/\D/g, "");
    return digits.length >= 10;
  };

  const handlePasswordLogin = (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    if (!validateIdentifier(identifier)) {
      setError("Enter a valid 10-digit mobile number or email address.");
      return;
    }
    if (password.trim().length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }
    setError("");
    setNotice("");
    setIsSubmitting(true);
    try {
      loginCustomer(identifier, rememberMe);
      router.push("/home");
    } catch {
      setIsSubmitting(false);
      setError("Unable to sign in right now. Please try again.");
    }
  };

  const handleSendOtp = () => {
    if (!validateIdentifier(identifier)) {
      setError("Enter your registered mobile number or email first.");
      return;
    }
    setError("");
    const code = String(Math.floor(100000 + Math.random() * 900000));
    setGeneratedMockOtp(code);
    setOtpSent(true);
    setResendSeconds(30);
    setNotice(
      "Development-only OTP simulation activated. No real SMS has been sent."
    );
  };

  const handleVerifyOtpLogin = (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    if (!/^\d{6}$/.test(otpInput.trim())) {
      setError("Enter a 6-digit verification code.");
      return;
    }
    if (generatedMockOtp && otpInput.trim() !== generatedMockOtp) {
      setError("Invalid OTP code. Check the development simulation helper.");
      return;
    }
    setError("");
    setIsSubmitting(true);
    try {
      loginCustomer(identifier, rememberMe);
      router.push("/home");
    } catch {
      setIsSubmitting(false);
      setError("Unable to verify OTP right now. Please try again.");
    }
  };

  return (
    <RoleGuard allowedRole="customer">
    <div className="min-h-screen text-on-background flex flex-col">
      <header className="px-3 pt-3">
        <div className="max-w-3xl mx-auto glass-strong rounded-2xl px-4 py-2.5 flex items-center justify-between gap-gutter-sm">
          <Link href="/auth/customer" className="flex items-center gap-gutter-xs text-on-surface hover:text-primary">
            <ArrowLeft className="w-[18px] h-[18px]" strokeWidth={1.9} aria-hidden="true" />
            <span className="font-label text-label-md">Customer options</span>
          </Link>
          <span className="px-gutter-sm py-0.5 rounded-full bg-secondary-container text-on-secondary-container font-label text-label-sm">
            Customer Login
          </span>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center p-page-margin">
        <section className="w-full max-w-md glass-strong rounded-2xl p-gutter-lg sm:p-gutter-xl flex flex-col gap-gutter-lg floating-elevation">
          <div className="flex flex-col items-center text-center gap-gutter-sm">
            <BrandLogo size="lg" />
            <h1 className="font-headline text-headline-md text-on-surface">
              Customer Sign In
            </h1>
            <p className="font-body text-body-md text-on-surface-variant">
              Sign in to access nearby stores, saved staples, and basket price
              comparison.
            </p>
            <span className="px-gutter-sm py-0.5 rounded-full bg-surface-container text-on-surface-variant font-label text-label-sm">
              Development-only mock authentication
            </span>
          </div>

          {/* Password / OTP Mode Toggle */}
          <div className="grid grid-cols-2 rounded bg-surface-container p-1 border border-outline-variant">
            <button
              type="button"
              onClick={() => {
                setLoginMode("password");
                setError("");
                setNotice("");
              }}
              className={`min-h-[44px] py-gutter-xs rounded font-label text-label-md transition-colors duration-state-change ${
                loginMode === "password"
                  ? "bg-surface text-primary border border-outline-variant"
                  : "text-on-surface-variant hover:text-on-surface"
              }`}
            >
              Password
            </button>
            <button
              type="button"
              onClick={() => {
                setLoginMode("otp");
                setError("");
                setNotice("");
              }}
              className={`min-h-[44px] py-gutter-xs rounded font-label text-label-md transition-colors duration-state-change ${
                loginMode === "otp"
                  ? "bg-surface text-primary border border-outline-variant"
                  : "text-on-surface-variant hover:text-on-surface"
              }`}
            >
              Login using OTP
            </button>
          </div>

          {loginMode === "password" ? (
            <form
              className="flex flex-col gap-gutter-md"
              onSubmit={handlePasswordLogin}
              noValidate
            >
              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-on-surface">
                  Registered mobile number or email
                </span>
                <input
                  type="text"
                  autoComplete="username"
                  enterKeyHint="next"
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder="+91 98204 51290 or email"
                  className="w-full min-h-[44px] rounded border border-outline-variant bg-surface px-gutter-md py-gutter-sm text-base md:text-body-md text-on-surface focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                />
              </label>

              <div className="flex flex-col gap-gutter-xs">
                <div className="flex items-center justify-between">
                  <label
                    htmlFor="customer-login-password"
                    className="font-label text-label-md text-on-surface"
                  >
                    Password
                  </label>
                  <button
                    type="button"
                    onClick={() =>
                      setNotice(
                        "Development prototype: use the OTP tab or any 6+ character password to sign in as a returning customer."
                      )
                    }
                    className="font-label text-label-sm text-primary hover:underline"
                  >
                    Forgot Password?
                  </button>
                </div>
                <div className="relative flex items-center">
                  <input
                    id="customer-login-password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="current-password"
                    enterKeyHint="done"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full min-h-[44px] rounded border border-outline-variant bg-surface pl-gutter-md pr-12 py-gutter-sm text-base md:text-body-md text-on-surface focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((s) => !s)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    className="absolute right-0 w-11 h-11 flex items-center justify-center text-on-surface-variant hover:text-primary font-label text-label-sm"
                  >
                    {showPassword ? (
                      <EyeOff className="w-[18px] h-[18px]" strokeWidth={1.9} aria-hidden="true" />
                    ) : (
                      <Eye className="w-[18px] h-[18px]" strokeWidth={1.9} aria-hidden="true" />
                    )}
                  </button>
                </div>
              </div>

              <label className="flex items-center gap-gutter-sm cursor-pointer">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="rounded border-outline-variant text-primary focus:ring-primary"
                />
                <span className="font-body text-body-sm text-on-surface">
                  Remember me on this device
                </span>
              </label>

              {error && (
                <p role="alert" className="font-body text-body-sm text-error">
                  {error}
                </p>
              )}

              {notice && (
                <div
                  role="status"
                  className="rounded bg-surface-container border border-outline-variant p-gutter-sm font-body text-body-sm text-on-surface-variant"
                >
                  {notice}
                </div>
              )}

              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full inline-flex items-center justify-center min-h-[44px] rounded bg-primary text-on-primary font-label text-label-lg hover:opacity-90 disabled:opacity-60 disabled:cursor-not-allowed"
              >
                {isSubmitting ? "Signing in..." : "Login"}
              </button>
            </form>
          ) : (
            <form
              className="flex flex-col gap-gutter-md"
              onSubmit={handleVerifyOtpLogin}
              noValidate
            >
              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-on-surface">
                  Registered mobile number or email
                </span>
                <input
                  type="text"
                  autoComplete="username"
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  className="w-full min-h-[44px] rounded border border-outline-variant bg-surface px-gutter-md py-gutter-sm text-base md:text-body-md text-on-surface focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                />
              </label>

              {!otpSent ? (
                <button
                  type="button"
                  onClick={handleSendOtp}
                  className="w-full inline-flex items-center justify-center min-h-[44px] rounded bg-primary text-on-primary font-label text-label-lg hover:opacity-90"
                >
                  Request Development OTP
                </button>
              ) : (
                <>
                  <label className="flex flex-col gap-gutter-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-label text-label-md text-on-surface">
                        6-digit verification code
                      </span>
                      <button
                        type="button"
                        disabled={resendSeconds > 0}
                        onClick={handleSendOtp}
                        className="font-label text-label-sm text-primary hover:underline disabled:text-on-surface-variant disabled:no-underline"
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
                      placeholder="Enter 6-digit OTP"
                      className="w-full min-h-[44px] rounded border border-outline-variant bg-surface px-gutter-md py-gutter-sm font-mono text-base md:text-mono-md text-on-surface tracking-widest focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                    />
                  </label>

                  {generatedMockOtp && (
                    <div className="rounded bg-accent-container border border-outline-variant p-gutter-sm flex items-center justify-between gap-gutter-sm">
                      <span className="font-body text-body-sm text-on-accent-container">
                        Dev-only mock OTP (not sent via SMS):{" "}
                        <strong className="font-mono">{generatedMockOtp}</strong>
                      </span>
                      <button
                        type="button"
                        onClick={() => setOtpInput(generatedMockOtp)}
                        className="font-label text-label-sm text-on-accent-container underline shrink-0"
                      >
                        Auto-fill
                      </button>
                    </div>
                  )}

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

              {notice && (
                <p className="font-body text-body-sm text-on-surface-variant">
                  {notice}
                </p>
              )}
            </form>
          )}

          <div className="pt-gutter-md border-t border-outline-variant flex flex-wrap items-center justify-between gap-gutter-sm">
            <Link
              href="/auth/customer/register"
              className="min-h-[40px] inline-flex items-center font-label text-label-md text-primary hover:underline"
            >
              Create New Account
            </Link>
            <Link
              href="/"
              className="min-h-[40px] inline-flex items-center font-label text-label-sm text-on-surface-variant hover:text-primary"
            >
              Role selection
            </Link>
          </div>
        </section>
      </main>
    </div>
    </RoleGuard>
  );
}
