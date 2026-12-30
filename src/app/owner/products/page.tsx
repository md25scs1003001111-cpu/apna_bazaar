"use client";

import React, { useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { Plus, Search, ShoppingBag } from "lucide-react";
import { OwnerShell } from "@/components/owner/OwnerShell";
import { InventoryTableSkeleton } from "@/components/ui/SkeletonLoaders";
import { useStore } from "@/context/StoreContext";

export default function OwnerProductsPage() {
  const { isHydrated, ownerProducts: products, toggleProductAvailability, archiveProduct } = useStore();
  const [search, setSearch] = useState("");
  const [showArchived, setShowArchived] = useState(false);

  const visibleProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      if (!showArchived && p.isArchived) return false;
      if (showArchived && !p.isArchived) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.categoryLabel.toLowerCase().includes(q) ||
        p.brand.toLowerCase().includes(q)
      );
    });
  }, [products, search, showArchived]);

  return (
    <OwnerShell
      title="Product Catalogue & Margins"
      subtitle="Manage selling prices, owner purchase costs, and store availability"
      headerActions={
        <Link
          href="/owner/products/new"
          className="inline-flex items-center gap-gutter-xs px-gutter-lg py-gutter-sm rounded bg-primary text-on-primary font-label text-label-md hover:opacity-90"
        >
          <Plus className="w-4 h-4" strokeWidth={2} aria-hidden="true" />
          <span>Add new product</span>
        </Link>
      }
    >
      <main className="flex-1 p-page-margin lg:p-gutter-xl flex flex-col gap-gutter-lg max-w-7xl w-full mx-auto">
        <div className="flex flex-wrap items-center justify-between gap-gutter-md">
          <div className="flex flex-wrap items-center gap-gutter-md flex-1">
            <label className="relative flex items-center w-full sm:w-80">
              <Search
                className="w-[18px] h-[18px] text-on-surface-variant absolute left-3"
                strokeWidth={1.9}
                aria-hidden="true"
              />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Filter by product name or category..."
                className="w-full rounded border border-outline-variant bg-surface pl-10 pr-gutter-md py-gutter-sm text-body-md text-on-surface focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
              />
            </label>

            <label className="flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded border border-outline-variant bg-surface cursor-pointer">
              <input
                type="checkbox"
                checked={showArchived}
                onChange={(e) => setShowArchived(e.target.checked)}
                className="rounded border-outline-variant text-primary focus:ring-primary"
              />
              <span className="font-label text-label-md text-on-surface">
                View archived
              </span>
            </label>
          </div>

          <span className="font-body text-body-sm text-on-surface-variant tabular-nums">
            Showing {visibleProducts.length} of {products.length} store SKUs
          </span>
        </div>

        {!isHydrated ? (
          <InventoryTableSkeleton rows={6} />
        ) : (
        <div className="w-full overflow-x-auto rounded-md border border-outline-variant bg-surface">
          <table className="w-full text-left border-collapse min-w-[740px]">
            <thead className="bg-surface-container border-b border-outline-variant">
              <tr>
                <th
                  scope="col"
                  className="px-gutter-lg py-gutter-md font-label text-label-md text-on-surface-variant"
                >
                  Product
                </th>
                <th
                  scope="col"
                  className="px-gutter-lg py-gutter-md font-label text-label-md text-on-surface-variant"
                >
                  Category
                </th>
                <th
                  scope="col"
                  className="px-gutter-lg py-gutter-md font-label text-label-md text-on-surface-variant"
                >
                  Selling price
                </th>
                <th
                  scope="col"
                  className="px-gutter-lg py-gutter-md font-label text-label-md text-on-surface-variant"
                >
                  Purchase cost
                </th>
                <th
                  scope="col"
                  className="px-gutter-lg py-gutter-md font-label text-label-md text-on-surface-variant"
                >
                  Stock
                </th>
                <th
                  scope="col"
                  className="px-gutter-lg py-gutter-md font-label text-label-md text-on-surface-variant"
                >
                  Status
                </th>
                <th
                  scope="col"
                  className="px-gutter-lg py-gutter-md font-label text-label-md text-on-surface-variant"
                >
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant">
              {visibleProducts.length > 0 ? (
                visibleProducts.map((product) => {
                  const isZero = product.stockQty <= 0;
                  const isLow =
                    product.stockQty > 0 &&
                    product.stockQty <= product.minStockThreshold;

                  return (
                    <tr key={product.id}>
                      <td className="px-gutter-lg py-gutter-md">
                        <div className="flex items-center gap-gutter-sm">
                          {product.image ? (
                            <Image
                              src={product.image}
                              alt={product.name}
                              width={80}
                              height={80}
                              className="w-10 h-10 rounded object-cover bg-surface-container shrink-0"
                            />
                          ) : (
                            <div className="w-10 h-10 rounded bg-surface-container flex items-center justify-center text-primary shrink-0">
                              <ShoppingBag
                                className="w-5 h-5"
                                strokeWidth={1.85}
                                aria-hidden="true"
                              />
                            </div>
                          )}
                          <div>
                            <span className="font-label text-label-lg text-on-surface block">
                              {product.name}
                            </span>
                            <span className="font-body text-body-sm text-on-surface-variant">
                              {product.packSize}
                            </span>
                          </div>
                        </div>
                      </td>

                      <td className="px-gutter-lg py-gutter-md font-body text-body-md text-on-surface-variant">
                        {product.categoryLabel}
                      </td>

                      <td className="px-gutter-lg py-gutter-md font-body text-body-md text-on-surface tabular-nums">
                        ₹{product.price}
                      </td>

                      <td className="px-gutter-lg py-gutter-md font-body text-body-md text-on-surface-variant tabular-nums">
                        ₹{product.purchaseCost}
                      </td>

                      <td
                        className={`px-gutter-lg py-gutter-md font-mono text-mono-md tabular-nums ${
                          isZero ? "text-error" : "text-on-surface"
                        }`}
                      >
                        {product.stockQty} {product.unit}
                      </td>

                      <td className="px-gutter-lg py-gutter-md">
                        {!product.isAvailable ? (
                          <span className="px-gutter-sm py-0.5 rounded-full bg-surface-container text-on-surface-variant font-label text-label-sm">
                            Hidden
                          </span>
                        ) : isZero ? (
                          <span className="px-gutter-sm py-0.5 rounded-full bg-error-container text-on-error-container font-label text-label-sm">
                            Out of stock
                          </span>
                        ) : isLow ? (
                          <span className="px-gutter-sm py-0.5 rounded-full bg-warning-container text-on-warning-container font-label text-label-sm">
                            Low stock
                          </span>
                        ) : (
                          <span className="px-gutter-sm py-0.5 rounded-full bg-success-container text-on-success-container font-label text-label-sm">
                            Active
                          </span>
                        )}
                      </td>

                      <td className="px-gutter-lg py-gutter-md">
                        <div className="flex items-center gap-gutter-md">
                          <Link
                            href={`/owner/products/${product.id}/edit`}
                            className="text-primary font-label text-label-md hover:underline"
                          >
                            Edit
                          </Link>
                          <button
                            type="button"
                            onClick={() => toggleProductAvailability(product.id)}
                            className="text-on-surface-variant font-label text-label-sm hover:text-primary"
                          >
                            {product.isAvailable ? "Hide" : "Show"}
                          </button>
                          <button
                            type="button"
                            onClick={() => archiveProduct(product.id)}
                            className="text-error font-label text-label-sm hover:underline"
                          >
                            {product.isArchived ? "Restore" : "Archive"}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td
                    colSpan={7}
                    className="px-gutter-lg py-gutter-xl text-center font-body text-body-md text-on-surface-variant"
                  >
                    No products match this filter.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        )}
      </main>
    </OwnerShell>
  );
}
