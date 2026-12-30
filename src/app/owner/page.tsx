"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ApnaBazaarAssistantAvatar } from "@/components/ui/ApnaBazaarAssistantAvatar";
import {
  CheckCircle2,
  Leaf,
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
              className={`inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-full font-label text-label-md border border-outline-variant ${
                activeRetailerStore.isOpen
                  ? "bg-success-container text-on-success-container"
                  : "bg-error-container text-on-error-container"
              }`}
            >
              <span
                className={`w-2 h-2 rounded-full ${
                  activeRetailerStore.isOpen ? "bg-success" : "bg-error"
                }`}
                aria-hidden="true"
              />
              <span>
                {activeRetailerStore.isOpen
                  ? "Store Open · Accepting Orders"
                  : "Store Closed · Pickup Paused"}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setAiModalOpen(true)}
              className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-sm rounded border border-primary bg-surface text-primary font-label text-label-md hover:bg-secondary-container transition-colors duration-state-change"
            >
              <ApnaBazaarAssistantAvatar size="sm" variant="bare" />
              <span>Owner Copilot</span>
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

        {/* Full Approved Owner Dashboard */}
        {isApproved && activeRetailerStore && (
          <>
            {/* Shop Identity Summary Strip */}
            <section className="rounded-md bg-surface border border-outline-variant px-gutter-lg py-gutter-sm flex flex-wrap items-center justify-between gap-gutter-sm">
              <div className="flex flex-wrap items-center gap-gutter-md">
                <span className="font-label text-label-md text-on-surface">
                  {activeRetailerStore.name}
                </span>
                <span className="font-mono text-mono-md text-primary">
                  {activeRetailer?.id}
                </span>
                <span className="font-mono text-mono-md text-on-surface-variant">
                  {activeRetailerStore.id}
                </span>
              </div>
              <span className="px-gutter-sm py-0.5 rounded-full bg-success-container text-on-success-container font-label text-label-sm">
                Approved · Public on Marketplace
              </span>
            </section>

            {restockNotice && (
              <div
                role="status"
                className="rounded-md bg-success-container border border-outline-variant px-gutter-md py-gutter-sm flex items-center justify-between gap-gutter-sm text-on-success-container"
              >
                <span className="font-label text-label-md">{restockNotice}</span>
                <button
                  type="button"
                  onClick={() => setRestockNotice("")}
                  className="font-label text-label-sm underline"
                >
                  Dismiss
                </button>
              </div>
            )}

            {/* Business Overview KPIs */}
            {!isHydrated ? (
              <DashboardKpiSkeleton count={5} />
            ) : (
            <section className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-gutter-md">
              <article className="rounded-md bg-surface border border-outline-variant p-gutter-lg flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-on-surface-variant">
                  Today&apos;s sales
                </span>
                <span className="font-headline text-headline-lg text-on-surface tabular-nums">
                  ₹{todaySalesTotal.toLocaleString("en-IN")}
                </span>
                <span className="font-body text-body-sm text-success">
                  +12% vs yesterday
                </span>
              </article>

              <article className="rounded-md bg-surface border border-outline-variant p-gutter-lg flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-on-surface-variant">
                  Orders received
                </span>
                <span className="font-headline text-headline-lg text-on-surface tabular-nums">
                  {totalOrdersCount}
                </span>
                <span className="font-body text-body-sm text-on-surface-variant tabular-nums">
                  Avg ₹
                  {Math.round(
                    todaySalesTotal / Math.max(1, totalOrdersCount)
                  )}{" "}
                  / order
                </span>
              </article>

              <article className="rounded-md bg-surface border border-outline-variant p-gutter-lg flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-on-surface-variant">
                  Pending orders
                </span>
                <span className="font-headline text-headline-lg text-primary tabular-nums">
                  {pendingOrders.length}
                </span>
                <span className="font-body text-body-sm text-on-surface-variant tabular-nums">
                  {needAcceptanceCount} need acceptance
                </span>
              </article>

              <article className="rounded-md bg-surface border border-outline-variant p-gutter-lg flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-on-surface-variant">
                  Completed
                </span>
                <span className="font-headline text-headline-lg text-on-surface tabular-nums">
                  {completedTodayCount}
                </span>
                <span className="font-body text-body-sm text-on-surface-variant">
                  Collected / delivered
                </span>
              </article>

              <article className="rounded-md bg-surface border border-outline-variant p-gutter-lg flex flex-col gap-gutter-xs col-span-2 md:col-span-1">
                <span className="font-label text-label-md text-on-surface-variant">
                  Low-stock items
                </span>
                <span className="font-headline text-headline-lg text-error tabular-nums">
                  {outOfStockProducts.length + lowStockProducts.length}
                </span>
                <span className="font-body text-body-sm text-error tabular-nums">
                  {outOfStockProducts.length} out of stock
                </span>
              </article>
            </section>
            )}

            {/* Current Order Queue + Inventory Alerts */}
            <section className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-xl items-start">
              <div className="lg:col-span-8 flex flex-col gap-gutter-md min-w-0">
                <div className="flex items-center justify-between gap-gutter-sm">
                  <h2 className="font-headline text-title-lg text-on-surface">
                    Current order queue
                  </h2>
                  <Link
                    href="/owner/orders"
                    className="font-label text-label-md text-primary hover:underline"
                  >
                    Manage all orders
                  </Link>
                </div>

                <div className="w-full overflow-x-auto rounded-md border border-outline-variant bg-surface">
                  <table className="w-full text-left border-collapse min-w-[540px]">
                    <thead className="bg-surface-container border-b border-outline-variant">
                      <tr>
                        <th
                          scope="col"
                          className="px-gutter-lg py-gutter-md font-label text-label-md text-on-surface-variant"
                        >
                          Order
                        </th>
                        <th
                          scope="col"
                          className="px-gutter-lg py-gutter-md font-label text-label-md text-on-surface-variant"
                        >
                          Customer
                        </th>
                        <th
                          scope="col"
                          className="px-gutter-lg py-gutter-md font-label text-label-md text-on-surface-variant"
                        >
                          Items &amp; Total
                        </th>
                        <th
                          scope="col"
                          className="px-gutter-lg py-gutter-md font-label text-label-md text-on-surface-variant"
                        >
                          Status
                        </th>
                        <th
                          scope="col"
                          className="px-gutter-lg py-gutter-md font-label text-label-md text-on-surface-variant"
                        >
                          Action
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-outline-variant">
                      {queueOrders.length > 0 ? (
                        queueOrders.map((order) => {
                          const count = order.items.reduce(
                            (acc, i) => acc + i.quantity,
                            0
                          );
                          return (
                            <tr key={order.id}>
                              <td className="px-gutter-lg py-gutter-md font-mono text-mono-md text-on-surface tabular-nums">
                                <span>#{order.id}</span>
                                <span className="block font-body text-body-sm text-on-surface-variant">
                                  {order.createdAtLabel}
                                </span>
                              </td>
                              <td className="px-gutter-lg py-gutter-md font-body text-body-md text-on-surface">
                                <span>{order.customerName}</span>
                                <span className="block text-body-sm text-on-surface-variant">
                                  {order.paymentLabel}
                                </span>
                              </td>
                              <td className="px-gutter-lg py-gutter-md font-body text-body-md text-on-surface tabular-nums">
                                {count} {count === 1 ? "item" : "items"} · ₹
                                {order.total}
                              </td>
                              <td className="px-gutter-lg py-gutter-md">
                                <OrderStatusBadge status={order.status} />
                              </td>
                              <td className="px-gutter-lg py-gutter-md">
                                {order.status === "new" && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      updateOrderStatus(order.id, "preparing")
                                    }
                                    className="px-gutter-md py-1.5 rounded bg-primary text-on-primary font-label text-label-sm hover:opacity-90"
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
                                    className="px-gutter-md py-1.5 rounded border border-primary text-primary font-label text-label-sm hover:bg-secondary-container"
                                  >
                                    Mark ready
                                  </button>
                                )}
                                {order.status === "ready" && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      updateOrderStatus(order.id, "collected")
                                    }
                                    className="px-gutter-md py-1.5 rounded border border-outline-variant text-on-surface font-label text-label-sm hover:bg-surface-container"
                                  >
                                    Mark collected
                                  </button>
                                )}
                              </td>
                            </tr>
                          );
                        })
                      ) : (
                        <tr>
                          <td
                            colSpan={5}
                            className="px-gutter-lg py-gutter-xl text-center font-body text-body-md text-on-surface-variant"
                          >
                            All active orders for {activeRetailerStore.name} are
                            complete.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Inventory Alerts */}
              <aside className="lg:col-span-4 flex flex-col gap-gutter-md">
                <div className="flex items-center justify-between gap-gutter-sm">
                  <h2 className="font-headline text-title-lg text-on-surface">
                    Inventory alerts
                  </h2>
                  <Link
                    href="/owner/inventory"
                    className="font-label text-label-md text-primary hover:underline"
                  >
                    Restock
                  </Link>
                </div>

                <div className="rounded-md bg-surface border border-outline-variant divide-y divide-outline-variant">
                  {alertProducts.length > 0 ? (
                    alertProducts.map((p) => {
                      const isZero = p.stockQty <= 0;
                      return (
                        <div
                          key={p.id}
                          className="p-gutter-md flex items-center justify-between gap-gutter-sm"
                        >
                          <div className="min-w-0">
                            <span className="font-label text-label-lg text-on-surface block truncate">
                              {p.name} ({p.packSize})
                            </span>
                            <span
                              className={`font-body text-body-sm tabular-nums ${
                                isZero ? "text-error" : "text-on-surface-variant"
                              }`}
                            >
                              {p.stockQty} {p.unit} left (Min:{" "}
                              {p.minStockThreshold})
                            </span>
                          </div>
                          <span
                            className={`px-gutter-sm py-0.5 rounded-full font-label text-label-sm shrink-0 ${
                              isZero
                                ? "bg-error-container text-on-error-container"
                                : "bg-warning-container text-on-warning-container"
                            }`}
                          >
                            {isZero ? "Out of stock" : "Low stock"}
                          </span>
                        </div>
                      );
                    })
                  ) : (
                    <div className="p-gutter-lg text-center font-body text-body-sm text-success">
                      All products are well stocked.
                    </div>
                  )}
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
          className="fixed inset-0 z-50 bg-on-surface/40 flex items-center justify-center p-gutter-lg"
          role="presentation"
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="owner-ai-title"
            className="w-full max-w-lg rounded-lg bg-surface border border-outline-variant p-gutter-lg flex flex-col gap-gutter-md floating-elevation"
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
