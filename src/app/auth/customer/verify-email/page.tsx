"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { AlertCircle, CheckCircle2, Loader2 } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { BrandLogo } from "@/components/ui/BrandLogo";

function VerifyEmailContent() {
  const searchParams = useSearchParams();
  const token = searchParams.get("token")?.trim() ?? "";

  const [status, setStatus] = useState<"loading" | "verified" | "error">(
    token ? "loading" : "error"
  );
  const [message, setMessage] = useState(
    token
      ? "Verifying your recovery email..."
      : "Verification link is missing its token."
  );

  useEffect(() => {
    if (!token) return;
    let active = true;
    fetch("/api/auth/customer/verify-email", {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token }),
    })
      .then(async (res) => {
        if (!active) return;
        const data = (await res.json()) as {
          verified?: boolean;
          message?: string;
          error?: string;
        };
        if (res.ok && data.verified) {
          setStatus("verified");
          setMessage(
            data.message ||
              "Your recovery email has been verified. Forgot PIN recovery is now enabled."
          );
        } else {
          setStatus("error");
          setMessage(
            data.error ||
              "This verification link is invalid, expired, or has already been used."
          );
        }
      })
      .catch(() => {
        if (!active) return;
        setStatus("error");
        setMessage("Unable to verify right now. Please try again.");
      });
    return () => {
      active = false;
    };
  }, [token]);

  return (
    <div className="min-h-screen text-on-background flex items-center justify-center p-page-margin">
      <section className="w-full max-w-md glass-strong rounded-2xl p-gutter-lg sm:p-gutter-xl text-center flex flex-col items-center gap-gutter-md floating-elevation">
        <BrandLogo size="lg" />
        {status === "loading" && (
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
        {status === "error" && (
          <AlertCircle
            className="w-10 h-10 text-error"
            strokeWidth={1.9}
            aria-hidden="true"
          />
        )}
        <h1 className="font-headline text-headline-md text-on-surface">
          {status === "loading"
            ? "Verifying Email"
            : status === "verified"
              ? "Recovery Email Verified"
              : "Verification Failed"}
        </h1>
        <p className="font-body text-body-md text-on-surface-variant">{message}</p>
        <Link
          href="/auth/customer/login"
          className="w-full min-h-[44px] inline-flex items-center justify-center rounded bg-primary text-on-primary font-label text-label-lg hover:opacity-90"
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
