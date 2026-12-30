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
      className={`h-full rounded-md bg-surface border border-outline-variant p-gutter-md flex flex-col gap-gutter-sm ${
        outOfStock ? "opacity-75" : ""
      }`}
    >
      <div className="relative">
        <Link
          href={`/products/${product.slug}`}
          className="aspect-square w-full rounded bg-surface-container overflow-hidden block flex items-center justify-center"
        >
          {product.image ? (
            <Image
              src={product.image}
              alt={`${product.name} ${product.packSize}`}
              width={400}
              height={400}
              className="w-full h-full object-cover"
            />
          ) : (
            <ShoppingBag
              className="w-10 h-10 text-primary"
              strokeWidth={1.6}
              aria-hidden="true"
            />
          )}
        </Link>

        {showSaveToggle && (
          <button
            type="button"
            onClick={() => toggleSavedProduct(product.id)}
            aria-label={isSaved ? `Remove ${product.name} from saved` : `Save ${product.name}`}
            className="absolute top-2 right-2 w-8 h-8 rounded-full bg-surface border border-outline-variant flex items-center justify-center text-on-surface-variant hover:text-primary transition-colors duration-state-change"
          >
            <Heart
              className={`w-4 h-4 ${isSaved ? "fill-primary text-primary" : ""}`}
              strokeWidth={1.9}
              aria-hidden="true"
            />
          </button>
        )}
      </div>

      <header className="flex flex-col gap-gutter-xs">
        {outOfStock ? (
          <span className="inline-flex self-start px-gutter-sm py-0.5 rounded-full bg-error-container text-on-error-container font-label text-label-sm">
            Out of stock
          </span>
        ) : product.isFreshArrival ? (
          <span className="inline-flex self-start px-gutter-sm py-0.5 rounded-full bg-secondary-container text-on-secondary-container font-label text-label-sm">
            Fresh today
          </span>
        ) : savings > 0 ? (
          <span className="inline-flex self-start px-gutter-sm py-0.5 rounded-full bg-accent-container text-on-accent-container font-label text-label-sm">
            Save ₹{savings}
          </span>
        ) : (
          <span className="font-label text-label-sm text-on-surface-variant">
            {product.brand}
          </span>
        )}

        <h3 className="font-body text-title-md text-on-surface leading-snug">
          <Link
            href={`/products/${product.slug}`}
            className="hover:text-primary transition-colors duration-state-change"
          >
            {product.name}
          </Link>
        </h3>

        <p className="font-body text-body-sm text-on-surface-variant">
          {product.brand !== "Local Mandi" && (product.isFreshArrival || savings > 0)
            ? `${product.brand} · ${product.packSize}`
            : product.packSize}
        </p>
      </header>

      <footer className="flex items-center justify-between gap-gutter-sm pt-gutter-xs mt-auto">
        <div className="flex flex-col">
          <span className="font-body text-title-md text-on-surface font-semibold tabular-nums">
            ₹{product.price}
          </span>
          {hasDiscount && (
            <span className="font-body text-body-sm text-on-surface-variant line-through tabular-nums">
              ₹{product.mrp}
            </span>
          )}
        </div>

        {outOfStock ? (
          <button
            type="button"
            onClick={() => setNotified(true)}
            disabled={notified}
            className="px-gutter-md py-gutter-xs rounded border border-outline-variant bg-surface-container text-on-surface-variant font-label text-label-md hover:border-primary disabled:opacity-80"
          >
            {notified ? "Notified" : "Notify"}
          </button>
        ) : (
          <QuantityStepper
            quantity={qty}
            maxQuantity={Math.max(1, Math.floor(product.stockQty))}
            onAdd={() => addToCart(product.id, 1)}
            onIncrement={() => setCartQuantity(product.id, qty + 1)}
            onDecrement={() => setCartQuantity(product.id, qty - 1)}
          />
        )}
      </footer>
    </article>
  );
}
