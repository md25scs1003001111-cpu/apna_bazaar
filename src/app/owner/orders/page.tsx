"use client";

import React, { useMemo, useState } from "react";
import { OwnerShell } from "@/components/owner/OwnerShell";
import { OrderRowSkeleton } from "@/components/ui/SkeletonLoaders";
import { OrderStatusBadge } from "@/components/ui/StatusBadge";
import { useStore } from "@/context/StoreContext";
import { OrderStatus } from "@/types";

type OrderFilterTab = "active" | OrderStatus;

export default function OwnerOrdersPage() {
  const { isHydrated, ownerOrders: orders, storeSettings, updateOrderStatus } = useStore();
  const [activeTab, setActiveTab] = useState<OrderFilterTab>("active");
  const [feedback, setFeedback] = useState("");

  const counts = useMemo(() => {
    const newC = orders.filter((o) => o.status === "new").length;
    const prepC = orders.filter((o) => o.status === "preparing").length;
    const readyC = orders.filter((o) => o.status === "ready").length;
    const compC = orders.filter((o) => o.status === "collected").length;
    const cancC = orders.filter((o) => o.status === "cancelled").length;
    return {
      active: newC + prepC + readyC,
      new: newC,
      preparing: prepC,
      ready: readyC,
      collected: compC,
      cancelled: cancC,
    };
  }, [orders]);

  const filteredOrders = useMemo(() => {
    if (activeTab === "active") {
      return orders.filter(
        (o) =>
          o.status === "new" ||
          o.status === "preparing" ||
          o.status === "ready"
      );
    }
    return orders.filter((o) => o.status === activeTab);
  }, [orders, activeTab]);

  const handleStatusChange = (orderId: string, nextStatus: OrderStatus) => {
    updateOrderStatus(orderId, nextStatus);
    if (nextStatus === "cancelled") {
      setFeedback(
        `Order #${orderId} rejected/cancelled — reserved stock has been restored to inventory.`
      );
    } else {
      setFeedback(`Order #${orderId} updated to "${nextStatus}".`);
    }
  };

  const tabs: { id: OrderFilterTab; label: string }[] = [
    { id: "active", label: `All active (${counts.active})` },
    { id: "new", label: `New (${counts.new})` },
    { id: "preparing", label: `Preparing (${counts.preparing})` },
    { id: "ready", label: `Ready for pickup (${counts.ready})` },
    { id: "collected", label: `Completed (${counts.collected})` },
    { id: "cancelled", label: `Cancelled (${counts.cancelled})` },
  ];

  return (
    <OwnerShell
      title="Order Management"
      subtitle="Chronological first-come-first-served pickup queue"
      headerActions={
        <span
          className={`px-gutter-md py-gutter-xs rounded-full font-label text-label-md ${
            storeSettings.isOpen
              ? "bg-success-container text-on-success-container"
              : "bg-error-container text-on-error-container"
          }`}
        >
          {storeSettings.isOpen
            ? "Accepting pickup orders"
            : "Pickup orders paused"}
        </span>
      }
    >
      <main className="flex-1 p-page-margin lg:p-gutter-xl flex flex-col gap-gutter-lg max-w-7xl w-full mx-auto">
        {feedback && (
          <div
            role="status"
            className="rounded-md bg-secondary-container border border-outline-variant px-gutter-md py-gutter-sm flex items-center justify-between gap-gutter-sm text-on-secondary-container"
          >
            <span className="font-label text-label-md">{feedback}</span>
            <button
              type="button"
              onClick={() => setFeedback("")}
              className="font-label text-label-sm underline"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Status Tabs */}
        <div className="flex items-center gap-gutter-sm overflow-x-auto pb-gutter-xs">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`px-gutter-md py-gutter-xs rounded-full font-label text-label-md shrink-0 transition-colors duration-state-change tabular-nums ${
                activeTab === tab.id
                  ? "bg-primary text-on-primary"
                  : "border border-outline-variant bg-surface text-on-surface hover:border-primary"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Order Queue Cards */}
        {!isHydrated ? (
          <div className="flex flex-col gap-gutter-md">
            {[0, 1, 2].map((i) => (
              <OrderRowSkeleton key={i} />
            ))}
          </div>
        ) : (
        <div className="flex flex-col gap-gutter-md">
          {filteredOrders.length > 0 ? (
            filteredOrders.map((order) => (
              <article
                key={order.id}
                className="rounded-md bg-surface border border-outline-variant p-gutter-lg flex flex-col md:flex-row md:items-center justify-between gap-gutter-md"
              >
                <div className="flex flex-col gap-gutter-xs">
                  <div className="flex flex-wrap items-center gap-gutter-sm">
                    <span className="font-mono text-mono-md text-on-surface font-semibold">
                      #{order.id}
                    </span>
                    <OrderStatusBadge status={order.status} />
                    <span className="font-body text-body-sm text-on-surface-variant">
                      Placed {order.createdAtLabel} · {order.pickupSlot}
                      {order.counterShelf ? ` · ${order.counterShelf}` : ""}
                    </span>
                  </div>

                  <p className="font-body text-title-md text-on-surface tabular-nums">
                    {order.customerName} · ₹{order.total} ({order.paymentLabel})
                  </p>

                  <p className="font-body text-body-md text-on-surface-variant">
                    {order.items
                      .map(
                        (i) => `${i.name} (${i.packSize}) × ${i.quantity}`
                      )
                      .join(", ")}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-gutter-sm shrink-0">
                  {order.status === "new" && (
                    <>
                      <button
                        type="button"
                        onClick={() => handleStatusChange(order.id, "cancelled")}
                        className="px-gutter-md py-gutter-sm rounded border border-outline-variant text-error font-label text-label-md hover:bg-error-container"
                      >
                        Reject
                      </button>
                      <button
                        type="button"
                        onClick={() => handleStatusChange(order.id, "preparing")}
                        className="px-gutter-lg py-gutter-sm rounded bg-primary text-on-primary font-label text-label-md hover:opacity-90"
                      >
                        Accept order
                      </button>
                    </>
                  )}

                  {order.status === "preparing" && (
                    <>
                      <button
                        type="button"
                        onClick={() => handleStatusChange(order.id, "cancelled")}
                        className="px-gutter-md py-gutter-sm rounded border border-outline-variant text-error font-label text-label-md hover:bg-error-container"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={() => handleStatusChange(order.id, "ready")}
                        className="px-gutter-lg py-gutter-sm rounded border border-primary bg-secondary-container text-on-secondary-container font-label text-label-md hover:bg-primary hover:text-on-primary"
                      >
                        Mark ready for pickup
                      </button>
                    </>
                  )}

                  {order.status === "ready" && (
                    <button
                      type="button"
                      onClick={() => handleStatusChange(order.id, "collected")}
                      className="px-gutter-lg py-gutter-sm rounded border border-outline-variant bg-surface text-on-surface font-label text-label-md hover:bg-surface-container"
                    >
                      Mark collected
                    </button>
                  )}

                  {order.status === "collected" && (
                    <span className="font-label text-label-sm text-success">
                      Completed
                    </span>
                  )}

                  {order.status === "cancelled" && (
                    <span className="font-label text-label-sm text-on-surface-variant">
                      Stock restored
                    </span>
                  )}
                </div>
              </article>
            ))
          ) : (
            <div className="rounded-md bg-surface border border-outline-variant p-gutter-xl text-center font-body text-body-md text-on-surface-variant">
              No orders in this status bucket.
            </div>
          )}
        </div>
        )}
      </main>
    </OwnerShell>
  );
}
