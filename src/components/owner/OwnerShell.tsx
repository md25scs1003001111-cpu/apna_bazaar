"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  ArrowLeft,
  ChartNoAxesCombined,
  ClipboardList,
  Clock,
  HelpCircle,
  LayoutDashboard,
  Leaf,
  Lock,
  LogOut,
  Menu,
  Package,
  Settings,
  Warehouse,
  X,
} from "lucide-react";
import { BrandLogo } from "@/components/ui/BrandLogo";
import { AccountAvatar } from "@/components/ui/AccountAvatar";
import { AccountMenu } from "@/components/ui/AccountMenu";
import { ApnaBazaarAssistantAvatar } from "@/components/ui/ApnaBazaarAssistantAvatar";
import { FloatingAssistantButton } from "@/components/ui/FloatingAssistantButton";
import { OwnerFooter } from "@/components/ui/MarketplaceFooters";
import { NotificationPopover } from "@/components/ui/NotificationPopover";
import { useStore } from "@/context/StoreContext";

interface OwnerShellProps {
  title: string;
  subtitle?: string;
  headerActions?: React.ReactNode;
  backHref?: string;
  backLabel?: string;
  allowPendingAccess?: boolean;
  children: React.ReactNode;
}

type NavKey =
  | "dashboard"
  | "orders"
  | "products"
  | "inventory"
  | "fresh"
  | "reports"
  | "settings"
  | "copilot";

const OWNER_NAV_ITEMS: Array<{
  href: string;
  label: string;
  icon: NavKey;
  exact?: boolean;
  showBadge?: boolean;
}> = [
  { href: "/owner", label: "Dashboard", icon: "dashboard", exact: true },
  { href: "/owner/orders", label: "Orders", icon: "orders", showBadge: true },
  { href: "/owner/products", label: "Products", icon: "products" },
  { href: "/owner/inventory", label: "Inventory", icon: "inventory" },
  { href: "/owner/fresh-arrivals", label: "Fresh Arrivals", icon: "fresh" },
  { href: "/owner/reports", label: "Sales & Reports", icon: "reports" },
  { href: "/owner/settings", label: "Store Settings", icon: "settings" },
  { href: "/owner/copilot", label: "Owner Copilot", icon: "copilot" },
];

function renderNavIcon(icon: NavKey) {
  switch (icon) {
    case "dashboard":
      return <LayoutDashboard className="w-[18px] h-[18px]" strokeWidth={1.85} aria-hidden="true" />;
    case "orders":
      return <ClipboardList className="w-[18px] h-[18px]" strokeWidth={1.85} aria-hidden="true" />;
    case "products":
      return <Package className="w-[18px] h-[18px]" strokeWidth={1.85} aria-hidden="true" />;
    case "inventory":
      return <Warehouse className="w-[18px] h-[18px]" strokeWidth={1.85} aria-hidden="true" />;
    case "fresh":
      return <Leaf className="w-[18px] h-[18px]" strokeWidth={1.85} aria-hidden="true" />;
    case "reports":
      return <ChartNoAxesCombined className="w-[18px] h-[18px]" strokeWidth={1.85} aria-hidden="true" />;
    case "settings":
      return <Settings className="w-[18px] h-[18px]" strokeWidth={1.85} aria-hidden="true" />;
    case "copilot":
      return <ApnaBazaarAssistantAvatar size="sm" variant="bare" />;
  }
}

