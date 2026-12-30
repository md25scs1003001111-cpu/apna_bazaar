"use client";

import React, { Suspense, useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  Heart,
  MapPin,
  Phone,
  ShoppingBag,
  Star,
  Store as StoreIcon,
  Tag,
  Truck,
} from "lucide-react";
import { useParams } from "next/navigation";
import { CustomerShell } from "@/components/customer/CustomerShell";
import { EmptyState } from "@/components/ui/EmptyState";
import { QuantityStepper } from "@/components/ui/QuantityStepper";
import { ProductCardSkeleton } from "@/components/ui/SkeletonLoaders";
import { useStore } from "@/context/StoreContext";

function StoreDetailContent() {
  const params = useParams<{ id: string }>();
  const storeId = decodeURIComponent(params?.id || "");
  const {
    isHydrated,
    approvedStores,
    getStoreProducts,
    getCartQuantity,
    addToCart,
    setCartQuantity,
    selectCartStore,
    selectedStore,
    customerProfile,
    toggleFavouriteStore,
    getStoreReviews,
    addStoreReview,
  } = useStore();

  const [search, setSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string>("all");
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState("");
  const [reviewNotice, setReviewNotice] = useState("");

  const store = approvedStores.find((s) => s.id === storeId);

  const allStoreItems = useMemo(() => {
    if (!store) return [];
    return getStoreProducts(store.id).filter((p) => !p.isArchived);
  }, [getStoreProducts, store]);

  const categoryLabels = useMemo(() => {
    const map = new Map<string, string>();
    for (const item of allStoreItems) {
      map.set(item.category, item.categoryLabel);
    }
    return Array.from(map.entries());
  }, [allStoreItems]);

  const storeItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allStoreItems.filter((p) => {
      if (selectedCategory !== "all" && p.category !== selectedCategory) {
        return false;
      }
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.brand.toLowerCase().includes(q) ||
        p.categoryLabel.toLowerCase().includes(q)
      );
    });
  }, [allStoreItems, search, selectedCategory]);

  if (!store) {
    return (
      <CustomerShell>
        <main className="flex-1 max-w-4xl mx-auto px-page-margin py-gutter-xl">
          <EmptyState
            icon={<StoreIcon className="w-7 h-7" strokeWidth={1.75} />}
            title="Store not found or pending verification"
            description="Only approved neighbourhood stores appear in the public Apna Bazaar marketplace."
            actionLabel="Browse approved stores"
            actionHref="/stores"
          />
        </main>
      </CustomerShell>
    );
  }

  const isFav = customerProfile.favouriteStoreIds.includes(store.id);
  const isActiveStore = selectedStore.id === store.id;
  const heroPhoto = store.photos[0]?.dataUrl || store.logoUrl;
  const reviews = getStoreReviews(store.id);

  const handleSubmitReview = (e: React.FormEvent) => {
    e.preventDefault();
    if (reviewComment.trim().length < 5) {
      setReviewNotice("Please write at least a short sentence about your experience.");
      return;
    }
    addStoreReview(store.id, reviewRating, reviewComment);
    setReviewComment("");
    setReviewNotice("Feedback posted (stored in this frontend session).");
  };

  return (
    <CustomerShell
      showSearchBar
      searchQuery={search}
      onSearchChange={setSearch}
      searchPlaceholder={`Search inside ${store.name}...`}
    >
      <main className="flex-1 max-w-7xl w-full mx-auto px-page-margin md:px-gutter-xl py-gutter-lg flex flex-col gap-section">
        {/* Store Header Banner */}
        <section className="rounded-lg bg-surface border border-outline-variant p-gutter-lg md:p-gutter-xl grid grid-cols-1 md:grid-cols-12 gap-gutter-lg items-center">
          <div className="md:col-span-8 flex flex-col gap-gutter-sm">
            <div className="flex flex-wrap items-center gap-gutter-sm">
              <Link
                href="/stores"
                className="inline-flex items-center gap-1 font-label text-label-sm text-primary hover:underline"
              >
                <ArrowLeft className="w-3.5 h-3.5" strokeWidth={2} aria-hidden="true" />
                <span>All nearby stores</span>
              </Link>
              <span
                className={`px-gutter-sm py-0.5 rounded-full font-label text-label-sm ${
                  store.isOpen
                    ? "bg-success-container text-on-success-container"
                    : "bg-error-container text-on-error-container"
                }`}
              >
                {store.isOpen ? "Open Now" : "Closed"}
              </span>
              {store.rating && (
                <span className="inline-flex items-center gap-1 font-label text-label-sm text-on-surface tabular-nums">
                  <Star className="w-3.5 h-3.5 fill-accent text-accent" strokeWidth={1.8} />
                  {store.rating}
                  {store.reviewCount ? ` (${store.reviewCount} sample ratings)` : ""}
                </span>
              )}
              <span className="inline-flex items-center gap-1 font-body text-body-sm text-on-surface-variant tabular-nums">
                <MapPin className="w-3.5 h-3.5 text-primary" strokeWidth={1.9} />
                {store.distanceKm} km away
              </span>
            </div>

            <h1 className="font-headline text-display-lg-mobile md:text-headline-lg text-on-surface">
              {store.name}
            </h1>
            <p className="font-body text-body-md text-on-surface-variant">
              {store.description}
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm pt-1 text-body-sm text-on-surface-variant">
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="w-4 h-4 text-primary shrink-0" strokeWidth={1.85} />
                <span>{store.address.formatted}</span>
              </span>
              <span className="inline-flex items-center gap-1.5 tabular-nums">
                <Clock className="w-4 h-4 text-primary shrink-0" strokeWidth={1.85} />
                <span>
                  Hours: {store.openingTime} – {store.closingTime}
                </span>
              </span>
              <span className="inline-flex items-center gap-1.5 tabular-nums">
                <Phone className="w-4 h-4 text-primary shrink-0" strokeWidth={1.85} />
                <span>{store.contactPhone}</span>
              </span>
              <span className="inline-flex items-center gap-1.5 tabular-nums">
                {store.services.homeDelivery ? (
                  <>
                    <Truck className="w-4 h-4 text-primary shrink-0" strokeWidth={1.85} />
                    <span>
                      Delivery ₹{store.deliveryCharge} · Min order ₹{store.minOrderAmount}
                    </span>
                  </>
                ) : (
                  <>
                    <ShoppingBag className="w-4 h-4 text-primary shrink-0" strokeWidth={1.85} />
                    <span>In-store pickup only ({store.defaultPrepTime})</span>
                  </>
                )}
              </span>
            </div>

            {store.offerTag && (
              <div className="inline-flex self-start items-center gap-1.5 px-gutter-md py-1 rounded bg-accent-container text-on-accent-container font-label text-label-sm">
                <Tag className="w-3.5 h-3.5" strokeWidth={2} aria-hidden="true" />
                <span>{store.offerTag}</span>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-gutter-sm pt-gutter-xs">
              <button
                type="button"
                onClick={() => selectCartStore(store.id)}
                className={`px-gutter-lg py-gutter-sm rounded font-label text-label-md ${
                  isActiveStore
                    ? "bg-secondary-container text-on-secondary-container border border-primary"
                    : "bg-primary text-on-primary hover:opacity-90"
                }`}
              >
                {isActiveStore
                  ? "Selected for your basket"
                  : "Set as active basket store"}
              </button>

              <button
                type="button"
                onClick={() => toggleFavouriteStore(store.id)}
                className="inline-flex items-center gap-1.5 px-gutter-md py-gutter-sm rounded border border-outline-variant bg-surface text-on-surface font-label text-label-md hover:border-primary"
              >
                <Heart
                  className={`w-4 h-4 ${
                    isFav ? "fill-primary text-primary" : ""
                  }`}
                  strokeWidth={1.9}
                  aria-hidden="true"
                />
                <span>{isFav ? "Favourited" : "Save store"}</span>
              </button>

              <Link
                href="/cart#compare"
                className="px-gutter-md py-gutter-sm rounded border border-primary text-primary font-label text-label-md hover:bg-secondary-container"
              >
                Compare basket prices
              </Link>
            </div>
          </div>

          <div className="md:col-span-4 aspect-video md:aspect-square rounded-md bg-surface-container border border-outline-variant overflow-hidden flex items-center justify-center">
            {heroPhoto ? (
              <Image
                src={heroPhoto}
                alt={store.name}
                width={480}
                height={480}
                className="w-full h-full object-cover"
              />
            ) : (
              <StoreIcon
                className="w-12 h-12 text-primary"
                strokeWidth={1.6}
                aria-hidden="true"
              />
            )}
          </div>
        </section>

        {/* Department Filter Pills */}
        <section className="flex flex-col gap-gutter-md">
          <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
            <h2 className="font-headline text-title-lg text-on-surface">
              Products at {store.name} ({storeItems.length})
            </h2>
            <div className="flex items-center gap-2 overflow-x-auto pb-1">
              <button
                type="button"
                onClick={() => setSelectedCategory("all")}
                className={`px-3 py-1 rounded-full font-label text-label-sm border shrink-0 ${
                  selectedCategory === "all"
                    ? "bg-primary text-on-primary border-primary"
                    : "bg-surface text-on-surface border-outline-variant hover:border-primary"
                }`}
              >
                All departments
              </button>
              {categoryLabels.map(([slug, label]) => (
                <button
                  key={slug}
                  type="button"
                  onClick={() => setSelectedCategory(slug)}
                  className={`px-3 py-1 rounded-full font-label text-label-sm border shrink-0 ${
                    selectedCategory === slug
                      ? "bg-primary text-on-primary border-primary"
                      : "bg-surface text-on-surface border-outline-variant hover:border-primary"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {!isHydrated ? (
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-gutter-md">
              {[0, 1, 2, 3].map((i) => (
                <ProductCardSkeleton key={i} />
              ))}
            </div>
          ) : storeItems.length > 0 ? (
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-gutter-md items-stretch">
              {storeItems.map((product) => {
                const qty = getCartQuantity(product.id);
                const outOfStock =
                  !product.isAvailable || product.stockQty <= 0;

                return (
                  <article
                    key={product.id}
                    className={`h-full rounded-md bg-surface border border-outline-variant p-gutter-md flex flex-col gap-gutter-sm ${
                      outOfStock ? "opacity-75" : ""
                    }`}
                  >
                    <Link
                      href={`/products/${product.slug}`}
                      className="aspect-square w-full rounded bg-surface-container overflow-hidden flex items-center justify-center"
                    >
                      {product.image ? (
                        <Image
                          src={product.image}
                          alt={product.name}
                          width={400}
                          height={400}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <ShoppingBag
                          className="w-9 h-9 text-primary"
                          strokeWidth={1.6}
                          aria-hidden="true"
                        />
                      )}
                    </Link>

                    <div className="flex flex-col gap-gutter-xs">
                      <span className="font-label text-label-sm text-on-surface-variant">
                        {product.brand} · {product.packSize}
                      </span>
                      <h3 className="font-body text-title-md text-on-surface leading-snug">
                        <Link
                          href={`/products/${product.slug}`}
                          className="hover:text-primary"
                        >
                          {product.name}
                        </Link>
                      </h3>
                      <span className="font-body text-body-sm text-on-surface-variant tabular-nums">
                        {outOfStock
                          ? "Out of stock at this shop"
                          : `${product.stockQty} ${product.unit} available`}
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-gutter-sm pt-gutter-xs mt-auto">
                      <span className="font-body text-title-md text-on-surface font-semibold tabular-nums">
                        ₹{product.price}
                      </span>

                      <QuantityStepper
                        disabled={outOfStock}
                        quantity={qty}
                        maxQuantity={Math.max(1, Math.floor(product.stockQty))}
                        onAdd={() => addToCart(product.id, 1, store.id)}
                        onIncrement={() => {
                          selectCartStore(store.id);
                          setCartQuantity(product.id, qty + 1);
                        }}
                        onDecrement={() => setCartQuantity(product.id, qty - 1)}
                      />
                    </div>
                  </article>
                );
              })}
            </div>
          ) : (
            <EmptyState
              icon={<ShoppingBag className="w-6 h-6" strokeWidth={1.75} />}
              title="No matching items in this shop"
              description="Try clearing your search or choosing another department."
              actionLabel="Reset filter"
              onAction={() => {
                setSearch("");
                setSelectedCategory("all");
              }}
            />
          )}
        </section>

        {/* Customer Feedback & Reviews */}
        <section className="rounded-lg bg-surface border border-outline-variant p-gutter-lg md:p-gutter-xl grid grid-cols-1 lg:grid-cols-12 gap-gutter-xl items-start">
          <div className="lg:col-span-7 flex flex-col gap-gutter-md">
            <div>
              <h2 className="font-headline text-title-lg text-on-surface">
                Customer feedback ({reviews.length})
              </h2>
              <p className="font-body text-body-sm text-on-surface-variant">
                Verified-purchase tags apply automatically when a customer completes an order at this store (Sample reviews included).
              </p>
            </div>

            {reviews.length > 0 ? (
              <div className="divide-y divide-outline-variant">
                {reviews.map((rev) => (
                  <article key={rev.id} className="py-gutter-md flex flex-col gap-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="font-label text-label-md text-on-surface">
                          {rev.customerName}
                        </span>
                        {rev.verifiedPurchase && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-success-container text-on-success-container font-label text-[11px]">
                            <CheckCircle2 className="w-3 h-3" strokeWidth={2} />
                            Verified purchase
                          </span>
                        )}
                      </div>
                      <span className="inline-flex items-center gap-0.5 font-label text-label-sm text-on-surface tabular-nums">
                        <Star className="w-3.5 h-3.5 fill-accent text-accent" />
                        {rev.rating}/5
                      </span>
                    </div>
                    <p className="font-body text-body-md text-on-surface">
                      {rev.comment}
                    </p>
                    <span className="font-body text-[12px] text-muted">
                      {rev.dateLabel}
                    </span>
                  </article>
                ))}
              </div>
            ) : (
              <p className="font-body text-body-sm text-on-surface-variant">
                No customer reviews submitted for {store.name} yet.
              </p>
            )}
          </div>

          <form
            onSubmit={handleSubmitReview}
            className="lg:col-span-5 rounded-md bg-surface-container-low border border-outline-variant p-gutter-md flex flex-col gap-gutter-sm"
          >
            <h3 className="font-headline text-title-md text-on-surface">
              Leave store feedback
            </h3>
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm text-on-surface-variant">
                Rating
              </span>
              <div className="flex items-center gap-1.5">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    onClick={() => setReviewRating(star)}
                    aria-label={`Rate ${star} stars`}
                    className={`w-11 h-11 inline-flex items-center justify-center rounded-xl border transition-colors ${
                      reviewRating >= star
                        ? "border-accent bg-accent-container text-on-accent-container"
                        : "border-outline-variant bg-surface text-muted"
                    }`}
                  >
                    <Star
                      className={`w-4 h-4 ${
                        reviewRating >= star ? "fill-accent text-accent" : ""
                      }`}
                    />
                  </button>
                ))}
              </div>
            </label>

            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm text-on-surface-variant">
                Your experience
              </span>
              <textarea
                rows={3}
                value={reviewComment}
                onChange={(e) => setReviewComment(e.target.value)}
                placeholder="Freshness, counter speed, pricing..."
                className="w-full rounded border border-outline-variant bg-surface px-gutter-sm py-gutter-xs text-body-md text-on-surface focus:border-primary focus:outline-none"
              />
            </label>

            {reviewNotice && (
              <p role="status" className="font-body text-body-sm text-primary">
                {reviewNotice}
              </p>
            )}

            <button
              type="submit"
              className="w-full py-2 rounded bg-primary text-on-primary font-label text-label-md hover:opacity-90"
            >
              Submit feedback
            </button>
          </form>
        </section>
      </main>
    </CustomerShell>
  );
}

export default function StoreDetailPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-background p-gutter-xl font-body text-body-md text-on-surface-variant">
          Loading store details...
        </div>
      }
    >
      <StoreDetailContent />
    </Suspense>
  );
}
