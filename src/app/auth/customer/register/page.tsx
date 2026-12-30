"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { CheckCircle2, Eye, EyeOff, LocateFixed, Navigation } from "lucide-react";
import { useRouter } from "next/navigation";
import { BrandLogo } from "@/components/ui/BrandLogo";
import { RoleGuard } from "@/components/ui/RoleGuard";
import { useStore } from "@/context/StoreContext";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { getPhoneOtpMode } from "@/lib/supabase/config";
import type { AuthenticatedAccount } from "@/lib/auth/types";
import {
  formatAuthErrorMessage,
  formatIndianPhoneDisplay,
  getPasswordStrength,
  isValidEmail,
  isValidOtpCode,
  isValidPinCode,
  normalizeEmail,
  normalizeIndianPhoneE164,
  validatePassword,
} from "@/lib/auth/validation";
import { AddressType, GeoLocationInfo } from "@/types";

const MANUAL_AREAS = [
  { label: "Indiranagar, Bengaluru 560038", area: "Indiranagar", city: "Bengaluru", pinCode: "560038" },
  { label: "Domlur, Bengaluru 560071", area: "Domlur", city: "Bengaluru", pinCode: "560071" },
  { label: "Jeevan Bima Nagar, Bengaluru 560075", area: "Jeevan Bima Nagar", city: "Bengaluru", pinCode: "560075" },
  { label: "Koramangala, Bengaluru 560034", area: "Koramangala", city: "Bengaluru", pinCode: "560034" },
];

const CUSTOMER_REG_DRAFT_KEY = "apna_bazaar_pending_customer_reg";

