"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Apple,
  Carrot,
  ChevronDown,
  ChevronRight,
  CupSoda,
  Flame,
  HelpCircle,
  Home,
  Languages,
  LayoutGrid,
  ListChecks,
  LocateFixed,
  LogOut,
  MapPin,
  MapPinned,
  Menu,
  Mic,
  Milk,
  Package,
  ReceiptText,
  RotateCcw,
  Scale,
  Search,
  ShieldCheck,
  ShoppingCart,
  Sparkles,
  Sprout,
  Store as StoreIcon,
  Tag,
  TrendingDown,
  Wheat,
  X,
} from "lucide-react";
import { BrandLogo } from "@/components/ui/BrandLogo";
import { FloatingAssistantButton } from "@/components/ui/FloatingAssistantButton";
import { AccountAvatar } from "@/components/ui/AccountAvatar";
import { AccountMenu } from "@/components/ui/AccountMenu";
import { ApnaBazaarAssistantAvatar } from "@/components/ui/ApnaBazaarAssistantAvatar";
import { CustomerFooter } from "@/components/ui/MarketplaceFooters";
import { NotificationPopover } from "@/components/ui/NotificationPopover";
import { useStore } from "@/context/StoreContext";
import { VoiceAssistantModal } from "@/components/customer/VoiceAssistantModal";

interface CustomerShellProps {
  children: React.ReactNode;
  showSearchBar?: boolean;
  searchQuery?: string;
  onSearchChange?: (q: string) => void;
  searchPlaceholder?: string;
  showVoiceButton?: boolean;
  headerRightSlot?: React.ReactNode;
  hideBottomNav?: boolean;
}

type DrawerSectionId = "departments" | "ways" | "help";

interface DrawerLinkItem {
  label: string;
  href: string;
  icon: React.ReactNode;
  badge?: string;
}

const NEIGHBOURHOOD_AREAS = [
  {
    label: "Indiranagar, Bengaluru 560038",
    area: "Indiranagar",
    city: "Bengaluru",
    pinCode: "560038",
  },
  {
    label: "Domlur, Bengaluru 560071",
    area: "Domlur",
    city: "Bengaluru",
    pinCode: "560071",
  },
  {
    label: "Jeevan Bima Nagar, Bengaluru 560075",
    area: "Jeevan Bima Nagar",
    city: "Bengaluru",
    pinCode: "560075",
  },
  {
    label: "Koramangala, Bengaluru 560034",
    area: "Koramangala",
    city: "Bengaluru",
    pinCode: "560034",
  },
];

const DRAWER_DATA: Record<
  DrawerSectionId,
  { title: string; items: DrawerLinkItem[] }