export function OwnerShell({
  title,
  subtitle,
  headerActions,
  backHref,
  backLabel = "Back",
  allowPendingAccess = false,
  children,
}: OwnerShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const {
    session,
    activeRetailer,
    activeRetailerStore,
    ownerOrders,
    ownerProducts,
    logoutOwner,
  } = useStore();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  useEffect(() => {
    if (!mobileNavOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMobileNavOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [mobileNavOpen]);

  // Role isolation guard: Customers or unauthenticated users cannot access owner routes
  if (
    session.role !== "retailer" ||
    !activeRetailer ||
    !activeRetailerStore
  ) {
    return (
      <div className="min-h-screen bg-background text-on-background flex items-center justify-center p-page-margin">
        <section className="w-full max-w-md rounded-lg bg-surface border border-outline-variant p-gutter-xl text-center flex flex-col items-center gap-gutter-md">
          <div className="w-12 h-12 rounded-full bg-error-container text-on-error-container flex items-center justify-center">
            <Lock className="w-6 h-6" strokeWidth={1.85} aria-hidden="true" />
          </div>
          <h1 className="font-headline text-headline-md text-on-surface">
            Retailer Access Required
          </h1>
          <p className="font-body text-body-md text-on-surface-variant">
            {session.role === "customer"
              ? "Customer accounts cannot access Retailer / Shop Owner routes."
              : "Sign in with a Retailer account to manage shop orders, products, and inventory."}
          </p>
          <div className="w-full flex flex-col gap-gutter-sm">
            {session.role === "customer" ? (
              <Link
                href="/home"
                className="w-full min-h-[44px] inline-flex items-center justify-center rounded bg-primary text-on-primary font-label text-label-lg hover:opacity-90"
              >
                Return to Customer Storefront
              </Link>
            ) : (
              <Link
                href="/owner/login"
                className="w-full min-h-[44px] inline-flex items-center justify-center rounded bg-primary text-on-primary font-label text-label-lg hover:opacity-90"
              >
                Go to Retailer Sign In
              </Link>
            )}
            <Link
              href="/"
              className="w-full min-h-[40px] inline-flex items-center justify-center rounded border border-outline-variant text-on-surface font-label text-label-md hover:bg-surface-container"
            >
              Return to Role Selection
            </Link>
          </div>
        </section>
      </div>
    );
  }

  const isApproved = activeRetailerStore.approvalStatus === "Approved";

  // Prevent full marketplace operations while shop application is not yet approved
  if (!isApproved && !allowPendingAccess) {
    return (
      <div className="min-h-screen bg-background text-on-background flex items-center justify-center p-page-margin">
        <section className="w-full max-w-lg rounded-lg bg-surface border border-outline-variant p-gutter-xl text-center flex flex-col items-center gap-gutter-md">
          <div className="w-12 h-12 rounded-full bg-warning-container text-on-warning-container flex items-center justify-center">
            <Clock className="w-6 h-6" strokeWidth={1.85} aria-hidden="true" />
          </div>
          <span className="px-gutter-sm py-0.5 rounded-full bg-warning-container text-on-warning-container font-label text-label-sm">
            {activeRetailerStore.approvalStatus}
          </span>
          <h1 className="font-headline text-headline-md text-on-surface">
            Shop Approval Required for Full Operations
          </h1>
          <p className="font-body text-body-md text-on-surface-variant">
            {activeRetailerStore.name} (<span className="font-mono">{activeRetailerStore.id}</span>) is currently{" "}
            <strong>{activeRetailerStore.approvalStatus}</strong>. Return to the
            Application Status Dashboard to review details or test the prototype
            approval controls.
          </p>
          <Link
            href="/owner"
            className="px-gutter-xl min-h-[44px] inline-flex items-center justify-center rounded bg-primary text-on-primary font-label text-label-lg hover:opacity-90"
          >
            Go to Application Status Dashboard
          </Link>
        </section>
      </div>
    );
  }

  const pendingOrdersCount = ownerOrders.filter(
    (o) => o.status === "new" || o.status === "preparing" || o.status === "ready"
  ).length;
  const lowStockCount = ownerProducts.filter(
    (p) => !p.isArchived && p.stockQty <= p.minStockThreshold
  ).length;

  const isActive = (item: (typeof OWNER_NAV_ITEMS)[number]) => {
    if (item.exact) return pathname === item.href;
    return pathname.startsWith(item.href);
  };

  const handleLogout = () => {
    logoutOwner();
    router.push("/owner/login");
  };

  const ownerInitials = activeRetailer.ownerName
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("");

  return (
    <div className="min-h-screen flex flex-col lg:flex-row text-on-background pb-36 lg:pb-10 lg:p-3 lg:gap-3 overflow-x-hidden">
      {/* Persistent Floating Glass Owner Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:shrink-0 glass-strong rounded-2xl p-gutter-lg gap-gutter-md lg:sticky lg:top-3 lg:h-[calc(100vh-1.5rem)] lg:overflow-y-auto no-scrollbar">
        <Link href="/owner" className="flex items-center gap-2.5 px-1">
          <span className="w-10 h-10 rounded-xl bg-primary text-on-primary flex items-center justify-center shrink-0 shadow-sm">
            <BrandLogo size="sm" />
          </span>
          <div className="min-w-0">
            <span className="font-headline text-title-md font-semibold text-on-surface block leading-tight truncate">
              Apna Bazaar
            </span>
            <span className="font-label text-[11px] font-semibold text-primary block truncate">
              Partner Console
            </span>
          </div>
        </Link>

        <div className="rounded-xl bg-surface/65 border border-outline-variant/60 p-2.5 flex flex-col gap-1.5">
          <div className="flex items-center gap-2 pb-1.5 border-b border-outline-variant/60">
            <AccountAvatar
              size="sm"
              initials={ownerInitials}
              avatarUrl={activeRetailerStore.logoUrl || "/images/stitch/retailer-avatar.png"}
            />
            <div className="min-w-0">
              <span className="font-label text-label-md font-semibold text-on-surface block truncate">
                {activeRetailerStore.name}
              </span>
              <span className="font-mono text-[11px] text-on-surface-variant block truncate">
                {activeRetailer.id}
              </span>
            </div>
          </div>
          <div className="flex items-center justify-between gap-1">
            <span className="font-label text-[11px] text-on-surface-variant">
              Status
            </span>
            <span
              className={`px-2 py-0.5 rounded-full font-label text-[11px] font-semibold ${
                isApproved
                  ? "bg-success-container text-on-success-container"
                  : activeRetailerStore.approvalStatus === "Rejected"
                    ? "bg-error-container text-on-error-container"
                    : "bg-warning-container text-on-warning-container"
              }`}
            >
              {activeRetailerStore.approvalStatus}
            </span>
          </div>
        </div>

        <nav
          aria-label="Owner sidebar navigation"
          className="flex flex-col gap-1 flex-1"
        >
          {OWNER_NAV_ITEMS.map((item) => {
            const active = isActive(item);
            const disabled = !isApproved && item.href !== "/owner";
            const isCopilot = item.href === "/owner/copilot";
            const isInventory = item.href === "/owner/inventory";
            return (
              <Link
                key={item.href}
                href={disabled ? "/owner" : item.href}
                aria-disabled={disabled}
                className={`flex items-center justify-between min-h-[44px] px-3 py-2 rounded-xl font-label text-label-lg transition-all duration-state-change ${
                  active
                    ? "bg-primary text-on-primary font-semibold shadow-sm"
                    : disabled
                      ? "text-muted opacity-60"
                      : isCopilot
                        ? "text-primary bg-primary/10 hover:bg-primary/15 font-semibold"
                        : "text-on-surface hover:bg-white/65"
                }`}
              >
                <span className="flex items-center gap-3">
                  {renderNavIcon(item.icon)}
                  <span>{item.label}</span>
                </span>
                {item.showBadge && isApproved && pendingOrdersCount > 0 && (
                  <span className={`px-2 py-0.5 rounded-full font-label text-[11px] font-semibold tabular-nums ${
                    active
                      ? "bg-accent text-on-accent"
                      : "bg-tertiary-container text-on-tertiary-container"
                  }`}>
                    {pendingOrdersCount}
                  </span>
                )}
                {isInventory && isApproved && lowStockCount > 0 && (
                  <span className={`px-2 py-0.5 rounded-full font-label text-[11px] font-semibold tabular-nums ${
                    active
                      ? "bg-error-container text-on-error-container"
                      : "bg-error-container text-on-error-container"
                  }`}>
                    {lowStockCount}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>

        <div className="pt-gutter-md border-t border-outline-variant/60 flex flex-col gap-1">
          <Link
            href="/owner/help"
            className="flex items-center gap-3 min-h-[42px] px-3 py-2 rounded-xl text-on-surface-variant hover:bg-white/60 hover:text-primary font-label text-label-md"
          >
            <HelpCircle className="w-4 h-4" strokeWidth={1.85} aria-hidden="true" />
            <span>Retailer Support</span>
          </Link>
          <button
            type="button"
            onClick={handleLogout}
            className="flex items-center gap-3 min-h-[42px] px-3 py-2 rounded-xl text-error hover:bg-error-container/50 font-label text-label-md text-left"
          >
            <LogOut className="w-4 h-4" strokeWidth={1.85} aria-hidden="true" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Main Owner Workspace */}
      <div className="flex-1 flex flex-col min-w-0 gap-3 overflow-x-hidden px-2 pt-2 lg:p-0">
        <header className="sticky top-2 lg:top-3 z-20 glass-strong rounded-2xl px-3 sm:px-gutter-lg py-2.5 flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open owner menu"
              className="lg:hidden inline-flex items-center justify-center w-10 h-10 rounded-xl bg-white/70 border border-outline-variant/60 text-on-surface hover:bg-white shrink-0"
            >
              <Menu className="w-[18px] h-[18px]" strokeWidth={1.9} aria-hidden="true" />
            </button>

            {backHref && (
              <Link
                href={backHref}
                aria-label={backLabel}
                className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-white/70 border border-outline-variant/60 text-on-surface hover:bg-white shrink-0"
              >
                <ArrowLeft className="w-[18px] h-[18px]" strokeWidth={1.9} aria-hidden="true" />
              </Link>
            )}

            <div className="min-w-0">
              <h1 className="font-headline text-title-lg sm:text-headline-md font-semibold text-on-surface truncate">
                {title}
              </h1>
              {subtitle && (
                <p className="font-mono text-[11px] sm:text-body-sm text-on-surface-variant truncate">
                  {subtitle}
                </p>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <NotificationPopover role="retailer" />
            {headerActions}
            <AccountMenu
              role="retailer"
              name={activeRetailer.ownerName}
              idCode={`${activeRetailer.id} · ${activeRetailerStore.id}`}
              initials={ownerInitials}
              avatarUrl={activeRetailerStore.logoUrl || "/images/stitch/retailer-avatar.png"}
              subtitle={activeRetailerStore.name}
            />
          </div>
        </header>

        {children}

        <OwnerFooter />
      </div>

      {/* Mobile Drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-on-surface/40"
            onClick={() => setMobileNavOpen(false)}
          />
          <aside className="relative w-72 max-w-[85vw] bg-surface border-r border-outline-variant p-gutter-lg flex flex-col gap-gutter-lg z-10 overflow-y-auto">
            <div className="flex items-center justify-between">
              <Link
                href="/owner"
                onClick={() => setMobileNavOpen(false)}
                className="flex items-center gap-gutter-sm min-w-0"
              >
                <BrandLogo />
                <div className="min-w-0">
                  <span className="font-headline text-title-md text-on-surface block leading-tight truncate">
                    {activeRetailerStore.name}
                  </span>
                  <span className="font-mono text-body-sm text-on-surface-variant block">
                    {activeRetailer.id}
                  </span>
                </div>
              </Link>
              <button
                type="button"
                onClick={() => setMobileNavOpen(false)}
                aria-label="Close menu"
                className="w-8 h-8 rounded-full border border-outline-variant flex items-center justify-center text-on-surface shrink-0"
              >
                <X className="w-[16px] h-[16px]" strokeWidth={1.9} aria-hidden="true" />
              </button>
            </div>

            <nav className="flex flex-col gap-gutter-xs flex-1">
              {OWNER_NAV_ITEMS.map((item) => {
                const active = isActive(item);
                const disabled = !isApproved && item.href !== "/owner";
                return (
                  <Link
                    key={item.href}
                    href={disabled ? "/owner" : item.href}
                    onClick={() => setMobileNavOpen(false)}
                    className={`flex items-center justify-between px-gutter-md py-gutter-sm rounded font-label text-label-lg ${
                      active
                        ? "bg-secondary-container text-on-secondary-container font-semibold"
                        : disabled
                          ? "text-muted opacity-60"
                          : "text-on-surface-variant hover:bg-surface-container"
                    }`}
                  >
                    <span className="flex items-center gap-gutter-sm">
                      {renderNavIcon(item.icon)}
                      <span>{item.label}</span>
                    </span>
                    {item.showBadge && isApproved && pendingOrdersCount > 0 && (
                      <span className="px-1.5 py-0.5 rounded-full bg-accent text-on-accent font-label text-label-sm tabular-nums">
                        {pendingOrdersCount}
                      </span>
                    )}
                  </Link>
                );
              })}
            </nav>

            <div className="pt-gutter-md border-t border-outline-variant flex flex-col gap-gutter-sm">
              <Link
                href="/owner/help"
                onClick={() => setMobileNavOpen(false)}
                className="flex items-center gap-gutter-sm text-on-surface-variant hover:text-primary font-label text-label-md"
              >
                <HelpCircle className="w-4 h-4" strokeWidth={1.85} aria-hidden="true" />
                <span>Help &amp; Policies</span>
              </Link>
              <button
                type="button"
                onClick={handleLogout}
                className="flex items-center gap-gutter-sm text-error font-label text-label-md text-left"
              >
                <LogOut className="w-4 h-4" strokeWidth={1.85} aria-hidden="true" />
                <span>Sign out</span>
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Mobile Owner Floating Frosted Bottom Nav */}
      {isApproved && (
        <nav
          aria-label="Owner mobile navigation"
          className="lg:hidden fixed bottom-2 left-2.5 right-2.5 z-30 glass-strong rounded-2xl px-1.5 py-1.5 safe-area-pb floating-elevation"
        >
          <div className="grid grid-cols-5 w-full items-center text-center gap-0.5">
            <Link
              href="/owner"
              className={`flex flex-col items-center justify-center gap-0.5 min-h-[46px] rounded-xl transition-colors ${
                pathname === "/owner"
                  ? "bg-primary/12 text-primary font-semibold"
                  : "text-on-surface-variant"
              }`}
            >
              <LayoutDashboard className="w-[18px] h-[18px]" strokeWidth={1.9} aria-hidden="true" />
              <span className="font-label text-[10.5px] leading-tight">Home</span>
            </Link>
            <Link
              href="/owner/orders"
              className={`relative flex flex-col items-center justify-center gap-0.5 min-h-[46px] rounded-xl transition-colors ${
                pathname.startsWith("/owner/orders")
                  ? "bg-primary/12 text-primary font-semibold"
                  : "text-on-surface-variant"
              }`}
            >
              <span className="relative inline-flex">
                <ClipboardList className="w-[18px] h-[18px]" strokeWidth={1.9} aria-hidden="true" />
                {pendingOrdersCount > 0 && (
                  <span className="absolute -top-1.5 -right-2.5 min-w-[16px] h-4 px-1 rounded-full bg-accent text-on-accent text-[10px] font-bold leading-4 tabular-nums">
                    {pendingOrdersCount}
                  </span>
                )}
              </span>
              <span className="font-label text-[10.5px] leading-tight">Orders</span>
            </Link>
            <Link
              href="/owner/products"
              className={`flex flex-col items-center justify-center gap-0.5 min-h-[46px] rounded-xl transition-colors ${
                pathname.startsWith("/owner/products")
                  ? "bg-primary/12 text-primary font-semibold"
                  : "text-on-surface-variant"
              }`}
            >
              <Package className="w-[18px] h-[18px]" strokeWidth={1.9} aria-hidden="true" />
              <span className="font-label text-[10.5px] leading-tight">Products</span>
            </Link>
            <Link
              href="/owner/inventory"
              className={`relative flex flex-col items-center justify-center gap-0.5 min-h-[46px] rounded-xl transition-colors ${
                pathname.startsWith("/owner/inventory")
                  ? "bg-primary/12 text-primary font-semibold"
                  : "text-on-surface-variant"
              }`}
            >
              <span className="relative inline-flex">
                <Warehouse className="w-[18px] h-[18px]" strokeWidth={1.9} aria-hidden="true" />
                {lowStockCount > 0 && (
                  <span className="absolute -top-1 -right-1.5 w-2 h-2 rounded-full bg-error" />
                )}
              </span>
              <span className="font-label text-[10.5px] leading-tight">Inventory</span>
            </Link>
            <Link
              href="/owner/copilot"
              className={`flex flex-col items-center justify-center gap-0.5 min-h-[46px] rounded-xl transition-colors ${
                pathname.startsWith("/owner/copilot")
                  ? "bg-primary/12 text-primary font-semibold"
                  : "text-on-surface-variant"
              }`}
            >
              <ApnaBazaarAssistantAvatar size="sm" variant="bare" />
              <span className="font-label text-[10.5px] leading-tight">Copilot</span>
            </Link>
          </div>
        </nav>
      )}
      {/* Floating Bazaar Business Assistant (Positioned dynamically above bottom nav) */}
      {isApproved && (
        <FloatingAssistantButton role="retailer" desktopBreakpoint="lg" />
      )}
    </div>
  );
}
