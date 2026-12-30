"use client";

import React from "react";
import Link from "next/link";
import { ArrowLeft, ChevronRight, LogIn, UserPlus } from "lucide-react";
import { AccountAvatar } from "@/components/ui/AccountAvatar";
import { BrandLogo } from "@/components/ui/BrandLogo";
import { RoleGuard } from "@/components/ui/RoleGuard";

export default function CustomerAuthChoicePage() {
  return (
    <RoleGuard allowedRole="customer">
    <div className="min-h-screen bg-background text-on-background flex flex-col">
      <header className="bg-surface border-b border-outline-variant">
        <div className="max-w-3xl mx-auto px-page-margin py-gutter-md flex items-center justify-between gap-gutter-sm">
          <Link href="/" className="flex items-center gap-gutter-sm">
            <BrandLogo size="sm" />
            <span className="font-headline text-title-md text-on-surface">
              Apna Bazaar
            </span>
          </Link>
          <span className="px-gutter-sm py-0.5 rounded-full bg-secondary-container text-on-secondary-container font-label text-label-sm">
            Customer Account
          </span>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center p-page-margin">
        <section className="w-full max-w-lg rounded-lg bg-surface border border-outline-variant p-gutter-xl flex flex-col gap-gutter-lg">
          <div className="flex flex-col gap-gutter-xs text-center items-center">
            <AccountAvatar size="lg" showIconOnly />
            <span className="font-label text-label-sm text-primary uppercase tracking-wider">
              Selected Role · Customer
            </span>
            <h1 className="font-headline text-headline-md text-on-surface">
              Shop from nearby kiranas
            </h1>
            <p className="font-body text-body-md text-on-surface-variant">
              Sign in with your existing Customer ID or register a new customer
              account in a few quick steps.
            </p>
          </div>

          <div className="flex flex-col gap-gutter-md">
            <Link
              href="/auth/customer/login"
              className="w-full rounded-md bg-primary text-on-primary p-gutter-lg flex items-center justify-between gap-gutter-md hover:opacity-90 transition-colors duration-state-change"
            >
              <div className="flex items-center gap-gutter-md">
                <LogIn className="w-5 h-5 shrink-0" strokeWidth={1.9} aria-hidden="true" />
                <div>
                  <span className="font-label text-label-lg block">
                    Login to Existing Account
                  </span>
                  <span className="font-body text-body-sm opacity-90">
                    Use email/password or mobile OTP via Supabase Auth
                  </span>
                </div>
              </div>
              <ChevronRight className="w-5 h-5 shrink-0" strokeWidth={1.9} aria-hidden="true" />
            </Link>

            <Link
              href="/auth/customer/register"
              className="w-full rounded-md border border-outline-variant bg-surface p-gutter-lg flex items-center justify-between gap-gutter-md hover:border-primary hover:bg-surface-container-low transition-colors duration-state-change"
            >
              <div className="flex items-center gap-gutter-md">
                <UserPlus className="w-5 h-5 text-primary shrink-0" strokeWidth={1.9} aria-hidden="true" />
                <div>
                  <span className="font-label text-label-lg text-on-surface block">
                    Create a New Account
                  </span>
                  <span className="font-body text-body-sm text-on-surface-variant">
                    Register with mobile verification, address &amp; nearby area
                  </span>
                </div>
              </div>
              <ChevronRight className="w-5 h-5 text-on-surface-variant shrink-0" strokeWidth={1.9} aria-hidden="true" />
            </Link>
          </div>

          <div className="pt-gutter-md border-t border-outline-variant flex items-center justify-between gap-gutter-sm">
            <Link
              href="/"
              className="inline-flex items-center gap-gutter-xs font-label text-label-md text-primary hover:underline"
            >
              <ArrowLeft className="w-4 h-4" strokeWidth={1.9} aria-hidden="true" />
              <span>Return to role selection</span>
            </Link>
            <Link
              href="/auth/retailer"
              className="font-label text-label-sm text-on-surface-variant hover:text-primary"
            >
              Switch to Retailer
            </Link>
          </div>
        </section>
      </main>
    </div>
    </RoleGuard>
  );
}