export default function CustomerRegisterPage() {
  const router = useRouter();
  const { syncAuthenticatedAccount } = useStore();
  const otpMode = getPhoneOtpMode();

  const [step, setStep] = useState<1 | 2 | 3 | 4 | 5>(1);
  const [authMethod, setAuthMethod] = useState<"email" | "phone">("email");

  // Step 1: Personal Info (passwords kept strictly in local memory, never persisted!)
  const [fullName, setFullName] = useState("");
  const [mobile, setMobile] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  // Step 2: Verification (real Supabase Auth — Email confirmation or Test Phone OTP)
  const [otpInput, setOtpInput] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [otpVerified, setOtpVerified] = useState(false);
  const [awaitingEmailConfirm, setAwaitingEmailConfirm] = useState(false);
  const [resendTimer, setResendTimer] = useState(0);
  const [verificationNotice, setVerificationNotice] = useState("");

  // Step 3: Address Info
  const [houseNumber, setHouseNumber] = useState("");
  const [street, setStreet] = useState("");
  const [area, setArea] = useState("Indiranagar");
  const [landmark, setLandmark] = useState("");
  const [city, setCity] = useState("Bengaluru");
  const [stateName, setStateName] = useState("Karnataka");
  const [pinCode, setPinCode] = useState("560038");
  const [addressType, setAddressType] = useState<AddressType>("Home");

  // Step 4: Location Access
  const [locationMode, setLocationMode] = useState<
    "none" | "gps" | "manual" | "skipped"
  >("none");
  const [locationInfo, setLocationInfo] = useState<GeoLocationInfo | undefined>(
    undefined
  );
  const [geoLoading, setGeoLoading] = useState(false);
  const [geoStatusMessage, setGeoStatusMessage] = useState("");

  // Step 5: Created Customer ID
  const [createdCustomerId, setCreatedCustomerId] = useState("");

  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, [step]);

  // Resume safely after clicking an email confirmation link in the same browser.
  // Never stores passwords or OTP codes — only non-sensitive name/phone/email draft.
  useEffect(() => {
    let active = true;
    fetch("/api/auth/me", { credentials: "include" })
      .then(async (res) => {
        if (!active) return;
        try {
          const raw = window.sessionStorage.getItem(CUSTOMER_REG_DRAFT_KEY);
          if (raw) {
            const draft = JSON.parse(raw) as {
              fullName?: string;
              mobile?: string;
              email?: string;
              authMethod?: "email" | "phone";
            };
            if (draft.fullName) setFullName(draft.fullName);
            if (draft.mobile) setMobile(draft.mobile);
            if (draft.email) setEmail(draft.email);
            if (draft.authMethod) setAuthMethod(draft.authMethod);
          }
        } catch {
          // Ignore corrupt sessionStorage
        }

        if (!res.ok) return;
        const data = (await res.json()) as {
          authenticated?: boolean;
          needsProvisioning?: boolean;
          authUser?: {
            email?: string | null;
            phone?: string | null;
            emailVerified?: boolean;
            phoneVerified?: boolean;
          };
        };
        if (
          data.authenticated &&
          data.needsProvisioning &&
          (data.authUser?.emailVerified || data.authUser?.phoneVerified)
        ) {
          if (data.authUser.email) setEmail(data.authUser.email);
          if (data.authUser.phone) setMobile(data.authUser.phone);
          setOtpVerified(true);
          setAwaitingEmailConfirm(false);
          setVerificationNotice(
            "Your account is verified. Complete your address and location to finish setup."
          );
          setStep(3);
        }
      })
      .catch(() => undefined);

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (resendTimer <= 0) return;
    const id = window.setTimeout(
      () => setResendTimer((t) => Math.max(0, t - 1)),
      1000
    );
    return () => window.clearTimeout(id);
  }, [resendTimer]);

  const passwordStrength = getPasswordStrength(password);

  const sendSupabasePhoneOtp = async () => {
    const e164 = normalizeIndianPhoneE164(mobile);
    if (!e164) {
      setError("Enter a valid 10-digit Indian mobile number starting with 6–9.");
      return false;
    }
    const supabase = createSupabaseBrowserClient();
    const { error: otpError } = await supabase.auth.signInWithOtp({
      phone: e164,
    });
    if (otpError) {
      setError(formatAuthErrorMessage(otpError));
      return false;
    }
    setOtpSent(true);
    setOtpInput("");
    setResendTimer(60);
    setVerificationNotice(
      otpMode === "test"
        ? "Test OTP mode active: no real SMS was sent. Enter the fixed code configured for this test number in Supabase Auth."
        : "A 6-digit verification code has been sent to your mobile number."
    );
    return true;
  };

  const handleStep1Next = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;

    const e164 = normalizeIndianPhoneE164(mobile);
    if (fullName.trim().length < 2) {
      setError("Enter your full name (at least 2 characters).");
      return;
    }
    if (!e164) {
      setError("Enter a valid 10-digit Indian mobile number starting with 6–9.");
      return;
    }

    if (authMethod === "email") {
      if (!isValidEmail(email)) {
        setError("Enter a valid email address for email & password signup.");
        return;
      }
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
      setVerificationNotice("");
      setIsSubmitting(true);
      try {
        const supabase = createSupabaseBrowserClient();
        const { data, error: signUpError } = await supabase.auth.signUp({
          email: normalizeEmail(email),
          password,
          options: {
            emailRedirectTo: `${window.location.origin}/auth/confirm?next=/auth/customer/register`,
          },
        });
        if (signUpError) {
          setError(formatAuthErrorMessage(signUpError));
          return;
        }
        setPassword("");
        setConfirmPassword("");
        try {
          window.sessionStorage.setItem(
            CUSTOMER_REG_DRAFT_KEY,
            JSON.stringify({
              fullName: fullName.trim(),
              mobile: mobile.trim(),
              email: normalizeEmail(email),
              authMethod: "email",
            })
          );
        } catch {
          // Ignore storage errors
        }
        if (data.session) {
          setOtpVerified(true);
          setAwaitingEmailConfirm(false);
          setVerificationNotice("Email verified and session created.");
          setStep(3);
        } else {
          setAwaitingEmailConfirm(true);
          setVerificationNotice(
            "Confirmation email sent via Supabase Auth. Click the link in your inbox, then verify below to continue."
          );
          setStep(2);
        }
      } catch (err) {
        setError(formatAuthErrorMessage(err));
      } finally {
        setIsSubmitting(false);
      }
      return;
    }

    setError("");
    setVerificationNotice("");
    setIsSubmitting(true);
    try {
      const ok = await sendSupabasePhoneOtp();
      if (ok) setStep(2);
    } catch (err) {
      setError(formatAuthErrorMessage(err));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleStep2Verify = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;

    if (authMethod === "email") {
      setError("");
      setIsSubmitting(true);
      try {
        const supabase = createSupabaseBrowserClient();
        const { data } = await supabase.auth.getUser();
        if (!data.user) {
          setError(
            "No verified session was found in this browser yet. If you already clicked the confirmation link (for example in an email app or another tab), tap 'Already Confirmed? Sign In' below to continue."
          );
          return;
        }
        if (!data.user.email_confirmed_at) {
          setError(
            "Your email is not confirmed yet. Please open the confirmation link sent to your inbox, then try again."
          );
          return;
        }
        setOtpVerified(true);
        setAwaitingEmailConfirm(false);
        setStep(3);
      } catch (err) {
        setError(formatAuthErrorMessage(err));
      } finally {
        setIsSubmitting(false);
      }
      return;
    }

    const e164 = normalizeIndianPhoneE164(mobile);
    if (!e164) {
      setError("Invalid Indian mobile number.");
      return;
    }
    if (!isValidOtpCode(otpInput)) {
      setError("Enter the 6-digit verification code.");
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
      setOtpVerified(true);
      setOtpInput("");
      setStep(3);
    } catch (err) {
      setError(formatAuthErrorMessage(err));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleStep3Next = (e: React.FormEvent) => {
    e.preventDefault();
    if (
      !houseNumber.trim() ||
      !street.trim() ||
      !area.trim() ||
      !city.trim() ||
      !stateName.trim()
    ) {
      setError("Complete all required address fields.");
      return;
    }
    if (!isValidPinCode(pinCode)) {
      setError("Enter a valid 6-digit Indian PIN code.");
      return;
    }
    setError("");
    setStep(4);
  };

  const handleUseCurrentLocation = () => {
    setError("");
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setGeoStatusMessage(
        "Browser geolocation is not supported here. You can enter your area manually or skip."
      );
      setLocationMode("manual");
      return;
    }
    setGeoLoading(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setGeoLoading(false);
        const loc: GeoLocationInfo = {
          label: `${area}, ${city} ${pinCode} (GPS)`,
          area,
          city,
          pinCode,
          lat: Number(pos.coords.latitude.toFixed(5)),
          lng: Number(pos.coords.longitude.toFixed(5)),
          source: "gps",
        };
        setLocationInfo(loc);
        setLocationMode("gps");
        setGeoStatusMessage(
          `Location captured (${loc.lat}, ${loc.lng}). Nearby stores in ${area} are ready.`
        );
      },
      () => {
        setGeoLoading(false);
        setLocationMode("manual");
        setGeoStatusMessage(
          "Location permission declined or unavailable. Select your neighbourhood manually or skip."
        );
      },
      { timeout: 6000 }
    );
  };

  const handleCompleteRegistration = async (overrideLoc?: GeoLocationInfo) => {
    if (isSubmitting) return;
    setError("");
    setIsSubmitting(true);
    try {
      const finalLoc =
        overrideLoc ??
        locationInfo ?? {
          label: `${area}, ${city} ${pinCode}`,
          area,
          city,
          pinCode,
          source: locationMode === "skipped" ? "skipped" : "manual",
        };

      const res = await fetch("/api/auth/provision/customer", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          fullName: fullName.trim(),
          phone: normalizeIndianPhoneE164(mobile) ?? undefined,
          address: {
            houseNumber: houseNumber.trim(),
            street: street.trim(),
            area: area.trim(),
            landmark: landmark.trim() || undefined,
            city: city.trim(),
            state: stateName.trim(),
            pinCode: pinCode.trim(),
            addressType,
          },
          location: finalLoc,
        }),
      });

      const data = (await res.json()) as {
        account?: AuthenticatedAccount;
        error?: string;
      };

      if (!res.ok || !data.account?.customer) {
        setError(data.error ?? "Could not complete customer provisioning.");
        return;
      }

      setPassword("");
      setConfirmPassword("");
      setOtpInput("");
      try {
        window.sessionStorage.removeItem(CUSTOMER_REG_DRAFT_KEY);
      } catch {
        // Ignore storage errors
      }

      syncAuthenticatedAccount(data.account, "customer");
      setCreatedCustomerId(data.account.customer.customerCode);
      setStep(5);
    } catch (err) {
      setError(formatAuthErrorMessage(err));
    } finally {
      setIsSubmitting(false);
    }
  };

  const stepsMeta = [
    "Personal",
    "Verify Mobile",
    "Address",
    "Location",
    "Complete",
  ];

  return (
    <RoleGuard allowedRole="customer">
    <div className="min-h-screen bg-background text-on-background flex flex-col">
      <header className="bg-surface border-b border-outline-variant">
        <div className="max-w-3xl mx-auto px-page-margin py-gutter-md flex flex-wrap items-center justify-between gap-gutter-sm">
          <Link href="/auth/customer" className="flex items-center gap-gutter-sm shrink-0">
            <BrandLogo size="sm" />
            <span className="font-headline text-title-md text-on-surface">
              Apna Bazaar
            </span>
          </Link>
          <span className="px-gutter-sm py-0.5 rounded-full bg-secondary-container text-on-secondary-container font-label text-label-sm">
            Step {step} of 5 · {stepsMeta[step - 1]}
          </span>
        </div>
      </header>

      <main className="flex-1 max-w-2xl w-full mx-auto px-page-margin py-gutter-xl flex flex-col gap-gutter-lg">
        {/* Progress Indicator */}
        <ol
          aria-label="Registration steps"
          className="grid grid-cols-5 gap-gutter-xs"
        >
          {stepsMeta.map((label, idx) => {
            const num = (idx + 1) as 1 | 2 | 3 | 4 | 5;
            const done = step > num;
            const active = step === num;
            return (
              <li key={label} className="flex flex-col gap-1">
                <div
                  className={`h-1.5 rounded-full ${
                    done || active ? "bg-primary" : "bg-outline-variant"
                  }`}
                />
                <span
                  className={`font-label text-label-sm truncate ${
                    active
                      ? "text-primary"
                      : done
                        ? "text-on-surface"
                        : "text-on-surface-variant"
                  }`}
                >
                  {num}. {label}
                </span>
              </li>
            );
          })}
        </ol>

        {/* Step 1: Personal Information */}
        {step === 1 && (
          <form
            onSubmit={handleStep1Next}
            className="rounded-lg bg-surface border border-outline-variant p-gutter-lg sm:p-gutter-xl flex flex-col gap-gutter-md"
            noValidate
          >
            <div>
              <h1 className="font-headline text-headline-md text-on-surface">
                Personal Information
              </h1>
              <p className="font-body text-body-sm text-on-surface-variant">
                Create your Customer account to browse nearby kiranas and compare
                prices.
              </p>
            </div>

            <div className="grid grid-cols-2 rounded bg-surface-container p-1 border border-outline-variant">
              <button
                type="button"
                onClick={() => {
                  setAuthMethod("email");
                  setError("");
                }}
                className={`min-h-[44px] py-gutter-xs rounded font-label text-label-md ${
                  authMethod === "email"
                    ? "bg-surface text-primary border border-outline-variant"
                    : "text-on-surface-variant"
                }`}
              >
                Email &amp; Password
              </button>
              <button
                type="button"
                onClick={() => {
                  setAuthMethod("phone");
                  setError("");
                }}
                className={`min-h-[44px] py-gutter-xs rounded font-label text-label-md ${
                  authMethod === "phone"
                    ? "bg-surface text-primary border border-outline-variant"
                    : "text-on-surface-variant"
                }`}
              >
                Mobile OTP ({otpMode === "test" ? "Test" : "SMS"})
              </button>
            </div>

            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-on-surface">
                Full Name *
              </span>
              <input
                type="text"
                autoComplete="name"
                enterKeyHint="next"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="e.g. Rohan Kulkarni"
                className="w-full min-h-[44px] rounded border border-outline-variant bg-surface px-gutter-md py-gutter-sm text-base md:text-body-md text-on-surface focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
              />
            </label>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-on-surface">
                  Mobile Number *
                </span>
                <input
                  type="tel"
                  inputMode="tel"
                  autoComplete="tel"
                  enterKeyHint="next"
                  value={mobile}
                  onChange={(e) => setMobile(e.target.value)}
                  placeholder="10-digit Indian mobile"
                  className="w-full min-h-[44px] rounded border border-outline-variant bg-surface px-gutter-md py-gutter-sm text-base md:text-body-md text-on-surface tabular-nums focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                />
              </label>

              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-on-surface">
                  Email Address (optional)
                </span>
                <input
                  type="email"
                  autoComplete="email"
                  enterKeyHint="next"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="rohan@example.in"
                  className="w-full min-h-[44px] rounded border border-outline-variant bg-surface px-gutter-md py-gutter-sm text-base md:text-body-md text-on-surface focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                />
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
              <label className="flex flex-col gap-gutter-xs">
                <div className="flex items-center justify-between">
                  <span className="font-label text-label-md text-on-surface">
                    Password *
                  </span>
                  {passwordStrength.label && (
                    <span
                      className={`font-label text-label-sm ${passwordStrength.tone}`}
                    >
                      {passwordStrength.label}
                    </span>
                  )}
                </div>
                <div className="relative flex items-center">
                  <input
                    type={showPassword ? "text" : "password"}
                    autoComplete="new-password"
                    enterKeyHint="next"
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
                  Confirm Password *
                </span>
                <input
                  type={showPassword ? "text" : "password"}
                  autoComplete="new-password"
                  enterKeyHint="done"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter password"
                  className="w-full min-h-[44px] rounded border border-outline-variant bg-surface px-gutter-md py-gutter-sm text-base md:text-body-md text-on-surface focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                />
              </label>
            </div>

            {error && (
              <p role="alert" className="font-body text-body-sm text-error">
                {error}
              </p>
            )}

            <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-between gap-gutter-sm pt-gutter-sm border-t border-outline-variant">
              <Link
                href="/auth/customer/login"
                className="min-h-[44px] inline-flex items-center justify-center sm:justify-start font-label text-label-md text-primary hover:underline"
              >
                Already have an account?
              </Link>
              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full sm:w-auto px-gutter-xl min-h-[44px] rounded bg-primary text-on-primary font-label text-label-lg hover:opacity-90 disabled:opacity-60"
              >
                {isSubmitting
                  ? "Submitting..."
                  : authMethod === "email"
                    ? "Continue to Email Verification"
                    : "Continue to Mobile Verification"}
              </button>
            </div>
          </form>
        )}

        {/* Step 2: Real Supabase Auth Verification */}
        {step === 2 && (
          <form
            onSubmit={handleStep2Verify}
            className="rounded-lg bg-surface border border-outline-variant p-gutter-lg sm:p-gutter-xl flex flex-col gap-gutter-md"
            noValidate
          >
            <div>
              <h1 className="font-headline text-headline-md text-on-surface">
                {authMethod === "email"
                  ? "Verify Your Email Address"
                  : "Verify Mobile Number"}
              </h1>
              <p className="font-body text-body-md text-on-surface-variant">
                {authMethod === "email" ? (
                  <>
                    A confirmation email was sent to{" "}
                    <span className="font-mono text-on-surface">
                      {normalizeEmail(email)}
                    </span>
                    . Unverified emails are not accepted as verified.
                  </>
                ) : (
                  <>
                    Verifying{" "}
                    <span className="font-mono text-on-surface">
                      {formatIndianPhoneDisplay(mobile)}
                    </span>{" "}
                    via Supabase Auth ({otpMode === "test" ? "Test OTP Mode — no real SMS sent" : "SMS OTP"}).
                  </>
                )}
              </p>
            </div>

            {verificationNotice && (
              <div
                role="status"
                className="rounded bg-surface-container border border-outline-variant p-gutter-md font-body text-body-sm text-on-surface-variant"
              >
                {verificationNotice}
              </div>
            )}

            {authMethod === "phone" && (
              <label className="flex flex-col gap-gutter-xs">
                <div className="flex items-center justify-between">
                  <span className="font-label text-label-md text-on-surface">
                    Enter 6-digit OTP
                  </span>
                  <button
                    type="button"
                    disabled={resendTimer > 0 || isSubmitting}
                    onClick={() => void sendSupabasePhoneOtp()}
                    className="font-label text-label-sm text-primary hover:underline disabled:text-on-surface-variant disabled:no-underline"
                  >
                    {resendTimer > 0
                      ? `Resend OTP in ${resendTimer}s`
                      : otpSent
                        ? "Resend OTP"
                        : "Send OTP"}
                  </button>
                </div>
                <input
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  enterKeyHint="done"
                  maxLength={6}
                  value={otpInput}
                  onChange={(e) => setOtpInput(e.target.value.replace(/\D/g, ""))}
                  placeholder="6-digit code"
                  className="w-full min-h-[44px] rounded border border-outline-variant bg-surface px-gutter-md py-gutter-sm font-mono text-base md:text-mono-md text-on-surface tracking-widest focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                />
              </label>
            )}

            {awaitingEmailConfirm && authMethod === "email" && (
              <div className="flex flex-col gap-2">
                <p className="font-body text-body-sm text-on-surface-variant">
                  Once you click the confirmation link in your email, press{" "}
                  <strong>I&apos;ve Verified My Email</strong> below to continue.
                </p>
                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    disabled={resendTimer > 0 || isSubmitting}
                    onClick={async () => {
                      const cleanEmail = normalizeEmail(email);
                      if (!isValidEmail(cleanEmail)) return;
                      setError("");
                      const supabase = createSupabaseBrowserClient();
                      const { error: resendErr } = await supabase.auth.resend({
                        type: "signup",
                        email: cleanEmail,
                        options: {
                          emailRedirectTo: `${window.location.origin}/auth/confirm?next=/auth/customer/register`,
                        },
                      });
                      if (resendErr) {
                        setError(formatAuthErrorMessage(resendErr));
                        return;
                      }
                      setResendTimer(60);
                      setVerificationNotice("Fresh confirmation email sent.");
                    }}
                    className="font-label text-label-sm text-primary hover:underline disabled:text-on-surface-variant disabled:no-underline"
                  >
                    {resendTimer > 0
                      ? `Resend email in ${resendTimer}s`
                      : "Resend confirmation email"}
                  </button>
                  <Link
                    href="/auth/customer/login"
                    className="font-label text-label-sm text-primary hover:underline"
                  >
                    Already Confirmed? Sign In
                  </Link>
                </div>
              </div>
            )}

            {otpVerified && (
              <p className="font-label text-label-sm text-success">
                Account verified.
              </p>
            )}

            {error && (
              <p role="alert" className="font-body text-body-sm text-error">
                {error}
              </p>
            )}

            <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-between gap-gutter-sm pt-gutter-sm border-t border-outline-variant">
              <button
                type="button"
                onClick={() => {
                  setError("");
                  setStep(1);
                }}
                className="min-h-[44px] px-gutter-md py-gutter-sm rounded border border-outline-variant text-on-surface font-label text-label-md hover:bg-surface-container"
              >
                Back to Details
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full sm:w-auto px-gutter-xl min-h-[44px] rounded bg-primary text-on-primary font-label text-label-lg hover:opacity-90 disabled:opacity-60"
              >
                {isSubmitting
                  ? "Checking..."
                  : authMethod === "email"
                    ? "I've Verified My Email"
                    : "Verify & Continue"}
              </button>
            </div>
          </form>
        )}

        {/* Step 3: Address Information */}
        {step === 3 && (
          <form
            onSubmit={handleStep3Next}
            className="rounded-lg bg-surface border border-outline-variant p-gutter-xl flex flex-col gap-gutter-md"
            noValidate
          >
            <div>
              <h1 className="font-headline text-headline-md text-on-surface">
                Address Information
              </h1>
              <p className="font-body text-body-sm text-on-surface-variant">
                Add your primary address for nearby store discovery and delivery.
                You can save multiple addresses later in My Account.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-on-surface">
                  House / Flat Number *
                </span>
                <input
                  type="text"
                  value={houseNumber}
                  onChange={(e) => setHouseNumber(e.target.value)}
                  placeholder="e.g. Flat 204, Neem Residency"
                  className="w-full rounded border border-outline-variant bg-surface px-gutter-md py-gutter-sm text-body-md text-on-surface focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                />
              </label>

              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-on-surface">
                  Street / Locality *
                </span>
                <input
                  type="text"
                  value={street}
                  onChange={(e) => setStreet(e.target.value)}
                  placeholder="e.g. 12th Main Road"
                  className="w-full rounded border border-outline-variant bg-surface px-gutter-md py-gutter-sm text-body-md text-on-surface focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                />
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-on-surface">
                  Area *
                </span>
                <input
                  type="text"
                  value={area}
                  onChange={(e) => setArea(e.target.value)}
                  className="w-full rounded border border-outline-variant bg-surface px-gutter-md py-gutter-sm text-body-md text-on-surface focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                />
              </label>

              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-on-surface">
                  Landmark (optional)
                </span>
                <input
                  type="text"
                  value={landmark}
                  onChange={(e) => setLandmark(e.target.value)}
                  placeholder="Near park or metro"
                  className="w-full rounded border border-outline-variant bg-surface px-gutter-md py-gutter-sm text-body-md text-on-surface focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                />
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-gutter-md">
              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-on-surface">
                  City *
                </span>
                <input
                  type="text"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="w-full rounded border border-outline-variant bg-surface px-gutter-md py-gutter-sm text-body-md text-on-surface"
                />
              </label>

              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-on-surface">
                  State *
                </span>
                <input
                  type="text"
                  value={stateName}
                  onChange={(e) => setStateName(e.target.value)}
                  className="w-full rounded border border-outline-variant bg-surface px-gutter-md py-gutter-sm text-body-md text-on-surface"
                />
              </label>

              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-on-surface">
                  PIN Code *
                </span>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  value={pinCode}
                  onChange={(e) =>
                    setPinCode(e.target.value.replace(/\D/g, ""))
                  }
                  className="w-full rounded border border-outline-variant bg-surface px-gutter-md py-gutter-sm font-mono text-mono-md text-on-surface tabular-nums"
                />
              </label>
            </div>

            <div className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-on-surface">
                Address Type
              </span>
              <div className="grid grid-cols-3 gap-gutter-sm">
                {(["Home", "Work", "Other"] as AddressType[]).map((type) => (
                  <button
                    key={type}
                    type="button"
                    onClick={() => setAddressType(type)}
                    className={`py-gutter-sm rounded font-label text-label-md border transition-colors duration-state-change ${
                      addressType === type
                        ? "border-primary bg-secondary-container text-on-secondary-container"
                        : "border-outline-variant bg-surface text-on-surface hover:border-primary"
                    }`}
                  >
                    {type}
                  </button>
                ))}
              </div>
            </div>

            {error && (
              <p role="alert" className="font-body text-body-sm text-error">
                {error}
              </p>
            )}

            <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-between gap-gutter-sm pt-gutter-sm border-t border-outline-variant">
              <button
                type="button"
                onClick={() => {
                  setError("");
                  setStep(2);
                }}
                className="min-h-[44px] px-gutter-md py-gutter-sm rounded border border-outline-variant text-on-surface font-label text-label-md hover:bg-surface-container"
              >
                Back
              </button>
              <button
                type="submit"
                className="w-full sm:w-auto px-gutter-xl min-h-[44px] rounded bg-primary text-on-primary font-label text-label-lg hover:opacity-90"
              >
                Continue to Location Access
              </button>
            </div>
          </form>
        )}

        {/* Step 4: Location Access */}
        {step === 4 && (
          <section className="rounded-lg bg-surface border border-outline-variant p-gutter-xl flex flex-col gap-gutter-lg">
            <div className="flex flex-col items-center text-center gap-gutter-sm">
              <div className="w-12 h-12 rounded-full bg-secondary-container text-primary flex items-center justify-center">
                <LocateFixed className="w-6 h-6" strokeWidth={1.85} aria-hidden="true" />
              </div>
              <h1 className="font-headline text-headline-md text-on-surface">
                Allow Apna Bazaar to find grocery stores near you?
              </h1>
              <p className="font-body text-body-md text-on-surface-variant">
                Your location helps sort approved neighbourhood shops by
                distance and show accurate basket delivery options. You can
                always skip or select an area manually.
              </p>
            </div>

            <div className="flex flex-col gap-gutter-sm">
              <button
                type="button"
                disabled={geoLoading}
                onClick={handleUseCurrentLocation}
                className="w-full min-h-[44px] rounded bg-primary text-on-primary font-label text-label-lg inline-flex items-center justify-center gap-gutter-sm hover:opacity-90 disabled:opacity-60"
              >
                <Navigation className="w-[18px] h-[18px]" strokeWidth={1.9} aria-hidden="true" />
                <span>
                  {geoLoading
                    ? "Requesting browser location..."
                    : "Use Current Location"}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setLocationMode("manual")}
                className="w-full min-h-[44px] rounded border border-outline-variant bg-surface text-on-surface font-label text-label-md hover:border-primary"
              >
                Enter Location Manually
              </button>

              <button
                type="button"
                onClick={() => {
                  setLocationMode("skipped");
                  handleCompleteRegistration({
                    label: `${area}, ${city} ${pinCode}`,
                    area,
                    city,
                    pinCode,
                    source: "skipped",
                  });
                }}
                className="w-full min-h-[40px] rounded text-on-surface-variant font-label text-label-md hover:text-primary"
              >
                Skip for Now
              </button>
            </div>

            {geoStatusMessage && (
              <div
                role="status"
                className="rounded bg-surface-container border border-outline-variant p-gutter-md font-body text-body-sm text-on-surface"
              >
                {geoStatusMessage}
              </div>
            )}

            {locationMode === "manual" && (
              <div className="rounded bg-surface-container-low border border-outline-variant p-gutter-md flex flex-col gap-gutter-sm">
                <span className="font-label text-label-md text-on-surface">
                  Choose a neighbourhood area
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm">
                  {MANUAL_AREAS.map((preset) => (
                    <button
                      key={preset.pinCode}
                      type="button"
                      onClick={() => {
                        setArea(preset.area);
                        setCity(preset.city);
                        setPinCode(preset.pinCode);
                        setLocationInfo({
                          label: preset.label,
                          area: preset.area,
                          city: preset.city,
                          pinCode: preset.pinCode,
                          source: "manual",
                        });
                      }}
                      className={`p-gutter-sm rounded border text-left font-body text-body-sm ${
                        locationInfo?.pinCode === preset.pinCode
                          ? "border-primary bg-secondary-container text-on-secondary-container"
                          : "border-outline-variant bg-surface text-on-surface"
                      }`}
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {error && (
              <p role="alert" className="font-body text-body-sm text-error">
                {error}
              </p>
            )}

            <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-between gap-gutter-sm pt-gutter-sm border-t border-outline-variant">
              <button
                type="button"
                onClick={() => setStep(3)}
                className="min-h-[44px] px-gutter-md py-gutter-sm rounded border border-outline-variant text-on-surface font-label text-label-md hover:bg-surface-container"
              >
                Back
              </button>
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => handleCompleteRegistration()}
                className="w-full sm:w-auto px-gutter-xl min-h-[44px] rounded bg-primary text-on-primary font-label text-label-lg hover:opacity-90 disabled:opacity-60 disabled:cursor-not-allowed"
              >
                {isSubmitting ? "Creating account..." : "Create Customer Account"}
              </button>
            </div>
          </section>
        )}

        {/* Step 5: Account Creation Confirmation */}
        {step === 5 && (
          <section className="rounded-lg bg-surface border border-outline-variant p-gutter-xl flex flex-col items-center text-center gap-gutter-md">
            <div className="w-14 h-14 rounded-full bg-success-container text-on-success-container flex items-center justify-center">
              <CheckCircle2 className="w-8 h-8" strokeWidth={1.85} aria-hidden="true" />
            </div>

            <div className="flex flex-col gap-gutter-xs">
              <span className="font-mono text-mono-md text-primary">
                Customer ID: {createdCustomerId}
              </span>
              <h1 className="font-headline text-headline-md text-on-surface">
                Welcome to Apna Bazaar, {fullName}
              </h1>
              <p className="font-body text-body-md text-on-surface-variant">
                Your customer profile and primary address in {area}, {city} have
                been saved. Your Customer ID remains stable whenever you return.
              </p>
            </div>

            <button
              type="button"
              onClick={() => router.push("/home")}
              className="w-full sm:w-auto px-gutter-xl min-h-[44px] rounded bg-primary text-on-primary font-label text-label-lg hover:opacity-90"
            >
              Continue to Customer Storefront
            </button>
          </section>
        )}
      </main>
    </div>
    </RoleGuard>
  );
}
