"use client";

import React, { useRef, useState } from "react";
import Image from "next/image";
import { BellRing, Check, Leaf, Pencil, Plus, Trash2, X } from "lucide-react";
import { OwnerShell } from "@/components/owner/OwnerShell";
import { EmptyState } from "@/components/ui/EmptyState";
import { useStore } from "@/context/StoreContext";

const FRESH_PHOTO_OPTIONS = [
  { label: "Fresh Sabzi Basket", path: "/images/hero-fresh-vegetables.png" },
  { label: "Desi Red Tomatoes", path: "/images/desi-tomatoes.png" },
  { label: "Nashik Red Onions", path: "/images/nashik-onions.png" },
];

export default function OwnerFreshArrivalsPage() {
  const { ownerProducts: products, publishFreshArrival, updateProduct } = useStore();

  const [name, setName] = useState("");
  const [price, setPrice] = useState("");
  const [qty, setQty] = useState("");
  const [photoPath, setPhotoPath] = useState(FRESH_PHOTO_OPTIONS[0].path);
  const [error, setError] = useState("");
  const [notifyBanner, setNotifyBanner] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editPrice, setEditPrice] = useState("");
  const [editQty, setEditQty] = useState("");
  const nameInputRef = useRef<HTMLInputElement | null>(null);

  const freshItems = products.filter(
    (p) => p.isFreshArrival && !p.isArchived
  );

  const startEdit = (id: string, currentPrice: number, currentQty: number) => {
    setEditingId(id);
    setEditPrice(String(currentPrice));
    setEditQty(String(currentQty));
  };

  const saveEdit = (id: string) => {
    const p = Number(editPrice);
    const q = Number(editQty);
    if (p > 0 && q >= 0) {
      updateProduct(id, { price: p, stockQty: q, isAvailable: q > 0 });
      setNotifyBanner("Updated morning arrival price and stock.");
    }
    setEditingId(null);
  };

  const handleAddFresh = (e: React.FormEvent) => {
    e.preventDefault();
    const numPrice = Number(price);
    const numQty = Number(qty);
    if (name.trim().length < 2 || numPrice <= 0 || numQty <= 0) {
      setError("Enter a valid vegetable/fruit name, price, and quantity.");
      return;
    }
    setError("");
    publishFreshArrival({
      name: name.trim(),
      price: numPrice,
      stockQty: numQty,
      image: photoPath,
    });
    setName("");
    setPrice("");
    setQty("");
    setNotifyBanner("Added to Today's Fresh Arrivals on customer homepage.");
  };

  return (
    <OwnerShell
      title="Daily Fresh Arrivals"
      subtitle="Post today's morning vegetables & notify neighbourhood customers"
      headerActions={
        <button
          type="button"
          onClick={() =>
            setNotifyBanner(
              `Published ${freshItems.length} morning arrival items to customer storefront (simulated notification).`
            )
          }
          className="inline-flex items-center gap-gutter-xs px-gutter-lg py-gutter-sm rounded bg-primary text-on-primary font-label text-label-md hover:opacity-90"
        >
          <BellRing className="w-4 h-4" strokeWidth={1.9} aria-hidden="true" />
          <span>Publish &amp; notify customers</span>
        </button>
      }
    >
      <main className="flex-1 p-page-margin lg:p-gutter-xl flex flex-col gap-gutter-lg max-w-7xl w-full mx-auto">
        {notifyBanner && (
          <div
            role="status"
            className="rounded-md bg-success-container border border-outline-variant px-gutter-md py-gutter-sm flex items-center justify-between gap-gutter-sm text-on-success-container"
          >
            <span className="font-label text-label-md">{notifyBanner}</span>
            <button
              type="button"
              onClick={() => setNotifyBanner("")}
              className="font-label text-label-sm underline"
            >
              Dismiss
            </button>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-xl items-start">
          {/* Quick Add Fresh Produce Form */}
          <form
            onSubmit={handleAddFresh}
            className="lg:col-span-5 rounded-md bg-surface border border-outline-variant p-gutter-lg flex flex-col gap-gutter-md"
          >
            <h2 className="font-headline text-title-lg text-on-surface">
              Add morning arrival
            </h2>

            <div className="rounded border-2 border-dashed border-outline-variant bg-surface-container-low p-gutter-md flex flex-col items-center text-center gap-gutter-sm">
              <Image
                src={photoPath}
                alt="Fresh produce preview"
                width={192}
                height={192}
                className="w-24 h-24 rounded object-cover border border-outline-variant"
              />
              <label className="w-full flex flex-col gap-gutter-xs text-left">
                <span className="font-label text-label-sm text-on-surface-variant">
                  Select morning lot photo
                </span>
                <select
                  value={photoPath}
                  onChange={(e) => setPhotoPath(e.target.value)}
                  className="w-full rounded border border-outline-variant bg-surface px-gutter-sm py-gutter-xs text-body-sm text-on-surface"
                >
                  {FRESH_PHOTO_OPTIONS.map((opt) => (
                    <option key={opt.path} value={opt.path}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-on-surface">
                Vegetable / Fruit name
              </span>
              <input
                ref={nameInputRef}
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Fresh Bhindi (Lady Finger)"
                className="w-full rounded border border-outline-variant bg-surface px-gutter-md py-gutter-sm text-body-md text-on-surface focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
              />
            </label>

            <div className="grid grid-cols-2 gap-gutter-md">
              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-on-surface">
                  Price (₹ / kg)
                </span>
                <input
                  type="number"
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                  placeholder="48"
                  className="w-full rounded border border-outline-variant bg-surface px-gutter-md py-gutter-sm text-body-md text-on-surface tabular-nums focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                />
              </label>

              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-on-surface">
                  Available qty (kg)
                </span>
                <input
                  type="number"
                  step="0.5"
                  value={qty}
                  onChange={(e) => setQty(e.target.value)}
                  placeholder="15"
                  className="w-full rounded border border-outline-variant bg-surface px-gutter-md py-gutter-sm text-body-md text-on-surface tabular-nums focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                />
              </label>
            </div>

            {error && (
              <p role="alert" className="font-body text-body-sm text-error">
                {error}
              </p>
            )}

            <button
              type="submit"
              className="w-full min-h-[40px] inline-flex items-center justify-center gap-1.5 rounded bg-primary text-on-primary font-label text-label-md hover:opacity-90"
            >
              <Plus className="w-4 h-4" strokeWidth={2} aria-hidden="true" />
              <span>Add to today&apos;s list</span>
            </button>
          </form>

          {/* Published Today */}
          <section className="lg:col-span-7 flex flex-col gap-gutter-md">
            <div className="flex items-center justify-between gap-gutter-sm">
              <h2 className="font-headline text-title-lg text-on-surface tabular-nums">
                Live on customer storefront ({freshItems.length}{" "}
                {freshItems.length === 1 ? "item" : "items"})
              </h2>
            </div>

            {freshItems.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
                {freshItems.map((item) => {
                  const isEditing = editingId === item.id;
                  return (
                    <article
                      key={item.id}
                      className="rounded-md bg-surface border border-outline-variant p-gutter-md flex flex-col gap-gutter-sm"
                    >
                      <Image
                        src={item.image || "/images/hero-fresh-vegetables.png"}
                        alt={item.name}
                        width={400}
                        height={280}
                        className="aspect-[4/3] w-full rounded object-cover bg-surface-container"
                      />
                      <div className="flex items-center justify-between gap-gutter-sm">
                        <span className="font-body text-title-md text-on-surface truncate">
                          {item.name}
                        </span>
                        <span
                          className={`px-gutter-sm py-0.5 rounded-full font-label text-label-sm shrink-0 ${
                            item.isAvailable && item.stockQty > 0
                              ? "bg-success-container text-on-success-container"
                              : "bg-error-container text-on-error-container"
                          }`}
                        >
                          {item.isAvailable && item.stockQty > 0 ? "Live" : "Paused"}
                        </span>
                      </div>

                      {isEditing ? (
                        <div className="grid grid-cols-2 gap-2 pt-1">
                          <label className="flex flex-col gap-0.5">
                            <span className="font-label text-label-sm text-on-surface-variant">
                              Price (₹)
                            </span>
                            <input
                              type="number"
                              value={editPrice}
                              onChange={(e) => setEditPrice(e.target.value)}
                              className="w-full rounded border border-outline-variant bg-surface px-2 py-1 text-body-sm tabular-nums"
                            />
                          </label>
                          <label className="flex flex-col gap-0.5">
                            <span className="font-label text-label-sm text-on-surface-variant">
                              Qty ({item.unit})
                            </span>
                            <input
                              type="number"
                              step="0.5"
                              value={editQty}
                              onChange={(e) => setEditQty(e.target.value)}
                              className="w-full rounded border border-outline-variant bg-surface px-2 py-1 text-body-sm tabular-nums"
                            />
                          </label>
                        </div>
                      ) : (
                        <div className="flex items-center justify-between text-body-sm text-on-surface-variant">
                          <span className="font-body text-body-md text-on-surface font-semibold tabular-nums">
                            ₹{item.price} / {item.packSize}
                          </span>
                          <span className="font-body text-body-sm text-on-surface-variant tabular-nums">
                            {item.stockQty} {item.unit} left
                          </span>
                        </div>
                      )}

                      <div className="mt-auto flex items-center gap-gutter-xs pt-gutter-xs">
                        {isEditing ? (
                          <>
                            <button
                              type="button"
                              onClick={() => saveEdit(item.id)}
                              className="flex-1 inline-flex items-center justify-center gap-1 px-gutter-sm py-1.5 rounded bg-primary text-on-primary font-label text-label-sm"
                            >
                              <Check className="w-3.5 h-3.5" strokeWidth={2} aria-hidden="true" />
                              <span>Save</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingId(null)}
                              className="inline-flex items-center justify-center px-2.5 py-1.5 rounded border border-outline-variant text-on-surface font-label text-label-sm"
                              aria-label="Cancel edit"
                            >
                              <X className="w-3.5 h-3.5" strokeWidth={2} aria-hidden="true" />
                            </button>
                          </>
                        ) : (
                          <>
                            <button
                              type="button"
                              onClick={() =>
                                startEdit(item.id, item.price, item.stockQty)
                              }
                              className="flex-1 inline-flex items-center justify-center gap-1 px-gutter-sm py-1.5 rounded border border-outline-variant text-on-surface font-label text-label-sm hover:border-primary"
                            >
                              <Pencil className="w-3.5 h-3.5" strokeWidth={1.9} aria-hidden="true" />
                              <span>Edit</span>
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                updateProduct(item.id, { isFreshArrival: false })
                              }
                              className="inline-flex items-center justify-center gap-1 px-gutter-sm py-1.5 rounded border border-outline-variant text-on-surface-variant font-label text-label-sm hover:border-error hover:text-error"
                              aria-label={`Remove ${item.name} from fresh arrivals`}
                            >
                              <Trash2 className="w-3.5 h-3.5" strokeWidth={1.9} aria-hidden="true" />
                              <span>Remove</span>
                            </button>
                          </>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            ) : (
              <EmptyState
                icon={<Leaf className="w-7 h-7" strokeWidth={1.75} />}
                title="No fresh arrivals published today."
                description="Use the form beside this panel to publish today's morning vegetables and fruits for nearby shoppers."
                actionLabel="Add First Arrival"
                onAction={() => nameInputRef.current?.focus()}
              />
            )}
          </section>
        </div>
      </main>
    </OwnerShell>
  );
}
