"use client";

import React, { useEffect, useMemo, useState } from "react";
import { Search, SlidersHorizontal, X } from "lucide-react";
import { OwnerShell } from "@/components/owner/OwnerShell";
import { InventoryTableSkeleton } from "@/components/ui/SkeletonLoaders";
import { useStore } from "@/context/StoreContext";
import { StockMovementType } from "@/types";

type StockFilter = "all" | "low" | "out";

export default function OwnerInventoryPage() {
  const { isHydrated, ownerProducts: products, stockMovements, adjustStock } = useStore();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<StockFilter>("all");

  const [modalOpen, setModalOpen] = useState(false);
  const [selectedProductId, setSelectedProductId] = useState<string>("");
  const [adjustType, setAdjustType] =
    useState<Exclude<StockMovementType, "order">>("stock-in");
  const [adjustQty, setAdjustQty] = useState("10");
  const [adjustNote, setAdjustNote] = useState("");
  const [savedNotice, setSavedNotice] = useState("");

  useEffect(() => {
    if (!modalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setModalOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [modalOpen]);

  const activeProducts = products.filter((p) => !p.isArchived);
  const outCount = activeProducts.filter((p) => p.stockQty <= 0).length;
  const lowCount = activeProducts.filter(
    (p) => p.stockQty > 0 && p.stockQty <= p.minStockThreshold
  ).length;
  const healthyCount = activeProducts.length - outCount - lowCount;

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return activeProducts
      .filter((p) => {
        if (statusFilter === "out" && p.stockQty > 0) return false;
        if (
          statusFilter === "low" &&
          (p.stockQty <= 0 || p.stockQty > p.minStockThreshold)
        ) {
          return false;
        }
        if (q) {
          return (
            p.name.toLowerCase().includes(q) ||
            p.categoryLabel.toLowerCase().includes(q)
          );
        }
        return true;
      })
      .sort((a, b) => a.stockQty - b.stockQty);
  }, [activeProducts, search, statusFilter]);

  const openModalFor = (
    productId: string,
    defaultType: Exclude<StockMovementType, "order">
  ) => {
    setSelectedProductId(productId);
    setAdjustType(defaultType);
    setAdjustQty(defaultType === "wastage" ? "1.5" : "10");
    setAdjustNote("");
    setModalOpen(true);
  };

  const handleConfirmAdjustment = (e: React.FormEvent) => {
    e.preventDefault();
    const targetId = selectedProductId || activeProducts[0]?.id;
    const qtyNum = Number(adjustQty);
    if (!targetId || !Number.isFinite(qtyNum) || qtyNum <= 0) return;
    adjustStock({
      productId: targetId,
      type: adjustType,
      quantity: qtyNum,
      note: adjustNote,
    });
    const prod = activeProducts.find((p) => p.id === targetId);
    setSavedNotice(
      `Updated stock for ${prod?.name ?? "item"} (${
        adjustType === "stock-in" ? "+" : "−"
      }${qtyNum} ${prod?.unit ?? "units"}).`
    );
    setModalOpen(false);
  };

  return (
    <OwnerShell
      title="Inventory Control"
      subtitle="Quick stock adjustments, wastage logging, and movement history"
      headerActions={
        <button
          type="button"
          onClick={() =>
            openModalFor(activeProducts[0]?.id ?? "", "stock-in")
          }
          className="inline-flex items-center gap-gutter-xs px-gutter-lg py-gutter-sm rounded bg-primary text-on-primary font-label text-label-md hover:opacity-90"
        >
          <SlidersHorizontal className="w-4 h-4" strokeWidth={1.9} aria-hidden="true" />
          <span>Record stock / wastage</span>
        </button>
      }
    >
      <main className="flex-1 p-page-margin lg:p-gutter-xl flex flex-col gap-section max-w-7xl w-full mx-auto">
        {savedNotice && (
          <div
            role="status"
            className="rounded-md bg-success-container border border-outline-variant px-gutter-md py-gutter-sm flex items-center justify-between gap-gutter-sm text-on-success-container"
          >
            <span className="font-label text-label-md">{savedNotice}</span>
            <button
              type="button"
              onClick={() => setSavedNotice("")}
              className="font-label text-label-sm underline"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Stock Overview KPIs */}
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-gutter-md">
          <article className="rounded-md bg-surface border border-outline-variant p-gutter-lg flex flex-col gap-gutter-xs">
            <span className="font-label text-label-md text-on-surface-variant">
              Tracked active SKUs
            </span>
            <span className="font-headline text-headline-lg text-on-surface tabular-nums">
              {activeProducts.length}
            </span>
          </article>
          <article className="rounded-md bg-surface border border-outline-variant p-gutter-lg flex flex-col gap-gutter-xs">
            <span className="font-label text-label-md text-on-surface-variant">
              Healthy stock
            </span>
            <span className="font-headline text-headline-lg text-success tabular-nums">
              {healthyCount}
            </span>
          </article>
          <article className="rounded-md bg-surface border border-outline-variant p-gutter-lg flex flex-col gap-gutter-xs">
            <span className="font-label text-label-md text-on-surface-variant">
              Low-stock alerts
            </span>
            <span className="font-headline text-headline-lg text-on-warning-container tabular-nums">
              {lowCount}
            </span>
          </article>
          <article className="rounded-md bg-surface border border-outline-variant p-gutter-lg flex flex-col gap-gutter-xs">
            <span className="font-label text-label-md text-on-surface-variant">
              Out of stock
            </span>
            <span className="font-headline text-headline-lg text-error tabular-nums">
              {outCount}
            </span>
          </article>
        </section>

        {/* Filter & Quick Adjustment Table */}
        <section className="flex flex-col gap-gutter-md">
          <div className="flex flex-wrap items-center justify-between gap-gutter-md">
            <label className="relative flex items-center w-full sm:w-80">
              <Search
                className="w-[18px] h-[18px] text-on-surface-variant absolute left-3"
                strokeWidth={1.9}
                aria-hidden="true"
              />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search stock items..."
                className="w-full rounded border border-outline-variant bg-surface pl-10 pr-gutter-md py-gutter-sm text-body-md text-on-surface focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
              />
            </label>

            <select
              aria-label="Filter by stock status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as StockFilter)}
              className="rounded border border-outline-variant bg-surface px-gutter-md py-gutter-sm font-label text-label-md text-on-surface"
            >
              <option value="all">All stock levels</option>
              <option value="low">Low stock only</option>
              <option value="out">Out of stock only</option>
            </select>
          </div>

          {!isHydrated ? (
            <InventoryTableSkeleton rows={5} />
          ) : (
          <div className="w-full overflow-x-auto rounded-md border border-outline-variant bg-surface">
            <table className="w-full text-left border-collapse min-w-[540px]">
              <thead className="bg-surface-container border-b border-outline-variant">
                <tr>
                  <th
                    scope="col"
                    className="px-gutter-lg py-gutter-md font-label text-label-md text-on-surface-variant"
                  >
                    Item
                  </th>
                  <th
                    scope="col"
                    className="px-gutter-lg py-gutter-md font-label text-label-md text-on-surface-variant"
                  >
                    Current stock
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
                    Quick adjust
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant">
                {filteredProducts.map((product) => {
                  const isZero = product.stockQty <= 0;
                  const isLow =
                    product.stockQty > 0 &&
                    product.stockQty <= product.minStockThreshold;

                  return (
                    <tr key={product.id}>
                      <td className="px-gutter-lg py-gutter-md">
                        <span className="font-label text-label-lg text-on-surface block">
                          {product.name} ({product.packSize})
                        </span>
                        <span className="font-body text-body-sm text-on-surface-variant">
                          {product.categoryLabel}
                        </span>
                      </td>

                      <td
                        className={`px-gutter-lg py-gutter-md font-mono text-mono-md tabular-nums ${
                          isZero ? "text-error" : "text-on-surface"
                        }`}
                      >
                        {product.stockQty} {product.unit}
                      </td>

                      <td className="px-gutter-lg py-gutter-md">
                        {isZero ? (
                          <span className="px-gutter-sm py-0.5 rounded-full bg-error-container text-on-error-container font-label text-label-sm">
                            Out of stock
                          </span>
                        ) : isLow ? (
                          <span className="px-gutter-sm py-0.5 rounded-full bg-warning-container text-on-warning-container font-label text-label-sm">
                            Low stock
                          </span>
                        ) : (
                          <span className="px-gutter-sm py-0.5 rounded-full bg-success-container text-on-success-container font-label text-label-sm">
                            Healthy
                          </span>
                        )}
                      </td>

                      <td className="px-gutter-lg py-gutter-md">
                        <div className="flex flex-wrap items-center gap-gutter-xs">
                          <button
                            type="button"
                            onClick={() => openModalFor(product.id, "stock-in")}
                            className="px-gutter-md py-1.5 rounded bg-primary text-on-primary font-label text-label-sm hover:opacity-90"
                          >
                            + Add stock
                          </button>
                          <button
                            type="button"
                            onClick={() => openModalFor(product.id, "wastage")}
                            className="px-gutter-md py-1.5 rounded border border-outline-variant text-on-surface font-label text-label-sm hover:bg-surface-container"
                          >
                            Log wastage
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          )}
        </section>

        {/* Stock Movement History */}
        <section className="flex flex-col gap-gutter-md">
          <h2 className="font-headline text-title-lg text-on-surface">
            Recent stock movement history
          </h2>

          <div className="rounded-md bg-surface border border-outline-variant divide-y divide-outline-variant">
            {stockMovements.map((mov) => {
              const badgeTone =
                mov.type === "stock-in"
                  ? "bg-success-container text-on-success-container"
                  : mov.type === "wastage"
                    ? "bg-error-container text-on-error-container"
                    : "bg-warning-container text-on-warning-container";
              const badgeLabel =
                mov.type === "stock-in"
                  ? "Stock in"
                  : mov.type === "wastage"
                    ? "Wastage"
                    : mov.type === "order"
                      ? "Order"
                      : "Stock out";

              return (
                <div
                  key={mov.id}
                  className="p-gutter-md flex items-center justify-between gap-gutter-sm"
                >
                  <div>
                    <span className="font-label text-label-lg text-on-surface block">
                      {badgeLabel}: {mov.productName} (
                      {mov.quantityDelta > 0
                        ? `+${mov.quantityDelta}`
                        : `−${Math.abs(mov.quantityDelta)}`}{" "}
                      {mov.unitLabel})
                    </span>
                    <span className="font-body text-body-sm text-on-surface-variant">
                      {mov.timestampLabel} · {mov.note}
                    </span>
                  </div>
                  <span
                    className={`px-gutter-sm py-0.5 rounded-full font-label text-label-sm shrink-0 ${badgeTone}`}
                  >
                    {badgeLabel}
                  </span>
                </div>
              );
            })}
          </div>
        </section>
      </main>

      {/* Confirmation Modal for Stock Changes */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 bg-on-surface/40 flex items-center justify-center p-gutter-lg"
          role="presentation"
        >
          <form
            onSubmit={handleConfirmAdjustment}
            role="dialog"
            aria-modal="true"
            aria-labelledby="adjust-modal-title"
            className="w-full max-w-md rounded-lg bg-surface border border-outline-variant p-gutter-lg flex flex-col gap-gutter-md floating-elevation"
          >
            <div className="flex items-center justify-between">
              <h2
                id="adjust-modal-title"
                className="font-headline text-title-lg text-on-surface"
              >
                Confirm stock adjustment
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Close"
                className="w-8 h-8 rounded-full border border-outline-variant flex items-center justify-center text-on-surface"
              >
                <X className="w-4 h-4" strokeWidth={1.9} aria-hidden="true" />
              </button>
            </div>

            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-on-surface">
                Product
              </span>
              <select
                value={selectedProductId}
                onChange={(e) => setSelectedProductId(e.target.value)}
                className="w-full rounded border border-outline-variant bg-surface px-gutter-md py-gutter-sm text-body-md text-on-surface"
              >
                {activeProducts.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.stockQty} {p.unit})
                  </option>
                ))}
              </select>
            </label>

            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-on-surface">
                Adjustment type
              </span>
              <select
                value={adjustType}
                onChange={(e) =>
                  setAdjustType(
                    e.target.value as Exclude<StockMovementType, "order">
                  )
                }
                className="w-full rounded border border-outline-variant bg-surface px-gutter-md py-gutter-sm text-body-md text-on-surface"
              >
                <option value="stock-in">Stock in (New delivery)</option>
                <option value="stock-out">Stock out (Manual correction)</option>
                <option value="wastage">Damaged / Wasted stock</option>
              </select>
            </label>

            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-on-surface">
                Quantity
              </span>
              <input
                type="number"
                step="0.5"
                min="0.5"
                value={adjustQty}
                onChange={(e) => setAdjustQty(e.target.value)}
                className="w-full rounded border border-outline-variant bg-surface px-gutter-md py-gutter-sm text-body-md text-on-surface tabular-nums"
              />
            </label>

            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-on-surface">
                Reason / Note (optional)
              </span>
              <input
                type="text"
                value={adjustNote}
                onChange={(e) => setAdjustNote(e.target.value)}
                placeholder="e.g. Mandi morning delivery or bruised lot"
                className="w-full rounded border border-outline-variant bg-surface px-gutter-md py-gutter-sm text-body-md text-on-surface"
              />
            </label>

            <div className="flex items-center justify-end gap-gutter-sm pt-gutter-xs">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="px-gutter-md py-gutter-sm rounded border border-outline-variant text-on-surface font-label text-label-md"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-gutter-lg py-gutter-sm rounded bg-primary text-on-primary font-label text-label-md hover:opacity-90"
              >
                Confirm &amp; save
              </button>
            </div>
          </form>
        </div>
      )}
    </OwnerShell>
  );
}
