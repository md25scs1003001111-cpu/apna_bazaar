"use client";

import React, { Suspense, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  ArrowLeftRight,
  ArrowRight,
  ClipboardList,
  LogOut,
  MapPin,
  Package,
  Scale,
  ShieldCheck,
  ShoppingBag,
  Store as StoreIcon,
  TrendingUp,
  Truck,
  UserPlus,
  Zap,
} from "lucide-react";
import { BrandLogo } from "@/components/ui/BrandLogo";
import { AccountAvatar } from "@/components/ui/AccountAvatar";
import { useStore } from "@/context/StoreContext";

function RoleSelectionContent() {
  const searchParams = useSearchParams();
  const isSwitchFlow = searchParams.get("switch") === "1";

  const { session, activeCustomer, activeRetailer, activeRetailerStore, logout, approvedStores } =
    useStore();

  const [selectedRole, setSelectedRole] = useState<"customer" | "retailer">(
    session.role === "retailer" ? "retailer" : "customer"
  );

  const showSwitchBanner = Boolean(isSwitchFlow && session.role !== null);

  return (
    <div className="min-h-screen flex flex-col text-on-background">
      {/* Floating Top Bar */}
      <header className="px-3 pt-3 md:px-6 md:pt-4">
        <div className="max-w-6xl mx-auto glass-strong rounded-2xl px-4 py-2.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <BrandLogo size="sm" />
            <div className="flex flex-col min-w-0">
              <span className="font-headline text-title-md font-semibold text-on-surface leading-tight truncate">
                Apna Bazaar
              </span>
              <span className="font-body text-[11px] text-on-surface-variant truncate">
                Neighbourhood Grocery Marketplace
              </span>
            </div>
          </div>

          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-surface border border-outline-variant/60 font-label text-[11px] font-medium text-on-surface-variant shrink-0">
            <ShieldCheck className="w-3.5 h-3.5 text-primary" strokeWidth={2} aria-hidden="true" />
            <span className="hidden sm:inline">Prototype · Sample Data</span>
            <span className="sm:hidden">Demo</span>
          </span>
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-3 md:px-6 py-4 md:py-8 flex flex-col justify-center gap-5">
        {/* Switch Context Banner when user intentionally switched roles */}
        {showSwitchBanner && session.role === "customer" && (
          <div className="glass-strong rounded-2xl p-gutter-md flex flex-wrap items-center justify-between gap-3 border border-primary/25">
            <div className="flex items-center gap-3">
              <AccountAvatar
                size="sm"
                initials={activeCustomer.initials}
                avatarUrl="/images/stitch/customer-avatar.png"
              />
              <div className="flex flex-col">
                <span className="font-body text-body-md text-on-surface">
                  Signed in as <strong className="font-semibold">{activeCustomer.fullName}</strong>{" "}
                  (<span className="font-mono text-mono-md text-primary">{activeCustomer.id}</span>)
                </span>
                <span className="font-body text-[12px] text-on-surface-variant">
                  Choose a role below to switch accounts or sign out.
                </span>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Link
                href="/home"
                className="min-h-[40px] inline-flex items-center px-4 rounded-full bg-primary text-on-primary font-label text-label-sm font-semibold hover:opacity-90"
              >
                Continue to Storefront
              </Link>
              <button
                type="button"
                onClick={logout}
                className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 rounded-full border border-outline-variant bg-surface text-on-surface font-label text-label-sm hover:border-error hover:text-error"
              >
                <LogOut className="w-3.5 h-3.5" strokeWidth={1.9} aria-hidden="true" />
                <span>Sign out</span>
              </button>
            </div>
          </div>
        )}

        {showSwitchBanner && session.role === "retailer" && activeRetailer && (
          <div className="glass-strong rounded-2xl p-gutter-md flex flex-wrap items-center justify-between gap-3 border border-primary/25">
            <div className="flex items-center gap-3">
              <AccountAvatar
                size="sm"
                avatarUrl={activeRetailerStore?.logoUrl || "/images/stitch/retailer-avatar.png"}
                initials={activeRetailer.ownerName
                  .split(" ")
                  .filter(Boolean)
                  .slice(0, 2)
                  .map((p) => p[0]?.toUpperCase() ?? "")
                  .join("")}
              />
              <div className="flex flex-col">
                <span className="font-body text-body-md text-on-surface">
                  Signed in as Retailer{" "}
                  <strong className="font-semibold">
                    {activeRetailerStore?.name ?? activeRetailer.ownerName}
                  </strong>{" "}
                  (<span className="font-mono text-mono-md text-primary">{activeRetailer.id}</span>)
                </span>
                <span className="font-body text-[12px] text-on-surface-variant">
                  Switch to a customer profile or sign out below.
                </span>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Link
                href="/owner"
                className="min-h-[40px] inline-flex items-center px-4 rounded-full bg-primary text-on-primary font-label text-label-sm font-semibold hover:opacity-90"
              >
                Return to Dashboard
              </Link>
              <button
                type="button"
                onClick={logout}
                className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 rounded-full border border-outline-variant bg-surface text-on-surface font-label text-label-sm hover:border-error hover:text-error"
              >
                <LogOut className="w-3.5 h-3.5" strokeWidth={1.9} aria-hidden="true" />
                <span>Sign out</span>
              </button>
            </div>
          </div>
        )}

        {/* Stitch Split Auth / Role Selection Container */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-6 items-stretch">
          {/* Left Hero Visual Panel (Compact banner on mobile, tall card on desktop) */}
          <div className="lg:col-span-6 relative rounded-2xl overflow-hidden min-h-[210px] sm:min-h-[250px] lg:min-h-[560px] flex flex-col justify-between p-5 sm:p-7 floating-elevation">
            <Image
              src="/images/stitch/hero-bag-vegetables.png"
              alt="Fresh groceries from your neighbourhood kirana store"
              fill
              priority
              sizes="(max-width: 1024px) 100vw, 50vw"
              className="object-cover"
            />
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-gradient-to-t from-[#133A29]/95 via-[#1C4B36]/80 to-[#245C43]/55"
            />

            <div className="relative z-10 flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-accent text-on-accent font-label text-[11px] font-semibold shadow-sm">
                <Zap className="w-3.5 h-3.5" strokeWidth={2.2} aria-hidden="true" />
                <span>15 min Neighbourhood Delivery</span>
              </span>
              {showSwitchBanner && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/20 backdrop-blur text-white font-label text-[11px]">
                  <ArrowLeftRight className="w-3 h-3" strokeWidth={2} aria-hidden="true" />
                  <span>Switch Role</span>
                </span>
              )}
            </div>

            <div className="relative z-10 flex flex-col gap-3 mt-6">
              <h1 className="font-headline text-headline-md sm:text-display-lg font-bold text-white leading-tight text-balance">
                {selectedRole === "customer"
                  ? "Fresh Groceries from Your Local Kirana."
                  : "Your Neighbourhood Kirana, Now Digital."}
              </h1>
              <p className="font-body text-body-md sm:text-body-lg text-white/90 max-w-md">
                {selectedRole === "customer"
                  ? "Compare basket prices across verified stores nearby and order for fast pickup or doorstep delivery."
                  : "Manage morning arrivals, live orders, stock ledger, and smart restock insights from one console."}
              </p>

              {/* Compact Metrics Row */}
              <div className="hidden sm:grid grid-cols-2 gap-3 pt-2 max-w-md">
                <div className="rounded-xl bg-white/15 backdrop-blur-md border border-white/20 px-3.5 py-2.5 text-white">
                  <span className="block font-headline text-title-lg font-bold tabular-nums">
                    {approvedStores.length} Stores
                  </span>
                  <span className="block font-body text-[11px] text-white/80">
                    Approved nearby (sample)
                  </span>
                </div>
                <div className="rounded-xl bg-white/15 backdrop-blur-md border border-white/20 px-3.5 py-2.5 text-white">
                  <span className="block font-headline text-title-lg font-bold tabular-nums">
                    100% Local
                  </span>
                  <span className="block font-body text-[11px] text-white/80">
                    Direct kirana pricing
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Right Role Selection & Action Card */}
          <div className="lg:col-span-6 glass-strong rounded-2xl p-5 sm:p-8 flex flex-col justify-center gap-5">
            <div className="flex flex-col gap-1">
              <h2 className="font-headline text-headline-md font-bold text-on-surface">
                Welcome to Apna Bazaar
              </h2>
              <p className="font-body text-body-md text-on-surface-variant">
                Choose your account type to sign in or set up a new account.
              </p>
            </div>

            {/* Stitch Segmented Toggle: Customer | Kirana Partner */}
            <div
              role="tablist"
              aria-label="Choose account role"
              className="grid grid-cols-2 p-1.5 rounded-2xl bg-surface-container border border-outline-variant/60 gap-1"
            >
              <button
                type="button"
                role="tab"
                aria-selected={selectedRole === "customer"}
                onClick={() => setSelectedRole("customer")}
                className={`min-h-[46px] px-3 rounded-xl inline-flex items-center justify-center gap-2 font-label text-label-md font-semibold transition-all duration-state-change ${
                  selectedRole === "customer"
                    ? "bg-primary text-on-primary shadow-sm"
                    : "text-on-surface-variant hover:text-on-surface"
                }`}
              >
                <ShoppingBag className="w-4 h-4 shrink-0" strokeWidth={2} aria-hidden="true" />
                <span>Customer</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={selectedRole === "retailer"}
                onClick={() => setSelectedRole("retailer")}
                className={`min-h-[46px] px-3 rounded-xl inline-flex items-center justify-center gap-2 font-label text-label-md font-semibold transition-all duration-state-change ${
                  selectedRole === "retailer"
                    ? "bg-primary text-on-primary shadow-sm"
                    : "text-on-surface-variant hover:text-on-surface"
                }`}
              >
                <StoreIcon className="w-4 h-4 shrink-0" strokeWidth={2} aria-hidden="true" />
                <span>Kirana Partner</span>
              </button>
            </div>

            {/* Active Role Benefits */}
            {selectedRole === "customer" ? (
              <div className="flex flex-col gap-4">
                <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {[
                    { icon: MapPin, text: "Discover nearby kiranas" },
                    { icon: Scale, text: "Compare basket prices" },
                    { icon: ShoppingBag, text: "Daily staples & fresh sabzi" },
                    { icon: Truck, text: "Pickup & delivery tracking" },
                  ].map((item) => {
                    const Icon = item.icon;
                    return (
                      <li
                        key={item.text}
                        className="flex items-center gap-2.5 rounded-xl bg-white/65 border border-outline-variant/60 px-3 py-2.5 font-body text-body-sm font-medium text-on-surface"
                      >
                        <span className="w-7 h-7 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0">
                          <Icon className="w-4 h-4" strokeWidth={1.9} aria-hidden="true" />
                        </span>
                        <span>{item.text}</span>
                      </li>
                    );
                  })}
                </ul>

                <div className="flex flex-col gap-2.5 pt-1">
                  <Link
                    href="/auth/customer/login"
                    className="w-full min-h-[48px] px-5 rounded-full bg-primary text-on-primary font-label text-label-lg font-semibold inline-flex items-center justify-center gap-2 hover:opacity-92 shadow-sm transition-all"
                  >
                    <span>Login to Existing Account</span>
                    <ArrowRight className="w-[18px] h-[18px]" strokeWidth={2.2} aria-hidden="true" />
                  </Link>

                  <Link
                    href="/auth/customer/register"
                    className="w-full min-h-[46px] px-5 rounded-full bg-surface border border-outline-variant text-on-surface font-label text-label-md font-semibold inline-flex items-center justify-center gap-2 hover:border-primary hover:bg-surface-container transition-colors"
                  >
                    <UserPlus className="w-4 h-4 text-primary" strokeWidth={2} aria-hidden="true" />
                    <span>New Customer? Start Quick Setup</span>
                  </Link>

                  <Link
                    href="/auth/retailer/register"
                    className="w-full min-h-[44px] px-5 rounded-full bg-accent-container/75 border border-accent/40 text-on-accent-container font-label text-label-md font-semibold inline-flex items-center justify-center gap-2 hover:bg-accent-container transition-colors"
                  >
                    <StoreIcon className="w-4 h-4" strokeWidth={2} aria-hidden="true" />
                    <span>Register Your Kirana Store</span>
                  </Link>
                </div>

                <div className="text-center">
                  <Link
                    href="/auth/customer"
                    className="font-label text-label-sm text-on-surface-variant hover:text-primary hover:underline"
                  >
                    View all customer sign-in options
                  </Link>
                </div>
              </div>
            ) : (
              <div className="flex flex-col gap-4">
                <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {[
                    { icon: StoreIcon, text: "8-step shop onboarding" },
                    { icon: Package, text: "Manage catalogue & margins" },
                    { icon: ClipboardList, text: "Live order fulfillment queue" },
                    { icon: TrendingUp, text: "Sales & demand insights" },
                  ].map((item) => {
                    const Icon = item.icon;
                    return (
                      <li
                        key={item.text}
                        className="flex items-center gap-2.5 rounded-xl bg-white/65 border border-outline-variant/60 px-3 py-2.5 font-body text-body-sm font-medium text-on-surface"
                      >
                        <span className="w-7 h-7 rounded-lg bg-accent-container text-on-accent-container flex items-center justify-center shrink-0">
                          <Icon className="w-4 h-4" strokeWidth={1.9} aria-hidden="true" />
                        </span>
                        <span>{item.text}</span>
                      </li>
                    );
                  })}
                </ul>

                <div className="flex flex-col gap-2.5 pt-1">
                  <Link
                    href="/owner/login"
                    className="w-full min-h-[48px] px-5 rounded-full bg-primary text-on-primary font-label text-label-lg font-semibold inline-flex items-center justify-center gap-2 hover:opacity-92 shadow-sm transition-all"
                  >
                    <span>Login to Partner Console</span>
                    <ArrowRight className="w-[18px] h-[18px]" strokeWidth={2.2} aria-hidden="true" />
                  </Link>

                  <Link
                    href="/auth/retailer/register"
                    className="w-full min-h-[46px] px-5 rounded-full bg-accent text-on-accent font-label text-label-md font-semibold inline-flex items-center justify-center gap-2 hover:opacity-92 transition-all shadow-sm"
                  >
                    <StoreIcon className="w-4 h-4" strokeWidth={2} aria-hidden="true" />
                    <span>Register Your Kirana Store</span>
                  </Link>

                  <Link
                    href="/auth/customer/login"
                    className="w-full min-h-[44px] px-5 rounded-full bg-surface border border-outline-variant text-on-surface font-label text-label-md font-semibold inline-flex items-center justify-center gap-2 hover:border-primary transition-colors"
                  >
                    <ShoppingBag className="w-4 h-4 text-primary" strokeWidth={2} aria-hidden="true" />
                    <span>Switch to Customer Login</span>
                  </Link>
                </div>

                <div className="text-center">
                  <Link
                    href="/auth/retailer"
                    className="font-label text-label-sm text-on-surface-variant hover:text-primary hover:underline"
                  >
                    View all retailer sign-in options
                  </Link>
                </div>
              </div>
            )}

            <p className="text-center font-body text-[11px] text-on-surface-variant pt-1 border-t border-outline-variant/60">
              Protected by Apna Bazaar ·{" "}
              <Link href="/legal" className="text-primary hover:underline">
                Terms &amp; Privacy
              </Link>
            </p>
          </div>
        </section>
      </main>
    </div>
  );
}

export default function RoleSelectionEntryPage() {
  return (
    <Suspense fallback={<div className="min-h-screen botanical-canvas" />}>
      <RoleSelectionContent />
    </Suspense>
  );
}
