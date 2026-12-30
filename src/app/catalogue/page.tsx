"use client";

import React, { Suspense, useMemo, useState } from "react";
import Link from "next/link";
import {
  MapPin,
  SearchX,
  SlidersHorizontal,
  Tag,
  Truck,
} from "lucide-react";
import { CustomerShell } from "@/components/customer/CustomerShell";
import { ProductCard } from "@/components/customer/ProductCard";
import { EmptyState } from "@/components/ui/EmptyState";
import { ProductCardSkeleton } from "@/components/ui/SkeletonLoaders";
import { useStore } from "@/context/StoreContext";
import { CategorySlug } from "@/types";
import { useSearchParams } from "next/navigation";

type PriceBand = "all" | "under-100" | "100-300" | "300-plus";
type SortOption = "popularity" | "price-asc" | "price-desc" | "fresh";

function CatalogueContent({
  initialCategory,
  initialQuery,
  initialSort,
  initialOffersOnly,
}: {
  initialCategory: CategorySlug;
  initialQuery: string;
  initialSort: SortOption;
  initialOffersOnly: boolean;
}) {
  const {
    isHydrated,
    categories,
    products,
    getProductOffersAcrossStores,
    addToCart,
  } = useStore();
  const [selectedCategory, setSelectedCategory] =
    useState<CategorySlug>(initialCategory);
  const [searchQuery, setSearchQuery] = useState(initialQuery);
  const [inStockOnly, setInStockOnly] = useState(false);
  const [offersOnly, setOffersOnly] = useState(initialOffersOnly);
  const [priceBand, setPriceBand] = useState<PriceBand>("all");
  const [sortBy, setSortBy] = useState<SortOption>(initialSort);
  const [showFiltersMobile, setShowFiltersMobile] = useState(false);

  const visibleProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    const filtered = products.filter((p) => {
      if (p.isArchived) return false;
      if (selectedCategory !== "all" && p.category !== selectedCategory) {
        return false;
      }
      if (inStockOnly && (!p.isAvailable || p.stockQty <= 0)) {
        return false;
      }
      if (offersOnly && !(p.mrp && p.mrp > p.price)) {
        return false;
      }
      if (priceBand === "under-100" && p.price >= 100) return false;
      if (priceBand === "100-300" && (p.price < 100 || p.price > 300))
        return false;
      if (priceBand === "300-plus" && p.price <= 300) return false;

      if (q) {
        const haystack = [
          p.name,
          p.brand,
          p.categoryLabel,
          p.packSize,
          ...p.searchKeywords,
        ]
          .join(" ")
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }

      return true;
    });

    return [...filtered].sort((a, b) => {
      if (sortBy === "price-asc") return a.price - b.price;
      if (sortBy === "price-desc") return b.price - a.price;
      if (sortBy === "fresh") {
        if (Boolean(a.isFreshArrival) !== Boolean(b.isFreshArrival)) {
          return a.isFreshArrival ? -1 : 1;
        }
      }
      return b.popularityScore - a.popularityScore;
    });
  }, [
    products,
    selectedCategory,
    searchQuery,
    inStockOnly,
    offersOnly,
    priceBand,
    sortBy,
  ]);

  // Real Live Kirana Compare spotlight card using actual store offers (no invented prices!)
  const compareSpotlight = (() => {
    if (!isHydrated || visibleProducts.length === 0) return null;
    for (const candidate of visibleProducts) {
      const offers = getProductOffersAcrossStores(candidate.id).filter(
        (o) => o.isAvailable && o.stockQty > 0
      );
      if (offers.length >= 2) {
        return { product: candidate, offers };
      }
    }
    return null;
  })();

  const resetFilters = () => {
    setSelectedCategory("all");
    setSearchQuery("");
    setInStockOnly(false);
    setOffersOnly(false);
    setPriceBand("all");
    setSortBy("popularity");
  };

  const activeFilterCount =
    (inStockOnly ? 1 : 0) +
    (offersOnly ? 1 : 0) +
    (priceBand !== "all" ? 1 : 0);

  return (
    <CustomerShell
      showSearchBar
      showVoiceButton
      searchQuery={searchQuery}
      onSearchChange={setSearchQuery}
      searchPlaceholder="Search atta, dal, rice, oil or spices..."
    >
      <main className="flex-1 max-w-7xl w-full mx-auto px-3 md:px-gutter-lg py-3 md:py-5 flex flex-col gap-4">
        {/* Category Pill Strip */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
          <button
            type="button"
            onClick={() => setSelectedCategory("all")}
            className={`min-h-[40px] px-4 rounded-full font-label text-label-sm font-semibold shrink-0 transition-all ${
              selectedCategory === "all"
                ? "bg-primary text-on-primary shadow-sm"
                : "glass-card text-on-surface hover:border-primary/50"
            }`}
          >
            All Staples
          </button>
          {categories.map((cat) => (
            <button
              key={cat.slug}
              type="button"
              onClick={() => setSelectedCategory(cat.slug)}
              className={`min-h-[40px] px-4 rounded-full font-label text-label-sm font-semibold shrink-0 transition-all ${
                selectedCategory === cat.slug
                  ? "bg-primary text-on-primary shadow-sm"
                  : "glass-card text-on-surface hover:border-primary/50"
              }`}
            >
              {cat.name}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setSelectedCategory("dairy-bakery")}
            className={`min-h-[40px] px-4 rounded-full font-label text-label-sm font-semibold shrink-0 transition-all ${
              selectedCategory === "dairy-bakery"
                ? "bg-primary text-on-primary shadow-sm"
                : "glass-card text-on-surface hover:border-primary/50"
            }`}
          >
            Dairy &amp; Bakery
          </button>
        </div>

        {/* Stitch Live Kirana Compare Spotlight Card (Real cross-store offers) */}
        {compareSpotlight && (
          <section className="glass-strong rounded-2xl p-4 sm:p-5 flex flex-col gap-3 floating-elevation">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="flex flex-col gap-1">
                <span className="inline-flex self-start items-center px-2.5 py-0.5 rounded-full bg-accent text-on-accent font-label text-[11px] font-bold">
                  Live Kirana Compare
                </span>
                <h2 className="font-headline text-title-lg sm:text-headline-sm font-bold text-on-surface">
                  <Link
                    href={`/products/${compareSpotlight.product.slug}`}
                    className="hover:text-primary"
                  >
                    {compareSpotlight.product.name} ·{" "}
                    {compareSpotlight.product.packSize}
                  </Link>
                </h2>
              </div>

              {compareSpotlight.product.mrp &&
                compareSpotlight.product.mrp > compareSpotlight.offers[0].price && (
                  <span className="font-mono text-mono-sm text-on-surface-variant">
                    MRP ₹{compareSpotlight.product.mrp}
                  </span>
                )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
              {compareSpotlight.offers.slice(0, 3).map((offer, idx) => {
                const isBest = idx === 0;
                const savings =
                  compareSpotlight.product.mrp &&
                  compareSpotlight.product.mrp > offer.price
                    ? compareSpotlight.product.mrp - offer.price
                    : 0;
                return (
                  <div
                    key={offer.store.id}
                    className={`rounded-2xl p-3.5 flex items-center justify-between gap-3 transition-all ${
                      isBest
                        ? "glass-dark-green text-white"
                        : "glass-card text-on-surface"
                    }`}
                  >
                    <div className="min-w-0 flex flex-col gap-1">
                      <div className="flex items-center gap-1.5">
                        <span className="font-headline text-label-lg font-bold truncate">
                          {offer.store.name.replace(" & General Store", "")}
                        </span>
                        {isBest && (
                          <span className="px-2 py-0.5 rounded-full bg-accent text-on-accent font-label text-[10px] font-bold shrink-0">
                            Best
                          </span>
                        )}
                      </div>
                      <div
                        className={`flex flex-wrap items-center gap-x-2 text-[11px] tabular-nums ${
                          isBest ? "text-white/85" : "text-on-surface-variant"
                        }`}
                      >
                        <span className="inline-flex items-center gap-0.5">
                          <MapPin className="w-3 h-3" strokeWidth={2} aria-hidden="true" />
                          {offer.store.distanceKm} km
                        </span>
                        <span className="inline-flex items-center gap-0.5">
                          <Truck className="w-3 h-3" strokeWidth={2} aria-hidden="true" />
                          {offer.store.services.homeDelivery
                            ? offer.store.estimatedDeliveryLabel || "Delivery"
                            : `Pickup ${offer.store.defaultPrepTime}`}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2.5 shrink-0">
                      <div className="text-right leading-tight">
                        <span className="block font-headline text-title-md font-bold tabular-nums">
                          ₹{offer.price}
                        </span>
                        {savings > 0 && (
                          <span
                            className={`inline-flex px-1.5 py-0.5 rounded-full font-label text-[10px] font-semibold ${
                              isBest
                                ? "bg-accent text-on-accent"
                                : "text-success"
                            }`}
                          >
                            Save ₹{savings}
                          </span>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          addToCart(
                            compareSpotlight.product.id,
                            1,
                            offer.store.id
                          )
                        }
                        className={`min-h-[38px] px-3.5 rounded-full font-label text-label-sm font-bold transition-all active:scale-[0.97] ${
                          isBest
                            ? "bg-accent text-on-accent hover:opacity-95"
                            : "bg-primary/10 text-primary hover:bg-primary hover:text-white"
                        }`}
                      >
                        Add
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* Toolbar: Count + Mobile Filter Toggle + Sort */}
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div>
            <h1 className="font-headline text-title-lg sm:text-headline-sm font-bold text-on-surface tabular-nums">
              {visibleProducts.length} Staples &amp; Groceries
            </h1>
            <p className="font-body text-[12px] text-on-surface-variant hidden sm:block">
              Sample prices across approved Indiranagar kirana stores
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowFiltersMobile((v) => !v)}
              className={`min-h-[40px] px-3.5 rounded-full inline-flex items-center gap-1.5 font-label text-label-sm font-semibold transition-colors md:hidden ${
                activeFilterCount > 0 || showFiltersMobile
                  ? "bg-primary text-on-primary"
                  : "glass-card text-on-surface"
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" strokeWidth={2} aria-hidden="true" />
              <span>
                Filters{activeFilterCount > 0 ? ` (${activeFilterCount})` : ""}
              </span>
            </button>

            <select
              aria-label="Sort products"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortOption)}
              className="min-h-[40px] rounded-full glass-card px-3.5 font-label text-label-sm font-semibold text-on-surface focus:border-primary focus:outline-none"
            >
              <option value="popularity">Best Match</option>
              <option value="price-asc">Best Price</option>
              <option value="price-desc">Price: High–Low</option>
              <option value="fresh">Fresh First</option>
            </select>
          </div>
        </div>

        {/* Filter Chips Row (Always visible on desktop, toggleable on mobile) */}
        <div
          className={`${
            showFiltersMobile ? "flex" : "hidden md:flex"
          } flex-wrap items-center gap-2 glass-card rounded-2xl p-3`}
        >
          <span className="font-label text-[12px] text-on-surface-variant mr-1">
            Price:
          </span>
          {(
            [
              { id: "all", label: "All prices" },
              { id: "under-100", label: "Under ₹100" },
              { id: "100-300", label: "₹100 – ₹300" },
              { id: "300-plus", label: "₹300+" },
            ] as const
          ).map((band) => (
            <button
              key={band.id}
              type="button"
              onClick={() =>
                setPriceBand((prev) => (prev === band.id ? "all" : band.id))
              }
              className={`min-h-[34px] px-3 rounded-full font-label text-[12px] font-medium border transition-colors ${
                priceBand === band.id
                  ? "bg-primary text-on-primary border-primary"
                  : "bg-surface/80 border-outline-variant text-on-surface hover:border-primary"
              }`}
            >
              {band.label}
            </button>
          ))}

          <label className="min-h-[34px] inline-flex items-center gap-1.5 px-3 rounded-full border border-outline-variant bg-surface/80 cursor-pointer font-label text-[12px] text-on-surface">
            <input
              type="checkbox"
              checked={inStockOnly}
              onChange={(e) => setInStockOnly(e.target.checked)}
              className="rounded border-outline-variant text-primary focus:ring-primary"
            />
            <span>In stock only</span>
          </label>

          <button
            type="button"
            onClick={() => setOffersOnly((v) => !v)}
            className={`min-h-[34px] inline-flex items-center gap-1 px-3 rounded-full font-label text-[12px] font-medium border transition-colors ${
              offersOnly
                ? "bg-accent text-on-accent border-accent font-semibold"
                : "bg-surface/80 border-outline-variant text-on-surface hover:border-primary"
            }`}
          >
            <Tag className="w-3.5 h-3.5" strokeWidth={2} aria-hidden="true" />
            <span>Special offers</span>
          </button>

          {activeFilterCount > 0 && (
            <button
              type="button"
              onClick={resetFilters}
              className="ml-auto font-label text-[12px] font-semibold text-primary hover:underline px-2"
            >
              Clear all
            </button>
          )}
        </div>

        {/* Product Grid */}
        {!isHydrated ? (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2.5 md:gap-3.5 items-stretch">
            {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
              <ProductCardSkeleton key={i} />
            ))}
          </div>
        ) : visibleProducts.length > 0 ? (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2.5 md:gap-3.5 items-stretch">
            {visibleProducts.map((product) => (
              <ProductCard key={product.id} product={product} showSaveToggle />
            ))}
          </div>
        ) : (
          <EmptyState
            icon={<SearchX className="w-7 h-7" strokeWidth={1.75} />}
            title="No matching groceries found"
            description="Try clearing your search or switching category and price filters."
            actionLabel="Reset all filters"
            onAction={resetFilters}
            className="max-w-md mx-auto my-gutter-lg"
          />
        )}
      </main>
    </CustomerShell>
  );
}

function CatalogueRouteWrapper() {
  const searchParams = useSearchParams();
  const paramKey = searchParams.toString();
  const initialCategory =
    (searchParams.get("category") as CategorySlug | null) || "all";
  const initialQuery = searchParams.get("q") || "";
  const sortParam = searchParams.get("sort");
  const initialSort: SortOption =
    sortParam === "fresh"
      ? "fresh"
      : sortParam === "price-asc"
        ? "price-asc"
        : sortParam === "price-desc"
          ? "price-desc"
          : "popularity";
  const initialOffersOnly = searchParams.get("offers") === "1";

  return (
    <CatalogueContent
      key={paramKey}
      initialCategory={initialCategory}
      initialQuery={initialQuery}
      initialSort={initialSort}
      initialOffersOnly={initialOffersOnly}
    />
  );
}

export default function CataloguePage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen botanical-canvas p-gutter-xl font-body text-body-md text-on-surface-variant">
          Loading grocery catalogue...
        </div>
      }
    >
      <CatalogueRouteWrapper />
    </Suspense>
  );
}