> = {
  departments: {
    title: "Departments",
    items: [
      {
        label: "Atta and grains",
        href: "/catalogue?category=atta-grains",
        icon: <Wheat className="w-4 h-4 text-primary" strokeWidth={1.85} />,
      },
      {
        label: "Rice and pulses",
        href: "/catalogue?category=rice-pulses",
        icon: <Package className="w-4 h-4 text-primary" strokeWidth={1.85} />,
      },
      {
        label: "Spices and masalas",
        href: "/catalogue?category=spices-masalas",
        icon: <Flame className="w-4 h-4 text-primary" strokeWidth={1.85} />,
      },
      {
        label: "Oils and ghee",
        href: "/catalogue?category=oils-ghee",
        icon: <Sprout className="w-4 h-4 text-primary" strokeWidth={1.85} />,
      },
      {
        label: "Dairy and bakery",
        href: "/catalogue?category=dairy-bakery",
        icon: <Milk className="w-4 h-4 text-primary" strokeWidth={1.85} />,
      },
      {
        label: "Fresh vegetables",
        href: "/catalogue?category=fresh-sabzi",
        icon: <Carrot className="w-4 h-4 text-primary" strokeWidth={1.85} />,
      },
      {
        label: "Fruits",
        href: "/catalogue?category=fresh-sabzi&q=fresh",
        icon: <Apple className="w-4 h-4 text-primary" strokeWidth={1.85} />,
      },
      {
        label: "Snacks and beverages",
        href: "/catalogue?category=tea-snacks",
        icon: <CupSoda className="w-4 h-4 text-primary" strokeWidth={1.85} />,
      },
      {
        label: "Household essentials",
        href: "/catalogue?q=salt",
        icon: <LayoutGrid className="w-4 h-4 text-primary" strokeWidth={1.85} />,
      },
      {
        label: "Personal care",
        href: "/catalogue",
        icon: <Sparkles className="w-4 h-4 text-primary" strokeWidth={1.85} />,
      },
    ],
  },
  ways: {
    title: "Ways to shop",
    items: [
      {
        label: "Nearby stores",
        href: "/stores",
        icon: <StoreIcon className="w-4 h-4 text-primary" strokeWidth={1.85} />,
      },
      {
        label: "Lowest-price products",
        href: "/catalogue?sort=price-asc",
        icon: <TrendingDown className="w-4 h-4 text-primary" strokeWidth={1.85} />,
      },
      {
        label: "Compare basket prices",
        href: "/cart#compare",
        icon: <Scale className="w-4 h-4 text-primary" strokeWidth={1.85} />,
        badge: "Smart compare",
      },
      {
        label: "Daily fresh arrivals",
        href: "/catalogue?sort=fresh",
        icon: <Sprout className="w-4 h-4 text-primary" strokeWidth={1.85} />,
      },
      {
        label: "Special offers",
        href: "/catalogue?offers=1",
        icon: <Tag className="w-4 h-4 text-primary" strokeWidth={1.85} />,
      },
      {
        label: "Saved shopping lists",
        href: "/lists",
        icon: <ListChecks className="w-4 h-4 text-primary" strokeWidth={1.85} />,
      },
      {
        label: "Reorder previous purchases",
        href: "/orders",
        icon: <RotateCcw className="w-4 h-4 text-primary" strokeWidth={1.85} />,
      },
    ],
  },
  help: {
    title: "Help and account",
    items: [
      {
        label: "My orders",
        href: "/orders",
        icon: <ReceiptText className="w-4 h-4 text-primary" strokeWidth={1.85} />,
      },
      {
        label: "My addresses",
        href: "/account#addresses",
        icon: <MapPinned className="w-4 h-4 text-primary" strokeWidth={1.85} />,
      },
      {
        label: "My shopping insights",
        href: "/account#insights",
        icon: <Scale className="w-4 h-4 text-primary" strokeWidth={1.85} />,
      },
      {
        label: "My account",
        href: "/account",
        icon: <AccountAvatar size="xs" showIconOnly />,
      },
      {
        label: "Help & Support Centre",
        href: "/help",
        icon: <HelpCircle className="w-4 h-4 text-primary" strokeWidth={1.85} />,
      },
      {
        label: "Bazaar Buddy (AI Assistant)",
        href: "/assistant",
        icon: <ApnaBazaarAssistantAvatar size="sm" variant="bare" />,
      },
      {
        label: "Privacy & Legal Policies",
        href: "/legal",
        icon: <ShieldCheck className="w-4 h-4 text-primary" strokeWidth={1.85} />,
      },
    ],
  },
};

