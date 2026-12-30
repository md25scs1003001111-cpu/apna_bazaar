"use client";

import React, { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { Heart, ShoppingBag } from "lucide-react";
import { useStore } from "@/context/StoreContext";
import { ResolvedStoreProduct } from "@/types";
import { QuantityStepper } from "@/components/ui/QuantityStepper";

interface ProductCardProps {
  product: ResolvedStoreProduct;
  showSaveToggle?: boolean;
}

export function ProductCard({
  product,
  showSaveToggle = false,
}: ProductCardProps) {
  const {
    getCartQuantity,
    addToCart,
    setCartQuantity,
    customerProfile,
    toggleSavedProduct,
  } = useStore();
  const [notified, setNotified] = useState(false);

  const qty = getCartQuantity(product.id);
  const outOfStock = !product.isAvailable || product.stockQty <= 0;
  const isSaved = customerProfile.savedProductIds.includes(product.id);
  const hasDiscount = product.mrp && product.mrp > product.price;
  const savings = hasDiscount ? (product.mrp ?? 0) - product.price : 0;

  return (
    <article
      className={`h-full glass-card rounded-2xl p-2.5 sm:p-3 flex flex-col gap-2.5 transition-all duration-state-change hover:border-primary/40 ${
        outOfStock ? "opacity-75" : ""
      }`}
    >
      <div className="relative">
        <Link
          href={`/products/${product.slug}`}
          className="aspect-square w-full rounded-xl bg-surface-container overflow-hidden flex items-center justify-center"
        >
          {product.image ? (
            <Image
              src={product.image}
              alt={`${product.name} ${product.packSize}`}
              width={400}
              height={400}
              className="w-full h-full object-cover transition-transform duration-surface-enter hover:scale-[1.03]"
            />
          ) : (
            <ShoppingBag
              className="w-10 h-10 text-primary/70"
              strokeWidth={1.6}
              aria-hidden="true"
            />
          )}
        </Link>

        {/* Top-left floating Stitch savings/fresh pill */}
        <div className="absolute top-2 left-2 pointer-events-none">
          {outOfStock ? (
            <span className="inline-flex px-2 py-0.5 rounded-full bg-error-container text-on-error-container font-label text-[11px] font-semibold shadow-sm">
              Out of stock
            </span>
          ) : product.isFreshArrival ? (
            <span className="inline-flex px-2 py-0.5 rounded-full bg-success-container text-on-success-container font-label text-[11px] font-semibold shadow-sm">
              Fresh today
            </span>
          ) : savings > 0 ? (
            <span className="inline-flex px-2 py-0.5 rounded-full bg-accent text-on-accent font-label text-[11px] font-semibold shadow-sm">
              Save ₹{savings}
            </span>
          ) : null}
        </div>

        {showSaveToggle && (
          <button
            type="button"
            onClick={() => toggleSavedProduct(product.id)}
            aria-label={isSaved ? `Remove ${product.name} from saved` : `Save ${product.name}`}
            className="absolute top-1.5 right-1.5 w-9 h-9 rounded-full glass-strong flex items-center justify-center text-on-surface-variant hover:text-primary transition-colors duration-state-change"
          >
            <Heart
              className={`w-4 h-4 ${isSaved ? "fill-primary text-primary" : ""}`}
              strokeWidth={1.9}
              aria-hidden="true"
            />
          </button>
        )}
      </div>

      <header className="flex flex-col gap-0.5 px-0.5">
        <span className="font-label text-[11px] font-medium text-primary truncate">
          {product.storeName}
        </span>

        <h3 className="font-body text-label-lg sm:text-title-md text-on-surface font-semibold leading-snug line-clamp-2">
          <Link
            href={`/products/${product.slug}`}
            className="hover:text-primary transition-colors duration-state-change"
          >
            {product.name}
          </Link>
        </h3>

        <p className="font-body text-[12px] text-on-surface-variant truncate">
          {product.brand !== "Local Mandi" ? `${product.brand} · ${product.packSize}` : product.packSize}
        </p>
      </header>

      <footer className="flex items-center justify-between gap-2 pt-1 px-0.5 mt-auto">
        <div className="flex flex-col leading-tight">
          <span className="font-body text-title-md text-on-surface font-bold tabular-nums">
            ₹{product.price}
          </span>
          {hasDiscount && (
            <span className="font-body text-[11px] text-muted line-through tabular-nums">
              ₹{product.mrp}
            </span>
          )}
        </div>

        {outOfStock ? (
          <button
            type="button"
            onClick={() => setNotified(true)}
            disabled={notified}
            className="min-h-[36px] px-3 rounded-full border border-outline-variant bg-surface-container text-on-surface-variant font-label text-label-sm hover:border-primary disabled:opacity-80"
          >
            {notified ? "Notified" : "Notify"}
          </button>
        ) : (
          <QuantityStepper
            quantity={qty}
            maxQuantity={Math.max(1, Math.floor(product.stockQty))}
            addLabel="+ Add"
            compact
            onAdd={() => addToCart(product.id, 1)}
            onIncrement={() => setCartQuantity(product.id, qty + 1)}
            onDecrement={() => setCartQuantity(product.id, qty - 1)}
          />
        )}
      </footer>
    </article>
  );
}
