"use client";

import React, { Suspense, useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowLeft,
  BellPlus,
  BellRing,
  Check,
  Heart,
  Home,
  Package,
  ShoppingBag,
  ShoppingCart,
  Store as StoreIcon,
} from "lucide-react";
import { useParams } from "next/navigation";
import { ProductCard } from "@/components/customer/ProductCard";
import { AccountAvatar } from "@/components/ui/AccountAvatar";
import { FloatingAssistantButton } from "@/components/ui/FloatingAssistantButton";
import { RoleGuard } from "@/components/ui/RoleGuard";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { useStore } from "@/context/StoreContext";

function ProductDetailsContent() {
  const params = useParams<{ slug: string }>();
  const slug = params?.slug;
  const {
    products,
    cartTotals,
    addToCart,
    selectCartStore,
    selectedStore,
    getProductOffersAcrossStores,
    getSimilarAlternatives,
    trackRecentlyViewed,
    priceAlertProductIds,
    togglePriceAlert,
    customerProfile,
    toggleSavedProduct,
  } = useStore();

  const product =
    products.find((p) => p.slug === slug && !p.isArchived) ??
    products.find((p) => !p.isArchived);

  const [qty, setQty] = useState(1);
  const [addedFeedback, setAddedFeedback] = useState(false);

  useEffect(() => {
    if (product?.id) {
      trackRecentlyViewed(product.id);
    }
  }, [product?.id, trackRecentlyViewed]);

  if (!product) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-gutter-xl">
        <div className="rounded-md bg-surface border border-outline-variant p-gutter-xl text-center flex flex-col gap-gutter-md">
          <h1 className="font-headline text-title-lg text-on-surface">
            Product not found
          </h1>
          <Link
            href="/catalogue"
            className="px-gutter-lg py-gutter-sm rounded bg-primary text-on-primary font-label text-label-md"
          >
            Back to catalogue
          </Link>
        </div>
      </div>
    );
  }

  const offers = getProductOffersAcrossStores(product.id);
  const outOfStock = !product.isAvailable || product.stockQty <= 0;
  const maxSelectable = Math.max(1, Math.floor(product.stockQty));
  const safeQty = Math.min(qty, maxSelectable);
  const hasDiscount = product.mrp && product.mrp > product.price;
  const savings = hasDiscount ? (product.mrp ?? 0) - product.price : 0;
  const isSaved = customerProfile.savedProductIds.includes(product.id);

  const relatedProducts = (product.frequentlyBoughtWith ?? [])
    .map((id) => products.find((p) => p.id === id && !p.isArchived))
    .filter((p): p is NonNullable<typeof p> => Boolean(p));

  const fallbackRelated =
    relatedProducts.length > 0
      ? relatedProducts
      : products
          .filter((p) => p.id !== product.id && !p.isArchived)
          .slice(0, 3);

  const handleAddToCart = (targetStoreId?: string) => {
    addToCart(product.id, safeQty, targetStoreId);
    setAddedFeedback(true);
    setTimeout(() => setAddedFeedback(false), 2000);
  };

  return (
    <div className="min-h-screen flex flex-col text-on-background pb-36 md:pb-10">
      {/* Contextual Back Header */}
      <header className="sticky top-0 z-30 bg-surface border-b border-outline-variant">
        <div className="max-w-5xl mx-auto px-page-margin md:px-gutter-xl py-gutter-md flex items-center justify-between gap-gutter-sm">
          <Link
            href="/catalogue"
            aria-label="Back to catalogue"
            className="inline-flex items-center gap-gutter-xs text-on-surface hover:text-primary"
          >
            <ArrowLeft className="w-[18px] h-[18px]" strokeWidth={1.9} aria-hidden="true" />
            <span className="font-label text-label-lg">Back</span>
          </Link>
          <span className="font-headline text-title-md text-on-surface">
            Product details
          </span>
          <Link
            href="/cart"
            aria-label={`Shopping cart, ${cartTotals.itemCount} items`}
            className="relative inline-flex items-center justify-center w-10 h-10 rounded-full border border-outline-variant bg-surface text-on-surface hover:bg-surface-container"
          >
            <ShoppingCart className="w-[18px] h-[18px]" strokeWidth={1.9} aria-hidden="true" />
            <span
              aria-hidden="true"
              className="absolute -top-1 -right-1 inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-full bg-accent text-on-accent font-label text-label-sm tabular-nums"
            >
              {cartTotals.itemCount}
            </span>
          </Link>
        </div>
      </header>

      <main className="flex-1 max-w-5xl w-full mx-auto px-page-margin md:px-gutter-xl py-gutter-lg flex flex-col gap-section">
        <section className="grid grid-cols-1 md:grid-cols-12 gap-gutter-xl items-start">
          <div className="md:col-span-6 aspect-square rounded-md bg-surface border border-outline-variant overflow-hidden flex items-center justify-center">
            {product.image ? (
              <Image
                src={product.image}
                alt={`${product.name} ${product.packSize}`}
                width={600}
                height={600}
                className="w-full h-full object-cover"
              />
            ) : (
              <ShoppingBag
                className="w-16 h-16 text-primary"
                strokeWidth={1.5}
                aria-hidden="true"
              />
            )}
          </div>

          <div className="md:col-span-6 flex flex-col gap-gutter-md">
            <div className="flex items-start justify-between gap-gutter-sm">
              <div className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-primary">
                  {product.brand} · {product.categoryLabel}
                </span>
                <h1 className="font-headline text-display-lg-mobile text-on-surface text-balance">
                  {product.name}
                </h1>
                <p className="font-body text-body-md text-on-surface-variant">
                  {product.packSize} · {product.grade}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => togglePriceAlert(product.id)}
                  aria-label={
                    priceAlertProductIds.includes(product.id)
                      ? "Remove price-drop alert"
                      : "Set price-drop alert"
                  }
                  className={`inline-flex items-center gap-1.5 px-3 h-10 rounded-full border font-label text-label-sm transition-colors ${
                    priceAlertProductIds.includes(product.id)
                      ? "border-primary bg-secondary-container text-primary"
                      : "border-outline-variant bg-surface text-on-surface-variant hover:border-primary hover:text-primary"
                  }`}
                >
                  {priceAlertProductIds.includes(product.id) ? (
                    <BellRing className="w-4 h-4" strokeWidth={1.9} aria-hidden="true" />
                  ) : (
                    <BellPlus className="w-4 h-4" strokeWidth={1.9} aria-hidden="true" />
                  )}
                  <span className="hidden sm:inline">
                    {priceAlertProductIds.includes(product.id)
                      ? "Alert active"
                      : "Price alert"}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => toggleSavedProduct(product.id)}
                  aria-label={
                    isSaved
                      ? "Remove from saved staples"
                      : "Save to household staples"
                  }
                  className="inline-flex items-center justify-center w-10 h-10 rounded-full border border-outline-variant bg-surface text-on-surface-variant hover:border-primary hover:text-primary shrink-0"
                >
                  <Heart
                    className={`w-[18px] h-[18px] ${
                      isSaved ? "fill-primary text-primary" : ""
                    }`}
                    strokeWidth={1.9}
                    aria-hidden="true"
                  />
                </button>
              </div>
            </div>

            <div className="flex items-baseline gap-gutter-md py-gutter-sm border-y border-outline-variant">
              <span className="font-headline text-headline-lg text-on-surface tabular-nums">
                ₹{product.price}
              </span>
              {hasDiscount && (
                <>
                  <span className="font-body text-body-lg text-on-surface-variant line-through tabular-nums">
                    ₹{product.mrp}
                  </span>
                  <span className="px-gutter-sm py-0.5 rounded-full bg-accent-container text-on-accent-container font-label text-label-sm">
                    Save ₹{savings}
                  </span>
                </>
              )}
              <span className="font-body text-body-sm text-on-surface-variant ml-auto">
                at {product.storeName}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-gutter-sm">
              {outOfStock ? (
                <StatusBadge tone="error" dot dotTone="error">
                  Out of stock at {product.storeName}
                </StatusBadge>
              ) : product.stockQty <= product.minStockThreshold ? (
                <StatusBadge tone="warning" dot dotTone="warning">
                  Low stock ({product.stockQty} {product.unit} left)
                </StatusBadge>
              ) : (
                <StatusBadge tone="success" dot dotTone="success">
                  In stock at {product.storeName}
                </StatusBadge>
              )}
              <span className="font-body text-body-sm text-on-surface-variant">
                Ready for pickup in {selectedStore.defaultPrepTime}
              </span>
            </div>

            <p className="font-body text-body-md text-on-surface-variant text-pretty max-w-prose">
              {product.description}
            </p>

            {/* Quantity & Add to Cart */}
            <div className="flex items-center gap-gutter-md pt-gutter-sm">
              <div className="inline-flex items-center rounded border border-outline-variant bg-surface">
                <button
                  type="button"
                  disabled={outOfStock || safeQty <= 1}
                  onClick={() => setQty((prev) => Math.max(1, prev - 1))}
                  aria-label="Decrease quantity"
                  className="w-10 h-11 flex items-center justify-center text-on-surface hover:bg-surface-container font-label text-title-md disabled:opacity-40"
                >
                  −
                </button>
                <span className="w-10 text-center font-body text-title-md text-on-surface tabular-nums">
                  {outOfStock ? 0 : safeQty}
                </span>
                <button
                  type="button"
                  disabled={outOfStock || safeQty >= maxSelectable}
                  onClick={() =>
                    setQty((prev) => Math.min(maxSelectable, prev + 1))
                  }
                  aria-label="Increase quantity"
                  className="w-10 h-11 flex items-center justify-center text-on-surface hover:bg-surface-container font-label text-title-md disabled:opacity-40"
                >
                  +
                </button>
              </div>

              <button
                type="button"
                disabled={outOfStock}
                onClick={() => handleAddToCart(product.storeId)}
                className="flex-1 inline-flex items-center justify-center gap-gutter-sm px-gutter-lg min-h-[44px] rounded bg-primary text-on-primary font-label text-label-lg hover:opacity-90 transition-colors duration-state-change disabled:bg-surface-container disabled:text-on-surface-variant disabled:cursor-not-allowed"
              >
                {addedFeedback ? (
                  <Check className="w-[18px] h-[18px]" strokeWidth={2} aria-hidden="true" />
                ) : (
                  <ShoppingCart className="w-[18px] h-[18px]" strokeWidth={1.9} aria-hidden="true" />
                )}
                <span className="tabular-nums">
                  {outOfStock
                    ? "Out of stock"
                    : addedFeedback
                      ? "Added to basket"
                      : `Add to cart · ₹${product.price * safeQty}`}
                </span>
              </button>
            </div>

            {addedFeedback && (
              <div className="rounded bg-success-container text-on-success-container px-gutter-md py-gutter-sm flex items-center justify-between gap-gutter-sm">
                <span className="font-label text-label-md">
                  Added {safeQty} × {product.name} to your basket
                </span>
                <Link
                  href="/cart"
                  className="font-label text-label-md underline shrink-0"
                >
                  Compare basket &amp; checkout
                </Link>
              </div>
            )}
          </div>
        </section>

        {/* Cross-Store Equivalent Product Price Comparison */}
        <section className="rounded-md bg-surface border border-outline-variant p-gutter-lg flex flex-col gap-gutter-md">
          <div>
            <h2 className="font-headline text-title-lg text-on-surface">
              Compare equivalent item across nearby stores
            </h2>
            <p className="font-body text-body-sm text-on-surface-variant">
              Matched strictly on {product.brand} · {product.grade} ·{" "}
              {product.packSize} ({product.unit})
            </p>
          </div>

          <div className="divide-y divide-outline-variant">
            {offers.map((offer, idx) => {
              const available = offer.isAvailable && offer.stockQty > 0;
              const isCheapest = idx === 0 && available;
              return (
                <div
                  key={offer.store.id}
                  className="py-gutter-sm flex flex-wrap items-center justify-between gap-gutter-md"
                >
                  <div className="flex flex-col gap-0.5">
                    <div className="flex flex-wrap items-center gap-gutter-xs">
                      <Link
                        href={`/stores/${offer.store.id}`}
                        className="font-label text-label-lg text-on-surface hover:text-primary"
                      >
                        {offer.store.name}
                      </Link>
                      {isCheapest && (
                        <span className="px-gutter-sm py-0.5 rounded-full bg-success-container text-on-success-container font-label text-label-sm">
                          Lowest price
                        </span>
                      )}
                    </div>
                    <span className="font-body text-body-sm text-on-surface-variant tabular-nums">
                      {offer.store.distanceKm} km ·{" "}
                      {available
                        ? `${offer.stockQty} ${product.unit} in stock`
                        : "Out of stock"}{" "}
                      ·{" "}
                      {offer.store.services.homeDelivery
                        ? `Delivery ₹${offer.store.deliveryCharge}`
                        : "Pickup only"}
                    </span>
                  </div>

                  <div className="flex items-center gap-gutter-md">
                    <span className="font-headline text-title-lg text-on-surface tabular-nums">
                      ₹{offer.price}
                    </span>
                    <button
                      type="button"
                      disabled={!available}
                      onClick={() => {
                        selectCartStore(offer.store.id);
                        handleAddToCart(offer.store.id);
                      }}
                      className="px-gutter-md py-gutter-xs rounded border border-primary text-primary font-label text-label-sm hover:bg-primary hover:text-on-primary disabled:border-outline-variant disabled:text-on-surface-variant disabled:hover:bg-transparent"
                    >
                      {available ? "Add from store" : "Unavailable"}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Similar Product Alternatives (helpful when out of stock or comparing brands) */}
        {(() => {
          const alternatives = getSimilarAlternatives(product.id);
          if (alternatives.length === 0) return null;
          return (
            <section className="flex flex-col gap-gutter-md">
              <div>
                <h2 className="font-headline text-title-lg text-on-surface">
                  {outOfStock
                    ? "Similar in-stock alternatives"
                    : "Alternative options in this department"}
                </h2>
                <p className="font-body text-body-sm text-on-surface-variant">
                  Compare brand options and price differences in{" "}
                  {product.categoryLabel}
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-gutter-md">
                {alternatives.map((alt) => {
                  const diff = alt.price - product.price;
                  return (
                    <div key={alt.id} className="flex flex-col gap-1">
                      <ProductCard product={alt} showSaveToggle />
                      <span className="font-label text-[12px] text-on-surface-variant px-1 tabular-nums">
                        {alt.brand} ·{" "}
                        {diff === 0
                          ? "Same price"
                          : diff < 0
                            ? `₹${Math.abs(diff)} cheaper`
                            : `+₹${diff} higher`}
                      </span>
                    </div>
                  );
                })}
              </div>
            </section>
          );
        })()}

        {/* Related Products */}
        <section className="flex flex-col gap-gutter-md">
          <h2 className="font-headline text-title-lg text-on-surface">
            Frequently bought together
          </h2>
          <div className="grid grid-cols-2 md:grid-cols-3 gap-gutter-md items-stretch">
            {fallbackRelated.map((rel) => (
              <ProductCard key={rel.id} product={rel} />
            ))}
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
            className="flex flex-col items-center gap-0.5 py-1 text-primary font-semibold"
          >
            <Package className="w-[19px] h-[19px]" strokeWidth={2.2} aria-hidden="true" />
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
            className="flex flex-col items-center gap-0.5 py-1 text-on-surface-variant hover:text-primary"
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

export default function ProductDetailsPage() {
  return (
    <RoleGuard allowedRole="customer">
      <Suspense
        fallback={
          <div className="min-h-screen bg-background p-gutter-xl font-body text-body-md text-on-surface-variant">
            Loading product details...
          </div>
        }
      >
        <ProductDetailsContent />
      </Suspense>
    </RoleGuard>
  );
}
