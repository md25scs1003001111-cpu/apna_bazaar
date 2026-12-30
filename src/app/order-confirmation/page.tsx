"use client";

import React, { Suspense } from "react";
import Link from "next/link";
import { CheckCircle2, Download } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { BrandLogo } from "@/components/ui/BrandLogo";
import { RoleGuard } from "@/components/ui/RoleGuard";
import { useStore } from "@/context/StoreContext";

function OrderConfirmationContent() {
  const searchParams = useSearchParams();
  const orderIdsParam = searchParams.get("orderIds");
  const orderIdParam = searchParams.get("orderId");
  const { orders } = useStore();

  const requestedIds = orderIdsParam
    ? orderIdsParam.split(",").map((x) => x.trim())
    : orderIdParam
      ? [orderIdParam]
      : [];

  const matchedOrders =
    requestedIds.length > 0
      ? requestedIds
          .map((id) => orders.find((o) => o.id === id))
          .filter((o): o is NonNullable<typeof o> => Boolean(o))
      : orders[0]
        ? [orders[0]]
        : [];

  if (matchedOrders.length === 0) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-gutter-xl">
        <div className="rounded-md bg-surface border border-outline-variant p-gutter-xl text-center flex flex-col gap-gutter-md">
          <h1 className="font-headline text-title-lg text-on-surface">
            No order found
          </h1>
          <Link
            href="/home"
            className="px-gutter-lg py-gutter-sm rounded bg-primary text-on-primary font-label text-label-md"
          >
            Back to store
          </Link>
        </div>
      </div>
    );
  }

  const primaryOrder = matchedOrders[0];
  const combinedTotal = matchedOrders.reduce((s, o) => s + o.total, 0);

  return (
    <div className="min-h-screen flex flex-col bg-background text-on-background">
      <header className="bg-surface border-b border-outline-variant">
        <div className="max-w-3xl mx-auto px-page-margin md:px-gutter-xl py-gutter-md flex items-center justify-between">
          <Link href="/home" className="flex items-center gap-gutter-sm">
            <BrandLogo size="sm" />
            <span className="font-headline text-title-md text-on-surface">
              Apna Bazaar
            </span>
          </Link>
          <Link
            href="/home"
            className="font-label text-label-md text-primary hover:underline"
          >
            Back to store
          </Link>
        </div>
      </header>

      <main className="flex-1 max-w-2xl w-full mx-auto px-page-margin md:px-gutter-xl py-gutter-xl flex flex-col gap-gutter-lg">
        {/* Success Confirmation Card */}
        <section className="rounded-md bg-surface border border-outline-variant p-gutter-xl flex flex-col items-center text-center gap-gutter-md">
          <div className="w-14 h-14 rounded-full bg-success-container text-on-success-container flex items-center justify-center">
            <CheckCircle2 className="w-8 h-8" strokeWidth={1.85} aria-hidden="true" />
          </div>

          <div className="flex flex-col gap-gutter-xs">
            <span className="font-mono text-mono-md text-primary">
              {matchedOrders.map((o) => `#${o.id}`).join(" · ")}
            </span>
            <h1 className="font-headline text-display-lg-mobile text-on-surface">
              {matchedOrders.length > 1
                ? "Split orders placed successfully"
                : "Order placed successfully"}
            </h1>
            <p className="font-body text-body-md text-on-surface-variant">
              {matchedOrders.map((o) => o.storeName).join(" and ")} received
              your order and will confirm shortly.
            </p>
          </div>

          <div className="w-full rounded bg-surface-container border border-outline-variant p-gutter-md grid grid-cols-2 gap-gutter-md text-left">
            <div>
              <span className="font-label text-label-sm text-on-surface-variant block">
                Estimated ready time
              </span>
              <span className="font-body text-title-md text-on-surface font-semibold">
                {primaryOrder.estimatedReadyLabel}
              </span>
            </div>
            <div>
              <span className="font-label text-label-sm text-on-surface-variant block">
                {primaryOrder.fulfillmentType === "delivery"
                  ? "Fulfillment"
                  : "Pickup counter"}
              </span>
              <span className="font-body text-title-md text-on-surface font-semibold">
                {matchedOrders.length > 1
                  ? `${matchedOrders.length} stores`
                  : primaryOrder.storeName}
              </span>
            </div>
          </div>

          <div className="w-full flex flex-col sm:flex-row gap-gutter-sm pt-gutter-xs">
            <Link
              href={`/orders/${primaryOrder.id}`}
              className="flex-1 inline-flex items-center justify-center gap-gutter-xs px-gutter-lg min-h-[44px] rounded bg-primary text-on-primary font-label text-label-lg hover:opacity-90"
            >
              Track order status
            </Link>
            <Link
              href="/home"
              className="flex-1 inline-flex items-center justify-center px-gutter-lg min-h-[44px] rounded border border-outline-variant bg-surface text-primary font-label text-label-lg hover:bg-surface-container"
            >
              Continue shopping
            </Link>
          </div>
        </section>

        {/* Order Summaries */}
        {matchedOrders.map((order) => (
          <section
            key={order.id}
            className="rounded-md bg-surface border border-outline-variant p-gutter-lg flex flex-col gap-gutter-md"
          >
            <div className="flex items-center justify-between gap-gutter-sm">
              <div>
                <h2 className="font-headline text-title-md text-on-surface">
                  #{order.id} · {order.storeName}
                </h2>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const text = [
                      `Apna Bazaar Receipt — Order #${order.id}`,
                      `Store: ${order.storeName}`,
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
                  <span>Receipt</span>
                </button>
                <span className="px-gutter-sm py-0.5 rounded-full bg-surface-container text-on-surface font-label text-label-sm tabular-nums">
                  {order.paymentMethod === "upi" ? "UPI" : "Cash"} · ₹{order.total}
                </span>
              </div>
            </div>

            <div className="divide-y divide-outline-variant">
              {order.items.map((item) => (
                <div
                  key={`${order.id}-${item.productId}`}
                  className="py-gutter-sm flex items-center justify-between gap-gutter-sm"
                >
                  <span className="font-body text-body-md text-on-surface">
                    {item.name} ({item.packSize}) × {item.quantity}
                  </span>
                  <span className="font-body text-body-md text-on-surface tabular-nums shrink-0">
                    ₹{item.unitPrice * item.quantity}
                  </span>
                </div>
              ))}
            </div>
          </section>
        ))}

        {matchedOrders.length > 1 && (
          <div className="rounded-md bg-surface-container border border-outline-variant px-gutter-lg py-gutter-md flex items-center justify-between">
            <span className="font-label text-label-lg text-on-surface">
              Combined total paid/payable
            </span>
            <span className="font-headline text-headline-md text-on-surface tabular-nums">
              ₹{combinedTotal}
            </span>
          </div>
        )}
      </main>
    </div>
  );
}

export default function OrderConfirmationPage() {
  return (
    <RoleGuard allowedRole="customer">
      <Suspense
        fallback={
          <div className="min-h-screen bg-background p-gutter-xl font-body text-body-md text-on-surface-variant">
            Loading order confirmation...
          </div>
        }
      >
        <OrderConfirmationContent />
      </Suspense>
    </RoleGuard>
  );
}
