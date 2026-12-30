"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Eye, EyeOff } from "lucide-react";
import { useRouter } from "next/navigation";
import { BrandLogo } from "@/components/ui/BrandLogo";
import { RoleGuard } from "@/components/ui/RoleGuard";
import { useStore } from "@/context/StoreContext";

export default function OwnerLoginPage() {
  const router = useRouter();
  const { loginRetailer, retailers, stores } = useStore();

  const [loginMode, setLoginMode] = useState<"password" | "otp">("password");
  const [identifier, setIdentifier] = useState("+91 98450 11223");
  const [password, setPassword] = useState("Kirana@2026");
  const [showPassword, setShowPassword] = useState(false);

  const [otpSent, setOtpSent] = useState(false);
  const [otpInput, setOtpInput] = useState("");
  const [mockOtp, setMockOtp] = useState<string | null>(null);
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

  const handlePasswordSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    if (!identifier.trim() || password.trim().length < 6) {
      setError("Enter your registered mobile/email and password (min 6 chars).");
      return;
    }
    setIsSubmitting(true);
    setInfoNotice("");
    const matched = loginRetailer(identifier, true);
    if (!matched) {
      setIsSubmitting(false);
      setError(
        "No retailer account matched that mobile, email, or Retailer ID. Select a demo retailer below or create a new retailer account."
      );
      return;
    }
    setError("");
    router.push("/owner");
  };

  const handleSendOtp = () => {
    if (!identifier.trim()) {
      setError("Enter your registered mobile number or email first.");
      return;
    }
    const code = String(Math.floor(100000 + Math.random() * 900000));
    setMockOtp(code);
    setOtpSent(true);
    setResendSeconds(30);
    setError("");
    setInfoNotice(
      "Development-only OTP simulation active. Real SMS is not sent."
    );
  };

  const handleOtpSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    if (!/^\d{6}$/.test(otpInput.trim())) {
      setError("Enter a 6-digit OTP code.");
      return;
    }
    if (mockOtp && otpInput.trim() !== mockOtp) {
      setError("OTP does not match the development simulation code.");
      return;
    }
    setIsSubmitting(true);
    const matched = loginRetailer(identifier, true);
    if (!matched) {
      setIsSubmitting(false);
      setError("No retailer account matched that identifier.");
      return;
    }
    setError("");
    router.push("/owner");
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
            <span className="px-gutter-sm py-0.5 rounded-full bg-surface-container text-on-surface-variant font-label text-label-sm">
              Development-only mock authentication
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
              Password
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
              Login using OTP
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
                  Registered mobile number, email ID, or Retailer ID
                </span>
                <input
                  type="text"
                  autoComplete="username"
                  enterKeyHint="next"
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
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
                  <button
                    type="button"
                    onClick={() =>
                      setInfoNotice(
                        "Development prototype: use the OTP tab or any 6+ character password for a listed demo retailer."
                      )
                    }
                    className="font-label text-label-sm text-primary hover:underline"
                  >
                    Forgot password?
                  </button>
                </div>
                <div className="relative flex items-center">
                  <input
                    id="retailer-password"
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
                  Registered mobile number or email ID
                </span>
                <input
                  type="text"
                  autoComplete="username"
                  enterKeyHint="next"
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
                        6-digit OTP
                      </span>
                      <button
                        type="button"
                        disabled={resendSeconds > 0}
                        onClick={handleSendOtp}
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

                  {mockOtp && (
                    <div className="rounded bg-accent-container border border-outline-variant p-gutter-sm flex items-center justify-between gap-gutter-sm">
                      <span className="font-body text-body-sm text-on-accent-container">
                        Dev mock OTP: <strong className="font-mono">{mockOtp}</strong>
                      </span>
                      <button
                        type="button"
                        onClick={() => setOtpInput(mockOtp)}
                        className="font-label text-label-sm text-on-accent-container underline"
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
            </form>
          )}

          {/* Prototype Demo Retailer Switcher */}
          <div className="rounded bg-surface-container-low border border-outline-variant p-gutter-md flex flex-col gap-gutter-xs">
            <span className="font-label text-label-sm text-on-surface-variant">
              Quick-fill demo retailers (isolated shop data):
            </span>
            <div className="flex flex-wrap gap-gutter-xs">
              {retailers.slice(0, 5).map((r) => {
                const st = stores.find((s) => s.id === r.shopId);
                return (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => {
                      setIdentifier(r.mobile);
                      setError("");
                    }}
                    className="min-h-[40px] px-gutter-sm py-1.5 rounded border border-outline-variant bg-surface text-on-surface font-body text-body-sm hover:border-primary"
                  >
                    {st?.name.split(" ")[0] ?? r.ownerName} ({r.applicationStatus})
                  </button>
                );
              })}
            </div>
          </div>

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