export function CustomerShell({
  children,
  showSearchBar = true,
  searchQuery = "",
  onSearchChange,
  searchPlaceholder = "Search products, brands, and nearby kiranas...",
  showVoiceButton = false,
  headerRightSlot,
  hideBottomNav = false,
}: CustomerShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const {
    session,
    logout,
    cartTotals,
    customerProfile,
    setCustomerLocation,
    language,
    toggleLanguage,
    setVoiceModalOpen,
  } = useStore();

  const [menuOpen, setMenuOpen] = useState(false);
  const [activeSection, setActiveSection] =
    useState<DrawerSectionId>("departments");
  const [locationModalOpen, setLocationModalOpen] = useState(false);
  const [localSearch, setLocalSearch] = useState(searchQuery);
  const [geoStatus, setGeoStatus] = useState("");

  useEffect(() => {
    if (!menuOpen && !locationModalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setMenuOpen(false);
        setLocationModalOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [menuOpen, locationModalOpen]);

  // Enforce strict role separation: retailers cannot operate inside customer dashboards
  if (session.role === "retailer") {
    return (
      <div className="min-h-screen bg-background text-on-background flex items-center justify-center p-page-margin">
        <div className="w-full max-w-md rounded-lg bg-surface border border-outline-variant p-gutter-xl text-center flex flex-col items-center gap-gutter-md">
          <div className="w-12 h-12 rounded-full bg-warning-container text-on-warning-container flex items-center justify-center">
            <StoreIcon className="w-6 h-6" strokeWidth={1.85} aria-hidden="true" />
          </div>
          <h1 className="font-headline text-headline-md text-on-surface">
            Retailer Session Active
          </h1>
          <p className="font-body text-body-md text-on-surface-variant">
            Customer and Retailer dashboards are separated. Sign out or return
            to your Retailer Operations portal.
          </p>
          <div className="w-full flex flex-col gap-gutter-sm">
            <Link
              href="/owner"
              className="w-full min-h-[44px] inline-flex items-center justify-center rounded bg-primary text-on-primary font-label text-label-lg hover:opacity-90"
            >
              Go to Retailer Dashboard
            </Link>
            <button
              type="button"
              onClick={() => {
                logout();
                router.push("/");
              }}
              className="w-full min-h-[40px] rounded border border-outline-variant text-on-surface font-label text-label-md hover:bg-surface-container"
            >
              Sign out &amp; switch role
            </button>
          </div>
        </div>
      </div>
    );
  }

  const isHome = pathname === "/home";
  const isStores = pathname.startsWith("/stores");
  const isCatalogue =
    pathname.startsWith("/catalogue") || pathname.startsWith("/products");
  const isOrders = pathname.startsWith("/orders");
  const isCart = pathname.startsWith("/cart");
  const isAccount = pathname.startsWith("/account") || pathname.startsWith("/lists");
  const isAssistant = pathname.startsWith("/assistant");

  const customerInitials =
    session.role === "customer" ? customerProfile.initials : undefined;
  const locationText =
    customerProfile.location?.area
      ? `${customerProfile.location.area}, ${customerProfile.location.pinCode}`
      : `${customerProfile.neighbourhood}, Bengaluru`;

  const langBadge =
    language === "hi"
      ? "हिं"
      : language === "hinglish"
        ? "Hinglish"
        : "EN";

  const currentSearch = onSearchChange ? searchQuery : localSearch;

  const handleSearchInput = (val: string) => {
    if (onSearchChange) {
      onSearchChange(val);
    } else {
      setLocalSearch(val);
    }
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!onSearchChange) {
      const q = localSearch.trim();
      router.push(q ? `/catalogue?q=${encodeURIComponent(q)}` : "/catalogue");
    }
  };

  const handleUseCurrentGps = () => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setGeoStatus("Browser location unavailable. Pick an area below.");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCustomerLocation({
          label: `GPS (${pos.coords.latitude.toFixed(2)}, ${pos.coords.longitude.toFixed(2)}) · Indiranagar`,
          area: "Indiranagar",
          city: "Bengaluru",
          pinCode: "560038",
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          source: "gps",
        });
        setGeoStatus("Location updated from GPS.");
        setLocationModalOpen(false);
      },
      () => {
        setGeoStatus("Location permission declined. Choose an area manually.");
      },
      { timeout: 5000 }
    );
  };

  return (
    <div
      className={`min-h-screen flex flex-col text-on-background ${
        hideBottomNav ? "" : "pb-36 md:pb-10"
      }`}
    >
      {/* Top Floating Frosted Glass Marketplace Navigation */}
      <header className="sticky top-0 z-30 px-2 pt-2 md:px-4 md:pt-3">
        <div className="max-w-7xl mx-auto glass-strong rounded-2xl px-2.5 sm:px-3 md:px-gutter-lg py-2 sm:py-2.5 flex flex-col gap-2">
          {/* Primary Row: Menu + Logo + Location + Search (desktop) + Right Utilities */}
          <div className="flex items-center justify-between gap-gutter-sm lg:gap-gutter-md">
            <div className="flex items-center gap-2 min-w-0 shrink-0">
              <button
                type="button"
                onClick={() => setMenuOpen(true)}
                aria-label="Open departments and shopping menu"
                className="inline-flex items-center justify-center w-9 h-9 rounded border border-outline-variant bg-surface text-on-surface hover:border-primary hover:bg-surface-container transition-colors"
              >
                <Menu className="w-[18px] h-[18px]" strokeWidth={1.9} aria-hidden="true" />
              </button>

              <Link href="/home" className="flex items-center gap-2 min-w-0">
                <BrandLogo size="sm" />
                <span className="font-headline text-title-lg text-on-surface leading-tight hidden sm:inline">
                  Apna Bazaar
                </span>
              </Link>

              <button
                type="button"
                onClick={() => setLocationModalOpen(true)}
                aria-label={`Change delivery location, current ${locationText}`}
                className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-surface-container-low border border-outline-variant text-on-surface hover:border-primary transition-colors max-w-[185px]"
              >
                <MapPin className="w-3.5 h-3.5 text-primary shrink-0" strokeWidth={2} aria-hidden="true" />
                <span className="font-label text-label-sm truncate">
                  {locationText}
                </span>
                <ChevronDown className="w-3.5 h-3.5 text-on-surface-variant shrink-0" strokeWidth={2} aria-hidden="true" />
              </button>
            </div>

            {/* Desktop Wide Search Bar */}
            {showSearchBar && (
              <form
                onSubmit={handleSearchSubmit}
                className="hidden md:flex flex-1 max-w-xl items-center gap-1.5"
              >
                <label className="relative flex-1 flex items-center">
                  <span className="sr-only">Search products and stores</span>
                  <Search
                    className="w-4 h-4 text-on-surface-variant absolute left-3.5 pointer-events-none"
                    strokeWidth={1.9}
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={currentSearch}
                    onChange={(e) => handleSearchInput(e.target.value)}
                    placeholder={searchPlaceholder}
                    className="w-full rounded-full border border-outline-variant bg-surface-container-low pl-10 pr-4 py-2 text-body-md text-on-surface placeholder:text-on-surface-variant focus:border-primary focus:bg-surface focus:outline-none focus:ring-1 focus:ring-primary"
                  />
                </label>

                {showVoiceButton && (
                  <button
                    type="button"
                    onClick={() => setVoiceModalOpen(true)}
                    aria-label="Speak your grocery list"
                    title="Voice list"
                    className="inline-flex items-center justify-center w-9 h-9 rounded-full border border-outline-variant bg-surface text-primary hover:border-primary hover:bg-secondary-container transition-colors shrink-0"
                  >
                    <Mic className="w-4 h-4" strokeWidth={1.9} aria-hidden="true" />
                  </button>
                )}
              </form>
            )}

            {/* Right Controls */}
            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
              {headerRightSlot ? (
                headerRightSlot
              ) : (
                <>
                  {/* Compact location button on mobile */}
                  <button
                    type="button"
                    onClick={() => setLocationModalOpen(true)}
                    aria-label={`Change location: ${locationText}`}
                    className="sm:hidden inline-flex items-center gap-1 px-2 py-1 rounded-full bg-surface-container-low border border-outline-variant text-on-surface max-w-[130px]"
                  >
                    <MapPin className="w-3.5 h-3.5 text-primary shrink-0" strokeWidth={2} aria-hidden="true" />
                    <span className="font-label text-[11px] truncate">
                      {customerProfile.location?.area || customerProfile.neighbourhood}
                    </span>
                  </button>

                  {/* Bazaar Buddy clickable avatar */}
                  <Link
                    href="/assistant"
                    aria-label="Open Bazaar Buddy AI shopping assistant"
                    className={`hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border transition-colors ${
                      isAssistant
                        ? "border-primary bg-secondary-container text-primary"
                        : "border-outline-variant bg-surface text-on-surface hover:border-primary"
                    }`}
                  >
                    <ApnaBazaarAssistantAvatar size="sm" variant="bare" />
                    <span className="font-label text-label-sm hidden xl:inline">
                      Bazaar Buddy
                    </span>
                  </Link>

                  <NotificationPopover role="customer" />

                  <button
                    type="button"
                    onClick={toggleLanguage}
                    aria-label={`Switch display language, current ${langBadge}`}
                    className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full border border-outline-variant bg-surface text-on-surface font-label text-label-sm hover:border-primary transition-colors"
                  >
                    <Languages className="w-3.5 h-3.5 text-primary" strokeWidth={1.9} aria-hidden="true" />
                    <span>{langBadge}</span>
                  </button>

                  <Link
                    href="/cart"
                    aria-label={`Shopping cart, ${cartTotals.itemCount} items`}
                    className={`relative inline-flex items-center gap-1.5 px-2.5 sm:px-3 h-9 rounded-full font-label text-label-sm transition-colors ${
                      isCart
                        ? "bg-primary text-on-primary"
                        : "border border-outline-variant bg-surface text-on-surface hover:border-primary"
                    }`}
                  >
                    <ShoppingCart className="w-4 h-4" strokeWidth={1.9} aria-hidden="true" />
                    <span className="tabular-nums font-semibold">
                      {cartTotals.itemCount}
                    </span>
                  </Link>

                  <AccountMenu
                    role="customer"
                    name={customerProfile.name}
                    idCode={customerProfile.id}
                    initials={customerInitials}
                    avatarUrl="/images/stitch/customer-avatar.png"
                    subtitle={customerProfile.email || customerProfile.phone}
                  />
                </>
              )}
            </div>
          </div>

          {/* Desktop Secondary Navigation Links */}
          <nav
            aria-label="Customer marketplace navigation"
            className="hidden md:flex items-center justify-between gap-gutter-md pt-1 border-t border-outline-variant/60 text-body-sm"
          >
            <div className="flex items-center gap-gutter-lg">
              <Link
                href="/home"
                className={`inline-flex items-center gap-1.5 py-0.5 font-label text-label-md transition-colors ${
                  isHome ? "text-primary font-semibold" : "text-on-surface-variant hover:text-primary"
                }`}
              >
                <Home className="w-3.5 h-3.5" strokeWidth={2} aria-hidden="true" />
                <span>Home</span>
              </Link>
              <Link
                href="/stores"
                className={`inline-flex items-center gap-1.5 py-0.5 font-label text-label-md transition-colors ${
                  isStores ? "text-primary font-semibold" : "text-on-surface-variant hover:text-primary"
                }`}
              >
                <StoreIcon className="w-3.5 h-3.5" strokeWidth={2} aria-hidden="true" />
                <span>Stores</span>
              </Link>
              <Link
                href="/catalogue"
                className={`inline-flex items-center gap-1.5 py-0.5 font-label text-label-md transition-colors ${
                  isCatalogue ? "text-primary font-semibold" : "text-on-surface-variant hover:text-primary"
                }`}
              >
                <LayoutGrid className="w-3.5 h-3.5" strokeWidth={2} aria-hidden="true" />
                <span>Categories</span>
              </Link>
              <Link
                href="/catalogue?offers=1"
                className="inline-flex items-center gap-1.5 py-0.5 font-label text-label-md text-on-surface-variant hover:text-primary transition-colors"
              >
                <Tag className="w-3.5 h-3.5" strokeWidth={2} aria-hidden="true" />
                <span>Offers</span>
              </Link>
              <Link
                href="/lists"
                className={`inline-flex items-center gap-1.5 py-0.5 font-label text-label-md transition-colors ${
                  pathname.startsWith("/lists")
                    ? "text-primary font-semibold"
                    : "text-on-surface-variant hover:text-primary"
                }`}
              >
                <ListChecks className="w-3.5 h-3.5" strokeWidth={2} aria-hidden="true" />
                <span>Shopping Lists</span>
              </Link>
              <Link
                href="/orders"
                className={`inline-flex items-center gap-1.5 py-0.5 font-label text-label-md transition-colors ${
                  isOrders ? "text-primary font-semibold" : "text-on-surface-variant hover:text-primary"
                }`}
              >
                <ReceiptText className="w-3.5 h-3.5" strokeWidth={2} aria-hidden="true" />
                <span>Orders</span>
              </Link>
            </div>

            <Link
              href="/cart#compare"
              className="inline-flex items-center gap-1.5 font-label text-label-sm text-primary hover:underline"
            >
              <Scale className="w-3.5 h-3.5" strokeWidth={2} aria-hidden="true" />
              <span>Compare basket across stores</span>
            </Link>
          </nav>

          {/* Mobile Search Bar Row */}
          {showSearchBar && (
            <form
              onSubmit={handleSearchSubmit}
              className="flex md:hidden items-center gap-2"
            >
              <label className="relative flex-1 flex items-center">
                <span className="sr-only">Search groceries</span>
                <Search
                  className="w-4 h-4 text-on-surface-variant absolute left-3 pointer-events-none"
                  strokeWidth={1.9}
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={currentSearch}
                  onChange={(e) => handleSearchInput(e.target.value)}
                  placeholder={searchPlaceholder}
                  className="w-full rounded-full border border-outline-variant bg-surface-container-low pl-9 pr-3 py-1.5 text-body-md text-on-surface placeholder:text-on-surface-variant focus:border-primary focus:bg-surface focus:outline-none"
                />
              </label>

              {showVoiceButton && (
                <button
                  type="button"
                  onClick={() => setVoiceModalOpen(true)}
                  aria-label="Speak your grocery list"
                  className="inline-flex items-center justify-center w-9 h-9 rounded-full border border-primary bg-secondary-container text-primary shrink-0"
                >
                  <Mic className="w-4 h-4" strokeWidth={1.9} aria-hidden="true" />
                </button>
              )}
            </form>
          )}
        </div>
      </header>

      {children}

      <CustomerFooter />

      {/* Floating Bazaar Buddy AI Assistant (Positioned dynamically above bottom nav) */}
      {!isAssistant && !hideBottomNav && (
        <FloatingAssistantButton role="customer" desktopBreakpoint="md" />
      )}

      {/* Mobile Floating Glass Bottom Navigation */}
      {!hideBottomNav && (
        <nav
          aria-label="Mobile bottom navigation"
          className="md:hidden fixed bottom-2 left-2.5 right-2.5 z-30 glass-strong rounded-2xl px-1.5 py-1.5 safe-area-pb floating-elevation"
        >
          <div className="grid grid-cols-5 w-full items-center text-center gap-0.5">
            <Link
              href="/home"
              className={`flex flex-col items-center justify-center gap-0.5 min-h-[46px] rounded-xl transition-colors ${
                isHome
                  ? "bg-primary/12 text-primary font-semibold"
                  : "text-on-surface-variant hover:text-primary"
              }`}
            >
              <Home className="w-[19px] h-[19px]" strokeWidth={isHome ? 2.2 : 1.85} aria-hidden="true" />
              <span className="font-label text-[11px] leading-tight">Home</span>
            </Link>
            <Link
              href="/stores"
              className={`flex flex-col items-center justify-center gap-0.5 min-h-[46px] rounded-xl transition-colors ${
                isStores
                  ? "bg-primary/12 text-primary font-semibold"
                  : "text-on-surface-variant hover:text-primary"
              }`}
            >
              <StoreIcon className="w-[19px] h-[19px]" strokeWidth={isStores ? 2.2 : 1.85} aria-hidden="true" />
              <span className="font-label text-[11px] leading-tight">Stores</span>
            </Link>
            <Link
              href="/catalogue"
              className={`flex flex-col items-center justify-center gap-0.5 min-h-[46px] rounded-xl transition-colors ${
                isCatalogue
                  ? "bg-primary/12 text-primary font-semibold"
                  : "text-on-surface-variant hover:text-primary"
              }`}
            >
              <LayoutGrid className="w-[19px] h-[19px]" strokeWidth={isCatalogue ? 2.2 : 1.85} aria-hidden="true" />
              <span className="font-label text-[11px] leading-tight">Browse</span>
            </Link>
            <Link
              href="/cart"
              className={`relative flex flex-col items-center justify-center gap-0.5 min-h-[46px] rounded-xl transition-colors ${
                isCart
                  ? "bg-primary/12 text-primary font-semibold"
                  : "text-on-surface-variant hover:text-primary"
              }`}
            >
              <span className="relative inline-flex">
                <ShoppingCart className="w-[19px] h-[19px]" strokeWidth={isCart ? 2.2 : 1.85} aria-hidden="true" />
                {cartTotals.itemCount > 0 && (
                  <span
                    aria-hidden="true"
                    className="absolute -top-1.5 -right-2.5 min-w-[16px] h-4 px-1 rounded-full bg-accent text-on-accent text-[10px] font-bold leading-4 tabular-nums"
                  >
                    {cartTotals.itemCount}
                  </span>
                )}
              </span>
              <span className="font-label text-[11px] leading-tight">Cart</span>
            </Link>
            <Link
              href="/account"
              className={`flex flex-col items-center justify-center gap-0.5 min-h-[46px] rounded-xl transition-colors ${
                isAccount
                  ? "bg-primary/12 text-primary font-semibold"
                  : "text-on-surface-variant hover:text-primary"
              }`}
            >
              <AccountAvatar
                size="xs"
                initials={customerInitials}
                showIconOnly={!customerInitials}
              />
              <span className="font-label text-label-sm">Account</span>
            </Link>
          </div>
        </nav>
      )}

      {/* Two-Column Slide-Out Marketplace Drawer (Inspired by Instacart navigation pattern) */}
      {menuOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Apna Bazaar navigation menu"
          className="fixed inset-0 z-50 flex"
        >
          <div
            className="fixed inset-0 bg-on-surface/40"
            onClick={() => setMenuOpen(false)}
          />
          <div className="relative z-10 h-full w-full max-w-xl bg-surface border-r border-outline-variant flex flex-col">
            {/* Drawer Header */}
            <div className="px-gutter-lg py-gutter-md border-b border-outline-variant flex items-center justify-between gap-gutter-sm">
              <div className="flex items-center gap-gutter-sm">
                <BrandLogo size="sm" />
                <span className="font-headline text-title-lg text-on-surface">
                  Apna Bazaar
                </span>
              </div>
              <button
                type="button"
                onClick={() => setMenuOpen(false)}
                aria-label="Close navigation menu"
                className="w-9 h-9 rounded-full border border-outline-variant flex items-center justify-center text-on-surface hover:bg-surface-container"
              >
                <X className="w-4 h-4" strokeWidth={2} aria-hidden="true" />
              </button>
            </div>

            {/* Two-Column Body on sm+, clean stacked groups on < sm */}
            <div className="flex-1 overflow-hidden flex flex-col sm:flex-row">
              {/* Left Primary Section Switcher */}
              <div className="sm:w-52 shrink-0 border-b sm:border-b-0 sm:border-r border-outline-variant p-gutter-sm flex sm:flex-col gap-1 overflow-x-auto bg-surface-container-low">
                {(
                  [
                    { id: "departments", label: "Departments" },
                    { id: "ways", label: "Ways to shop" },
                    { id: "help", label: "Help and account" },
                  ] as const
                ).map((sec) => {
                  const active = activeSection === sec.id;
                  return (
                    <button
                      key={sec.id}
                      type="button"
                      onClick={() => setActiveSection(sec.id)}
                      onMouseEnter={() => setActiveSection(sec.id)}
                      className={`flex items-center justify-between gap-2 px-gutter-md py-2.5 rounded text-left font-label text-label-md shrink-0 transition-colors ${
                        active
                          ? "bg-surface text-primary border border-primary/40 font-semibold"
                          : "text-on-surface hover:bg-surface"
                      }`}
                    >
                      <span>{sec.label}</span>
                      <ChevronRight
                        className="w-4 h-4 hidden sm:inline shrink-0"
                        strokeWidth={1.9}
                        aria-hidden="true"
                      />
                    </button>
                  );
                })}
              </div>

              {/* Right Contextual Items */}
              <div className="flex-1 overflow-y-auto p-gutter-md flex flex-col gap-1">
                <h2 className="px-gutter-sm pb-2 font-label text-label-sm uppercase tracking-wider text-on-surface-variant">
                  {DRAWER_DATA[activeSection].title}
                </h2>
                {DRAWER_DATA[activeSection].items.map((item) => (
                  <Link
                    key={item.label}
                    href={item.href}
                    onClick={() => setMenuOpen(false)}
                    className="flex items-center justify-between gap-gutter-sm px-gutter-sm py-2.5 rounded hover:bg-surface-container transition-colors"
                  >
                    <span className="flex items-center gap-gutter-sm font-body text-body-md text-on-surface">
                      {item.icon}
                      <span>{item.label}</span>
                    </span>
                    {item.badge && (
                      <span className="px-2 py-0.5 rounded-full bg-secondary-container text-on-secondary-container font-label text-[11px]">
                        {item.badge}
                      </span>
                    )}
                  </Link>
                ))}

                {activeSection === "help" && (
                  <>
                    <button
                      type="button"
                      onClick={toggleLanguage}
                      className="flex items-center justify-between gap-gutter-sm px-gutter-sm py-2.5 rounded hover:bg-surface-container transition-colors text-left"
                    >
                      <span className="flex items-center gap-gutter-sm font-body text-body-md text-on-surface">
                        <Languages className="w-4 h-4 text-primary" strokeWidth={1.85} />
                        <span>Language preferences</span>
                      </span>
                      <span className="px-2 py-0.5 rounded bg-surface-container border border-outline-variant font-label text-label-sm text-primary">
                        {langBadge}
                      </span>
                    </button>

                    {session.role === "customer" && (
                      <button
                        type="button"
                        onClick={() => {
                          setMenuOpen(false);
                          logout();
                          router.push("/");
                        }}
                        className="mt-2 flex items-center gap-gutter-sm px-gutter-sm py-2.5 rounded text-left font-label text-label-md text-error hover:bg-error-container transition-colors"
                      >
                        <LogOut className="w-4 h-4" strokeWidth={1.9} />
                        <span>Sign Out</span>
                      </button>
                    )}
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Location Selector Modal */}
      {locationModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="location-modal-title"
          onClick={() => setLocationModalOpen(false)}
          className="fixed inset-0 z-50 bg-on-surface/40 backdrop-blur-[2px] flex items-center justify-center p-page-margin"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md glass-strong rounded-2xl p-gutter-lg flex flex-col gap-gutter-md floating-elevation"
          >
            <div className="flex items-center justify-between gap-2">
              <h2
                id="location-modal-title"
                className="font-headline text-title-lg text-on-surface"
              >
                Choose your neighbourhood
              </h2>
              <button
                type="button"
                onClick={() => setLocationModalOpen(false)}
                aria-label="Close location selector"
                className="w-8 h-8 rounded-full border border-outline-variant flex items-center justify-center"
              >
                <X className="w-4 h-4" strokeWidth={2} aria-hidden="true" />
              </button>
            </div>

            <button
              type="button"
              onClick={handleUseCurrentGps}
              className="w-full min-h-[42px] inline-flex items-center justify-center gap-2 rounded bg-primary text-on-primary font-label text-label-md hover:opacity-90"
            >
              <LocateFixed className="w-4 h-4" strokeWidth={2} aria-hidden="true" />
              <span>Use my current GPS location</span>
            </button>

            <div className="flex flex-col gap-1.5">
              <span className="font-label text-label-sm text-on-surface-variant">
                Or pick an area in Bengaluru
              </span>
              {NEIGHBOURHOOD_AREAS.map((area) => {
                const selected =
                  customerProfile.location?.pinCode === area.pinCode;
                return (
                  <button
                    key={area.pinCode}
                    type="button"
                    onClick={() => {
                      setCustomerLocation({ ...area, source: "manual" });
                      setLocationModalOpen(false);
                    }}
                    className={`w-full px-gutter-md py-2.5 rounded border text-left flex items-center justify-between gap-2 font-body text-body-md ${
                      selected
                        ? "border-primary bg-secondary-container text-primary font-medium"
                        : "border-outline-variant bg-surface text-on-surface hover:border-primary"
                    }`}
                  >
                    <span>{area.label}</span>
                    <MapPin className="w-4 h-4 shrink-0" strokeWidth={1.85} />
                  </button>
                );
              })}
            </div>

            {geoStatus && (
              <p className="font-body text-body-sm text-on-surface-variant">
                {geoStatus}
              </p>
            )}
          </div>
        </div>
      )}

      <VoiceAssistantModal />
    </div>
  );
}
