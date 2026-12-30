"use client";

import React, { Suspense, useMemo, useState } from "react";
import { SearchX, Tag } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { CustomerShell } from "@/components/customer/CustomerShell";
import { ProductCard } from "@/components/customer/ProductCard";
import { EmptyState } from "@/components/ui/EmptyState";
import { ProductCardSkeleton } from "@/components/ui/SkeletonLoaders";
import { useStore } from "@/context/StoreContext";
import { CategorySlug } from "@/types";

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
  const { isHydrated, categories, products } = useStore();
  const [selectedCategory, setSelectedCategory] =
    useState<CategorySlug>(initialCategory);
  const [searchQuery, setSearchQuery] = useState(initialQuery);
  const [inStockOnly, setInStockOnly] = useState(false);
  const [offersOnly, setOffersOnly] = useState(initialOffersOnly);
  const [priceBand, setPriceBand] = useState<PriceBand>("all");
  const [sortBy, setSortBy] = useState<SortOption>(initialSort);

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
  }, [products, selectedCategory, searchQuery, inStockOnly, offersOnly, priceBand, sortBy]);

  const resetFilters = () => {
    setSelectedCategory("all");
    setSearchQuery("");
    setInStockOnly(false);
    setOffersOnly(false);
    setPriceBand("all");
    setSortBy("popularity");
  };

  return (
    <CustomerShell
      showSearchBar
      showVoiceButton
      searchQuery={searchQuery}
      onSearchChange={setSearchQuery}
      searchPlaceholder="Search 480+ kirana items (e.g. haldi, ghee, atta)..."
    >
      <main className="flex-1 max-w-7xl w-full mx-auto px-page-margin md:px-gutter-xl py-gutter-lg flex flex-col gap-gutter-lg">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-gutter-sm">
          <div>
            <h1 className="font-headline text-display-lg-mobile text-on-surface">
              Grocery Catalogue
            </h1>
            <p className="font-body text-body-sm text-on-surface-variant tabular-nums">
              Showing {visibleProducts.length} of{" "}
              {products.filter((p) => !p.isArchived).length} featured items in
              Grains, Spices &amp; Fresh Produce
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-gutter-sm">
            <label className="flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded border border-outline-variant bg-surface cursor-pointer">
              <input
                type="checkbox"
                checked={inStockOnly}
                onChange={(e) => setInStockOnly(e.target.checked)}
                className="rounded border-outline-variant text-primary focus:ring-primary"
              />
              <span className="font-label text-label-md text-on-surface">
                In stock only
              </span>
            </label>

            <select
              aria-label="Sort products"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortOption)}
              className="rounded border border-outline-variant bg-surface px-gutter-md py-gutter-xs font-label text-label-md text-on-surface focus:border-primary focus:outline-none"
            >
              <option value="popularity">Sort: Popularity</option>
              <option value="price-asc">Price: Low to High</option>
              <option value="price-desc">Price: High to Low</option>
              <option value="fresh">Fresh Arrivals First</option>
            </select>
          </div>
        </div>

        {/* Category Filter Pills */}
        <div className="flex items-center gap-gutter-sm overflow-x-auto pb-gutter-xs">
          <button
            type="button"
            onClick={() => setSelectedCategory("all")}
            className={`px-gutter-md py-gutter-xs rounded-full font-label text-label-md shrink-0 transition-colors duration-state-change ${
              selectedCategory === "all"
                ? "bg-primary text-on-primary"
                : "border border-outline-variant bg-surface text-on-surface hover:border-primary"
            }`}
          >
            All items
          </button>
          {categories.map((cat) => (
            <button
              key={cat.slug}
              type="button"
              onClick={() => setSelectedCategory(cat.slug)}
              className={`px-gutter-md py-gutter-xs rounded-full font-label text-label-md shrink-0 transition-colors duration-state-change ${
                selectedCategory === cat.slug
                  ? "bg-primary text-on-primary"
                  : "border border-outline-variant bg-surface text-on-surface hover:border-primary"
              }`}
            >
              {cat.name}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setSelectedCategory("dairy-bakery")}
            className={`px-gutter-md py-gutter-xs rounded-full font-label text-label-md shrink-0 transition-colors duration-state-change ${
              selectedCategory === "dairy-bakery"
                ? "bg-primary text-on-primary"
                : "border border-outline-variant bg-surface text-on-surface hover:border-primary"
            }`}
          >
            Dairy &amp; Bakery
          </button>
        </div>

        {/* Price Range Quick Filters */}
        <div className="flex flex-wrap items-center gap-gutter-sm">
          <span className="font-label text-label-md text-on-surface-variant">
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
              className={`px-gutter-sm py-1 rounded font-label text-label-sm border transition-colors duration-state-change ${
                priceBand === band.id
                  ? "bg-secondary-container border-primary text-on-secondary-container"
                  : "bg-surface-container border-outline-variant text-on-surface hover:border-primary"
              }`}
            >
              {band.label}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setOffersOnly((v) => !v)}
            className={`inline-flex items-center gap-1 px-gutter-sm py-1 rounded font-label text-label-sm border transition-colors ${
              offersOnly
                ? "bg-accent-container border-accent text-on-accent-container"
                : "bg-surface border-outline-variant text-on-surface hover:border-primary"
            }`}
          >
            <Tag className="w-3.5 h-3.5" strokeWidth={1.9} aria-hidden="true" />
            <span>Special offers</span>
          </button>
        </div>

        {/* Product Grid */}
        {!isHydrated ? (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-gutter-md items-stretch">
            {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
              <ProductCardSkeleton key={i} />
            ))}
          </div>
        ) : visibleProducts.length > 0 ? (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-gutter-md items-stretch">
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
        <div className="min-h-screen bg-background p-gutter-xl font-body text-body-md text-on-surface-variant">
          Loading grocery catalogue...
        </div>
      }
    >
      <CatalogueRouteWrapper />
    </Suspense>
  );
}
