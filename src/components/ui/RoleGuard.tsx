"use client";

import React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Lock, LogOut, Store as StoreIcon, UserRound } from "lucide-react";
import { useStore } from "@/context/StoreContext";
import { UserRole } from "@/types";

interface RoleGuardProps {
  allowedRole: UserRole;
  requireSignedIn?: boolean;
  children: React.ReactNode;
}

/**
 * Enforces strict frontend role separation across both wrapped and standalone routes.
 * A logged-in Retailer cannot enter Customer pages, and a logged-in Customer
 * cannot enter Retailer / Owner pages without explicitly signing out first.
 */
export function RoleGuard({
  allowedRole,
  requireSignedIn = false,
  children,
}: RoleGuardProps) {
  const router = useRouter();
  const { session, logout } = useStore();

  const wrongRole =
    session.role !== null && session.role !== allowedRole;
  const unauthenticatedBlock = requireSignedIn && session.role === null;

  if (!wrongRole && !unauthenticatedBlock) {
    return <>{children}</>;
  }

  const returnHref =
    session.role === "retailer"
      ? "/owner"
      : session.role === "customer"
        ? "/home"
        : allowedRole === "retailer"
          ? "/owner/login"
          : "/auth/customer/login";

  return (
    <div className="min-h-screen bg-background text-on-background flex items-center justify-center p-page-margin">
      <section className="w-full max-w-md rounded-lg bg-surface border border-outline-variant p-gutter-xl text-center flex flex-col items-center gap-gutter-md">
        <div className="w-12 h-12 rounded-full bg-warning-container text-on-warning-container flex items-center justify-center">
          {wrongRole ? (
            <Lock className="w-6 h-6" strokeWidth={1.85} aria-hidden="true" />
          ) : allowedRole === "retailer" ? (
            <StoreIcon className="w-6 h-6" strokeWidth={1.85} aria-hidden="true" />
          ) : (
            <UserRound className="w-6 h-6" strokeWidth={1.85} aria-hidden="true" />
          )}
        </div>

        <h1 className="font-headline text-headline-md text-on-surface">
          {wrongRole
            ? allowedRole === "customer"
              ? "Retailer Session Active"
              : "Customer Session Active"
            : allowedRole === "retailer"
              ? "Retailer Sign-In Required"
              : "Customer Sign-In Required"}
        </h1>

        <p className="font-body text-body-md text-on-surface-variant">
          {wrongRole
            ? `Customer and Retailer experiences are strictly separated. Sign out from your ${
                session.role === "retailer" ? "Retailer" : "Customer"
              } session before switching roles.`
            : "Please sign in with the matching account type to access this page."}
        </p>

        <div className="w-full flex flex-col gap-gutter-sm">
          <Link
            href={returnHref}
            className="w-full min-h-[44px] inline-flex items-center justify-center rounded bg-primary text-on-primary font-label text-label-lg hover:opacity-90"
          >
            {session.role === "retailer"
              ? "Go to Retailer Dashboard"
              : session.role === "customer"
                ? "Return to Customer Storefront"
                : allowedRole === "retailer"
                  ? "Sign In as Retailer"
                  : "Sign In as Customer"}
          </Link>

          {wrongRole && (
            <button
              type="button"
              onClick={() => {
                logout();
                router.push("/");
              }}
              className="w-full min-h-[42px] inline-flex items-center justify-center gap-1.5 rounded border border-outline-variant text-error font-label text-label-md hover:bg-error-container"
            >
              <LogOut className="w-4 h-4" strokeWidth={1.9} aria-hidden="true" />
              <span>Sign out &amp; switch role</span>
            </button>
          )}
        </div>
      </section>
    </div>
  );
}
