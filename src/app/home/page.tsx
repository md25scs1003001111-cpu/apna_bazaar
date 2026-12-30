"use client";

import React, { useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Bookmark,
  ChevronLeft,
  ChevronRight,
  LayoutGrid,
  Leaf,
  ListChecks,
  Mic,
  ReceiptText,
  Scale,
  Tag,
  TrendingUp,
  Truck,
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
  "classic-basmati-rice",
  "kachi-ghani-mustard-oil",
  "unpolished-toor-dal",
];

const FRESH_HOME_SLUGS = [
  "desi-red-tomatoes",
  "nashik-red-onions",
  "pure-cow-ghee-500ml",
  "assam-gold-leaf-tea",
];

const STITCH_CATEGORY_IMAGE: Record<string, string> = {
  "atta-grains": "/images/stitch/atta-sack.png",
  "rice-pulses": "/images/stitch/rice-sack.png",
  "oils-ghee": "/images/stitch/oil-ghee-studio.png",
  "spices-masalas": "/images/stitch/spices-studio.png",
  "fresh-sabzi": "/images/stitch/vegetables-studio.png",
};

export default function CustomerHomePage() {
  const router = useRouter();
  const {
    isHydrated,
    categories,
    products,
    approvedStores,
    customerOrders,
    shoppingLists,
    recentlyViewedIds,
    language,
    setVoiceModalOpen,
  } = useStore();
  const [searchQuery, setSearchQuery] = useState("");
  const stripRef = useRef<HTMLDivElement | null>(null);

  const activeProducts = products.filter((p) => !p.isArchived);
  const liveOrder = customerOrders.find(
    (o) => o.status === "new" || o.status === "preparing" || o.status === "ready"
  );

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
      ? "आपका रोज़मर्रा का किराना, बस पास की दुकान से।"
      : language === "hinglish"
        ? "Your Daily Essentials, Ghar Ke Bilkul Paas."
        : "Your Daily Essentials, Just Around the Corner.";

  return (
    <CustomerShell
      showSearchBar
      showVoiceButton
      searchQuery={searchQuery}
      onSearchChange={setSearchQuery}
      searchPlaceholder="Search atta, dal, milk or kiranas..."
    >
      <main className="flex-1 max-w-7xl w-full mx-auto px-3 md:px-gutter-lg py-3 md:py-5 flex flex-col gap-5 md:gap-7">
        {/* Live inline search quick jump */}
        {searchQuery.trim().length > 0 && (
          <section className="glass-strong rounded-2xl p-3.5 border border-primary/40 flex items-center justify-between gap-3">
            <span className="font-body text-body-md text-on-surface truncate">
              Search results for &ldquo;{searchQuery.trim()}&rdquo;
            </span>
            <button
              type="button"
              onClick={() =>
                router.push(
                  `/catalogue?q=${encodeURIComponent(searchQuery.trim())}`
                )
              }
              className="min-h-[38px] px-4 rounded-full bg-primary text-on-primary font-label text-label-sm font-semibold shrink-0 hover:opacity-90"
            >
              View in catalogue
            </button>
          </section>
        )}

        {/* Hero Banner + Desktop Quick Access Split (Matches Stitch customer_home_mobile & desktop) */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 lg:gap-4 items-stretch">
          {/* Primary Dark-Green Glass Grocery Hero */}
          <div className="lg:col-span-7 relative rounded-2xl overflow-hidden min-h-[235px] sm:min-h-[270px] flex flex-col justify-between p-5 sm:p-7 floating-elevation">
            <Image
              src="/images/stitch/hero-bag-vegetables.png"
              alt="Fresh vegetables in a paper grocery bag from local neighbourhood kirana stores"
              fill
              priority
              sizes="(max-width: 1024px) 100vw, 60vw"
              className="object-cover"
            />
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-gradient-to-r from-[#133A29]/92 via-[#1E5039]/78 to-[#245C43]/35"
            />

            <div className="relative z-10 flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center px-3 py-1 rounded-full bg-accent text-on-accent font-label text-[11px] font-bold shadow-sm">
                {approvedStores.length} Neighbourhood Kiranas
              </span>
            </div>

            <div className="relative z-10 flex flex-col gap-3 mt-5 max-w-md">
              <h1 className="font-headline text-display-lg-mobile sm:text-display-lg font-bold text-white leading-tight text-balance">
                {heroTitle}
              </h1>
              <p className="font-body text-body-sm sm:text-body-md text-white/90 text-pretty">
                Shop groceries from trusted neighbourhood stores &amp; compare
                live basket totals in seconds.
              </p>

              <div className="flex flex-wrap items-center gap-2.5 pt-1">
                <Link
                  href="/catalogue"
                  className="inline-flex items-center justify-center gap-2 min-h-[46px] px-6 rounded-full bg-accent text-on-accent font-label text-label-md font-bold tracking-wide hover:opacity-95 active:scale-[0.98] transition-all shadow-md"
                >
                  <span>ORDER GROCERIES</span>
                  <ArrowRight className="w-4 h-4" strokeWidth={2.4} aria-hidden="true" />
                </Link>
                <button
                  type="button"
                  onClick={() => setVoiceModalOpen(true)}
                  className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 rounded-full bg-white/18 backdrop-blur-md border border-white/30 text-white font-label text-label-sm font-semibold hover:bg-white/28 transition-colors"
                >
                  <Mic className="w-4 h-4" strokeWidth={2} aria-hidden="true" />
                  <span>Speak List</span>
                </button>
              </div>
            </div>
          </div>

          {/* Right Quick Access Services 2x2 Grid */}
          <div className="lg:col-span-5 flex flex-col gap-3">
            <div className="grid grid-cols-2 gap-2.5 sm:gap-3 flex-1">
              <Link
                href={liveOrder ? `/orders/${liveOrder.id}` : "/orders"}
                className="glass-card rounded-2xl p-3.5 flex flex-col justify-between gap-2 hover:border-primary/50 transition-all"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="w-9 h-9 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
                    <Truck className="w-[18px] h-[18px]" strokeWidth={2} aria-hidden="true" />
                  </span>
                  {liveOrder && (
                    <span className="px-2 py-0.5 rounded-full bg-success-container text-on-success-container font-label text-[10px] font-bold">
                      Live
                    </span>
                  )}
                </div>
                <div>
                  <span className="font-headline text-label-lg font-semibold text-on-surface block">
                    Track My Order
                  </span>
                  <span className="font-mono text-[11px] text-on-surface-variant block truncate">
                    {liveOrder ? `#${liveOrder.id}` : "View history"}
                  </span>
                </div>
              </Link>

              <Link
                href="/cart#compare"
                className="glass-card rounded-2xl p-3.5 flex flex-col justify-between gap-2 hover:border-primary/50 transition-all"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="w-9 h-9 rounded-xl bg-accent-container text-on-accent-container flex items-center justify-center shrink-0">
                    <Scale className="w-[18px] h-[18px]" strokeWidth={2} aria-hidden="true" />
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-accent-container text-on-accent-container font-label text-[10px] font-bold">
                    Save
                  </span>
                </div>
                <div>
                  <span className="font-headline text-label-lg font-semibold text-on-surface block">
                    Compare Prices
                  </span>
                  <span className="font-body text-[11px] text-on-surface-variant block truncate">
                    Across {approvedStores.length} stores
                  </span>
                </div>
              </Link>

              <Link
                href="/lists"
                className="glass-card rounded-2xl p-3.5 flex flex-col justify-between gap-2 hover:border-primary/50 transition-all"
              >
                <span className="w-9 h-9 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
                  <ListChecks className="w-[18px] h-[18px]" strokeWidth={2} aria-hidden="true" />
                </span>
                <div>
                  <span className="font-headline text-label-lg font-semibold text-on-surface block">
                    Shopping Lists
                  </span>
                  <span className="font-body text-[11px] text-on-surface-variant block truncate">
                    {shoppingLists.length} saved lists
                  </span>
                </div>
              </Link>

              <Link
                href="/catalogue"
                className="glass-card rounded-2xl p-3.5 flex flex-col justify-between gap-2 hover:border-primary/50 transition-all"
              >
                <span className="w-9 h-9 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
                  <LayoutGrid className="w-[18px] h-[18px]" strokeWidth={2} aria-hidden="true" />
                </span>
                <div>
                  <span className="font-headline text-label-lg font-semibold text-on-surface block">
                    Categories
                  </span>
                  <span className="font-body text-[11px] text-on-surface-variant block truncate">
                    {categories.length + 1} kitchen aisles
                  </span>
                </div>
              </Link>
            </div>

            {/* Compact 4-Icon Quick Strip (Mobile & Desktop — matches Stitch strip) */}
            <div className="glass-card rounded-2xl p-2.5 grid grid-cols-4 sm:grid-cols-5 gap-1.5 text-center">
              <Link
                href="/orders"
                className="flex flex-col items-center justify-center gap-1 py-1.5 rounded-xl hover:bg-white/70 transition-colors"
              >
                <span className="w-10 h-10 rounded-full bg-surface border border-outline-variant/60 flex items-center justify-center text-on-surface">
                  <ReceiptText className="w-4 h-4" strokeWidth={1.9} aria-hidden="true" />
                </span>
                <span className="font-label text-[11px] text-on-surface truncate w-full">
                  My Orders
                </span>
              </Link>
              <Link
                href="/catalogue?category=atta-grains"
                className="flex flex-col items-center justify-center gap-1 py-1.5 rounded-xl hover:bg-white/70 transition-colors"
              >
                <span className="w-10 h-10 rounded-full bg-surface border border-outline-variant/60 flex items-center justify-center text-on-surface">
                  <Bookmark className="w-4 h-4" strokeWidth={1.9} aria-hidden="true" />
                </span>
                <span className="font-label text-[11px] text-on-surface truncate w-full">
                  Staples
                </span>
              </Link>
              <Link
                href="/catalogue?sort=fresh"
                className="flex flex-col items-center justify-center gap-1 py-1.5 rounded-xl hover:bg-white/70 transition-colors"
              >
                <span className="w-10 h-10 rounded-full bg-success-container/70 border border-outline-variant/50 flex items-center justify-center text-success">
                  <Leaf className="w-4 h-4" strokeWidth={1.9} aria-hidden="true" />
                </span>
                <span className="font-label text-[11px] text-on-surface truncate w-full">
                  Fresh
                </span>
              </Link>
              <Link
                href="/assistant"
                className="flex flex-col items-center justify-center gap-1 py-1.5 rounded-xl hover:bg-white/70 transition-colors"
              >
                <span className="w-10 h-10 rounded-full bg-primary flex items-center justify-center text-white shadow-sm">
                  <ApnaBazaarAssistantAvatar size="sm" variant="bare" />
                </span>
                <span className="font-label text-[11px] font-semibold text-primary truncate w-full">
                  Buddy AI
                </span>
              </Link>
              <Link
                href="/account#insights"
                className="hidden sm:flex flex-col items-center justify-center gap-1 py-1.5 rounded-xl hover:bg-white/70 transition-colors"
              >
                <span className="w-10 h-10 rounded-full bg-accent-container flex items-center justify-center text-on-accent-container">
                  <TrendingUp className="w-4 h-4" strokeWidth={1.9} aria-hidden="true" />
                </span>
                <span className="font-label text-[11px] text-on-surface truncate w-full">
                  Insights
                </span>
              </Link>
            </div>
          </div>
        </section>

        {/* Shop by Category — Stitch Studio Tiles (3-col mobile, 6-col desktop) */}
        <section className="flex flex-col gap-3">
          <div className="flex items-baseline justify-between gap-2">
            <div>
              <h2 className="font-headline text-title-lg font-bold text-on-surface">
                Shop by Category
              </h2>
              <p className="font-body text-[12px] text-on-surface-variant hidden sm:block">
                Explore essential Indian kitchen &amp; household aisles
              </p>
            </div>
            <Link
              href="/catalogue"
              className="inline-flex items-center gap-1 font-label text-label-sm font-semibold text-primary hover:underline"
            >
              <span>All aisles</span>
              <ArrowRight className="w-3.5 h-3.5" strokeWidth={2} aria-hidden="true" />
            </Link>
          </div>

          <div className="grid grid-cols-3 md:grid-cols-6 gap-2.5 md:gap-3">
            {categories.map((cat) => (
              <Link
                key={cat.slug}
                href={`/catalogue?category=${cat.slug}`}
                className="glass-card rounded-2xl p-2 flex flex-col items-center text-center gap-2 hover:border-primary/50 transition-all group"
              >
                <div className="aspect-square w-full rounded-xl bg-surface-container overflow-hidden">
                  <Image
                    src={STITCH_CATEGORY_IMAGE[cat.slug] ?? cat.image}
                    alt={cat.alt}
                    width={240}
                    height={240}
                    className="w-full h-full object-cover transition-transform duration-surface-enter group-hover:scale-[1.04]"
                  />
                </div>
                <span className="font-label text-[12px] font-semibold text-on-surface leading-tight pb-0.5 line-clamp-1">
                  {language === "hi" ? cat.hindiName : cat.name}
                </span>
              </Link>
            ))}
          </div>
        </section>

        {/* Nearby Approved Kirana Stores */}
        <section className="flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="font-headline text-title-lg font-bold text-on-surface">
                Nearby Approved Kirana Stores
              </h2>
              <p className="font-body text-[12px] text-on-surface-variant">
                Verified neighbourhood shops around your area (Sample directory)
              </p>
            </div>

            <div className="flex items-center gap-2">
              <div className="hidden sm:flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => scrollStrip(-1)}
                  aria-label="Scroll stores left"
                  className="w-8 h-8 rounded-full glass-card flex items-center justify-center text-on-surface hover:border-primary"
                >
                  <ChevronLeft className="w-4 h-4" strokeWidth={2} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => scrollStrip(1)}
                  aria-label="Scroll stores right"
                  className="w-8 h-8 rounded-full glass-card flex items-center justify-center text-on-surface hover:border-primary"
                >
                  <ChevronRight className="w-4 h-4" strokeWidth={2} aria-hidden="true" />
                </button>
              </div>
              <Link
                href="/stores"
                className="inline-flex items-center gap-1 font-label text-label-sm font-semibold text-primary hover:underline"
              >
                <span>See all ({approvedStores.length})</span>
                <ArrowRight className="w-3.5 h-3.5" strokeWidth={2} aria-hidden="true" />
              </Link>
            </div>
          </div>

          {!isHydrated ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
              {[0, 1, 2, 3].map((i) => (
                <StoreCardSkeleton key={i} />
              ))}
            </div>
          ) : (
            <div
              ref={stripRef}
              className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3"
            >
              {approvedStores.slice(0, 4).map((store) => (
                <StoreCard key={store.id} store={store} variant="compact" />
              ))}
            </div>
          )}
        </section>

        {/* Popular Essentials */}
        <section className="flex flex-col gap-3">
          <div className="flex items-baseline justify-between gap-2">
            <div>
              <h2 className="font-headline text-title-lg font-bold text-on-surface">
                Popular Essentials
              </h2>
              <p className="font-body text-[12px] text-on-surface-variant">
                Fast-moving daily staples compared across local stores
              </p>
            </div>
            <Link
              href="/catalogue"
              className="inline-flex items-center gap-1 font-label text-label-sm font-semibold text-primary hover:underline"
            >
              <span>See All</span>
              <ArrowRight className="w-3.5 h-3.5" strokeWidth={2} aria-hidden="true" />
            </Link>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5 md:gap-3.5 items-stretch">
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

        {/* Today's Fresh Arrivals */}
        <section className="flex flex-col gap-3">
          <div className="flex items-baseline justify-between gap-2">
            <div>
              <h2 className="font-headline text-title-lg font-bold text-on-surface">
                Fresh Arrivals &amp; Picks
              </h2>
              <p className="font-body text-[12px] text-on-surface-variant">
                Morning mandi arrivals and everyday household favourites
              </p>
            </div>
            <Link
              href="/catalogue?sort=fresh"
              className="inline-flex items-center gap-1 font-label text-label-sm font-semibold text-primary hover:underline"
            >
              <span>See all</span>
              <ArrowRight className="w-3.5 h-3.5" strokeWidth={2} aria-hidden="true" />
            </Link>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5 md:gap-3.5 items-stretch">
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

        {/* Recently Viewed Products */}
        {isHydrated && recentlyViewedProducts.length > 0 && (
          <section className="flex flex-col gap-3">
            <div className="flex items-baseline justify-between gap-2">
              <div>
                <h2 className="font-headline text-title-lg font-bold text-on-surface">
                  Recently Viewed
                </h2>
                <p className="font-body text-[12px] text-on-surface-variant">
                  Quickly revisit staples you checked earlier
                </p>
              </div>
              <Link
                href="/catalogue?offers=1"
                className="inline-flex items-center gap-1 font-label text-label-sm font-semibold text-primary hover:underline"
              >
                <Tag className="w-3.5 h-3.5" strokeWidth={2} aria-hidden="true" />
                <span>View offers</span>
              </Link>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5 md:gap-3.5 items-stretch">
              {recentlyViewedProducts.map((product) => (
                <ProductCard key={product.id} product={product} showSaveToggle />
              ))}
            </div>
          </section>
        )}

      </main>
    </CustomerShell>
  );
}
