"use client";

import React, { Suspense } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Check,
  Download,
  Home,
  Package,
  Phone,
  ShoppingBag,
  ShoppingCart,
  Store as StoreIcon,
} from "lucide-react";
import { useParams } from "next/navigation";
import { AccountAvatar } from "@/components/ui/AccountAvatar";
import { FloatingAssistantButton } from "@/components/ui/FloatingAssistantButton";
import { RoleGuard } from "@/components/ui/RoleGuard";
import { OrderStatusBadge } from "@/components/ui/StatusBadge";
import { useStore } from "@/context/StoreContext";
import { OrderStatus } from "@/types";

function getTimelineStepState(orderStatus: OrderStatus, stepIndex: number) {
  // 0: received, 1: accepted, 2: preparing, 3: ready, 4: collected
  const rankMap: Record<OrderStatus, number> = {
    new: 0,
    preparing: 2,
    ready: 3,
    collected: 4,
    cancelled: -1,
  };
  const rank = rankMap[orderStatus];
  if (orderStatus === "cancelled") {
    return { completed: stepIndex === 0, active: false };
  }
  return {
    completed: stepIndex < rank || (orderStatus === "collected" && stepIndex === 4),
    active: stepIndex === rank && orderStatus !== "collected",
  };
}

function OrderTrackingContent() {
  const params = useParams<{ id: string }>();
  const orderId = decodeURIComponent(params?.id || "");
  const { orders, stores, retailers, cartTotals, storeSettings, updateOrderStatus } =
    useStore();

  const order =
    orders.find((o) => o.id.toLowerCase() === orderId.toLowerCase()) ?? orders[0];
  const orderStore =
    (order && stores.find((s) => s.id === order.storeId)) ?? storeSettings;
  const orderRetailer = retailers.find((r) => r.shopId === orderStore.id);

  if (!order) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-gutter-xl">
        <div className="rounded-md bg-surface border border-outline-variant p-gutter-xl text-center flex flex-col gap-gutter-md">
          <h1 className="font-headline text-title-lg text-on-surface">
            Order not found
          </h1>
          <Link
            href="/account"
            className="px-gutter-lg py-gutter-sm rounded bg-primary text-on-primary font-label text-label-md"
          >
            Back to account
          </Link>
        </div>
      </div>
    );
  }

  const headline =
    order.status === "new"
      ? "Order received by shop"
      : order.status === "preparing"
        ? "Packing your groceries"
        : order.status === "ready"
          ? "Ready for pickup at counter"
          : order.status === "collected"
            ? "Order collected"
            : "Order cancelled";

  const steps = [
    {
      title: "Order received",
      detail: `${order.createdAtLabel} · Sent to ${orderStore.name}`,
      stepIcon: "check" as const,
    },
    {
      title: "Accepted by shop",
      detail: `${orderRetailer?.ownerName ?? "Shop owner"} confirmed all items`,
      stepIcon: "check" as const,
    },
    {
      title: "Preparing your bag",
      detail: "Weighing fresh produce & packing staples",
      stepIcon: "pack" as const,
    },
    {
      title: "Ready for pickup",
      detail: order.counterShelf
        ? `Ready at ${order.counterShelf}`
        : "You'll receive an alert when ready",
      stepIcon: "store" as const,
    },
    {
      title: "Collected",
      detail: `Show order #${order.id} at the counter`,
      stepIcon: "bag" as const,
    },
  ];

  const totalItemCount = order.items.reduce((acc, i) => acc + i.quantity, 0);

  return (
    <div className="min-h-screen flex flex-col text-on-background pb-36 md:pb-10">
      <header className="sticky top-0 z-30 bg-surface border-b border-outline-variant">
        <div className="max-w-5xl mx-auto px-page-margin md:px-gutter-xl py-gutter-md flex items-center justify-between gap-gutter-sm">
          <Link
            href="/account"
            aria-label="Back to orders"
            className="inline-flex items-center gap-gutter-xs text-on-surface hover:text-primary"
          >
            <ArrowLeft className="w-[18px] h-[18px]" strokeWidth={1.9} aria-hidden="true" />
            <span className="font-label text-label-lg">Orders</span>
          </Link>
          <span className="font-mono text-mono-md text-on-surface">
            #{order.id}
          </span>
          <OrderStatusBadge status={order.status} />
        </div>
      </header>

      <main className="flex-1 max-w-4xl w-full mx-auto px-page-margin md:px-gutter-xl py-gutter-lg flex flex-col gap-gutter-lg">
        <div className="flex flex-col gap-gutter-xs">
          <h1 className="font-headline text-display-lg-mobile text-on-surface">
            {headline}
          </h1>
          <p className="font-body text-body-md text-on-surface-variant">
            {order.status === "cancelled"
              ? "This order was cancelled and any reserved stock has been restored."
              : `Estimated ready for ${order.fulfillmentType}: ${order.estimatedReadyLabel} at ${orderStore.name}`}
          </p>
        </div>

        {/* 5-Step Order Timeline */}
        <section className="rounded-md bg-surface border border-outline-variant p-gutter-lg flex flex-col gap-gutter-md">
          <h2 className="font-headline text-title-md text-on-surface">
            Order status timeline
          </h2>

          <ol className="flex flex-col gap-gutter-md">
            {steps.map((step, index) => {
              const { completed, active } = getTimelineStepState(
                order.status,
                index
              );
              const badgeClass = completed
                ? "bg-success text-on-success"
                : active
                  ? "bg-accent text-on-accent"
                  : "bg-surface-container border border-outline-variant text-on-surface-variant";

              return (
                <li key={step.title} className="flex items-start gap-gutter-md">
                  <span
                    className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 ${badgeClass}`}
                  >
                    {completed || step.stepIcon === "check" ? (
                      <Check className="w-4 h-4" strokeWidth={2.2} aria-hidden="true" />
                    ) : step.stepIcon === "pack" ? (
                      <Package className="w-4 h-4" strokeWidth={1.9} aria-hidden="true" />
                    ) : step.stepIcon === "store" ? (
                      <StoreIcon className="w-4 h-4" strokeWidth={1.9} aria-hidden="true" />
                    ) : (
                      <ShoppingBag className="w-4 h-4" strokeWidth={1.9} aria-hidden="true" />
                    )}
                  </span>
                  <div>
                    <span
                      className={`font-label text-label-lg block ${
                        active
                          ? "text-primary"
                          : completed
                            ? "text-on-surface"
                            : "text-on-surface-variant"
                      }`}
                    >
                      {step.title}
                    </span>
                    <span className="font-body text-body-sm text-on-surface-variant">
                      {step.detail}
                    </span>
                  </div>
                </li>
              );
            })}
          </ol>
        </section>

        {/* Shop & Order Details */}
        <section className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md">
          <div className="rounded-md bg-surface border border-outline-variant p-gutter-lg flex flex-col gap-gutter-sm">
            <h2 className="font-headline text-title-md text-on-surface">
              Shop pickup details
            </h2>
            <p className="font-body text-body-md text-on-surface">
              {orderStore.name}
            </p>
            <p className="font-body text-body-sm text-on-surface-variant">
              {orderStore.address.formatted} · Open till {orderStore.closingTime}
            </p>
            <div className="pt-gutter-xs flex flex-wrap items-center gap-gutter-sm">
              <a
                href={`tel:${orderStore.contactPhone.replace(/\s+/g, "")}`}
                className="inline-flex items-center gap-1.5 px-gutter-md py-gutter-xs rounded border border-outline-variant text-on-surface font-label text-label-md hover:bg-surface-container"
              >
                <Phone className="w-4 h-4" strokeWidth={1.9} aria-hidden="true" />
                <span>Call shop</span>
              </a>
              {order.status === "new" && (
                <button
                  type="button"
                  onClick={() => updateOrderStatus(order.id, "cancelled")}
                  className="inline-flex items-center gap-1.5 px-gutter-md py-gutter-xs rounded border border-outline-variant text-error font-label text-label-md hover:bg-error-container"
                >
                  Cancel order
                </button>
              )}
            </div>
          </div>

          <div className="rounded-md bg-surface border border-outline-variant p-gutter-lg flex flex-col gap-gutter-sm">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-headline text-title-md text-on-surface">
                Order summary
              </h2>
              <button
                type="button"
                onClick={() => {
                  const text = [
                    `Apna Bazaar Receipt — Order #${order.id}`,
                    `Store: ${orderStore.name}`,
                    `Status: ${order.status}`,
                    `Payment: ${order.paymentLabel}`,
                    `Items:`,
                    ...order.items.map(
                      (i) =>
                        `- ${i.name} (${i.packSize}) x ${i.quantity} = INR ${i.unitPrice * i.quantity}`
                    ),
                    `Total: INR ${order.total}`,
                  ].join("\n");
                  const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement("a");
                  a.href = url;
                  a.download = `apna-bazaar-receipt-${order.id}.txt`;
                  a.click();
                  URL.revokeObjectURL(url);
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-outline-variant text-primary font-label text-[12px] hover:border-primary"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download receipt</span>
              </button>
            </div>
            <p className="font-body text-body-md text-on-surface tabular-nums">
              {totalItemCount} {totalItemCount === 1 ? "item" : "items"} · ₹
              {order.total} ({order.paymentLabel})
            </p>
            <p className="font-body text-body-sm text-on-surface-variant">
              {order.items
                .map((i) => `${i.name} (${i.quantity})`)
                .join(", ")}
            </p>
          </div>
        </section>
      </main>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Mobile bottom navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-30 h-16 bg-surface border-t border-outline-variant px-gutter-xs flex items-center"
      >
        <div className="grid grid-cols-5 w-full items-center text-center">
          <Link
            href="/home"
            className="flex flex-col items-center gap-0.5 py-1 text-on-surface-variant hover:text-primary"
          >
            <Home className="w-[19px] h-[19px]" strokeWidth={1.85} aria-hidden="true" />
            <span className="font-label text-label-sm">Home</span>
          </Link>
          <Link
            href="/stores"
            className="flex flex-col items-center gap-0.5 py-1 text-on-surface-variant hover:text-primary"
          >
            <StoreIcon className="w-[19px] h-[19px]" strokeWidth={1.85} aria-hidden="true" />
            <span className="font-label text-label-sm">Stores</span>
          </Link>
          <Link
            href="/catalogue"
            className="flex flex-col items-center gap-0.5 py-1 text-on-surface-variant hover:text-primary"
          >
            <Package className="w-[19px] h-[19px]" strokeWidth={1.85} aria-hidden="true" />
            <span className="font-label text-label-sm">Browse</span>
          </Link>
          <Link
            href="/cart"
            className="relative flex flex-col items-center gap-0.5 py-1 text-on-surface-variant hover:text-primary"
          >
            <span className="relative inline-flex">
              <ShoppingCart className="w-[19px] h-[19px]" strokeWidth={1.85} aria-hidden="true" />
              {cartTotals.itemCount > 0 && (
                <span
                  aria-hidden="true"
                  className="absolute -top-1.5 -right-2.5 min-w-[16px] h-4 px-1 rounded-full bg-accent text-on-accent text-[10px] font-semibold leading-4 tabular-nums"
                >
                  {cartTotals.itemCount}
                </span>
              )}
            </span>
            <span className="font-label text-label-sm">Cart</span>
          </Link>
          <Link
            href="/account"
            className="flex flex-col items-center gap-0.5 py-1 text-primary font-semibold"
          >
            <AccountAvatar size="xs" showIconOnly />
            <span className="font-label text-label-sm">Account</span>
          </Link>
        </div>
      </nav>
      <FloatingAssistantButton role="customer" desktopBreakpoint="md" />
    </div>
  );
}

export default function OrderTrackingPage() {
  return (
    <RoleGuard allowedRole="customer">
      <Suspense
        fallback={
          <div className="min-h-screen bg-background p-gutter-xl font-body text-body-md text-on-surface-variant">
            Loading order tracking...
          </div>
        }
      >
        <OrderTrackingContent />
      </Suspense>
    </RoleGuard>
  );
}
