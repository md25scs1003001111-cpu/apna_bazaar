"use client";

import React, { useMemo, useState } from "react";
import { LocateFixed, MapPin, Store as StoreIcon } from "lucide-react";
import { CustomerShell } from "@/components/customer/CustomerShell";
import { StoreCard } from "@/components/customer/StoreCard";
import { EmptyState } from "@/components/ui/EmptyState";
import { StoreCardSkeleton } from "@/components/ui/SkeletonLoaders";
import { useStore } from "@/context/StoreContext";

type StoreQuickFilter =
  | "all"
  | "nearest"
  | "highest-rated"
  | "lowest-prices"
  | "pickup"
  | "delivery"
  | "open"
  | "offers";

const AREA_OPTIONS = [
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
];

export default function NearbyStoresPage() {
  const {
    isHydrated,
    approvedStores,
    storeProducts,
    customerProfile,
    setCustomerLocation,
  } = useStore();

  const [quickFilter, setQuickFilter] = useState<StoreQuickFilter>("all");
  const [searchTerm, setSearchTerm] = useState("");
  const [geoStatus, setGeoStatus] = useState("");

  const storePriceIndex = useMemo(() => {
    const map = new Map<string, number>();
    for (const s of approvedStores) {
      const items = storeProducts.filter(
        (sp) => sp.storeId === s.id && sp.isAvailable && !sp.isArchived
      );
      const avg =
        items.length > 0
          ? items.reduce((sum, i) => sum + i.sellingPrice, 0) / items.length
          : 9999;
      map.set(s.id, avg);
    }
    return map;
  }, [approvedStores, storeProducts]);

  const visibleStores = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    const filtered = approvedStores.filter((s) => {
      if (q) {
        const hay = `${s.name} ${s.description} ${s.offeredCategories.join(" ")}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (quickFilter === "open" && !s.isOpen) return false;
      if (quickFilter === "delivery" && !s.services.homeDelivery) return false;
      if (quickFilter === "pickup" && !s.pickupAvailable) return false;
      if (quickFilter === "offers" && !s.offerTag) return false;
      return true;
    });

    return [...filtered].sort((a, b) => {
      if (quickFilter === "lowest-prices") {
        return (
          (storePriceIndex.get(a.id) ?? 9999) -
          (storePriceIndex.get(b.id) ?? 9999)
        );
      }
      if (quickFilter === "highest-rated") {
        return (b.rating ?? 0) - (a.rating ?? 0);
      }
      return a.distanceKm - b.distanceKm;
    });
  }, [approvedStores, quickFilter, searchTerm, storePriceIndex]);

  const handleUseGps = () => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setGeoStatus(
        "Geolocation unavailable. Select a neighbourhood manually from the dropdown."
      );
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCustomerLocation({
          label: `Current GPS (${pos.coords.latitude.toFixed(3)}, ${pos.coords.longitude.toFixed(3)})`,
          area: "Indiranagar",
          city: "Bengaluru",
          pinCode: "560038",
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          source: "gps",
        });
        setGeoStatus(
          "Updated nearby stores using your current browser location."
        );
      },
      () => {
        setGeoStatus(
          "Location permission declined. Showing stores using manual area selection."
        );
      },
      { timeout: 6000 }
    );
  };

  const filterOptions: { id: StoreQuickFilter; label: string }[] = [
    { id: "all", label: "All stores" },
    { id: "nearest", label: "Nearest" },
    { id: "highest-rated", label: "Highest rated" },
    { id: "lowest-prices", label: "Lowest prices" },
    { id: "pickup", label: "Pickup available" },
    { id: "delivery", label: "Delivery available" },
    { id: "open", label: "Open now" },
    { id: "offers", label: "Special offers" },
  ];

  const areaHeading =
    customerProfile.location?.area ?? customerProfile.neighbourhood;

  return (
    <CustomerShell
      searchQuery={searchTerm}
      onSearchChange={setSearchTerm}
      searchPlaceholder="Filter nearby kiranas by name or department..."
    >
      <main className="flex-1 max-w-7xl w-full mx-auto px-page-margin md:px-gutter-xl py-gutter-lg flex flex-col gap-gutter-lg">
        {/* Heading + Location Controls */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-gutter-md">
          <div>
            <h1 className="font-headline text-display-lg-mobile md:text-headline-lg text-on-surface flex flex-wrap items-center gap-2">
              <span>All stores in</span>
              <span className="text-primary underline decoration-primary/30 underline-offset-4 inline-flex items-center gap-1">
                <MapPin className="w-5 h-5" strokeWidth={2} aria-hidden="true" />
                {areaHeading}
              </span>
            </h1>
            <p className="font-body text-body-sm text-on-surface-variant mt-1">
              Verified &amp; approved neighbourhood shops · Ratings, reviews &amp; offers marked as Sample Data in this frontend prototype.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-gutter-sm">
            <select
              aria-label="Select neighbourhood location manually"
              value={
                AREA_OPTIONS.find(
                  (a) => a.pinCode === customerProfile.location?.pinCode
                )?.pinCode ?? "560038"
              }
              onChange={(e) => {
                const chosen = AREA_OPTIONS.find(
                  (a) => a.pinCode === e.target.value
                );
                if (chosen) {
                  setCustomerLocation({
                    ...chosen,
                    source: "manual",
                  });
                }
              }}
              className="rounded border border-outline-variant bg-surface px-gutter-md py-gutter-xs font-label text-label-md text-on-surface"
            >
              {AREA_OPTIONS.map((opt) => (
                <option key={opt.pinCode} value={opt.pinCode}>
                  {opt.label}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={handleUseGps}
              className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded border border-primary bg-secondary-container text-on-secondary-container font-label text-label-md hover:bg-primary hover:text-on-primary transition-colors"
            >
              <LocateFixed className="w-4 h-4" strokeWidth={1.9} aria-hidden="true" />
              <span>Use location</span>
            </button>
          </div>
        </div>

        {geoStatus && (
          <div
            role="status"
            className="rounded bg-surface-container border border-outline-variant px-gutter-md py-gutter-sm font-body text-body-sm text-on-surface"
          >
            {geoStatus}
          </div>
        )}

        {/* Instacart-inspired Horizontal Filter Bar */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {filterOptions.map((opt) => {
            const active = quickFilter === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => setQuickFilter(opt.id)}
                className={`px-gutter-md py-1.5 rounded-full font-label text-label-md shrink-0 border transition-colors ${
                  active
                    ? "bg-on-surface text-surface border-on-surface"
                    : "bg-surface text-on-surface border-outline-variant hover:border-primary"
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>

        {/* Store Cards */}
        {!isHydrated ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-gutter-md">
            {[0, 1, 2, 3].map((i) => (
              <StoreCardSkeleton key={i} />
            ))}
          </div>
        ) : visibleStores.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-gutter-md">
            {visibleStores.map((store) => (
              <StoreCard key={store.id} store={store} variant="full" />
            ))}
          </div>
        ) : (
          <EmptyState
            icon={<StoreIcon className="w-7 h-7" strokeWidth={1.75} />}
            title="No stores match these filters"
            description="Adjust filters or search terms to view nearby approved shops."
            actionLabel="Show all stores"
            onAction={() => {
              setQuickFilter("all");
              setSearchTerm("");
            }}
          />
        )}
      </main>
    </CustomerShell>
  );
}
