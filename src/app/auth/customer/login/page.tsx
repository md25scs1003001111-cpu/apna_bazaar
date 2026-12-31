"use client";

import React, { Suspense, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Eye, EyeOff, KeyRound, ShieldCheck } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { BrandLogo } from "@/components/ui/BrandLogo";
import { RoleGuard } from "@/components/ui/RoleGuard";
import { useStore } from "@/context/StoreContext";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import type { AuthenticatedAccount } from "@/lib/auth/types";
import {
  formatAuthErrorMessage,
  isValidEmail,
  normalizeEmail,
  sanitizeRedirectPath,
} from "@/lib/auth/validation";

function CustomerLoginContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { syncAuthenticatedAccount } = useStore();
  const redirectTarget = sanitizeRedirectPath(
    searchParams.get("redirect"),
    "/home"
  );
  const isAdminRedirect = redirectTarget.startsWith("/admin");

  // Default to Customer ID + PIN; keep Supabase email/password available for /admin redirects
  const [customerCode, setCustomerCode] = useState("");
  const [pin, setPin] = useState("");
  const [showPin, setShowPin] = useState(false);

  // Admin-only Supabase Auth fallback
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleCustomerPinLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;

    const cleanCode = customerCode.trim().toUpperCase();
    if (!/^AB-CUS-\d{6,10}$/.test(cleanCode)) {
      setError("Enter a valid Customer ID (for example, AB-CUS-873532).");
      return;
    }
    if (!/^\d{6}$/.test(pin.trim())) {
      setError("Enter your 6-digit numeric PIN.");
      return;
    }

    setError("");
    setIsSubmitting(true);
    try {
      const res = await fetch("/api/auth/customer/login", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ customerCode: cleanCode, pin: pin.trim() }),
      });
      const data = (await res.json()) as {
        authenticated?: boolean;
        account?: AuthenticatedAccount;
        error?: string;
      };
      if (!res.ok || !data.authenticated || !data.account) {
        setError(data.error || "Invalid Customer ID or PIN.");
        return;
      }
      setPin("");
      syncAuthenticatedAccount(data.account, "customer");
      router.push(isAdminRedirect ? "/home" : redirectTarget);
      router.refresh();
    } catch {
      setError("Unable to reach the server right now. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleAdminPasswordLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;

    const cleanEmail = normalizeEmail(email);
    if (!isValidEmail(cleanEmail)) {
      setError("Enter a valid administrator email address.");
      return;
    }
    if (password.length < 6) {
      setError("Enter your password (at least 6 characters).");
      return;
    }

    setError("");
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

      const res = await fetch("/api/auth/me", { credentials: "include" });
      if (!res.ok) {
        setError("Could not verify your session. Please try again.");
        return;
      }
      const data = (await res.json()) as {
        authenticated?: boolean;
        account?: AuthenticatedAccount | null;
      };
      if (!data.authenticated || !data.account) {
        setError("No administrator profile is linked to this account.");
        return;
      }
      if (!data.account.roles.includes("admin")) {
        setError("This account does not have administrator permissions.");
        await fetch("/api/auth/logout", {
          method: "POST",
          credentials: "include",
          keepalive: true,
        });
        syncAuthenticatedAccount(null);
        return;
      }
      syncAuthenticatedAccount(data.account);
      router.push("/admin");
      router.refresh();
    } catch (err) {
      setError(formatAuthErrorMessage(err));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <RoleGuard allowedRole="customer">
      <div className="min-h-screen text-on-background flex flex-col">
        <header className="px-3 pt-3">
          <div className="max-w-3xl mx-auto glass-strong rounded-2xl px-4 py-2.5 flex items-center justify-between gap-gutter-sm">
            <Link
              href={isAdminRedirect ? "/" : "/auth/customer"}
              className="flex items-center gap-gutter-xs text-on-surface hover:text-primary"
            >
              <ArrowLeft className="w-[18px] h-[18px]" strokeWidth={1.9} aria-hidden="true" />
              <span className="font-label text-label-md">
                {isAdminRedirect ? "Back" : "Customer options"}
              </span>
            </Link>
            <span className="px-gutter-sm py-0.5 rounded-full bg-secondary-container text-on-secondary-container font-label text-label-sm">
              {isAdminRedirect ? "Admin Sign In" : "Customer Login"}
            </span>
          </div>
        </header>

        <main className="flex-1 flex items-center justify-center p-page-margin">
          <section className="w-full max-w-md glass-strong rounded-2xl p-gutter-lg sm:p-gutter-xl flex flex-col gap-gutter-lg floating-elevation">
            <div className="flex flex-col items-center text-center gap-gutter-sm">
              <BrandLogo size="lg" />
              <h1 className="font-headline text-headline-md text-on-surface">
                {isAdminRedirect ? "Administrator Sign In" : "Customer Sign In"}
              </h1>
              <p className="font-body text-body-md text-on-surface-variant">
                {isAdminRedirect
                  ? "Sign in with your Supabase-verified administrator email and password."
                  : "Enter your unique Customer ID and 6-digit secret PIN."}
              </p>
              <span className="px-gutter-sm py-0.5 rounded-full bg-secondary-container text-on-secondary-container font-label text-label-sm inline-flex items-center gap-1">
                {isAdminRedirect ? (
                  <>
                    <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                    Supabase Auth
                  </>
                ) : (
                  <>
                    <KeyRound className="w-3.5 h-3.5" aria-hidden="true" />
                    Customer ID + PIN
                  </>
                )}
              </span>
            </div>

            {isAdminRedirect ? (
              <form
                onSubmit={handleAdminPasswordLogin}
                className="flex flex-col gap-gutter-md"
                noValidate
              >
                <label className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-md text-on-surface">
                    Administrator Email
                  </span>
                  <input
                    type="email"
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="admin@apnabazaar.in"
                    className="w-full min-h-[44px] rounded border border-outline-variant bg-surface px-gutter-md py-gutter-sm text-base md:text-body-md text-on-surface focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                  />
                </label>

                <label className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-md text-on-surface">
                    Password
                  </span>
                  <div className="relative flex items-center">
                    <input
                      type={showPassword ? "text" : "password"}
                      autoComplete="current-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Enter your password"
                      className="w-full min-h-[44px] rounded border border-outline-variant bg-surface px-gutter-md py-gutter-sm pr-12 text-base md:text-body-md text-on-surface focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={showPassword ? "Hide password" : "Show password"}
                      className="absolute right-0 w-[44px] h-[44px] flex items-center justify-center text-on-surface-variant hover:text-on-surface"
                    >
                      {showPassword ? (
                        <EyeOff className="w-[18px] h-[18px]" strokeWidth={1.9} />
                      ) : (
                        <Eye className="w-[18px] h-[18px]" strokeWidth={1.9} />
                      )}
                    </button>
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
                  className="w-full min-h-[44px] rounded bg-primary text-on-primary font-label text-label-lg hover:opacity-90 disabled:opacity-60"
                >
                  {isSubmitting ? "Signing in..." : "Sign In"}
                </button>
              </form>
            ) : (
              <form
                onSubmit={handleCustomerPinLogin}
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
                    autoComplete="username"
                    spellCheck={false}
                    enterKeyHint="next"
                    value={customerCode}
                    onChange={(e) => setCustomerCode(e.target.value.toUpperCase())}
                    placeholder="AB-CUS-873532"
                    className="w-full min-h-[44px] rounded border border-outline-variant bg-surface px-gutter-md py-gutter-sm text-base md:text-body-md font-mono tracking-wide text-on-surface focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                  />
                </label>

                <label className="flex flex-col gap-gutter-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-label text-label-md text-on-surface">
                      6-Digit Secret PIN
                    </span>
                    <Link
                      href="/auth/customer/forgot-pin"
                      className="font-label text-label-sm text-primary hover:underline"
                    >
                      Forgot PIN?
                    </Link>
                  </div>
                  <div className="relative flex items-center">
                    <input
                      type={showPin ? "text" : "password"}
                      inputMode="numeric"
                      pattern="[0-9]*"
                      maxLength={6}
                      autoComplete="current-password"
                      enterKeyHint="done"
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
                  {isSubmitting ? "Signing in..." : "Sign In"}
                </button>

                <div className="pt-gutter-sm border-t border-outline-variant flex flex-col gap-gutter-xs text-center">
                  <p className="font-body text-body-sm text-on-surface-variant">
                    New to Apna Bazaar?{" "}
                    <Link
                      href="/auth/customer/register"
                      className="font-label text-primary hover:underline"
                    >
                      Create Customer Account
                    </Link>
                  </p>
                  <p className="font-body text-body-sm text-on-surface-variant">
                    Existing email/phone account?{" "}
                    <Link
                      href="/auth/customer/migrate-pin"
                      className="font-label text-primary hover:underline"
                    >
                      Set up Customer ID + PIN
                    </Link>
                  </p>
                </div>
              </form>
            )}
          </section>
        </main>
      </div>
    </RoleGuard>
  );
}

export default function CustomerLoginPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-background" />}>
      <CustomerLoginContent />
    </Suspense>
  );
}
