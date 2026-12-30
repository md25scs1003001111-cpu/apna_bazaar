"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ApnaBazaarAssistantAvatar } from "@/components/ui/ApnaBazaarAssistantAvatar";
import {
  ArrowRight,
  CheckCircle2,
  ClipboardPlus,
  Leaf,
  PlusSquare,
  ShieldCheck,
  Star,
  Store as StoreIcon,
  X,
} from "lucide-react";
import { OwnerShell } from "@/components/owner/OwnerShell";
import { DashboardKpiSkeleton } from "@/components/ui/SkeletonLoaders";
import { OrderStatusBadge } from "@/components/ui/StatusBadge";
import { useStore } from "@/context/StoreContext";

export default function OwnerDashboardPage() {
  const {
    isHydrated,
    activeRetailer,
    activeRetailerStore,
    ownerOrders,
    ownerProducts,
    toggleStoreOpen,
    updateOrderStatus,
    adjustStock,
    resubmitRetailerApplication,
    getStoreReviews,
  } = useStore();

  const [aiModalOpen, setAiModalOpen] = useState(false);
  const [restockNotice, setRestockNotice] = useState("");
  const [correctionNote, setCorrectionNote] = useState("");
  const [simNotice, setSimNotice] = useState("");

  useEffect(() => {
    if (!aiModalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setAiModalOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [aiModalOpen]);

  const activeProducts = ownerProducts.filter((p) => !p.isArchived);
  const outOfStockProducts = activeProducts.filter((p) => p.stockQty <= 0);
  const lowStockProducts = activeProducts.filter(
    (p) => p.stockQty > 0 && p.stockQty <= p.minStockThreshold
  );
  const alertProducts = [...outOfStockProducts, ...lowStockProducts].slice(0, 4);

  const pendingOrders = ownerOrders.filter(
    (o) => o.status === "new" || o.status === "preparing" || o.status === "ready"
  );
  const needAcceptanceCount = ownerOrders.filter((o) => o.status === "new").length;
  const completedTodayCount =
    (activeRetailerStore?.id === "AB-SHOP-100001" ? 23 : 0) +
    ownerOrders.filter((o) => o.status === "collected").length;
  const totalOrdersCount = completedTodayCount + pendingOrders.length;
  const baseSeedRevenue = activeRetailerStore?.id === "AB-SHOP-100001" ? 11168 : 0;
  const todaySalesTotal =
    baseSeedRevenue +
    ownerOrders
      .filter((o) => o.status !== "cancelled" && o.id !== "AB-1019")
      .reduce((sum, o) => sum + o.total, 0);

  const queueOrders = pendingOrders.slice(0, 4);

  const handleConfirmRestockDraft = () => {
    const ghee = ownerProducts.find((p) => p.id === "prod-cow-ghee-1l");
    const dal = ownerProducts.find((p) => p.id === "prod-toor-dal");
    if (ghee && ghee.stockQty === 0) {
      adjustStock({
        productId: ghee.id,
        type: "stock-in",
        quantity: 6,
        note: "Owner AI replenishment confirmed",
      });
    }
    if (dal && dal.stockQty <= dal.minStockThreshold) {
      adjustStock({
        productId: dal.id,
        type: "stock-in",
        quantity: 10,
        note: "Owner AI replenishment confirmed",
      });
    }
    setAiModalOpen(false);
    setRestockNotice(
      "Replenishment stock added to low-stock items for your shop."
    );
  };

  const isApproved = activeRetailerStore?.approvalStatus === "Approved";

  return (
    <OwnerShell
      allowPendingAccess
      title={
        activeRetailer
          ? `Namaste, ${activeRetailer.ownerName}`
          : "Retailer Dashboard"
      }
      subtitle={
        activeRetailerStore && activeRetailer
          ? `${activeRetailerStore.name} · Retailer ${activeRetailer.id} · Shop ${activeRetailerStore.id}`
          : undefined
      }
      headerActions={
        isApproved && activeRetailerStore ? (
          <>
            <button
              type="button"
              onClick={toggleStoreOpen}
              className={`min-h-[40px] inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full font-label text-label-sm font-semibold transition-colors ${
                activeRetailerStore.isOpen
                  ? "bg-success-container text-on-success-container"
                  : "bg-error-container text-on-error-container"
              }`}
            >
              <span
                className={`w-2.5 h-2.5 rounded-full ${
                  activeRetailerStore.isOpen ? "bg-success" : "bg-error"
                }`}
                aria-hidden="true"
              />
              <span className="hidden sm:inline">
                {activeRetailerStore.isOpen
                  ? "Store Open · Accepting Orders"
                  : "Store Closed · Paused"}
              </span>
              <span className="sm:hidden">
                {activeRetailerStore.isOpen ? "Open" : "Closed"}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setAiModalOpen(true)}
              className="hidden md:inline-flex min-h-[40px] items-center gap-1.5 px-3.5 rounded-full glass-card text-primary font-label text-label-sm font-semibold hover:border-primary/50 transition-colors"
            >
              <ApnaBazaarAssistantAvatar size="sm" variant="bare" />
              <span>Copilot</span>
            </button>

            <Link
              href="/owner/fresh-arrivals"
              className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-sm rounded bg-primary text-on-primary font-label text-label-md hover:opacity-90"
            >
              <Leaf className="w-4 h-4" strokeWidth={1.9} aria-hidden="true" />
              <span>Post Fresh Sabzi</span>
            </Link>
          </>
        ) : undefined
      }
    >
      <main className="flex-1 p-page-margin lg:p-gutter-xl flex flex-col gap-section max-w-7xl w-full mx-auto">
        {/* Application Status Dashboard (shown prominently when NOT Approved) */}
        {activeRetailerStore && activeRetailer && !isApproved && (
          <section className="rounded-lg bg-surface border border-outline-variant p-gutter-xl flex flex-col gap-gutter-lg">
            <div className="flex flex-wrap items-start justify-between gap-gutter-md">
              <div className="flex flex-col gap-1">
                <span className="font-label text-label-sm text-primary uppercase tracking-wider">
                  Application Status Dashboard
                </span>
                <h2 className="font-headline text-headline-md text-on-surface">
                  {activeRetailerStore.name}
                </h2>
                <p className="font-body text-body-sm text-on-surface-variant">
                  Retailer ID:{" "}
                  <span className="font-mono text-on-surface">
                    {activeRetailer.id}
                  </span>{" "}
                  · Shop ID:{" "}
                  <span className="font-mono text-on-surface">
                    {activeRetailerStore.id}
                  </span>
                </p>
              </div>

              <span
                className={`px-gutter-md py-gutter-xs rounded-full font-label text-label-md ${
                  activeRetailerStore.approvalStatus === "Rejected"
                    ? "bg-error-container text-on-error-container"
                    : "bg-warning-container text-on-warning-container"
                }`}
              >
                {activeRetailerStore.approvalStatus}
              </span>
            </div>

            <div className="rounded bg-surface-container-low border border-outline-variant p-gutter-md font-body text-body-md text-on-surface-variant">
              {activeRetailerStore.approvalStatus === "Pending Verification" &&
                "Your shop registration has been received and is queued for review. Your shop is NOT publicly visible to customers yet."}
              {activeRetailerStore.approvalStatus === "Under Review" &&
                "Your shop details and photos are currently under review in this prototype flow. Marketplace operations unlock once approved."}
              {activeRetailerStore.approvalStatus === "Additional Information Required" && (
                <>
                  <strong>Additional information requested:</strong>{" "}
                  {activeRetailerStore.additionalInfoNote ||
                    "Please verify your operating hours and contact details below."}
                </>
              )}
              {activeRetailerStore.approvalStatus === "Rejected" && (
                <span className="text-error">
                  <strong>Application rejected:</strong>{" "}
                  {activeRetailerStore.rejectionReason ||
                    "Shop exterior photo or address pin needed updates."}
                </span>
              )}
            </div>

            {/* Reconsideration / Corrections Form for Rejected or Additional Info Required */}
            {(activeRetailerStore.approvalStatus === "Rejected" ||
              activeRetailerStore.approvalStatus ===
                "Additional Information Required") && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  resubmitRetailerApplication(
                    activeRetailerStore.id,
                    correctionNote
                  );
                  setCorrectionNote("");
                  setSimNotice(
                    "Corrections submitted. Application status moved to Under Review."
                  );
                }}
                className="rounded-md bg-surface-container-low border border-outline-variant p-gutter-md flex flex-col gap-gutter-sm"
              >
                <label className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-md text-on-surface">
                    Submit corrections / request reconsideration
                  </span>
                  <textarea
                    rows={2}
                    value={correctionNote}
                    onChange={(e) => setCorrectionNote(e.target.value)}
                    placeholder="Describe the updated shop info or photo fix..."
                    className="w-full rounded border border-outline-variant bg-surface px-gutter-md py-gutter-sm text-body-md text-on-surface"
                  />
                </label>
                <button
                  type="submit"
                  className="self-start px-gutter-lg py-gutter-sm rounded bg-primary text-on-primary font-label text-label-md hover:opacity-90"
                >
                  Submit corrections for review
                </button>
                {simNotice && (
                  <p role="status" className="font-body text-body-sm text-primary">
                    {simNotice}
                  </p>
                )}
              </form>
            )}

            <div className="rounded bg-surface-container border border-outline-variant p-gutter-md flex flex-wrap items-center justify-between gap-gutter-sm">
              <div className="flex items-center gap-gutter-sm">
                <ShieldCheck className="w-5 h-5 text-primary shrink-0" strokeWidth={1.85} aria-hidden="true" />
                <p className="font-body text-body-sm text-on-surface-variant">
                  Shop verification is handled separately by platform administrators. Public listing activates automatically once approved.
                </p>
              </div>
            </div>

            {/* Shop Profile Summary */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md pt-gutter-sm border-t border-outline-variant">
              <div>
                <span className="font-label text-label-sm text-on-surface-variant block">
                  Shop Profile &amp; Address
                </span>
                <p className="font-body text-body-md text-on-surface">
                  {activeRetailerStore.address.formatted}
                </p>
                <p className="font-body text-body-sm text-on-surface-variant">
                  Types: {activeRetailerStore.shopTypes.join(", ")} · Hours:{" "}
                  {activeRetailerStore.legalInfo.operatingHours}
                </p>
              </div>
              <div>
                <span className="font-label text-label-sm text-on-surface-variant block">
                  Uploaded Photos ({activeRetailerStore.photos.length})
                </span>
                {activeRetailerStore.photos.length > 0 ? (
                  <div className="flex flex-wrap gap-gutter-xs pt-1">
                    {activeRetailerStore.photos.map((ph) => (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        key={ph.id}
                        src={ph.dataUrl}
                        alt={ph.label}
                        className="w-16 h-12 rounded object-cover border border-outline-variant"
                      />
                    ))}
                  </div>
                ) : (
                  <p className="font-body text-body-sm text-on-surface-variant">
                    No shop photographs uploaded yet.
                  </p>
                )}
              </div>
            </div>
          </section>
        )}

        {/* Full Approved Owner Dashboard — Stitch Botanical Glass Layout */}
        {isApproved && activeRetailerStore && (
          <>
            {restockNotice && (
              <div
                role="status"
                className="rounded-2xl bg-success-container px-gutter-md py-3 flex items-center justify-between gap-gutter-sm text-on-success-container shadow-sm"
              >
                <span className="font-label text-label-md font-semibold">{restockNotice}</span>
                <button
                  type="button"
                  onClick={() => setRestockNotice("")}
                  className="font-label text-label-sm underline shrink-0"
                >
                  Dismiss
                </button>
              </div>
            )}

            {/* Top Action Row: Hero Manage Orders + 3 Square Quick Action Cards */}
            <section className="grid grid-cols-3 lg:grid-cols-12 gap-2.5 sm:gap-3.5 items-stretch">
              <Link
                href="/owner/orders"
                className="col-span-3 lg:col-span-6 glass-dark-green rounded-2xl p-5 text-white flex flex-col justify-between gap-4 hover:opacity-95 transition-opacity min-h-[142px]"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center px-3 py-1 rounded-full bg-accent text-on-accent font-label text-[11px] font-bold shadow-sm tabular-nums">
                    {needAcceptanceCount > 0
                      ? `${needAcceptanceCount} New ${needAcceptanceCount === 1 ? "Order" : "Orders"} Waiting`
                      : `${pendingOrders.length} Active ${pendingOrders.length === 1 ? "Order" : "Orders"}`}
                  </span>
                  <ArrowRight className="w-5 h-5 text-white/90 shrink-0" strokeWidth={2.2} aria-hidden="true" />
                </div>
                <div>
                  <h2 className="font-headline text-headline-md font-bold leading-tight">
                    Manage Orders
                  </h2>
                  <p className="font-body text-body-sm text-white/85 mt-1">
                    Accept incoming orders, pack items, and dispatch.
                  </p>
                </div>
              </Link>

              <Link
                href="/owner/products/new"
                className="col-span-1 lg:col-span-2 glass-card rounded-2xl p-3 sm:p-4 flex flex-col justify-between items-center lg:items-start text-center lg:text-left gap-2 hover:border-primary/40 transition-all"
              >
                <span className="w-10 h-10 rounded-xl bg-surface border border-outline-variant/60 text-primary flex items-center justify-center shrink-0">
                  <PlusSquare className="w-5 h-5" strokeWidth={2} aria-hidden="true" />
                </span>
                <div>
                  <span className="font-headline text-[13px] sm:text-title-md font-semibold text-on-surface block">
                    Add Product
                  </span>
                  <span className="hidden lg:block font-body text-[11px] text-on-surface-variant">
                    List new SKU &amp; margin
                  </span>
                </div>
              </Link>

              <Link
                href="/owner/inventory"
                className="col-span-1 lg:col-span-2 glass-card rounded-2xl p-3 sm:p-4 flex flex-col justify-between items-center lg:items-start text-center lg:text-left gap-2 hover:border-error/40 transition-all"
              >
                <span className="w-10 h-10 rounded-xl bg-error-container text-error flex items-center justify-center shrink-0">
                  <ClipboardPlus className="w-5 h-5" strokeWidth={2} aria-hidden="true" />
                </span>
                <div>
                  <span className="font-headline text-[13px] sm:text-title-md font-semibold text-on-surface block">
                    Inventory
                  </span>
                  <span className="hidden lg:block font-body text-[11px] text-error font-medium tabular-nums">
                    {outOfStockProducts.length + lowStockProducts.length} low-stock alerts
                  </span>
                </div>
              </Link>

              <Link
                href="/owner/fresh-arrivals"
                className="col-span-1 lg:col-span-2 glass-card rounded-2xl p-3 sm:p-4 flex flex-col justify-between items-center lg:items-start text-center lg:text-left gap-2 hover:border-success/40 transition-all"
              >
                <span className="w-10 h-10 rounded-xl bg-success-container text-success flex items-center justify-center shrink-0">
                  <Leaf className="w-5 h-5" strokeWidth={2} aria-hidden="true" />
                </span>
                <div>
                  <span className="font-headline text-[13px] sm:text-title-md font-semibold text-on-surface block">
                    Fresh Stock
                  </span>
                  <span className="hidden lg:block font-body text-[11px] text-on-surface-variant">
                    Post morning produce
                  </span>
                </div>
              </Link>
            </section>

            {/* Business Overview KPIs */}
            {!isHydrated ? (
              <DashboardKpiSkeleton count={5} />
            ) : (
            <section className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-2.5 sm:gap-3.5">
              <article className="glass-card rounded-2xl p-4 flex flex-col gap-1">
                <span className="font-label text-[12px] text-on-surface-variant">
                  Today&apos;s Sales
                </span>
                <span className="font-headline text-headline-md sm:text-headline-lg font-bold text-on-surface tabular-nums">
                  ₹{todaySalesTotal.toLocaleString("en-IN")}
                </span>
                <span className="font-label text-[11px] font-semibold text-success">
                  +12% vs yesterday
                </span>
              </article>

              <article className="glass-card rounded-2xl p-4 flex flex-col gap-1">
                <span className="font-label text-[12px] text-on-surface-variant">
                  Orders Received
                </span>
                <span className="font-headline text-headline-md sm:text-headline-lg font-bold text-on-surface tabular-nums">
                  {totalOrdersCount}
                </span>
                <span className="font-body text-[11px] text-on-surface-variant tabular-nums">
                  Avg ₹
                  {Math.round(
                    todaySalesTotal / Math.max(1, totalOrdersCount)
                  )}{" "}
                  / order
                </span>
              </article>

              <article className="glass-card rounded-2xl p-4 flex flex-col gap-1">
                <span className="font-label text-[12px] text-on-surface-variant">
                  Pending Orders
                </span>
                <span className="font-headline text-headline-md sm:text-headline-lg font-bold text-warning tabular-nums">
                  {pendingOrders.length}
                </span>
                <span className="font-body text-[11px] text-on-surface-variant tabular-nums">
                  {needAcceptanceCount} need acceptance
                </span>
              </article>

              <article className="glass-card rounded-2xl p-4 flex flex-col gap-1">
                <span className="font-label text-[12px] text-on-surface-variant">
                  Completed Today
                </span>
                <span className="font-headline text-headline-md sm:text-headline-lg font-bold text-on-surface tabular-nums">
                  {completedTodayCount}
                </span>
                <span className="font-body text-[11px] text-on-surface-variant">
                  Collected / delivered
                </span>
              </article>

              <article className="glass-card rounded-2xl p-4 flex flex-col gap-1 col-span-2 md:col-span-1">
                <span className="font-label text-[12px] text-on-surface-variant">
                  Low-Stock Alerts
                </span>
                <span className="font-headline text-headline-md sm:text-headline-lg font-bold text-error tabular-nums">
                  {outOfStockProducts.length + lowStockProducts.length}
                </span>
                <span className="font-label text-[11px] font-semibold text-error tabular-nums">
                  {outOfStockProducts.length} out of stock
                </span>
              </article>
            </section>
            )}

            {/* Current Order Queue (Table on desktop, Action Cards on mobile) + Low-Stock Rail */}
            <section className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
              <div className="lg:col-span-8 flex flex-col gap-3 min-w-0">
                <div className="glass-strong rounded-2xl p-4 flex flex-col gap-3">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="font-headline text-title-lg font-bold text-on-surface">
                      Incoming Orders
                    </h2>
                    <Link
                      href="/owner/orders"
                      className="font-label text-label-sm font-semibold text-primary hover:underline"
                    >
                      View All
                    </Link>
                  </div>

                  {/* Mobile Stacked Action Cards (Matches Stitch retailer_dashboard_mobile) */}
                  <div className="md:hidden flex flex-col gap-2.5">
                    {queueOrders.length > 0 ? (
                      queueOrders.map((order) => {
                        const count = order.items.reduce(
                          (acc, i) => acc + i.quantity,
                          0
                        );
                        return (
                          <article
                            key={order.id}
                            className="rounded-2xl bg-surface/90 border border-outline-variant/60 p-3.5 flex flex-col gap-3"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-mono text-mono-sm text-on-surface-variant">
                                #{order.id}
                              </span>
                              <OrderStatusBadge status={order.status} />
                            </div>

                            <div>
                              <h3 className="font-headline text-title-md font-bold text-on-surface tabular-nums">
                                {order.customerName} · ₹{order.total}
                              </h3>
                              <p className="font-body text-[12px] text-on-surface-variant">
                                {count} {count === 1 ? "item" : "items"} ·{" "}
                                {order.fulfillmentType === "delivery"
                                  ? "Delivery"
                                  : `Pickup ${order.pickupSlot}`}{" "}
                                · {order.paymentLabel}
                              </p>
                            </div>

                            {order.status === "new" && (
                              <div className="grid grid-cols-2 gap-2">
                                <button
                                  type="button"
                                  onClick={() =>
                                    updateOrderStatus(order.id, "cancelled")
                                  }
                                  className="min-h-[44px] rounded-full border border-error text-error bg-surface font-label text-label-sm font-semibold hover:bg-error-container/50 transition-colors"
                                >
                                  Reject
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    updateOrderStatus(order.id, "preparing")
                                  }
                                  className="min-h-[44px] rounded-full bg-primary text-on-primary font-label text-label-sm font-semibold hover:opacity-92 transition-opacity"
                                >
                                  Accept Order
                                </button>
                              </div>
                            )}
                            {order.status === "preparing" && (
                              <button
                                type="button"
                                onClick={() =>
                                  updateOrderStatus(order.id, "ready")
                                }
                                className="w-full min-h-[44px] rounded-full bg-primary-container text-primary font-label text-label-sm font-semibold hover:bg-primary hover:text-white transition-colors"
                              >
                                Mark Ready for Pickup
                              </button>
                            )}
                            {order.status === "ready" && (
                              <button
                                type="button"
                                onClick={() =>
                                  updateOrderStatus(order.id, "collected")
                                }
                                className="w-full min-h-[44px] rounded-full bg-success-container text-on-success-container font-label text-label-sm font-semibold"
                              >
                                Mark Collected
                              </button>
                            )}
                          </article>
                        );
                      })
                    ) : (
                      <p className="py-6 text-center font-body text-body-sm text-on-surface-variant">
                        All active orders for {activeRetailerStore.name} are complete.
                      </p>
                    )}
                  </div>

                  {/* Desktop Clean Queue Table */}
                  <div className="hidden md:block w-full overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-outline-variant/60">
                          <th
                            scope="col"
                            className="pb-2.5 pr-3 font-label text-[12px] text-on-surface-variant"
                          >
                            Order ID
                          </th>
                          <th
                            scope="col"
                            className="pb-2.5 px-3 font-label text-[12px] text-on-surface-variant"
                          >
                            Customer
                          </th>
                          <th
                            scope="col"
                            className="pb-2.5 px-3 font-label text-[12px] text-on-surface-variant"
                          >
                            Fulfilment
                          </th>
                          <th
                            scope="col"
                            className="pb-2.5 px-3 font-label text-[12px] text-on-surface-variant"
                          >
                            Total
                          </th>
                          <th
                            scope="col"
                            className="pb-2.5 px-3 font-label text-[12px] text-on-surface-variant"
                          >
                            Status
                          </th>
                          <th
                            scope="col"
                            className="pb-2.5 pl-3 text-right font-label text-[12px] text-on-surface-variant"
                          >
                            Action
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-outline-variant/50">
                        {queueOrders.length > 0 ? (
                          queueOrders.map((order) => {
                            const count = order.items.reduce(
                              (acc, i) => acc + i.quantity,
                              0
                            );
                            return (
                              <tr key={order.id}>
                                <td className="py-3.5 pr-3 font-mono text-mono-sm text-on-surface tabular-nums">
                                  #{order.id}
                                </td>
                                <td className="py-3.5 px-3 font-body text-body-md text-on-surface">
                                  <span className="font-semibold block">{order.customerName}</span>
                                  <span className="block text-[12px] text-on-surface-variant">
                                    {count} items · {order.paymentLabel}
                                  </span>
                                </td>
                                <td className="py-3.5 px-3 font-body text-[12px] text-on-surface-variant">
                                  {order.fulfillmentType === "delivery"
                                    ? `Delivery · ${order.createdAtLabel}`
                                    : `Pickup · ${order.pickupSlot}`}
                                </td>
                                <td className="py-3.5 px-3 font-headline text-label-lg font-bold text-on-surface tabular-nums">
                                  ₹{order.total}
                                </td>
                                <td className="py-3.5 px-3">
                                  <OrderStatusBadge status={order.status} />
                                </td>
                                <td className="py-3.5 pl-3 text-right">
                                  {order.status === "new" && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        updateOrderStatus(order.id, "preparing")
                                      }
                                      className="min-h-[36px] px-4 rounded-full bg-primary text-on-primary font-label text-label-sm font-semibold hover:opacity-90"
                                    >
                                      Accept
                                    </button>
                                  )}
                                  {order.status === "preparing" && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        updateOrderStatus(order.id, "ready")
                                      }
                                      className="min-h-[36px] px-3.5 rounded-full border border-outline-variant bg-surface text-on-surface font-label text-label-sm font-semibold hover:border-primary hover:text-primary"
                                    >
                                      Mark Ready
                                    </button>
                                  )}
                                  {order.status === "ready" && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        updateOrderStatus(order.id, "collected")
                                      }
                                      className="min-h-[36px] px-3.5 rounded-full bg-success-container text-on-success-container font-label text-label-sm font-semibold"
                                    >
                                      Mark Collected
                                    </button>
                                  )}
                                </td>
                              </tr>
                            );
                          })
                        ) : (
                          <tr>
                            <td
                              colSpan={6}
                              className="py-8 text-center font-body text-body-md text-on-surface-variant"
                            >
                              All active orders for {activeRetailerStore.name} are complete.
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>

              {/* Right Rail: Low-Stock Alerts & Customer Rating */}
              <aside className="lg:col-span-4 flex flex-col gap-3.5">
                <div className="glass-strong rounded-2xl p-4 flex flex-col gap-3">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="font-headline text-title-md font-bold text-on-surface">
                      Low-Stock Alerts
                    </h2>
                    <Link
                      href="/owner/inventory"
                      className="font-label text-label-sm font-semibold text-primary hover:underline"
                    >
                      Restock All
                    </Link>
                  </div>

                  <div className="flex flex-col gap-2">
                    {alertProducts.length > 0 ? (
                      alertProducts.map((p) => {
                        const isZero = p.stockQty <= 0;
                        return (
                          <div
                            key={p.id}
                            className={`rounded-xl p-3 flex items-center justify-between gap-2 ${
                              isZero
                                ? "bg-error-container/75"
                                : "bg-warning-container/60"
                            }`}
                          >
                            <div className="min-w-0">
                              <span className="font-label text-label-md font-semibold text-on-surface block truncate">
                                {p.name} ({p.packSize})
                              </span>
                              <span
                                className={`font-body text-[12px] tabular-nums ${
                                  isZero ? "text-error" : "text-on-warning-container"
                                }`}
                              >
                                {p.stockQty} {p.unit} left (Min: {p.minStockThreshold})
                              </span>
                            </div>
                            <Link
                              href="/owner/inventory"
                              className="min-h-[34px] px-3 rounded-full bg-surface text-on-surface font-label text-[12px] font-semibold inline-flex items-center shrink-0 hover:bg-primary hover:text-white transition-colors"
                            >
                              + Stock
                            </Link>
                          </div>
                        );
                      })
                    ) : (
                      <div className="p-4 text-center font-body text-body-sm text-success">
                        All products are well stocked.
                      </div>
                    )}
                  </div>
                </div>

                {/* Compact Customer Rating Card (Matches Stitch right rail) */}
                <div className="glass-card rounded-2xl p-4 flex flex-col gap-2">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="font-headline text-title-md font-bold text-on-surface">
                      Customer Rating
                    </h2>
                    <span className="inline-flex items-center gap-1 font-label text-label-sm font-bold text-on-surface tabular-nums">
                      <Star className="w-3.5 h-3.5 fill-accent text-accent" />
                      {activeRetailerStore.rating ?? "New"}
                      {activeRetailerStore.reviewCount ? ` (${activeRetailerStore.reviewCount})` : ""}
                    </span>
                  </div>
                  {(() => {
                    const revs = getStoreReviews(activeRetailerStore.id);
                    if (revs.length === 0) {
                      return (
                        <p className="font-body text-body-sm text-on-surface-variant">
                          Verified customer feedback will appear after orders are completed.
                        </p>
                      );
                    }
                    return (
                      <p className="font-body text-body-sm text-on-surface-variant italic">
                        &ldquo;{revs[0].comment}&rdquo; — {revs[0].customerName}
                      </p>
                    );
                  })()}
                </div>
              </aside>
            </section>

            {/* Store Performance Insights & Customer Feedback */}
            <section className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-xl">
              <div className="lg:col-span-6 rounded-md bg-surface border border-outline-variant p-gutter-lg flex flex-col gap-gutter-md">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-headline text-title-lg text-on-surface">
                    Store performance insights
                  </h2>
                  <Link
                    href="/owner/reports"
                    className="font-label text-label-sm text-primary hover:underline"
                  >
                    Full BI analytics
                  </Link>
                </div>

                {(() => {
                  const totalTracked = Math.max(1, ownerOrders.length);
                  const cancelledC = ownerOrders.filter((o) => o.status === "cancelled").length;
                  const completionRate = Math.round(
                    ((totalTracked - cancelledC) / totalTracked) * 100
                  );
                  const cancellationRate = Math.round((cancelledC / totalTracked) * 100);
                  return (
                    <div className="grid grid-cols-3 gap-gutter-sm">
                      <div className="rounded bg-surface-container-low border border-outline-variant p-gutter-md">
                        <span className="font-body text-[12px] text-on-surface-variant block">
                          Completion rate
                        </span>
                        <span className="font-headline text-headline-md text-success tabular-nums">
                          {ownerOrders.length > 0 ? `${completionRate}%` : "—"}
                        </span>
                      </div>
                      <div className="rounded bg-surface-container-low border border-outline-variant p-gutter-md">
                        <span className="font-body text-[12px] text-on-surface-variant block">
                          Cancellation rate
                        </span>
                        <span className="font-headline text-headline-md text-on-surface tabular-nums">
                          {ownerOrders.length > 0 ? `${cancellationRate}%` : "—"}
                        </span>
                      </div>
                      <div className="rounded bg-surface-container-low border border-outline-variant p-gutter-md">
                        <span className="font-body text-[12px] text-on-surface-variant block">
                          Avg prep time
                        </span>
                        <span className="font-headline text-headline-md text-on-surface tabular-nums">
                          {activeRetailerStore.defaultPrepTime}
                        </span>
                      </div>
                    </div>
                  );
                })()}
              </div>

              <div className="lg:col-span-6 rounded-md bg-surface border border-outline-variant p-gutter-lg flex flex-col gap-gutter-sm">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-headline text-title-lg text-on-surface">
                    Recent customer feedback
                  </h2>
                  <span className="font-label text-[12px] text-on-surface-variant">
                    {activeRetailerStore.rating
                      ? `★ ${activeRetailerStore.rating} avg (Sample)`
                      : "New shop"}
                  </span>
                </div>
                {(() => {
                  const revs = getStoreReviews(activeRetailerStore.id);
                  if (revs.length === 0) {
                    return (
                      <p className="font-body text-body-sm text-on-surface-variant">
                        Customer ratings and verified reviews will appear here after orders are completed.
                      </p>
                    );
                  }
                  return (
                    <div className="divide-y divide-outline-variant">
                      {revs.slice(0, 2).map((rev) => (
                        <div key={rev.id} className="py-2 flex flex-col gap-0.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-label text-label-sm text-on-surface inline-flex items-center gap-1.5">
                              {rev.customerName}
                              {rev.verifiedPurchase && (
                                <CheckCircle2 className="w-3.5 h-3.5 text-success" />
                              )}
                            </span>
                            <span className="inline-flex items-center gap-0.5 font-label text-[12px] tabular-nums">
                              <Star className="w-3 h-3 fill-accent text-accent" />
                              {rev.rating}/5
                            </span>
                          </div>
                          <p className="font-body text-body-sm text-on-surface-variant truncate">
                            {rev.comment}
                          </p>
                        </div>
                      ))}
                    </div>
                  );
                })()}
              </div>
            </section>
          </>
        )}

        {/* Role separation notice without exposing admin controls */}
        {activeRetailerStore && isApproved && (
          <section className="rounded-md bg-surface-container-low border border-outline-variant px-gutter-lg py-gutter-sm flex flex-wrap items-center justify-between gap-gutter-sm">
            <div className="flex items-center gap-gutter-sm">
              <StoreIcon className="w-4 h-4 text-primary shrink-0" strokeWidth={1.85} aria-hidden="true" />
              <p className="font-body text-body-sm text-on-surface-variant">
                Verified retail account · Storefront status and compliance reviews are managed by platform administration.
              </p>
            </div>
            <Link
              href="/owner/settings"
              className="font-label text-label-sm text-primary hover:underline"
            >
              View store details
            </Link>
          </section>
        )}
      </main>

      {/* Owner AI Assistant Modal (Confirmation Required) */}
      {aiModalOpen && (
        <div
          onClick={() => setAiModalOpen(false)}
          className="fixed inset-0 z-50 bg-on-surface/40 backdrop-blur-[2px] flex items-center justify-center p-gutter-lg"
          role="presentation"
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="owner-ai-title"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg glass-strong rounded-2xl p-gutter-lg flex flex-col gap-gutter-md floating-elevation"
          >
            <div className="flex items-center justify-between gap-gutter-sm">
              <div className="flex items-center gap-gutter-sm">
                <ApnaBazaarAssistantAvatar size="md" />
                <div>
                  <h2
                    id="owner-ai-title"
                    className="font-headline text-title-md text-on-surface"
                  >
                    Owner AI Copilot
                  </h2>
                  <p className="font-body text-body-sm text-on-surface-variant">
                    No changes are saved until you confirm
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setAiModalOpen(false)}
                aria-label="Close assistant"
                className="inline-flex items-center justify-center w-9 h-9 rounded-full border border-outline-variant text-on-surface hover:bg-surface-container"
              >
                <X className="w-[18px] h-[18px]" strokeWidth={1.9} aria-hidden="true" />
              </button>
            </div>

            <div className="rounded bg-surface-container p-gutter-md border border-outline-variant flex flex-col gap-gutter-xs">
              <span className="font-label text-label-sm text-on-surface-variant">
                Suggested replenishment (Simulated insight)
              </span>
              <p className="font-body text-body-md text-on-surface">
                Based on this week&apos;s sales, low-stock staples should be
                replenished before weekend demand.
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
              <Link
                href="/owner/copilot"
                onClick={() => setAiModalOpen(false)}
                className="font-label text-label-md text-primary hover:underline"
              >
                Open full Copilot
              </Link>
              <div className="flex items-center gap-gutter-sm">
                <button
                  type="button"
                  onClick={() => setAiModalOpen(false)}
                  className="px-gutter-md py-gutter-sm rounded border border-outline-variant bg-surface text-on-surface font-label text-label-md"
                >
                  Dismiss
                </button>
                <button
                  type="button"
                  onClick={handleConfirmRestockDraft}
                  className="px-gutter-lg py-gutter-sm rounded bg-primary text-on-primary font-label text-label-md hover:opacity-90"
                >
                  Confirm restock draft
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </OwnerShell>
  );
}
