"use client";

import React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, ReceiptText, RotateCcw } from "lucide-react";
import { CustomerShell } from "@/components/customer/CustomerShell";
import { EmptyState } from "@/components/ui/EmptyState";
import { OrderRowSkeleton } from "@/components/ui/SkeletonLoaders";
import { OrderStatusBadge } from "@/components/ui/StatusBadge";
import { useStore } from "@/context/StoreContext";

export default function OrdersIndexPage() {
  const router = useRouter();
  const { isHydrated, customerOrders, reorderFromOrder, products } = useStore();

  return (
    <CustomerShell>
      <main className="flex-1 max-w-4xl w-full mx-auto px-page-margin md:px-gutter-xl py-gutter-lg flex flex-col gap-gutter-lg">
        <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
          <div>
            <h1 className="font-headline text-display-lg-mobile text-on-surface">
              Your Orders &amp; Reorder Insights
            </h1>
            <p className="font-body text-body-md text-on-surface-variant">
              Track live pickup or delivery status, or compare today&apos;s basket cost before reordering.
            </p>
          </div>
          <Link
            href="/account#insights"
            className="inline-flex items-center gap-1 font-label text-label-md text-primary hover:underline"
          >
            <span>View spending insights</span>
            <ArrowRight className="w-3.5 h-3.5" strokeWidth={2} />
          </Link>
        </div>

        {!isHydrated ? (
          <div className="flex flex-col gap-gutter-md">
            {[0, 1, 2].map((i) => (
              <OrderRowSkeleton key={i} />
            ))}
          </div>
        ) : customerOrders.length > 0 ? (
          <div className="flex flex-col gap-gutter-md">
            {customerOrders.map((order) => {
              const currentCost = order.items.reduce((sum, item) => {
                const live = products.find((p) => p.id === item.productId);
                return sum + (live?.price ?? item.unitPrice) * item.quantity;
              }, 0);
              const diff = currentCost - order.total;

              return (
                <article
                  key={order.id}
                  className="rounded-md bg-surface border border-outline-variant p-gutter-lg flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-md"
                >
                  <div className="flex flex-col gap-1">
                    <div className="flex flex-wrap items-center gap-gutter-sm">
                      <span className="font-mono text-mono-md text-on-surface font-medium">
                        #{order.id}
                      </span>
                      <OrderStatusBadge status={order.status} />
                      <span className="font-body text-body-sm text-on-surface-variant">
                        {order.storeName}
                      </span>
                    </div>
                    <p className="font-body text-body-md text-on-surface tabular-nums">
                      {order.items
                        .map((i) => `${i.name} (${i.quantity})`)
                        .join(", ")}{" "}
                      · <strong>₹{order.total}</strong>
                    </p>
                    <div className="flex flex-wrap items-center gap-2 font-body text-body-sm text-on-surface-variant tabular-nums">
                      <span>
                        {order.createdAtLabel} · {order.paymentLabel}
                      </span>
                      {diff !== 0 && (
                        <span
                          className={`px-2 py-0.5 rounded font-label text-[11px] ${
                            diff < 0
                              ? "bg-success-container text-on-success-container"
                              : "bg-surface-container text-on-surface-variant"
                          }`}
                        >
                          {diff < 0
                            ? `Now ₹${Math.abs(diff)} cheaper`
                            : `Current store basket +₹${diff}`}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        reorderFromOrder(order.id);
                        router.push("/cart#compare");
                      }}
                      className="inline-flex items-center gap-1.5 px-gutter-md py-gutter-sm rounded border border-primary text-primary font-label text-label-md hover:bg-secondary-container"
                    >
                      <RotateCcw className="w-3.5 h-3.5" strokeWidth={1.9} />
                      <span>Reorder</span>
                    </button>

                    <Link
                      href={`/orders/${order.id}`}
                      className="px-gutter-md py-gutter-sm rounded bg-primary text-on-primary font-label text-label-md text-center hover:opacity-90"
                    >
                      Track
                    </Link>
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <EmptyState
            icon={<ReceiptText className="w-7 h-7" strokeWidth={1.75} />}
            title="No orders placed yet"
            description="Once you place an order from a nearby store, you can track and reorder it here."
            actionLabel="Browse catalogue"
            actionHref="/catalogue"
          />
        )}
      </main>
    </CustomerShell>
  );
}
