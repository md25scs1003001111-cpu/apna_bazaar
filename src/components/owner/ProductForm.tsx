"use client";

import React, { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { CheckCircle2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { OwnerShell } from "@/components/owner/OwnerShell";
import { useStore } from "@/context/StoreContext";
import { CategorySlug, ResolvedStoreProduct, UnitType } from "@/types";

const PRODUCT_IMAGE_PRESETS = [
  { label: "Unpolished Toor Dal", path: "/images/toor-dal.png" },
  { label: "Classic Basmati Rice", path: "/images/basmati-rice.png" },
  { label: "Shudh Chakki Atta", path: "/images/atta-chakki.png" },
  { label: "Turmeric Powder (Haldi)", path: "/images/turmeric-haldi.png" },
  { label: "Mustard Oil Bottle", path: "/images/mustard-oil.png" },
  { label: "Amul Pure Cow Ghee", path: "/images/cow-ghee.png" },
  { label: "Desi Red Tomatoes", path: "/images/desi-tomatoes.png" },
  { label: "Nashik Red Onions", path: "/images/nashik-onions.png" },
  { label: "Tata Tea Gold", path: "/images/tata-tea-gold.png" },
];

const CATEGORY_OPTIONS: { slug: Exclude<CategorySlug, "all">; label: string }[] = [
  { slug: "rice-pulses", label: "Rice & Pulses" },
  { slug: "atta-grains", label: "Atta & Grains" },
  { slug: "spices-masalas", label: "Spices & Masalas" },
  { slug: "oils-ghee", label: "Oils & Ghee" },
  { slug: "dairy-bakery", label: "Dairy & Bakery" },
  { slug: "fresh-sabzi", label: "Fresh Sabzi" },
  { slug: "tea-snacks", label: "Tea & Snacks" },
];

const UNIT_OPTIONS: UnitType[] = [
  "kg",
  "gram",
  "litre",
  "ml",
  "packet",
  "piece",
];

interface ProductFormProps {
  mode: "create" | "edit";
  existingProduct?: ResolvedStoreProduct;
}

export function ProductForm({ mode, existingProduct }: ProductFormProps) {
  const router = useRouter();
  const { addProduct, updateProduct } = useStore();

  const [name, setName] = useState(existingProduct?.name ?? "");
  const [brand, setBrand] = useState(existingProduct?.brand ?? "Apna Staple");
  const [category, setCategory] = useState<Exclude<CategorySlug, "all">>(
    existingProduct?.category ?? "rice-pulses"
  );
  const [description, setDescription] = useState(
    existingProduct?.description ?? ""
  );
  const [sellingPrice, setSellingPrice] = useState(
    existingProduct ? String(existingProduct.price) : ""
  );
  const [purchaseCost, setPurchaseCost] = useState(
    existingProduct ? String(existingProduct.purchaseCost) : ""
  );
  const [stockQty, setStockQty] = useState(
    existingProduct ? String(existingProduct.stockQty) : "10"
  );
  const [unit, setUnit] = useState<UnitType>(existingProduct?.unit ?? "kg");
  const [packSize, setPackSize] = useState(
    existingProduct?.packSize ?? "1 kg pack"
  );
  const [imagePath, setImagePath] = useState(
    existingProduct?.image ?? "/images/toor-dal.png"
  );
  const [isAvailable, setIsAvailable] = useState(
    existingProduct?.isAvailable ?? true
  );

  const [priceError, setPriceError] = useState("");
  const [nameError, setNameError] = useState("");
  const [savedBanner, setSavedBanner] = useState(false);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const numericPrice = Number(sellingPrice);
    const numericCost = Number(purchaseCost) || Math.round(numericPrice * 0.85);
    const numericStock = Math.max(0, Number(stockQty) || 0);

    let hasErr = false;
    if (name.trim().length < 2) {
      setNameError("Product name is required.");
      hasErr = true;
    } else {
      setNameError("");
    }

    if (!Number.isFinite(numericPrice) || numericPrice <= 0) {
      setPriceError("Selling price must be greater than ₹0.");
      hasErr = true;
    } else {
      setPriceError("");
    }

    if (hasErr) return;

    const categoryLabel =
      CATEGORY_OPTIONS.find((c) => c.slug === category)?.label ?? "Rice & Pulses";

    if (mode === "edit" && existingProduct) {
      updateProduct(existingProduct.id, {
        name: name.trim(),
        brand: brand.trim() || "Sharma Kirana",
        category,
        categoryLabel,
        description: description.trim(),
        price: numericPrice,
        purchaseCost: numericCost,
        stockQty: numericStock,
        unit,
        packSize: packSize.trim() || `1 ${unit}`,
        image: imagePath,
        isAvailable,
      });
      setSavedBanner(true);
    } else {
      const created = addProduct({
        name: name.trim(),
        brand: brand.trim() || "Sharma Kirana",
        category,
        categoryLabel,
        description:
          description.trim() ||
          "Fresh neighbourhood kirana essential packed by store.",
        price: numericPrice,
        purchaseCost: numericCost,
        stockQty: numericStock,
        minStockThreshold: 5,
        unit,
        packSize: packSize.trim() || `1 ${unit}`,
        image: imagePath,
        isAvailable,
      });
      setSavedBanner(true);
      if (created) {
        setTimeout(() => {
          router.push(`/owner/products/${created.id}/edit`);
        }, 600);
      }
    }
  };

  return (
    <OwnerShell
      title={mode === "edit" ? "Edit Product" : "Add New Product"}
      subtitle="Update pricing, unit pack size, and store availability"
      backHref="/owner/products"
      backLabel="Back to products"
      headerActions={
        <button
          type="button"
          onClick={() =>
            setPriceError((prev) =>
              prev ? "" : "Selling price must be greater than ₹0."
            )
          }
          className="px-gutter-md py-gutter-xs rounded border border-outline-variant bg-surface-container text-on-surface font-label text-label-sm hover:border-primary"
        >
          Preview validation error
        </button>
      }
    >
      <main className="flex-1 p-page-margin lg:p-gutter-xl max-w-4xl w-full mx-auto flex flex-col gap-gutter-lg">
        {savedBanner && (
          <div
            role="status"
            className="rounded-md bg-success-container border border-outline-variant p-gutter-md flex items-center justify-between gap-gutter-sm"
          >
            <div className="flex items-center gap-gutter-sm text-on-success-container">
              <CheckCircle2 className="w-5 h-5" strokeWidth={1.9} aria-hidden="true" />
              <span className="font-label text-label-md">
                Product saved and updated on customer storefront.
              </span>
            </div>
            <Link
              href="/owner/products"
              className="font-label text-label-sm text-on-success-container underline"
            >
              Back to products
            </Link>
          </div>
        )}

        <form
          className="grid grid-cols-1 md:grid-cols-12 gap-gutter-xl items-start"
          onSubmit={handleSave}
          noValidate
        >
          {/* Image Selector & Preview */}
          <section className="md:col-span-4 rounded-md bg-surface border border-outline-variant p-gutter-lg flex flex-col gap-gutter-md">
            <h2 className="font-headline text-title-md text-on-surface">
              Product photo
            </h2>
            <div className="aspect-square w-full rounded bg-surface-container overflow-hidden border border-outline-variant">
              <Image
                src={imagePath}
                alt={`${name || "Product"} preview`}
                width={400}
                height={400}
                className="w-full h-full object-cover"
              />
            </div>

            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-sm text-on-surface-variant">
                Choose store asset photo
              </span>
              <select
                value={imagePath}
                onChange={(e) => setImagePath(e.target.value)}
                className="w-full rounded border border-outline-variant bg-surface px-gutter-sm py-gutter-xs text-body-sm text-on-surface focus:border-primary focus:outline-none"
              >
                {PRODUCT_IMAGE_PRESETS.map((preset) => (
                  <option key={preset.path} value={preset.path}>
                    {preset.label}
                  </option>
                ))}
              </select>
            </label>

            <p className="font-body text-body-sm text-on-surface-variant">
              Square 1:1 photo recommended for clean catalogue grids.
            </p>
          </section>

          {/* Product Form Fields */}
          <section className="md:col-span-8 rounded-md bg-surface border border-outline-variant p-gutter-lg flex flex-col gap-gutter-md">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-on-surface">
                  Product name
                </span>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Tata Sampann Unpolished Toor Dal"
                  className={`w-full rounded border bg-surface px-gutter-md py-gutter-sm text-body-md text-on-surface focus:outline-none focus:ring-1 ${
                    nameError
                      ? "border-error focus:border-error focus:ring-error"
                      : "border-outline-variant focus:border-primary focus:ring-primary"
                  }`}
                />
                {nameError && (
                  <span role="alert" className="font-body text-body-sm text-error">
                    {nameError}
                  </span>
                )}
              </label>

              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-on-surface">
                  Brand
                </span>
                <input
                  type="text"
                  value={brand}
                  onChange={(e) => setBrand(e.target.value)}
                  className="w-full rounded border border-outline-variant bg-surface px-gutter-md py-gutter-sm text-body-md text-on-surface focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                />
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-on-surface">
                  Category
                </span>
                <select
                  value={category}
                  onChange={(e) =>
                    setCategory(e.target.value as Exclude<CategorySlug, "all">)
                  }
                  className="w-full rounded border border-outline-variant bg-surface px-gutter-md py-gutter-sm text-body-md text-on-surface focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                >
                  {CATEGORY_OPTIONS.map((opt) => (
                    <option key={opt.slug} value={opt.slug}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </label>

              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-on-surface">
                  Pack size label
                </span>
                <input
                  type="text"
                  value={packSize}
                  onChange={(e) => setPackSize(e.target.value)}
                  placeholder="e.g. 1 kg pack"
                  className="w-full rounded border border-outline-variant bg-surface px-gutter-md py-gutter-sm text-body-md text-on-surface focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                />
              </label>
            </div>

            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-on-surface">
                Description
              </span>
              <textarea
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Naturally unpolished arhar dal retaining protein and authentic taste."
                className="w-full rounded border border-outline-variant bg-surface px-gutter-md py-gutter-sm text-body-md text-on-surface focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
              />
            </label>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-on-surface">
                  Selling price (₹)
                </span>
                <input
                  type="number"
                  value={sellingPrice}
                  onChange={(e) => setSellingPrice(e.target.value)}
                  aria-invalid={Boolean(priceError)}
                  className={`w-full rounded border bg-surface px-gutter-md py-gutter-sm text-body-md text-on-surface tabular-nums focus:outline-none focus:ring-1 ${
                    priceError
                      ? "border-error focus:border-error focus:ring-error"
                      : "border-outline-variant focus:border-primary focus:ring-primary"
                  }`}
                />
                {priceError && (
                  <span role="alert" className="font-body text-body-sm text-error">
                    {priceError}
                  </span>
                )}
              </label>

              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-on-surface">
                  Purchase cost (₹, owner-only)
                </span>
                <input
                  type="number"
                  value={purchaseCost}
                  onChange={(e) => setPurchaseCost(e.target.value)}
                  className="w-full rounded border border-outline-variant bg-surface px-gutter-md py-gutter-sm text-body-md text-on-surface tabular-nums focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                />
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-on-surface">
                  Stock quantity
                </span>
                <input
                  type="number"
                  step="0.5"
                  value={stockQty}
                  onChange={(e) => setStockQty(e.target.value)}
                  className="w-full rounded border border-outline-variant bg-surface px-gutter-md py-gutter-sm text-body-md text-on-surface tabular-nums focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                />
              </label>

              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-on-surface">
                  Unit
                </span>
                <select
                  value={unit}
                  onChange={(e) => setUnit(e.target.value as UnitType)}
                  className="w-full rounded border border-outline-variant bg-surface px-gutter-md py-gutter-sm text-body-md text-on-surface focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                >
                  {UNIT_OPTIONS.map((u) => (
                    <option key={u} value={u}>
                      {u}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <label className="flex items-center justify-between gap-gutter-md p-gutter-md rounded bg-surface-container-low border border-outline-variant cursor-pointer">
              <div>
                <span className="font-label text-label-lg text-on-surface block">
                  Available on customer storefront
                </span>
                <span className="font-body text-body-sm text-on-surface-variant">
                  Turn off to temporarily hide from online pickup orders
                </span>
              </div>
              <input
                type="checkbox"
                checked={isAvailable}
                onChange={(e) => setIsAvailable(e.target.checked)}
                className="w-5 h-5 rounded border-outline-variant text-primary focus:ring-primary"
              />
            </label>

            <div className="flex items-center justify-end gap-gutter-sm pt-gutter-sm border-t border-outline-variant">
              <Link
                href="/owner/products"
                className="px-gutter-lg py-gutter-sm rounded border border-outline-variant bg-surface text-on-surface font-label text-label-md hover:bg-surface-container"
              >
                Cancel
              </Link>
              <button
                type="submit"
                className="px-gutter-xl py-gutter-sm rounded bg-primary text-on-primary font-label text-label-lg hover:opacity-90"
              >
                Save product
              </button>
            </div>
          </section>
        </form>
      </main>
    </OwnerShell>
  );
}
