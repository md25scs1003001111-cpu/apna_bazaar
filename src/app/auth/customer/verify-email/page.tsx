"use client";

import React, { Suspense, useRef, useState } from "react";
import Link from "next/link";
import { AlertCircle, CheckCircle2, Loader2, MailCheck } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { BrandLogo } from "@/components/ui/BrandLogo";

type VerifyUiStatus =
  | "missing_token"
  | "ready"
  | "submitting"
  | "verified"
  | "expired_or_used"
  | "error";

function VerifyEmailContent() {
  const searchParams = useSearchParams();
  const token = searchParams.get("token")?.trim() ?? "";

  // Prevent duplicate POST requests from rapid taps or React Strict Mode remounts.
  const inFlightRef = useRef(false);

  const [status, setStatus] = useState<VerifyUiStatus>(
    token ? "ready" : "missing_token"
  );
  const [message, setMessage] = useState(
    token
      ? "Tap the button below to confirm your recovery email address for Apna Bazaar."
      : "Verification link is missing its token."
  );
  const [emailNote, setEmailNote] = useState("");

  const handleConfirmVerify = async () => {
    if (!token || inFlightRef.current || status === "submitting" || status === "verified") {
      return;
    }
    inFlightRef.current = true;
    setStatus("submitting");
    setMessage("Verifying your recovery email...");
    setEmailNote("");

    try {
      const res = await fetch("/api/auth/customer/verify-email", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token }),
      });
      const data = (await res.json()) as {
        verified?: boolean;
        message?: string;
        error?: string;
        confirmationEmailDelivery?: {
          sent?: boolean;
          previewOnly?: boolean;
          notice?: string;
        } | null;
      };

      if (res.ok && data.verified) {
        setStatus("verified");
        setMessage(
          data.message ||
            "Your recovery email has been verified. Forgot PIN recovery is now enabled."
        );
        if (data.confirmationEmailDelivery?.sent) {
          setEmailNote("A verification confirmation email has been sent to your inbox.");
        } else if (data.confirmationEmailDelivery?.previewOnly) {
          setEmailNote(
            "Development preview only: no real confirmation email was sent."
          );
        } else if (data.confirmationEmailDelivery && !data.confirmationEmailDelivery.sent) {
          setEmailNote(
            "Your email is verified, though we could not send the confirmation email right now."
          );
        }
        return;
      }

      const errText =
        data.error ||
        "This verification link is invalid, expired, or has already been used.";
      const lower = errText.toLowerCase();
      setStatus(
        lower.includes("expired") || lower.includes("already been used") || lower.includes("invalid")
          ? "expired_or_used"
          : "error"
      );
      setMessage(errText);
    } catch {
      setStatus("error");
      setMessage("Unable to reach the server right now. Please try again.");
    } finally {
      inFlightRef.current = false;
    }
  };

  return (
    <div className="min-h-screen text-on-background flex items-center justify-center p-page-margin">
      <section className="w-full max-w-md glass-strong rounded-2xl p-gutter-lg sm:p-gutter-xl text-center flex flex-col items-center gap-gutter-md floating-elevation">
        <BrandLogo size="lg" />

        {status === "ready" && (
          <MailCheck
            className="w-10 h-10 text-primary"
            strokeWidth={1.9}
            aria-hidden="true"
          />
        )}
        {status === "submitting" && (
          <Loader2
            className="w-10 h-10 text-primary animate-spin"
            aria-hidden="true"
          />
        )}
        {status === "verified" && (
          <CheckCircle2
            className="w-10 h-10 text-on-success-container"
            strokeWidth={1.9}
            aria-hidden="true"
          />
        )}
        {(status === "missing_token" ||
          status === "expired_or_used" ||
          status === "error") && (
          <AlertCircle
            className="w-10 h-10 text-error"
            strokeWidth={1.9}
            aria-hidden="true"
          />
        )}

        <h1 className="font-headline text-headline-md text-on-surface">
          {status === "ready"
            ? "Confirm Recovery Email"
            : status === "submitting"
              ? "Verifying Email"
              : status === "verified"
                ? "Recovery Email Verified"
                : status === "expired_or_used"
                  ? "Link Expired or Already Used"
                  : status === "missing_token"
                    ? "Invalid Verification Link"
                    : "Verification Failed"}
        </h1>

        <p className="font-body text-body-md text-on-surface-variant">{message}</p>

        {emailNote && (
          <p className="w-full rounded-lg bg-surface-container border border-outline-variant p-gutter-sm font-body text-body-sm text-on-surface-variant">
            {emailNote}
          </p>
        )}

        {status === "ready" && (
          <button
            type="button"
            onClick={handleConfirmVerify}
            className="w-full min-h-[44px] inline-flex items-center justify-center rounded bg-primary text-on-primary font-label text-label-lg hover:opacity-90 disabled:opacity-60"
          >
            Confirm &amp; Verify Email
          </button>
        )}

        {status === "error" && token && (
          <button
            type="button"
            onClick={handleConfirmVerify}
            className="w-full min-h-[44px] inline-flex items-center justify-center rounded bg-primary text-on-primary font-label text-label-lg hover:opacity-90"
          >
            Try Again
          </button>
        )}

        <Link
          href="/auth/customer/login"
          className={`w-full min-h-[44px] inline-flex items-center justify-center rounded font-label text-label-lg ${
            status === "verified" || status === "expired_or_used" || status === "missing_token"
              ? "bg-primary text-on-primary hover:opacity-90"
              : "border border-outline-variant text-on-surface hover:bg-surface-container-low"
          }`}
        >
          Go to Customer Sign In
        </Link>
      </section>
    </div>
  );
}

export default function CustomerVerifyEmailPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-background" />}>
      <VerifyEmailContent />
    </Suspense>
  );
}
