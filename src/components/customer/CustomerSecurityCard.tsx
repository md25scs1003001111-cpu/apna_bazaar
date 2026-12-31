"use client";

import React, { useEffect, useState } from "react";
import {
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  MailWarning,
  RefreshCw,
  ShieldCheck,
} from "lucide-react";

interface SecurityStatus {
  authSource: string;
  customerCode: string;
  recoveryEmailVerified: boolean;
}

export function CustomerSecurityCard() {
  const [status, setStatus] = useState<SecurityStatus | null>(null);

  // Resend verification state
  const [resending, setResending] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);
  const [resendNotice, setResendNotice] = useState("");
  const [resendError, setResendError] = useState("");

  // Change PIN state
  const [showPinForm, setShowPinForm] = useState(false);
  const [currentPin, setCurrentPin] = useState("");
  const [newPin, setNewPin] = useState("");
  const [confirmPin, setConfirmPin] = useState("");
  const [showPins, setShowPins] = useState(false);
  const [pinSubmitting, setPinSubmitting] = useState(false);
  const [pinSuccess, setPinSuccess] = useState("");
  const [pinError, setPinError] = useState("");

  useEffect(() => {
    let active = true;
    fetch("/api/auth/me", { credentials: "include" })
      .then(async (res) => {
        if (!active || !res.ok) return;
        const data = (await res.json()) as {
          authenticated?: boolean;
          authSource?: string;
          recoveryEmailVerified?: boolean;
          account?: { customer?: { customerCode?: string } | null } | null;
        };
        if (
          data.authenticated &&
          data.authSource === "customer_pin" &&
          data.account?.customer?.customerCode
        ) {
          setStatus({
            authSource: data.authSource,
            customerCode: data.account.customer.customerCode,
            recoveryEmailVerified: Boolean(data.recoveryEmailVerified),
          });
        }
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const id = window.setTimeout(() => setResendCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => window.clearTimeout(id);
  }, [resendCooldown]);

  if (!status) {
    return null;
  }

  const handleResendVerification = async () => {
    if (resending || resendCooldown > 0) return;
    setResending(true);
    setResendNotice("");
    setResendError("");
    try {
      const res = await fetch("/api/auth/customer/resend-verification", {
        method: "POST",
        credentials: "include",
      });
      const data = (await res.json()) as {
        alreadyVerified?: boolean;
        emailDelivery?: { sent?: boolean; previewOnly?: boolean; notice?: string } | null;
        error?: string;
      };
      if (!res.ok) {
        setResendError(data.error || "Could not resend verification email right now.");
        return;
      }
      if (data.alreadyVerified) {
        setStatus((prev) => (prev ? { ...prev, recoveryEmailVerified: true } : prev));
        setResendNotice("Your recovery email is already verified.");
        return;
      }
      setResendCooldown(60);
      if (data.emailDelivery?.sent) {
        setResendNotice("A fresh verification email has been sent to your recovery email.");
      } else if (data.emailDelivery?.previewOnly) {
        setResendNotice("Development preview only: no real email was sent.");
      } else {
        setResendError(
          data.emailDelivery?.notice || "Could not deliver the verification email right now."
        );
      }
    } catch {
      setResendError("Unable to reach the server right now. Please try again.");
    } finally {
      setResending(false);
    }
  };

  const handleChangePin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (pinSubmitting) return;

    if (!/^\d{6}$/.test(currentPin)) {
      setPinError("Enter your current 6-digit PIN.");
      return;
    }
    if (!/^\d{6}$/.test(newPin)) {
      setPinError("Enter a new 6-digit numeric PIN.");
      return;
    }
    if (currentPin === newPin) {
      setPinError("Your new PIN must be different from your current PIN.");
      return;
    }
    if (newPin !== confirmPin) {
      setPinError("New PIN and confirmation do not match.");
      return;
    }

    setPinError("");
    setPinSuccess("");
    setPinSubmitting(true);
    try {
      const res = await fetch("/api/auth/customer/change-pin", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPin, newPin }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        message?: string;
        error?: string;
      };
      if (!res.ok || !data.ok) {
        setPinError(data.error || "Could not update your PIN right now.");
        return;
      }
      setCurrentPin("");
      setNewPin("");
      setConfirmPin("");
      setPinSuccess(
        data.message || "PIN updated. Other active sessions have been signed out."
      );
      setShowPinForm(false);
    } catch {
      setPinError("Unable to reach the server right now. Please try again.");
    } finally {
      setPinSubmitting(false);
    }
  };

  return (
    <section id="security" className="flex flex-col gap-gutter-md">
      <div className="flex items-center justify-between gap-gutter-sm flex-wrap">
        <h2 className="inline-flex items-center gap-2 font-headline text-title-lg text-on-surface">
          <ShieldCheck className="w-5 h-5 text-primary" strokeWidth={1.85} aria-hidden="true" />
          <span>Security &amp; PIN</span>
        </h2>
        <span className="px-gutter-sm py-0.5 rounded-full bg-surface-container border border-outline-variant font-mono text-label-sm text-on-surface">
          {status.customerCode}
        </span>
      </div>

      <div className="rounded-md bg-surface border border-outline-variant p-gutter-lg flex flex-col gap-gutter-md">
        {/* Recovery Email Status & Resend */}
        <div className="flex flex-wrap items-center justify-between gap-gutter-md pb-gutter-md border-b border-outline-variant">
          <div className="flex items-start gap-gutter-sm min-w-0">
            {status.recoveryEmailVerified ? (
              <CheckCircle2
                className="w-5 h-5 text-on-success-container shrink-0 mt-0.5"
                strokeWidth={1.9}
                aria-hidden="true"
              />
            ) : (
              <MailWarning
                className="w-5 h-5 text-warning shrink-0 mt-0.5"
                strokeWidth={1.9}
                aria-hidden="true"
              />
            )}
            <div className="flex flex-col gap-0.5">
              <span className="font-label text-label-md text-on-surface">
                {status.recoveryEmailVerified
                  ? "Recovery email verified"
                  : "Recovery email not verified"}
              </span>
              <span className="font-body text-body-sm text-on-surface-variant">
                {status.recoveryEmailVerified
                  ? "Forgot PIN recovery is enabled for your account."
                  : "Verify your recovery email to enable Forgot PIN recovery."}
              </span>
            </div>
          </div>

          {!status.recoveryEmailVerified && (
            <button
              type="button"
              disabled={resending || resendCooldown > 0}
              onClick={handleResendVerification}
              className="min-h-[44px] px-gutter-md rounded border border-primary text-primary font-label text-label-sm inline-flex items-center gap-1.5 hover:bg-secondary-container disabled:opacity-60"
            >
              <RefreshCw
                className={`w-4 h-4 ${resending ? "animate-spin" : ""}`}
                strokeWidth={1.9}
                aria-hidden="true"
              />
              <span>
                {resending
                  ? "Sending..."
                  : resendCooldown > 0
                    ? `Resend in ${resendCooldown}s`
                    : "Resend verification email"}
              </span>
            </button>
          )}
        </div>

        {resendNotice && (
          <p className="font-body text-body-sm text-on-success-container bg-success-container border border-outline-variant rounded-md px-gutter-md py-gutter-xs">
            {resendNotice}
          </p>
        )}
        {resendError && (
          <p role="alert" className="font-body text-body-sm text-error">
            {resendError}
          </p>
        )}

        {/* Change PIN Control */}
        <div className="flex flex-wrap items-center justify-between gap-gutter-md">
          <div className="flex items-start gap-gutter-sm">
            <KeyRound
              className="w-5 h-5 text-primary shrink-0 mt-0.5"
              strokeWidth={1.9}
              aria-hidden="true"
            />
            <div className="flex flex-col gap-0.5">
              <span className="font-label text-label-md text-on-surface">
                6-Digit Login PIN
              </span>
              <span className="font-body text-body-sm text-on-surface-variant">
                Changing your PIN signs out all other active sessions.
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              setShowPinForm((v) => !v);
              setPinError("");
              setPinSuccess("");
            }}
            className="min-h-[44px] px-gutter-md rounded border border-outline-variant text-on-surface font-label text-label-sm hover:border-primary hover:bg-surface-container-low"
          >
            {showPinForm ? "Cancel" : "Change PIN"}
          </button>
        </div>

        {pinSuccess && (
          <p className="font-body text-body-sm text-on-success-container bg-success-container border border-outline-variant rounded-md px-gutter-md py-gutter-xs">
            {pinSuccess}
          </p>
        )}

        {showPinForm && (
          <form
            onSubmit={handleChangePin}
            className="pt-gutter-sm border-t border-outline-variant flex flex-col gap-gutter-md"
            noValidate
          >
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-gutter-md">
              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-sm text-on-surface">
                  Current PIN
                </span>
                <input
                  type={showPins ? "text" : "password"}
                  inputMode="numeric"
                  pattern="[0-9]*"
                  maxLength={6}
                  autoComplete="current-password"
                  value={currentPin}
                  onChange={(e) =>
                    setCurrentPin(e.target.value.replace(/\D/g, "").slice(0, 6))
                  }
                  placeholder="••••••"
                  className="w-full min-h-[44px] rounded border border-outline-variant bg-surface px-gutter-md py-gutter-xs font-mono tracking-[0.2em] text-base md:text-body-md text-on-surface focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                />
              </label>

              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-sm text-on-surface">
                  New PIN
                </span>
                <input
                  type={showPins ? "text" : "password"}
                  inputMode="numeric"
                  pattern="[0-9]*"
                  maxLength={6}
                  autoComplete="new-password"
                  value={newPin}
                  onChange={(e) =>
                    setNewPin(e.target.value.replace(/\D/g, "").slice(0, 6))
                  }
                  placeholder="••••••"
                  className="w-full min-h-[44px] rounded border border-outline-variant bg-surface px-gutter-md py-gutter-xs font-mono tracking-[0.2em] text-base md:text-body-md text-on-surface focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                />
              </label>

              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-sm text-on-surface">
                  Confirm New PIN
                </span>
                <input
                  type={showPins ? "text" : "password"}
                  inputMode="numeric"
                  pattern="[0-9]*"
                  maxLength={6}
                  autoComplete="new-password"
                  value={confirmPin}
                  onChange={(e) =>
                    setConfirmPin(e.target.value.replace(/\D/g, "").slice(0, 6))
                  }
                  placeholder="••••••"
                  className="w-full min-h-[44px] rounded border border-outline-variant bg-surface px-gutter-md py-gutter-xs font-mono tracking-[0.2em] text-base md:text-body-md text-on-surface focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                />
              </label>
            </div>

            {pinError && (
              <p role="alert" className="font-body text-body-sm text-error">
                {pinError}
              </p>
            )}

            <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
              <button
                type="button"
                onClick={() => setShowPins((v) => !v)}
                className="min-h-[44px] px-gutter-sm inline-flex items-center gap-1.5 font-label text-label-sm text-on-surface-variant hover:text-on-surface"
              >
                {showPins ? (
                  <>
                    <EyeOff className="w-4 h-4" aria-hidden="true" />
                    <span>Hide PINs</span>
                  </>
                ) : (
                  <>
                    <Eye className="w-4 h-4" aria-hidden="true" />
                    <span>Show PINs</span>
                  </>
                )}
              </button>

              <button
                type="submit"
                disabled={pinSubmitting}
                className="min-h-[44px] px-gutter-lg rounded bg-primary text-on-primary font-label text-label-md hover:opacity-90 disabled:opacity-60"
              >
                {pinSubmitting ? "Updating..." : "Update PIN"}
              </button>
            </div>
          </form>
        )}
      </div>
    </section>
  );
}
