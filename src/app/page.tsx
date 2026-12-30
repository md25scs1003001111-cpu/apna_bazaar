"use client";

import React, { Suspense } from "react";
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
  ShoppingBag,
  Store as StoreIcon,
  TrendingUp,
  Truck,
} from "lucide-react";
import { BrandLogo } from "@/components/ui/BrandLogo";
import { AccountAvatar } from "@/components/ui/AccountAvatar";
import { useStore } from "@/context/StoreContext";

function RoleSelectionContent() {
  const searchParams = useSearchParams();
  const isSwitchFlow = searchParams.get("switch") === "1";

  const { session, activeCustomer, activeRetailer, activeRetailerStore, logout } =
    useStore();

  const showSwitchBanner = isSwitchFlow && session.role !== null;

  return (
    <div className="min-h-screen flex flex-col bg-background text-on-background">
      {/* Clean Marketplace Header */}
      <header className="bg-surface border-b border-outline-variant">
        <div className="max-w-5xl mx-auto px-page-margin md:px-gutter-xl py-gutter-md flex items-center justify-between gap-gutter-sm">
          <div className="flex items-center gap-gutter-sm">
            <BrandLogo />
            <div className="flex flex-col">
              <span className="font-headline text-title-md text-on-surface leading-tight">
                Apna Bazaar
              </span>
              <span className="font-body text-body-sm text-on-surface-variant">
                Neighbourhood Grocery Marketplace
              </span>
            </div>
          </div>

          <span className="px-gutter-sm py-0.5 rounded-full bg-surface-container border border-outline-variant font-label text-label-sm text-on-surface-variant">
            Prototype · Sample Data
          </span>
        </div>
      </header>

      <main className="flex-1 max-w-5xl w-full mx-auto px-page-margin md:px-gutter-xl py-gutter-xl flex flex-col justify-center gap-section">
        {/* Account Context Banner ONLY when user intentionally clicked Switch Account / Role */}
        {showSwitchBanner && session.role === "customer" && (
          <div className="rounded-md bg-secondary-container border border-outline-variant p-gutter-md flex flex-wrap items-center justify-between gap-gutter-sm">
            <div className="flex items-center gap-gutter-sm">
              <AccountAvatar size="sm" initials={activeCustomer.initials} />
              <div className="flex flex-col">
                <span className="font-body text-body-md text-on-secondary-container">
                  Currently signed in as{" "}
                  <strong className="font-semibold">{activeCustomer.fullName}</strong>{" "}
                  (<span className="font-mono text-mono-md">{activeCustomer.id}</span>)
                </span>
                <span className="font-body text-body-sm text-on-surface-variant">
                  Choose a role below to switch accounts or sign out.
                </span>
              </div>
            </div>
            <div className="flex items-center gap-gutter-sm">
              <Link
                href="/home"
                className="px-gutter-md py-gutter-xs rounded bg-primary text-on-primary font-label text-label-md hover:opacity-90"
              >
                Continue to Storefront
              </Link>
              <button
                type="button"
                onClick={logout}
                className="inline-flex items-center gap-1.5 px-gutter-sm py-gutter-xs rounded border border-outline-variant bg-surface text-on-surface font-label text-label-sm hover:border-error hover:text-error"
              >
                <LogOut className="w-3.5 h-3.5" strokeWidth={1.9} aria-hidden="true" />
                <span>Sign out</span>
              </button>
            </div>
          </div>
        )}

        {showSwitchBanner && session.role === "retailer" && activeRetailer && (
          <div className="rounded-md bg-secondary-container border border-outline-variant p-gutter-md flex flex-wrap items-center justify-between gap-gutter-sm">
            <div className="flex items-center gap-gutter-sm">
              <AccountAvatar
                size="sm"
                initials={activeRetailer.ownerName
                  .split(" ")
                  .filter(Boolean)
                  .slice(0, 2)
                  .map((p) => p[0]?.toUpperCase() ?? "")
                  .join("")}
              />
              <div className="flex flex-col">
                <span className="font-body text-body-md text-on-secondary-container">
                  Currently signed in as Retailer{" "}
                  <strong className="font-semibold">
                    {activeRetailerStore?.name ?? activeRetailer.ownerName}
                  </strong>{" "}
                  (<span className="font-mono text-mono-md">{activeRetailer.id}</span>)
                </span>
                <span className="font-body text-body-sm text-on-surface-variant">
                  Switch to a customer profile or sign out below.
                </span>
              </div>
            </div>
            <div className="flex items-center gap-gutter-sm">
              <Link
                href="/owner"
                className="px-gutter-md py-gutter-xs rounded bg-primary text-on-primary font-label text-label-md hover:opacity-90"
              >
                Return to Dashboard
              </Link>
              <button
                type="button"
                onClick={logout}
                className="inline-flex items-center gap-1.5 px-gutter-sm py-gutter-xs rounded border border-outline-variant bg-surface text-on-surface font-label text-label-sm hover:border-error hover:text-error"
              >
                <LogOut className="w-3.5 h-3.5" strokeWidth={1.9} aria-hidden="true" />
                <span>Sign out</span>
              </button>
            </div>
          </div>
        )}

        {/* Welcome Hero Copy */}
        <section className="flex flex-col items-center text-center gap-gutter-sm max-w-2xl mx-auto">
          {showSwitchBanner && (
            <span className="inline-flex items-center gap-1.5 px-gutter-md py-gutter-xs rounded-full bg-surface-container border border-outline-variant font-label text-label-sm text-on-surface-variant">
              <ArrowLeftRight className="w-3.5 h-3.5 text-primary" strokeWidth={1.9} aria-hidden="true" />
              <span>Switch account or role</span>
            </span>
          )}

          <h1 className="font-headline text-display-lg-mobile md:text-display-lg text-on-surface text-balance">
            Welcome to Apna Bazaar
          </h1>
          <p className="font-body text-body-lg text-on-surface-variant text-pretty">
            Your neighbourhood grocery marketplace.
          </p>
        </section>

        {/* Two Balanced Role Selection Cards */}
        <section
          aria-label="Role selection"
          className="grid grid-cols-1 md:grid-cols-2 gap-gutter-xl items-stretch"
        >
          {/* Customer Role */}
          <article className="rounded-lg bg-surface border border-outline-variant p-gutter-xl flex flex-col gap-gutter-lg hover:border-primary transition-colors duration-state-change">
            <div className="flex items-center gap-gutter-md">
              <div className="w-12 h-12 rounded-md bg-secondary-container text-primary flex items-center justify-center shrink-0">
                <ShoppingBag className="w-6 h-6" strokeWidth={1.85} aria-hidden="true" />
              </div>
              <div>
                <h2 className="font-headline text-headline-md text-on-surface">
                  Customer
                </h2>
                <p className="font-body text-body-sm text-on-surface-variant">
                  Shop daily essentials from nearby kiranas
                </p>
              </div>
            </div>

            <p className="font-body text-body-md text-on-surface-variant">
              Compare basket totals across verified neighbourhood stores and
              order for quick pickup or doorstep delivery.
            </p>

            <ul className="flex flex-col gap-gutter-sm flex-1">
              {[
                { icon: MapPin, text: "Discover nearby grocery shops" },
                { icon: Scale, text: "Compare grocery prices across stores" },
                { icon: ShoppingBag, text: "Shop for daily essentials" },
                { icon: Truck, text: "Track pickup and delivery orders" },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <li
                    key={item.text}
                    className="flex items-center gap-gutter-sm font-body text-body-md text-on-surface"
                  >
                    <Icon
                      className="w-[18px] h-[18px] text-primary shrink-0"
                      strokeWidth={1.85}
                      aria-hidden="true"
                    />
                    <span>{item.text}</span>
                  </li>
                );
              })}
            </ul>

            <Link
              href="/auth/customer"
              className="w-full inline-flex items-center justify-center gap-gutter-sm min-h-[46px] px-gutter-lg rounded bg-primary text-on-primary font-label text-label-lg hover:opacity-90 transition-colors duration-state-change"
            >
              <span>Continue as Customer</span>
              <ArrowRight className="w-[18px] h-[18px]" strokeWidth={2} aria-hidden="true" />
            </Link>
          </article>

          {/* Retailer / Shop Owner Role */}
          <article className="rounded-lg bg-surface border border-outline-variant p-gutter-xl flex flex-col gap-gutter-lg hover:border-primary transition-colors duration-state-change">
            <div className="flex items-center gap-gutter-md">
              <div className="w-12 h-12 rounded-md bg-accent-container text-on-accent-container flex items-center justify-center shrink-0">
                <StoreIcon className="w-6 h-6" strokeWidth={1.85} aria-hidden="true" />
              </div>
              <div>
                <h2 className="font-headline text-headline-md text-on-surface">
                  Retailer / Shop Owner
                </h2>
                <p className="font-body text-body-sm text-on-surface-variant">
                  Bring your neighbourhood store online
                </p>
              </div>
            </div>

            <p className="font-body text-body-md text-on-surface-variant">
              Register your grocery shop, update catalogue prices and stock,
              publish morning fresh arrivals, and fulfill local orders.
            </p>

            <ul className="flex flex-col gap-gutter-sm flex-1">
              {[
                { icon: StoreIcon, text: "Register your grocery shop" },
                { icon: Package, text: "Manage products and inventory" },
                { icon: ClipboardList, text: "Receive and fulfill customer orders" },
                { icon: TrendingUp, text: "Grow your local business" },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <li
                    key={item.text}
                    className="flex items-center gap-gutter-sm font-body text-body-md text-on-surface"
                  >
                    <Icon
                      className="w-[18px] h-[18px] text-primary shrink-0"
                      strokeWidth={1.85}
                      aria-hidden="true"
                    />
                    <span>{item.text}</span>
                  </li>
                );
              })}
            </ul>

            <Link
              href="/auth/retailer"
              className="w-full inline-flex items-center justify-center gap-gutter-sm min-h-[46px] px-gutter-lg rounded border border-primary bg-surface text-primary font-label text-label-lg hover:bg-secondary-container transition-colors duration-state-change"
            >
              <span>Continue as Retailer</span>
              <ArrowRight className="w-[18px] h-[18px]" strokeWidth={2} aria-hidden="true" />
            </Link>
          </article>
        </section>
      </main>
    </div>
  );
}

export default function RoleSelectionEntryPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-background" />}>
      <RoleSelectionContent />
    </Suspense>
  );
}
