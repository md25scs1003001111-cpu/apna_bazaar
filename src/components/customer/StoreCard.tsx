"use client";

import React from "react";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight,
  Clock,
  Heart,
  MapPin,
  ShoppingBag,
  Star,
  Store as StoreIcon,
  Tag,
  Truck,
} from "lucide-react";
import { useStore } from "@/context/StoreContext";
import { Store } from "@/types";

interface StoreCardProps {
  store: Store;
  variant?: "compact" | "full";
}

export function StoreCard({ store, variant = "full" }: StoreCardProps) {
  const { customerProfile, toggleFavouriteStore, selectedStore, selectCartStore } =
    useStore();
  const isFav = customerProfile.favouriteStoreIds.includes(store.id);
  const isSelected = selectedStore.id === store.id;
  const thumb = store.logoUrl || store.photos[0]?.dataUrl;

  return (
    <article
      className={`glass-card rounded-2xl p-3.5 flex flex-col gap-2.5 transition-all duration-state-change hover:border-primary/50 ${
        isSelected ? "ring-1 ring-primary/40 border-primary/50" : ""
      }`}
    >
      <div className="flex items-start justify-between gap-gutter-sm">
        <Link
          href={`/stores/${store.id}`}
          className="flex items-center gap-3 min-w-0"
        >
          <div
            className={`${
              variant === "compact" ? "w-12 h-12" : "w-14 h-14"
            } rounded-xl bg-surface-container border border-white/80 overflow-hidden flex items-center justify-center shrink-0`}
          >
            {thumb ? (
              <Image
                src={thumb}
                alt={store.name}
                width={112}
                height={112}
                className="w-full h-full object-cover"
              />
            ) : (
              <StoreIcon
                className="w-6 h-6 text-primary"
                strokeWidth={1.8}
                aria-hidden="true"
              />
            )}
          </div>

          <div className="min-w-0 flex flex-col gap-0.5">
            <div className="flex items-center gap-1.5">
              <h3 className="font-headline text-title-md font-semibold text-on-surface truncate hover:text-primary">
                {store.name}
              </h3>
              {isSelected && (
                <span className="px-1.5 py-0.5 rounded-full bg-success-container text-on-success-container font-label text-[10px] font-semibold shrink-0">
                  Active
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 font-body text-[12px] text-on-surface-variant tabular-nums">
              <span className="inline-flex items-center gap-1">
                <MapPin className="w-3 h-3 text-primary" strokeWidth={2} aria-hidden="true" />
                {store.distanceKm} km
              </span>
              {store.rating && (
                <span className="inline-flex items-center gap-0.5">
                  <Star
                    className="w-3 h-3 fill-accent text-accent"
                    strokeWidth={1.8}
                    aria-hidden="true"
                  />
                  {store.rating}
                  {store.reviewCount ? ` (${store.reviewCount})` : ""}
                </span>
              )}
            </div>
          </div>
        </Link>

        <button
          type="button"
          onClick={() => toggleFavouriteStore(store.id)}
          aria-label={
            isFav
              ? `Remove ${store.name} from favourite stores`
              : `Save ${store.name} as favourite`
          }
          className="w-9 h-9 rounded-full bg-surface/80 border border-outline-variant/60 flex items-center justify-center text-on-surface-variant hover:text-primary hover:border-primary shrink-0 transition-colors"
        >
          <Heart
            className={`w-4 h-4 ${isFav ? "fill-primary text-primary" : ""}`}
            strokeWidth={1.9}
            aria-hidden="true"
          />
        </button>
      </div>

      {variant === "full" && (
        <p className="font-body text-body-sm text-on-surface-variant line-clamp-2">
          {store.description}
        </p>
      )}

      {/* Operational & fulfillment metadata */}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px]">
        <span
          className={`inline-flex items-center gap-1 font-label font-semibold ${
            store.isOpen ? "text-success" : "text-error"
          }`}
        >
          <span
            className={`w-2 h-2 rounded-full ${
              store.isOpen ? "bg-success" : "bg-error"
            }`}
            aria-hidden="true"
          />
          {store.isOpen ? "Open now" : "Closed"}
        </span>

        {store.pickupAvailable && (
          <span className="inline-flex items-center gap-1 font-body text-on-surface-variant tabular-nums">
            <ShoppingBag className="w-3.5 h-3.5 text-primary" strokeWidth={1.85} aria-hidden="true" />
            Pickup · {store.defaultPrepTime}
          </span>
        )}

        {store.services.homeDelivery ? (
          <span className="inline-flex items-center gap-1 font-body text-on-surface-variant tabular-nums">
            <Truck className="w-3.5 h-3.5 text-primary" strokeWidth={1.85} aria-hidden="true" />
            Delivery {store.estimatedDeliveryLabel ? `· ${store.estimatedDeliveryLabel}` : ""}
          </span>
        ) : (
          <span className="inline-flex items-center gap-1 font-body text-muted">
            <Clock className="w-3.5 h-3.5" strokeWidth={1.85} aria-hidden="true" />
            Pickup only
          </span>
        )}
      </div>

      {/* Offer + Min Order */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-[12px]">
        {store.offerTag ? (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-accent-container text-on-accent-container font-label font-medium">
            <Tag className="w-3 h-3" strokeWidth={2} aria-hidden="true" />
            {store.offerTag}
          </span>
        ) : (
          <span className="text-on-surface-variant truncate">
            {store.offeredCategories.slice(0, 2).join(" · ")}
          </span>
        )}

        {store.minOrderAmount > 0 && (
          <span className="text-on-surface-variant tabular-nums">
            Min ₹{store.minOrderAmount}
          </span>
        )}
      </div>

      {/* Footer Actions */}
      <div className="pt-2 border-t border-outline-variant/60 mt-auto flex items-center justify-between gap-2">
        {variant === "full" ? (
          <button
            type="button"
            onClick={() => selectCartStore(store.id)}
            className="min-h-[36px] font-label text-label-sm font-semibold text-primary hover:underline"
          >
            {isSelected ? "Active basket store" : "Set for basket"}
          </button>
        ) : (
          <span className="font-body text-[11px] text-muted">
            {store.isMockSeed ? "Sample directory" : "Verified"}
          </span>
        )}

        <Link
          href={`/stores/${store.id}`}
          className="inline-flex items-center gap-1 min-h-[36px] px-3.5 py-1.5 rounded-full bg-primary text-on-primary font-label text-label-sm font-semibold hover:opacity-90 transition-opacity"
        >
          <span>View Store</span>
          <ArrowRight className="w-3.5 h-3.5" strokeWidth={2} aria-hidden="true" />
        </Link>
      </div>
    </article>
  );
}
