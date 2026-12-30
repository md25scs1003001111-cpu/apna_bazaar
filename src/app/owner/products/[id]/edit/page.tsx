"use client";

import React, { Suspense } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ProductForm } from "@/components/owner/ProductForm";
import { OwnerShell } from "@/components/owner/OwnerShell";
import { useStore } from "@/context/StoreContext";

function EditProductContent() {
  const params = useParams<{ id: string }>();
  const { ownerProducts } = useStore();
  const product = ownerProducts.find((p) => p.id === params?.id);

  if (!product) {
    return (
      <OwnerShell
        title="Product not found"
        backHref="/owner/products"
        backLabel="Back to products"
      >
        <main className="p-page-margin lg:p-gutter-xl max-w-2xl mx-auto">
          <div className="rounded-md bg-surface border border-outline-variant p-gutter-xl text-center flex flex-col gap-gutter-md">
            <p className="font-body text-body-md text-on-surface-variant">
              This SKU could not be found in the current catalogue.
            </p>
            <Link
              href="/owner/products"
              className="px-gutter-lg py-gutter-sm rounded bg-primary text-on-primary font-label text-label-md self-center"
            >
              Return to product management
            </Link>
          </div>
        </main>
      </OwnerShell>
    );
  }

  return <ProductForm mode="edit" existingProduct={product} />;
}

export default function EditProductPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-background p-gutter-xl font-body text-body-md text-on-surface-variant">
          Loading product editor...
        </div>
      }
    >
      <EditProductContent />
    </Suspense>
  );
}
