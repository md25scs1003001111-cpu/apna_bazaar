"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Check,
  ListChecks,
  Pencil,
  Plus,
  ShoppingCart,
  Trash2,
} from "lucide-react";
import { CustomerShell } from "@/components/customer/CustomerShell";
import { EmptyState } from "@/components/ui/EmptyState";
import { useStore } from "@/context/StoreContext";

export default function ShoppingListsPage() {
  const router = useRouter();
  const {
    shoppingLists,
    products,
    createShoppingList,
    renameShoppingList,
    addProductToList,
    removeProductFromList,
    deleteShoppingList,
    applyShoppingListToCart,
  } = useStore();

  const [newListName, setNewListName] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [addProdByList, setAddProdByList] = useState<Record<string, string>>({});
  const [notice, setNotice] = useState("");

  const activeProducts = products.filter((p) => !p.isArchived);

  const handleCreateList = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newListName.trim()) return;
    const created = createShoppingList(newListName, []);
    setNewListName("");
    setNotice(`Created "${created.name}".`);
  };

  return (
    <CustomerShell>
      <main className="flex-1 max-w-5xl w-full mx-auto px-page-margin md:px-gutter-xl py-gutter-lg flex flex-col gap-gutter-lg">
        <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
          <div>
            <h1 className="font-headline text-display-lg-mobile text-on-surface">
              Saved Shopping Lists
            </h1>
            <p className="font-body text-body-sm text-on-surface-variant">
              Create, rename, and load monthly kirana or sabzi lists directly
              into your comparison basket.
            </p>
          </div>
          <Link
            href="/cart#compare"
            className="px-gutter-md py-gutter-xs rounded border border-primary text-primary font-label text-label-md hover:bg-secondary-container"
          >
            Open basket comparison
          </Link>
        </div>

        {/* Create New List */}
        <form
          onSubmit={handleCreateList}
          className="rounded-md bg-surface border border-outline-variant p-gutter-md flex flex-col sm:flex-row items-stretch sm:items-center gap-gutter-sm"
        >
          <input
            type="text"
            value={newListName}
            onChange={(e) => setNewListName(e.target.value)}
            placeholder="New shopping list name (e.g. Monthly Pantry, Festival Pooja)..."
            className="flex-1 rounded border border-outline-variant bg-surface-container-low px-gutter-md py-2 text-body-md text-on-surface focus:border-primary focus:bg-surface focus:outline-none"
          />
          <button
            type="submit"
            className="inline-flex items-center justify-center gap-1.5 px-gutter-lg py-2 rounded bg-primary text-on-primary font-label text-label-md hover:opacity-90 shrink-0"
          >
            <Plus className="w-4 h-4" strokeWidth={2} aria-hidden="true" />
            <span>Create list</span>
          </button>
        </form>

        {notice && (
          <div
            role="status"
            className="rounded bg-success-container text-on-success-container px-gutter-md py-2 flex items-center justify-between font-label text-label-sm"
          >
            <span>{notice}</span>
            <button type="button" onClick={() => setNotice("")} className="underline">
              Dismiss
            </button>
          </div>
        )}

        {shoppingLists.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-lg">
            {shoppingLists.map((list) => {
              const resolvedItems = list.items
                .map((li) => ({
                  ...li,
                  product: activeProducts.find((p) => p.id === li.productId),
                }))
                .filter((x) => Boolean(x.product));

              const estTotal = resolvedItems.reduce(
                (s, x) => s + (x.product?.price ?? 0) * x.quantity,
                0
              );

              const selectedAddId =
                addProdByList[list.id] ?? activeProducts[0]?.id ?? "";

              return (
                <article
                  key={list.id}
                  className="rounded-md bg-surface border border-outline-variant p-gutter-lg flex flex-col gap-gutter-md"
                >
                  <div className="flex items-start justify-between gap-gutter-sm">
                    {editingId === list.id ? (
                      <div className="flex items-center gap-2 flex-1">
                        <input
                          type="text"
                          value={editName}
                          onChange={(e) => setEditName(e.target.value)}
                          className="flex-1 rounded border border-primary bg-surface px-2.5 py-1 text-body-md"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            renameShoppingList(list.id, editName);
                            setEditingId(null);
                          }}
                          className="inline-flex items-center justify-center w-8 h-8 rounded bg-primary text-on-primary"
                          aria-label="Save list name"
                        >
                          <Check className="w-4 h-4" />
                        </button>
                      </div>
                    ) : (
                      <div>
                        <h2 className="font-headline text-title-lg text-on-surface">
                          {list.name}
                        </h2>
                        <span className="font-body text-body-sm text-on-surface-variant tabular-nums">
                          {resolvedItems.length} items · Est. ₹{estTotal} ·{" "}
                          {list.updatedAtLabel}
                        </span>
                      </div>
                    )}

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingId(list.id);
                          setEditName(list.name);
                        }}
                        aria-label={`Rename ${list.name}`}
                        className="w-10 h-10 inline-flex items-center justify-center rounded-full border border-outline-variant text-on-surface-variant hover:border-primary hover:text-primary"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteShoppingList(list.id)}
                        aria-label={`Delete ${list.name}`}
                        className="w-10 h-10 inline-flex items-center justify-center rounded-full border border-outline-variant text-on-surface-variant hover:border-error hover:text-error"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {resolvedItems.length > 0 ? (
                    <div className="divide-y divide-outline-variant rounded bg-surface-container-low border border-outline-variant px-gutter-sm">
                      {resolvedItems.map((item) => (
                        <div
                          key={item.productId}
                          className="py-2 flex items-center justify-between gap-2 text-body-sm"
                        >
                          <span className="text-on-surface truncate">
                            {item.product!.name} ({item.product!.packSize}) ×{" "}
                            {item.quantity}
                          </span>
                          <div className="flex items-center gap-2 shrink-0">
                            <span className="tabular-nums font-medium">
                              ₹{item.product!.price * item.quantity}
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                removeProductFromList(list.id, item.productId)
                              }
                              aria-label={`Remove ${item.product!.name}`}
                              className="w-9 h-9 inline-flex items-center justify-center rounded-full text-on-surface-variant hover:text-error hover:bg-error-container/50 shrink-0"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="font-body text-body-sm text-on-surface-variant">
                      No items in this list yet. Add a staple below.
                    </p>
                  )}

                  {/* Add Product to List */}
                  <div className="flex items-center gap-2">
                    <select
                      aria-label={`Choose product to add to ${list.name}`}
                      value={selectedAddId}
                      onChange={(e) =>
                        setAddProdByList((prev) => ({
                          ...prev,
                          [list.id]: e.target.value,
                        }))
                      }
                      className="flex-1 rounded border border-outline-variant bg-surface px-2.5 py-1.5 text-body-sm text-on-surface min-w-0"
                    >
                      {activeProducts.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name} ({p.packSize}) · ₹{p.price}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => {
                        if (selectedAddId) {
                          addProductToList(list.id, selectedAddId, 1);
                        }
                      }}
                      className="px-gutter-sm py-1.5 rounded border border-outline-variant bg-surface text-primary font-label text-label-sm hover:border-primary shrink-0"
                    >
                      + Add item
                    </button>
                  </div>

                  <button
                    type="button"
                    disabled={resolvedItems.length === 0}
                    onClick={() => {
                      applyShoppingListToCart(list.id);
                      router.push("/cart#compare");
                    }}
                    className="mt-auto w-full inline-flex items-center justify-center gap-1.5 py-2 rounded bg-primary text-on-primary font-label text-label-md hover:opacity-90 disabled:opacity-50"
                  >
                    <ShoppingCart className="w-4 h-4" strokeWidth={1.9} />
                    <span>Load into basket &amp; compare stores</span>
                  </button>
                </article>
              );
            })}
          </div>
        ) : (
          <EmptyState
            icon={<ListChecks className="w-7 h-7" strokeWidth={1.75} />}
            title="No saved shopping lists yet"
            description="Create a monthly ration or weekend vegetable list above to reuse and compare store prices anytime."
          />
        )}
      </main>
    </CustomerShell>
  );
}
