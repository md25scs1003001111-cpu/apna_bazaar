"use client";

import React, { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowLeft,
  ListPlus,
  Scale,
  ShoppingBag,
  ShoppingBasket,
  Trash2,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { CustomerShell } from "@/components/customer/CustomerShell";
import { EmptyState } from "@/components/ui/EmptyState";
import { QuantityStepper } from "@/components/ui/QuantityStepper";
import { ComparisonTableSkeleton } from "@/components/ui/SkeletonLoaders";
import { useStore } from "@/context/StoreContext";

export default function ShoppingCartPage() {
  const router = useRouter();
  const {
    isHydrated,
    cart,
    cartTotals,
    selectedStore,
    basketComparisons,
    splitBasketSuggestion,
    selectCartStore,
    setSplitPlanAccepted,
    setCartQuantity,
    removeFromCart,
    clearCart,
    createShoppingList,
  } = useStore();

  const [showComparePanel, setShowComparePanel] = useState(true);
  const [listSavedBanner, setListSavedBanner] = useState("");

  const hasItems = cartTotals.detailedItems.length > 0;
  const activeComparison = basketComparisons.find(
    (c) => c.store.id === selectedStore.id
  );
  const activeIncomplete = activeComparison && !activeComparison.canFulfillAll;

  const displayTotal =
    cart.splitPlanAccepted && splitBasketSuggestion
      ? splitBasketSuggestion.finalCombinedCost
      : cartTotals.total;
  const displaySavings =
    cart.splitPlanAccepted && splitBasketSuggestion
      ? cartTotals.discount + splitBasketSuggestion.savingsVsBestSingle
      : cartTotals.discount;

  return (
    <CustomerShell
      headerRightSlot={
        hasItems ? (
          <div className="flex items-center gap-2">
            {displaySavings > 0 && (
              <span className="hidden sm:inline-flex items-center px-2.5 py-1 rounded-full bg-accent text-on-accent font-label text-[11px] font-bold">
                Save ₹{displaySavings}
              </span>
            )}
            <button
              type="button"
              onClick={clearCart}
              className="min-h-[38px] px-3 rounded-full border border-outline-variant bg-surface text-on-surface font-label text-label-sm hover:border-error hover:text-error transition-colors"
            >
              Clear basket
            </button>
          </div>
        ) : undefined
      }
    >
      <main className="flex-1 max-w-6xl w-full mx-auto px-3 md:px-gutter-lg py-4 flex flex-col gap-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h1 className="font-headline text-display-lg-mobile font-bold text-on-surface">
              Your Basket
            </h1>
            <p className="font-body text-body-sm text-on-surface-variant">
              {hasItems
                ? cart.splitPlanAccepted && splitBasketSuggestion
                  ? `Split basket across ${splitBasketSuggestion.allocations.length} stores confirmed`
                  : `${cartTotals.itemCount} ${cartTotals.itemCount === 1 ? "item" : "items"} · ${selectedStore.name} (${selectedStore.distanceKm} km)`
                : "Add items from any neighbourhood store"}
            </p>
          </div>
          {hasItems && displaySavings > 0 && (
            <span className="inline-flex items-center px-3 py-1 rounded-full bg-accent text-on-accent font-label text-[12px] font-bold shadow-sm">
              Save ₹{displaySavings}
            </span>
          )}
        </div>

        {hasItems ? (
          <>
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-xl items-start">
              <div className="lg:col-span-7 flex flex-col gap-gutter-md">
                {cartTotals.detailedItems.map(
                  ({ product, quantity, lineTotal }) => {
                    const isMissingAtSelected =
                      activeComparison?.unavailableItems.some(
                        (u) => u.product.id === product.id
                      ) ?? false;

                    return (
                      <article
                        key={product.id}
                        className="glass-card rounded-2xl p-3.5 flex items-center gap-3.5"
                      >
                        <Link
                          href={`/products/${product.slug}`}
                          className="w-16 h-16 rounded-xl bg-surface-container overflow-hidden shrink-0 flex items-center justify-center"
                        >
                          {product.image ? (
                            <Image
                              src={product.image}
                              alt={`${product.name} ${product.packSize}`}
                              width={128}
                              height={128}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <ShoppingBag
                              className="w-6 h-6 text-primary"
                              strokeWidth={1.75}
                              aria-hidden="true"
                            />
                          )}
                        </Link>

                        <div className="flex-1 flex flex-col gap-0.5 min-w-0">
                          <div className="flex flex-wrap items-center gap-gutter-xs">
                            <h2 className="font-body text-title-md text-on-surface truncate">
                              <Link
                                href={`/products/${product.slug}`}
                                className="hover:text-primary"
                              >
                                {product.name}
                              </Link>
                            </h2>
                            {isMissingAtSelected && (
                              <span className="px-gutter-sm py-0.5 rounded-full bg-error-container text-on-error-container font-label text-label-sm">
                                Unavailable at {selectedStore.name.split(" ")[0]}
                              </span>
                            )}
                          </div>
                          <span className="font-body text-body-sm text-on-surface-variant tabular-nums">
                            {product.packSize} · ₹{product.price} / unit
                          </span>

                          <div className="flex items-center justify-between gap-gutter-sm pt-gutter-xs">
                            <QuantityStepper
                              variant="outline"
                              quantity={quantity}
                              maxQuantity={Math.max(
                                1,
                                Math.floor(product.stockQty)
                              )}
                              onAdd={() => setCartQuantity(product.id, 1)}
                              onIncrement={() =>
                                setCartQuantity(product.id, quantity + 1)
                              }
                              onDecrement={() =>
                                setCartQuantity(product.id, quantity - 1)
                              }
                            />
                            <span className="font-body text-title-md text-on-surface font-semibold tabular-nums">
                              ₹{lineTotal}
                            </span>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => removeFromCart(product.id)}
                          aria-label={`Remove ${product.name}`}
                          className="p-2 text-on-surface-variant hover:text-error shrink-0"
                        >
                          <Trash2 className="w-[18px] h-[18px]" strokeWidth={1.85} aria-hidden="true" />
                        </button>
                      </article>
                    );
                  }
                )}

                <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
                  <Link
                    href="/catalogue"
                    className="inline-flex items-center gap-gutter-xs text-primary font-label text-label-md hover:underline"
                  >
                    <ArrowLeft className="w-4 h-4" strokeWidth={1.9} aria-hidden="true" />
                    <span>Continue shopping</span>
                  </Link>

                  <div className="flex flex-wrap items-center gap-gutter-sm">
                    <button
                      type="button"
                      onClick={() => {
                        const created = createShoppingList(
                          `Basket · ${new Date().toLocaleDateString("en-IN", { day: "numeric", month: "short" })}`,
                          cart.items
                        );
                        setListSavedBanner(`Saved "${created.name}" to your Shopping Lists.`);
                      }}
                      className="inline-flex items-center gap-1.5 px-gutter-md py-gutter-xs rounded border border-outline-variant bg-surface text-on-surface font-label text-label-md hover:border-primary"
                    >
                      <ListPlus className="w-4 h-4 text-primary" strokeWidth={1.9} aria-hidden="true" />
                      <span>Save as list</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setShowComparePanel((v) => !v)}
                      className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded border border-primary bg-secondary-container text-on-secondary-container font-label text-label-md hover:bg-primary hover:text-on-primary transition-colors duration-state-change"
                    >
                      <Scale className="w-4 h-4" strokeWidth={1.9} aria-hidden="true" />
                      <span>Compare Basket Prices</span>
                    </button>
                  </div>
                </div>
                {listSavedBanner && (
                  <div
                    role="status"
                    className="rounded bg-success-container text-on-success-container px-gutter-md py-2 flex items-center justify-between gap-2 font-label text-label-sm"
                  >
                    <span>{listSavedBanner}</span>
                    <Link href="/lists" className="underline">
                      Open lists
                    </Link>
                  </div>
                )}
              </div>

              {/* Bill Summary (Matches Stitch cart_checkout card with bold gold CTA) */}
              <aside className="lg:col-span-5 glass-strong rounded-2xl p-gutter-lg flex flex-col gap-gutter-md floating-elevation">
                <h2 className="font-headline text-title-lg font-bold text-on-surface">
                  Bill Summary
                </h2>

                <div className="rounded-xl bg-surface/75 border border-outline-variant/60 p-3 flex items-center justify-between gap-2">
                  <span className="font-body text-body-sm text-on-surface-variant">
                    Fulfillment store
                  </span>
                  <span className="font-label text-label-md font-semibold text-on-surface text-right">
                    {cart.splitPlanAccepted && splitBasketSuggestion
                      ? `Split across ${splitBasketSuggestion.allocations.length} stores`
                      : selectedStore.name}
                  </span>
                </div>

                <div className="flex flex-col gap-2.5 text-body-md">
                  <div className="flex items-center justify-between">
                    <span className="text-on-surface-variant">
                      Item subtotal (MRP)
                    </span>
                    <span className="text-on-surface tabular-nums">
                      ₹{cartTotals.subtotalMrp}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-on-surface-variant">
                      Kirana Savings
                    </span>
                    <span className="text-success font-semibold tabular-nums">
                      {displaySavings > 0
                        ? `−₹${displaySavings}`
                        : "₹0"}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-on-surface-variant">
                      Shop pickup fee
                    </span>
                    <span className="text-success font-label text-label-md font-semibold">
                      FREE
                    </span>
                  </div>
                  <div className="border-t border-outline-variant/70 pt-3 flex items-center justify-between">
                    <span className="font-body text-title-md text-on-surface font-semibold">
                      To Pay
                    </span>
                    <span className="font-headline text-headline-md font-bold text-on-surface tabular-nums">
                      ₹{displayTotal}
                    </span>
                  </div>
                </div>

                {activeIncomplete && !cart.splitPlanAccepted && (
                  <div
                    role="alert"
                    className="rounded-xl bg-warning-container border border-outline-variant p-3 font-body text-body-sm text-on-warning-container"
                  >
                    Some items are unavailable at {selectedStore.name}. Switch to
                    a complete-basket store below or confirm the Split Basket
                    plan.
                  </div>
                )}

                <button
                  type="button"
                  disabled={Boolean(activeIncomplete && !cart.splitPlanAccepted)}
                  onClick={() => router.push("/checkout")}
                  className="w-full inline-flex items-center justify-center gap-2 px-gutter-lg min-h-[50px] rounded-full bg-accent text-on-accent font-label text-label-lg font-bold shadow-md hover:opacity-95 active:scale-[0.98] transition-all tabular-nums disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Proceed to Checkout · ₹{displayTotal}
                </button>
              </aside>
            </div>

            {/* Smart Basket Price Comparison Across Nearby Stores */}
            {showComparePanel && (
              !isHydrated ? (
                <ComparisonTableSkeleton />
              ) : (
              <section
                id="compare"
                className="glass-strong rounded-2xl p-gutter-lg md:p-gutter-xl flex flex-col gap-gutter-lg floating-elevation"
              >
                <div className="flex flex-wrap items-start justify-between gap-gutter-md">
                  <div>
                    <h2 className="font-headline text-headline-md text-on-surface">
                      Compare Basket Prices Across Nearby Stores
                    </h2>
                    <p className="font-body text-body-sm text-on-surface-variant">
                      Complete-basket comparison across approved nearby stores
                      (matched strictly on brand, grade, pack size &amp; unit). Incomplete baskets are flagged separately.
                    </p>
                  </div>
                  <span className="px-gutter-sm py-0.5 rounded-full bg-surface-container text-on-surface-variant font-label text-label-sm">
                    {basketComparisons.length} stores compared
                  </span>
                </div>

                {/* Desktop Structured Comparison Table */}
                <div className="hidden lg:block overflow-x-auto rounded-md border border-outline-variant">
                  <table className="w-full text-left border-collapse">
                    <thead className="bg-surface-container border-b border-outline-variant">
                      <tr>
                        <th className="px-gutter-md py-gutter-sm font-label text-label-md text-on-surface-variant">
                          Store
                        </th>
                        {cartTotals.detailedItems.map(({ product, quantity }) => (
                          <th
                            key={product.id}
                            className="px-gutter-md py-gutter-sm font-label text-label-sm text-on-surface-variant"
                          >
                            {product.name} ({quantity}×)
                          </th>
                        ))}
                        <th className="px-gutter-md py-gutter-sm font-label text-label-md text-on-surface-variant">
                          Basket Total
                        </th>
                        <th className="px-gutter-md py-gutter-sm font-label text-label-md text-on-surface-variant">
                          Action
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-outline-variant">
                      {basketComparisons.map((comp) => {
                        const isSelected =
                          !cart.splitPlanAccepted &&
                          selectedStore.id === comp.store.id;
                        return (
                          <tr
                            key={comp.store.id}
                            className={isSelected ? "bg-surface-container-low" : "bg-surface"}
                          >
                            <td className="px-gutter-md py-gutter-md">
                              <Link
                                href={`/stores/${comp.store.id}`}
                                className="font-label text-label-lg text-on-surface hover:text-primary block"
                              >
                                {comp.store.name}
                              </Link>
                              <span className="font-body text-[12px] text-on-surface-variant tabular-nums">
                                {comp.store.distanceKm} km ·{" "}
                                {comp.store.pickupAvailable ? "Pickup" : "No pickup"}
                                {comp.store.services.homeDelivery
                                  ? ` · Delivery ₹${comp.deliveryFee}`
                                  : ""}
                              </span>
                              {comp.badges.length > 0 && (
                                <div className="flex flex-wrap gap-1 mt-1">
                                  {comp.badges.map((b) => (
                                    <span
                                      key={b}
                                      className={`px-2 py-0.5 rounded-full font-label text-[11px] ${
                                        b === "Cheapest Basket"
                                          ? "bg-success-container text-on-success-container"
                                          : b === "Nearest Store"
                                            ? "bg-secondary-container text-on-secondary-container"
                                            : "bg-accent-container text-on-accent-container"
                                      }`}
                                    >
                                      {b}
                                    </span>
                                  ))}
                                </div>
                              )}
                            </td>

                            {cartTotals.detailedItems.map(({ product }) => {
                              const avail = comp.availableItems.find(
                                (ai) => ai.product.id === product.id
                              );
                              return (
                                <td
                                  key={product.id}
                                  className="px-gutter-md py-gutter-md font-body text-body-md tabular-nums"
                                >
                                  {avail ? (
                                    <span className="text-on-surface">
                                      ₹{avail.lineTotal}
                                    </span>
                                  ) : (
                                    <span className="text-error font-label text-label-sm">
                                      Unavailable
                                    </span>
                                  )}
                                </td>
                              );
                            })}

                            <td className="px-gutter-md py-gutter-md">
                              <span className="font-headline text-title-lg text-on-surface tabular-nums block">
                                ₹{comp.pickupTotal}
                              </span>
                              {!comp.canFulfillAll ? (
                                <span className="font-label text-[11px] text-error">
                                  Partial ({comp.availableItems.length}/{cartTotals.detailedItems.length} items)
                                </span>
                              ) : comp.savingsVsHighest > 0 ? (
                                <span className="font-label text-[11px] text-success tabular-nums">
                                  Save ₹{comp.savingsVsHighest}
                                </span>
                              ) : null}
                            </td>

                            <td className="px-gutter-md py-gutter-md">
                              <button
                                type="button"
                                disabled={!comp.canFulfillAll}
                                onClick={() => selectCartStore(comp.store.id)}
                                className={`px-gutter-md py-1.5 rounded font-label text-label-sm whitespace-nowrap ${
                                  isSelected
                                    ? "bg-primary text-on-primary"
                                    : "border border-primary text-primary hover:bg-secondary-container"
                                } disabled:border-outline-variant disabled:text-on-surface-variant`}
                              >
                                {isSelected
                                  ? "Selected"
                                  : comp.canFulfillAll
                                    ? "Select store"
                                    : "Incomplete"}
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:hidden gap-gutter-md">
                  {basketComparisons.map((comp) => {
                    const isSelected =
                      !cart.splitPlanAccepted &&
                      selectedStore.id === comp.store.id;

                    return (
                      <article
                        key={comp.store.id}
                        className={`rounded-md border p-gutter-lg flex flex-col gap-gutter-md ${
                          isSelected
                            ? "border-2 border-primary bg-surface-container-low"
                            : "border-outline-variant bg-surface"
                        }`}
                      >
                        <div className="flex items-start justify-between gap-gutter-sm">
                          <div>
                            <div className="flex flex-wrap items-center gap-gutter-xs">
                              <h3 className="font-headline text-title-md text-on-surface">
                                {comp.store.name}
                              </h3>
                              {comp.badges.map((badge) => (
                                <span
                                  key={badge}
                                  className={`px-gutter-sm py-0.5 rounded-full font-label text-label-sm ${
                                    badge === "Cheapest Basket"
                                      ? "bg-success-container text-on-success-container"
                                      : badge === "Nearest Store"
                                        ? "bg-secondary-container text-on-secondary-container"
                                        : "bg-accent-container text-on-accent-container"
                                  }`}
                                >
                                  {badge}
                                </span>
                              ))}
                            </div>
                            <span className="font-body text-body-sm text-on-surface-variant tabular-nums">
                              {comp.store.distanceKm} km away ·{" "}
                              {comp.store.pickupAvailable ? "Free pickup" : ""}
                              {comp.store.pickupAvailable &&
                              comp.store.services.homeDelivery
                                ? " · "
                                : ""}
                              {comp.store.services.homeDelivery
                                ? comp.deliveryFee === 0
                                  ? "Free delivery"
                                  : `Delivery ₹${comp.deliveryFee}`
                                : ""}
                            </span>
                          </div>

                          <div className="text-right shrink-0">
                            <span className="font-headline text-headline-md text-on-surface tabular-nums block">
                              ₹{comp.pickupTotal}
                            </span>
                            {comp.savingsVsHighest > 0 && (
                              <span className="font-label text-label-sm text-success tabular-nums">
                                Save ₹{comp.savingsVsHighest}
                              </span>
                            )}
                          </div>
                        </div>

                        {/* Individual product prices */}
                        <div className="rounded bg-surface-container-low border border-outline-variant p-gutter-sm divide-y divide-outline-variant">
                          {comp.availableItems.map((ai) => (
                            <div
                              key={ai.product.id}
                              className="py-1 flex items-center justify-between gap-gutter-sm font-body text-body-sm"
                            >
                              <span className="text-on-surface truncate">
                                {ai.product.name} ({ai.product.packSize}) ×{" "}
                                {ai.quantity}
                              </span>
                              <span className="text-on-surface tabular-nums shrink-0">
                                ₹{ai.lineTotal}
                              </span>
                            </div>
                          ))}
                          {comp.unavailableItems.map((ui) => (
                            <div
                              key={ui.product.id}
                              className="py-1 flex items-center justify-between gap-gutter-sm font-body text-body-sm text-error"
                            >
                              <span className="truncate">
                                {ui.product.name} × {ui.quantity}
                              </span>
                              <span className="font-label text-label-sm shrink-0">
                                Unavailable
                              </span>
                            </div>
                          ))}
                        </div>

                        <div className="flex items-center justify-between gap-gutter-sm mt-auto">
                          <span className="font-body text-body-sm text-on-surface-variant">
                            {comp.canFulfillAll
                              ? "All basket items in stock"
                              : `${comp.unavailableItems.length} item(s) missing`}
                          </span>

                          <button
                            type="button"
                            disabled={!comp.canFulfillAll}
                            onClick={() => selectCartStore(comp.store.id)}
                            className={`px-gutter-md py-gutter-xs rounded font-label text-label-md ${
                              isSelected
                                ? "bg-primary text-on-primary"
                                : "border border-primary text-primary hover:bg-secondary-container"
                            } disabled:border-outline-variant disabled:text-on-surface-variant disabled:hover:bg-transparent`}
                          >
                            {isSelected
                              ? "Selected store"
                              : comp.canFulfillAll
                                ? "Use this store"
                                : "Incomplete basket"}
                          </button>
                        </div>
                      </article>
                    );
                  })}
                </div>

                {/* Optional Split Basket */}
                {splitBasketSuggestion && (
                  <div className="rounded-md border border-primary bg-surface-container-low p-gutter-lg flex flex-col gap-gutter-md">
                    <div className="flex flex-wrap items-start justify-between gap-gutter-sm">
                      <div>
                        <span className="px-gutter-sm py-0.5 rounded-full bg-accent-container text-on-accent-container font-label text-label-sm">
                          Optional Split Basket
                        </span>
                        <h3 className="font-headline text-title-lg text-on-surface mt-1">
                          Split across {splitBasketSuggestion.allocations.length}{" "}
                          stores for ₹{splitBasketSuggestion.finalCombinedCost}
                        </h3>
                        <p className="font-body text-body-sm text-on-surface-variant">
                          Combine the lowest per-item prices or recover items
                          unavailable at a single shop. Explicit confirmation
                          required before checkout.
                        </p>
                      </div>

                      <div className="text-right">
                        <span className="font-headline text-headline-md text-primary tabular-nums block">
                          ₹{splitBasketSuggestion.finalCombinedCost}
                        </span>
                        {splitBasketSuggestion.savingsVsBestSingle > 0 && (
                          <span className="font-label text-label-sm text-success tabular-nums">
                            Save ₹{splitBasketSuggestion.savingsVsBestSingle} vs
                            best single store
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md">
                      {splitBasketSuggestion.allocations.map((alloc) => (
                        <div
                          key={alloc.store.id}
                          className="rounded bg-surface border border-outline-variant p-gutter-md flex flex-col gap-gutter-xs"
                        >
                          <div className="flex items-center justify-between gap-gutter-sm">
                            <span className="font-label text-label-lg text-on-surface">
                              {alloc.store.name}
                            </span>
                            <span className="font-body text-body-sm text-on-surface-variant tabular-nums">
                              {alloc.store.distanceKm} km · {alloc.fulfillmentLabel}
                            </span>
                          </div>
                          <div className="divide-y divide-outline-variant">
                            {alloc.items.map((item) => (
                              <div
                                key={item.product.id}
                                className="py-1 flex items-center justify-between font-body text-body-sm"
                              >
                                <span>
                                  {item.product.name} × {item.quantity}
                                </span>
                                <span className="tabular-nums">
                                  ₹{item.lineTotal}
                                </span>
                              </div>
                            ))}
                          </div>
                          <div className="pt-1 border-t border-outline-variant flex items-center justify-between font-label text-label-sm">
                            <span>Store subtotal</span>
                            <span className="tabular-nums">
                              ₹{alloc.itemsSubtotal + alloc.charge}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-gutter-sm pt-gutter-xs">
                      <span className="font-body text-body-sm text-on-surface-variant tabular-nums">
                        Combined item cost: ₹
                        {splitBasketSuggestion.combinedItemCost} + Pickup/delivery
                        charges: ₹{splitBasketSuggestion.combinedCharges}
                      </span>

                      <button
                        type="button"
                        onClick={() =>
                          setSplitPlanAccepted(!cart.splitPlanAccepted)
                        }
                        className={`px-gutter-lg py-gutter-sm rounded font-label text-label-md ${
                          cart.splitPlanAccepted
                            ? "bg-success text-on-success"
                            : "bg-primary text-on-primary hover:opacity-90"
                        }`}
                      >
                        {cart.splitPlanAccepted
                          ? "Split basket confirmed ✓"
                          : "Confirm Split Basket Plan"}
                      </button>
                    </div>
                  </div>
                )}
              </section>
              )
            )}
          </>
        ) : (
          <EmptyState
            icon={<ShoppingBasket className="w-7 h-7" strokeWidth={1.75} />}
            title="Your basket is empty"
            description="Add fresh morning vegetables, atta, or daily staples to compare prices across nearby kiranas."
            actionLabel="Browse daily staples"
            actionHref="/catalogue"
            className="max-w-md mx-auto my-gutter-xl"
          />
        )}
      </main>
    </CustomerShell>
  );
}
