import React, { Suspense } from "react";
import Link from "next/link";
import { Lock } from "lucide-react";
import {
  AuthServiceUnavailableError,
  getVerifiedAuthContext,
} from "@/lib/auth/guards";
import { AdminConsoleClient } from "./AdminConsoleClient";

async function AdminGate() {
  let ctx = null;
  let authUnavailable = false;
  try {
    ctx = await getVerifiedAuthContext();
  } catch (err) {
    if (err instanceof AuthServiceUnavailableError) {
      authUnavailable = true;
    } else {
      throw err;
    }
  }
  const isAdmin = Boolean(ctx?.account?.roles.includes("admin"));

  if (!isAdmin) {
    return (
      <div className="min-h-screen bg-background text-on-background flex items-center justify-center p-page-margin">
        <section className="w-full max-w-md glass-strong rounded-2xl p-gutter-xl text-center flex flex-col items-center gap-gutter-md floating-elevation">
          <div className="w-12 h-12 rounded-full bg-error-container text-on-error-container flex items-center justify-center">
            <Lock className="w-6 h-6" strokeWidth={1.9} aria-hidden="true" />
          </div>
          <h1 className="font-headline text-headline-md text-on-surface">
            {authUnavailable
              ? "Authentication Service Unreachable"
              : "Administrator Access Required"}
          </h1>
          <p className="font-body text-body-md text-on-surface-variant">
            {authUnavailable
              ? "Could not reach Supabase Auth to verify your permissions. Please check server network connectivity and retry."
              : ctx
                ? "Your signed-in account does not have administrator privileges."
                : "Please sign in with an authorized administrator account to access this console."}
          </p>
          <div className="w-full flex flex-col gap-gutter-sm">
            <Link
              href={ctx ? "/" : "/auth/customer/login?redirect=/admin"}
              className="w-full min-h-[44px] inline-flex items-center justify-center rounded bg-primary text-on-primary font-label text-label-lg hover:opacity-90"
            >
              {ctx ? "Return Home" : "Sign In"}
            </Link>
          </div>
        </section>
      </div>
    );
  }

  return <AdminConsoleClient />;
}

export default function AdminPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen botanical-canvas flex items-center justify-center p-page-margin">
          <p className="font-body text-body-md text-on-surface-variant">
            Verifying administrator permissions...
          </p>
        </div>
      }
    >
      <AdminGate />
    </Suspense>
  );
}
