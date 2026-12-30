"use client";

import React, { useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Clock,
  MapPin,
  Mic,
  Scale,
  ShoppingBag,
  Store as StoreIcon,
  Tag,
} from "lucide-react";
import { CustomerShell } from "@/components/customer/CustomerShell";
import { ProductCard } from "@/components/customer/ProductCard";
import { StoreCard } from "@/components/customer/StoreCard";
import { ApnaBazaarAssistantAvatar } from "@/components/ui/ApnaBazaarAssistantAvatar";
import {
  ProductCardSkeleton,
  StoreCardSkeleton,
} from "@/components/ui/SkeletonLoaders";
import { useStore } from "@/context/StoreContext";

const STAPLE_SLUGS = [
  "shudh-chakki-atta",
  "kachi-ghani-mustard-oil",
  "pure-cow-ghee-500ml",
  "assam-gold-leaf-tea",
];

const FRESH_HOME_SLUGS = [
  "desi-red-tomatoes",
  "nashik-red-onions",
  "classic-basmati-rice",
  "unpolished-toor-dal",
];

export default function CustomerHomePage() {
  const router = useRouter();
  const {
    isHydrated,
    categories,
    products,
    approvedStores,
    recentlyViewedIds,
    customerProfile,
    language,
    setVoiceModalOpen,
  } = useStore();
  const [searchQuery, setSearchQuery] = useState("");
  const stripRef = useRef<HTMLDivElement | null>(null);

  const activeProducts = products.filter((p) => !p.isArchived);

  const dynamicFresh = activeProducts.filter((p) => p.isFreshArrival);
  const featuredFresh = [
    ...dynamicFresh.filter((p) => !FRESH_HOME_SLUGS.includes(p.slug)),
    ...FRESH_HOME_SLUGS.map((slug) =>
      activeProducts.find((p) => p.slug === slug)
    ).filter((p): p is NonNullable<typeof p> => Boolean(p)),
  ].slice(0, 4);

  const popularStaples = STAPLE_SLUGS.map((slug) =>
    activeProducts.find((p) => p.slug === slug)
  ).filter((p): p is NonNullable<typeof p> => Boolean(p));

  const recentlyViewedProducts = recentlyViewedIds
    .map((id) => activeProducts.find((p) => p.id === id))
    .filter((p): p is NonNullable<typeof p> => Boolean(p))
    .slice(0, 4);

  const scrollStrip = (dir: -1 | 1) => {
    stripRef.current?.scrollBy({ left: dir * 260, behavior: "smooth" });
  };

  const heroTitle =
    language === "hi"
      ? "आपका रोज़मर्रा का किराना, बस एक क्लिक दूर।"
      : language === "hinglish"
        ? "Rozmarra ka kirana aur taazi sabzi, bas ek click mein."
        : "Order fresh groceries from your neighbourhood kiranas.";

  return (
    <CustomerShell
      showSearchBar
      showVoiceButton
      searchQuery={searchQuery}
      onSearchChange={setSearchQuery}
      searchPlaceholder="Search atta, dal, chawal, tomatoes or stores..."
    >
      <main className="flex-1 max-w-7xl w-full mx-auto px-page-margin md:px-gutter-xl py-gutter-lg flex flex-col gap-section">
        {/* Live inline search quick jump when typing on Home */}
        {searchQuery.trim().length > 0 && (
          <section className="rounded-md bg-surface border border-primary p-gutter-md flex items-center justify-between gap-gutter-md">
            <span className="font-body text-body-md text-on-surface">
              Search results for &ldquo;{searchQuery.trim()}&rdquo;
            </span>
            <button
              type="button"
              onClick={() =>
                router.push(
                  `/catalogue?q=${encodeURIComponent(searchQuery.trim())}`
                )
              }
              className="px-gutter-md py-gutter-xs rounded bg-primary text-on-primary font-label text-label-md hover:opacity-90"
            >
              View in catalogue
            </button>
          </section>
        )}

        {/* Neighbourhood Location & Quick Compare Strip */}
        <section className="rounded-md bg-surface border border-outline-variant px-gutter-md md:px-gutter-lg py-2.5 flex flex-wrap items-center justify-between gap-gutter-sm">
          <div className="flex items-center gap-gutter-sm">
            <MapPin
              className="w-4 h-4 text-primary shrink-0"
              strokeWidth={2}
              aria-hidden="true"
            />
            <span className="font-body text-body-sm text-on-surface">
              Shopping around{" "}
              <strong className="font-semibold">
                {customerProfile.location?.label ??
                  `${customerProfile.neighbourhood}, Bengaluru`}
              </strong>{" "}
              · {approvedStores.length} approved neighbourhood stores
            </span>
          </div>
          <div className="flex items-center gap-gutter-md">
            <Link
              href="/stores"
              className="inline-flex items-center gap-1 font-label text-label-sm text-primary hover:underline"
            >
              <StoreIcon className="w-3.5 h-3.5" strokeWidth={1.9} aria-hidden="true" />
              <span>All stores</span>
            </Link>
            <Link
              href="/cart#compare"
              className="inline-flex items-center gap-1 font-label text-label-sm text-primary hover:underline"
            >
              <Scale className="w-3.5 h-3.5" strokeWidth={1.9} aria-hidden="true" />
              <span>Compare basket prices</span>
            </Link>
          </div>
        </section>

        {/* Hero Banner (Clean Forest-Green Accent + Fresh Photography) */}
        <section className="grid grid-cols-1 md:grid-cols-12 gap-0 rounded-lg bg-surface border border-outline-variant overflow-hidden">
          <div className="md:col-span-7 p-gutter-lg md:p-gutter-xl flex flex-col justify-center gap-gutter-sm">
            <div className="flex flex-wrap items-center gap-gutter-md text-body-sm text-on-surface-variant">
              <span className="inline-flex items-center gap-1.5 font-label text-label-sm text-primary font-semibold">
                <StoreIcon className="w-3.5 h-3.5" strokeWidth={2} aria-hidden="true" />
                <span>Multi-store neighbourhood marketplace</span>
              </span>
              <span className="inline-flex items-center gap-1">
                <Clock className="w-3.5 h-3.5" strokeWidth={1.9} aria-hidden="true" />
                <span>Same-day pickup &amp; local delivery</span>
              </span>
            </div>

            <h1 className="font-headline text-display-lg-mobile md:text-headline-lg text-on-surface text-balance">
              {heroTitle}
            </h1>

            <p className="font-body text-body-md text-on-surface-variant text-pretty max-w-prose">
              Add staples to a shared basket first, compare complete basket
              totals across local kirana shops, and pick pickup or delivery.
            </p>

            <div className="flex flex-wrap items-center gap-gutter-sm pt-gutter-xs">
              <Link
                href="/catalogue"
                className="inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-2.5 rounded bg-primary text-on-primary font-label text-label-md hover:opacity-90 transition-opacity"
              >
                <ShoppingBag className="w-4 h-4" strokeWidth={1.9} aria-hidden="true" />
                <span>Shop groceries</span>
              </Link>
              <button
                type="button"
                onClick={() => setVoiceModalOpen(true)}
                className="inline-flex items-center justify-center gap-1.5 px-gutter-md py-2.5 rounded border border-outline-variant bg-surface text-primary font-label text-label-md hover:border-primary transition-colors"
              >
                <Mic className="w-4 h-4" strokeWidth={1.9} aria-hidden="true" />
                <span>Speak list</span>
              </button>
              <Link
                href="/assistant"
                className="inline-flex items-center justify-center gap-2 px-gutter-md py-2 rounded border border-outline-variant bg-surface-container-low text-on-surface font-label text-label-md hover:border-primary transition-colors"
              >
                <ApnaBazaarAssistantAvatar size="sm" variant="bare" />
                <span>Ask Bazaar Buddy</span>
              </Link>
            </div>
          </div>

          <div className="md:col-span-5 h-48 md:h-auto min-h-[220px] bg-surface-container">
            <Image
              src="/images/hero-fresh-vegetables.png"
              alt="Fresh Indian vegetables in woven bamboo baskets from local neighbourhood stores"
              width={640}
              height={420}
              priority
              className="w-full h-full object-cover"
            />
          </div>
        </section>

        {/* Instacart-inspired Horizontal "Stores to help you save" Strip */}
        <section className="flex flex-col gap-gutter-sm">
          <div className="flex items-center justify-between gap-gutter-sm">
            <div>
              <h2 className="font-headline text-title-lg text-on-surface">
                Stores to help you save
              </h2>
              <p className="font-body text-body-sm text-on-surface-variant">
                Approved neighbourhood kiranas &amp; marts (Sample directory data)
              </p>
            </div>

            <div className="flex items-center gap-2">
              <div className="hidden sm:flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => scrollStrip(-1)}
                  aria-label="Scroll stores left"
                  className="w-8 h-8 rounded-full border border-outline-variant bg-surface flex items-center justify-center text-on-surface hover:border-primary"
                >
                  <ChevronLeft className="w-4 h-4" strokeWidth={2} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => scrollStrip(1)}
                  aria-label="Scroll stores right"
                  className="w-8 h-8 rounded-full border border-outline-variant bg-surface flex items-center justify-center text-on-surface hover:border-primary"
                >
                  <ChevronRight className="w-4 h-4" strokeWidth={2} aria-hidden="true" />
                </button>
              </div>
              <Link
                href="/stores"
                className="inline-flex items-center gap-1 font-label text-label-md text-primary hover:underline ml-1"
              >
                <span>See all ({approvedStores.length})</span>
                <ArrowRight className="w-3.5 h-3.5" strokeWidth={2} aria-hidden="true" />
              </Link>
            </div>
          </div>

          {!isHydrated ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-gutter-md">
              {[0, 1, 2, 3].map((i) => (
                <StoreCardSkeleton key={i} />
              ))}
            </div>
          ) : (
            <div
              ref={stripRef}
              className="flex items-stretch gap-gutter-md overflow-x-auto pb-1 scroll-smooth"
            >
              {approvedStores.map((store) => {
                const thumb = store.logoUrl || store.photos[0]?.dataUrl;
                return (
                  <Link
                    key={store.id}
                    href={`/stores/${store.id}`}
                    className="w-44 sm:w-48 shrink-0 rounded-md bg-surface border border-outline-variant p-gutter-md flex flex-col items-center text-center gap-2 hover:border-primary transition-colors"
                  >
                    <div className="w-16 h-16 rounded-lg bg-surface-container border border-outline-variant overflow-hidden flex items-center justify-center">
                      {thumb ? (
                        <Image
                          src={thumb}
                          alt={store.name}
                          width={128}
                          height={128}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <StoreIcon className="w-7 h-7 text-primary" strokeWidth={1.75} />
                      )}
                    </div>
                    <div className="min-w-0 w-full">
                      <span className="font-headline text-title-md text-on-surface block truncate">
                        {store.name}
                      </span>
                      <span className="font-body text-[12px] text-on-surface-variant tabular-nums">
                        {store.services.homeDelivery && store.estimatedDeliveryLabel
                          ? `Delivery ${store.estimatedDeliveryLabel}`
                          : `Pickup in ${store.defaultPrepTime}`}
                      </span>
                    </div>
                    {store.offerTag && (
                      <span className="mt-auto inline-flex items-center gap-1 px-2 py-0.5 rounded bg-accent-container text-on-accent-container font-label text-[11px] truncate max-w-full">
                        <Tag className="w-3 h-3 shrink-0" strokeWidth={2} aria-hidden="true" />
                        <span className="truncate">{store.offerTag.split("·")[0]}</span>
                      </span>
                    )}
                  </Link>
                );
              })}
            </div>
          )}
        </section>

        {/* Detailed Nearby Stores Grid */}
        <section className="flex flex-col gap-gutter-md">
          <div className="flex items-baseline justify-between gap-gutter-sm">
            <h2 className="font-headline text-title-lg text-on-surface">
              Nearby kirana &amp; grocery stores
            </h2>
            <Link
              href="/stores"
              className="inline-flex items-center gap-1 font-label text-label-md text-primary hover:underline"
            >
              <span>Filter stores</span>
              <ArrowRight className="w-3.5 h-3.5" strokeWidth={2} aria-hidden="true" />
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-gutter-md">
            {!isHydrated
              ? [0, 1, 2, 3].map((i) => <StoreCardSkeleton key={i} />)
              : approvedStores
                  .slice(0, 4)
                  .map((store) => (
                    <StoreCard key={store.id} store={store} variant="compact" />
                  ))}
          </div>
        </section>

        {/* Shop by Category */}
        <section className="flex flex-col gap-gutter-md">
          <div className="flex items-baseline justify-between gap-gutter-sm">
            <h2 className="font-headline text-title-lg text-on-surface">
              Shop by category
            </h2>
            <Link
              href="/catalogue"
              className="font-label text-label-md text-primary hover:underline"
            >
              All departments
            </Link>
          </div>

          <div className="flex items-stretch gap-gutter-md overflow-x-auto pb-gutter-xs">
            {categories.map((cat) => (
              <Link
                key={cat.slug}
                href={`/catalogue?category=${cat.slug}`}
                className="w-[116px] rounded-md bg-surface border border-outline-variant p-gutter-md flex flex-col items-center text-center gap-gutter-sm hover:border-primary transition-colors duration-state-change shrink-0"
              >
                <div className="w-14 h-14 rounded-full bg-surface-container-high overflow-hidden">
                  <Image
                    src={cat.image}
                    alt={cat.alt}
                    width={112}
                    height={112}
                    className="w-full h-full object-cover"
                  />
                </div>
                <span className="font-label text-label-md text-on-surface">
                  {language === "hi" ? cat.hindiName : cat.name}
                </span>
              </Link>
            ))}
          </div>
        </section>

        {/* Recently Viewed Products */}
        {isHydrated && recentlyViewedProducts.length > 0 && (
          <section className="flex flex-col gap-gutter-md">
            <div className="flex items-baseline justify-between gap-gutter-sm">
              <div>
                <h2 className="font-headline text-title-lg text-on-surface">
                  Recently viewed
                </h2>
                <p className="font-body text-body-sm text-on-surface-variant">
                  Quickly revisit staples you checked earlier
                </p>
              </div>
              <Link
                href="/catalogue"
                className="font-label text-label-md text-primary hover:underline"
              >
                Browse catalogue
              </Link>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-gutter-md items-stretch">
              {recentlyViewedProducts.map((product) => (
                <ProductCard key={product.id} product={product} showSaveToggle />
              ))}
            </div>
          </section>
        )}

        {/* Fresh Morning Arrivals */}
        <section className="flex flex-col gap-gutter-md">
          <div className="flex items-baseline justify-between gap-gutter-sm">
            <div>
              <h2 className="font-headline text-title-lg text-on-surface">
                Today&apos;s fresh arrivals
              </h2>
              <p className="font-body text-body-sm text-on-surface-variant">
                Sourced at 6:00 AM from local mandi
              </p>
            </div>
            <Link
              href="/catalogue?sort=fresh"
              className="font-label text-label-md text-primary hover:underline"
            >
              See all
            </Link>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-gutter-md items-stretch">
            {!isHydrated
              ? [0, 1, 2, 3].map((i) => <ProductCardSkeleton key={i} />)
              : featuredFresh.map((product) => (
                  <ProductCard
                    key={product.id}
                    product={product}
                    showSaveToggle
                  />
                ))}
          </div>
        </section>

        {/* Everyday Kitchen Staples */}
        <section className="flex flex-col gap-gutter-md">
          <div className="flex items-baseline justify-between gap-gutter-sm">
            <h2 className="font-headline text-title-lg text-on-surface">
              Popular household staples
            </h2>
            <Link
              href="/catalogue"
              className="font-label text-label-md text-primary hover:underline"
            >
              See all
            </Link>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-gutter-md items-stretch">
            {!isHydrated
              ? [0, 1, 2, 3].map((i) => <ProductCardSkeleton key={i} />)
              : popularStaples.map((product) => (
                  <ProductCard
                    key={product.id}
                    product={product}
                    showSaveToggle
                  />
                ))}
          </div>
        </section>
      </main>
    </CustomerShell>
  );
}
