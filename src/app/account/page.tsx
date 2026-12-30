"use client";

import React, { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Heart,
  LogOut,
  MapPinned,
  PackageCheck,
  ReceiptText,
  RotateCcw,
  ShoppingBag,
} from "lucide-react";
import { CustomerShell } from "@/components/customer/CustomerShell";
import { CustomerInsightsSection } from "@/components/customer/CustomerInsightsSection";
import { AccountAvatar } from "@/components/ui/AccountAvatar";
import { EmptyState } from "@/components/ui/EmptyState";
import { QuantityStepper } from "@/components/ui/QuantityStepper";
import { OrderStatusBadge } from "@/components/ui/StatusBadge";
import { useStore } from "@/context/StoreContext";
import { AddressType, LanguageMode } from "@/types";

export default function CustomerAccountPage() {
  const router = useRouter();
  const {
    customerProfile,
    customerOrders,
    products,
    approvedStores,
    language,
    setLanguage,
    reorderFromOrder,
    getCartQuantity,
    addToCart,
    setCartQuantity,
    addCustomerAddress,
    setDefaultAddress,
    removeCustomerAddress,
    toggleFavouriteStore,
    logout,
    resetDemoData,
  } = useStore();

  const [showEmptyDemo, setShowEmptyDemo] = useState(false);
  const [showAddAddress, setShowAddAddress] = useState(false);
  const [houseNumber, setHouseNumber] = useState("");
  const [street, setStreet] = useState("");
  const [area, setArea] = useState("Indiranagar");
  const [city, setCity] = useState("Bengaluru");
  const [stateName, setStateName] = useState("Karnataka");
  const [pinCode, setPinCode] = useState("560038");
  const [addressType, setAddressType] = useState<AddressType>("Home");
  const [addrError, setAddrError] = useState("");

  const savedProducts = customerProfile.savedProductIds
    .map((id) => products.find((p) => p.id === id && !p.isArchived))
    .filter((p): p is NonNullable<typeof p> => Boolean(p));

  const favouriteStores = approvedStores.filter((s) =>
    customerProfile.favouriteStoreIds.includes(s.id)
  );

  const handleReorder = (orderId: string) => {
    reorderFromOrder(orderId);
    router.push("/cart");
  };

  const handleAddAddress = (e: React.FormEvent) => {
    e.preventDefault();
    if (!houseNumber.trim() || !street.trim() || !/^\d{6}$/.test(pinCode.trim())) {
      setAddrError("Enter house number, street, and a 6-digit PIN code.");
      return;
    }
    setAddrError("");
    addCustomerAddress(
      {
        houseNumber: houseNumber.trim(),
        street: street.trim(),
        area: area.trim(),
        city: city.trim(),
        state: stateName.trim(),
        pinCode: pinCode.trim(),
        addressType,
      },
      true
    );
    setHouseNumber("");
    setStreet("");
    setShowAddAddress(false);
  };

  return (
    <CustomerShell
      headerRightSlot={
        <button
          type="button"
          onClick={() => setShowEmptyDemo((prev) => !prev)}
          className="px-gutter-sm py-gutter-xs rounded border border-outline-variant bg-surface-container text-on-surface font-label text-label-sm hover:border-primary"
        >
          {showEmptyDemo ? "Show order history" : "Toggle empty orders"}
        </button>
      }
    >
      <main className="flex-1 max-w-5xl w-full mx-auto px-page-margin md:px-gutter-xl py-gutter-lg flex flex-col gap-section">
        {/* Profile Identity Card */}
        <section className="rounded-md bg-surface border border-outline-variant p-gutter-lg flex flex-wrap items-center justify-between gap-gutter-md">
          <div className="flex items-center gap-gutter-md">
            <AccountAvatar size="lg" initials={customerProfile.initials} />
            <div>
              <div className="flex flex-wrap items-center gap-gutter-sm">
                <h1 className="font-headline text-headline-md text-on-surface">
                  {customerProfile.name}
                </h1>
                <span className="px-gutter-sm py-0.5 rounded bg-surface-container border border-outline-variant font-mono text-mono-md text-primary">
                  {customerProfile.id}
                </span>
              </div>
              <p className="font-body text-body-md text-on-surface-variant tabular-nums">
                {customerProfile.phone}
                {customerProfile.email ? ` · ${customerProfile.email}` : ""} ·{" "}
                {customerProfile.neighbourhood}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-gutter-sm">
            <select
              aria-label="Preferred language"
              value={language}
              onChange={(e) => setLanguage(e.target.value as LanguageMode)}
              className="rounded border border-outline-variant bg-surface px-gutter-md py-gutter-xs font-label text-label-md text-on-surface focus:border-primary focus:outline-none"
            >
              <option value="en">Language: English</option>
              <option value="hi">भाषा: हिन्दी</option>
              <option value="hinglish">Hinglish</option>
            </select>

            <button
              type="button"
              onClick={resetDemoData}
              className="inline-flex items-center gap-1.5 px-gutter-md py-gutter-xs rounded border border-outline-variant text-on-surface-variant font-label text-label-md hover:border-primary"
            >
              <RotateCcw className="w-3.5 h-3.5" strokeWidth={1.9} aria-hidden="true" />
              <span>Reset demo data</span>
            </button>

            <button
              type="button"
              onClick={() => {
                logout();
                router.push("/");
              }}
              className="inline-flex items-center gap-1.5 px-gutter-md py-gutter-xs rounded border border-outline-variant text-error font-label text-label-md hover:bg-error-container"
            >
              <LogOut className="w-3.5 h-3.5" strokeWidth={1.9} aria-hidden="true" />
              <span>Sign out</span>
            </button>
          </div>
        </section>

        {/* Personal Shopping & Spending Insights */}
        <CustomerInsightsSection simulateEmpty={showEmptyDemo} />

        {/* Saved Addresses */}
        <section id="addresses" className="flex flex-col gap-gutter-md">
          <div className="flex items-center justify-between gap-gutter-sm">
            <h2 className="inline-flex items-center gap-2 font-headline text-title-lg text-on-surface">
              <MapPinned className="w-5 h-5 text-primary" strokeWidth={1.85} aria-hidden="true" />
              <span>Saved addresses ({customerProfile.addresses.length})</span>
            </h2>
            <button
              type="button"
              onClick={() => setShowAddAddress((v) => !v)}
              className="px-gutter-md py-gutter-xs rounded border border-primary text-primary font-label text-label-sm hover:bg-secondary-container"
            >
              {showAddAddress ? "Cancel" : "+ Add new address"}
            </button>
          </div>

          {showAddAddress && (
            <form
              onSubmit={handleAddAddress}
              className="rounded-md bg-surface border border-primary p-gutter-lg flex flex-col gap-gutter-md"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
                <input
                  type="text"
                  value={houseNumber}
                  onChange={(e) => setHouseNumber(e.target.value)}
                  placeholder="House / Flat Number *"
                  className="w-full rounded border border-outline-variant bg-surface px-gutter-md py-gutter-sm text-body-md text-on-surface"
                />
                <input
                  type="text"
                  value={street}
                  onChange={(e) => setStreet(e.target.value)}
                  placeholder="Street / Locality *"
                  className="w-full rounded border border-outline-variant bg-surface px-gutter-md py-gutter-sm text-body-md text-on-surface"
                />
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-gutter-md">
                <input
                  type="text"
                  value={area}
                  onChange={(e) => setArea(e.target.value)}
                  placeholder="Area"
                  className="w-full rounded border border-outline-variant bg-surface px-gutter-md py-gutter-sm text-body-md text-on-surface"
                />
                <input
                  type="text"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="City"
                  className="w-full rounded border border-outline-variant bg-surface px-gutter-md py-gutter-sm text-body-md text-on-surface"
                />
                <input
                  type="text"
                  value={stateName}
                  onChange={(e) => setStateName(e.target.value)}
                  placeholder="State"
                  className="w-full rounded border border-outline-variant bg-surface px-gutter-md py-gutter-sm text-body-md text-on-surface"
                />
                <input
                  type="text"
                  maxLength={6}
                  value={pinCode}
                  onChange={(e) =>
                    setPinCode(e.target.value.replace(/\D/g, ""))
                  }
                  placeholder="PIN Code"
                  className="w-full rounded border border-outline-variant bg-surface px-gutter-md py-gutter-sm font-mono text-mono-md text-on-surface"
                />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
                <div className="flex items-center gap-gutter-xs">
                  {(["Home", "Work", "Other"] as AddressType[]).map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setAddressType(t)}
                      className={`px-gutter-sm py-1 rounded font-label text-label-sm border ${
                        addressType === t
                          ? "border-primary bg-secondary-container text-on-secondary-container"
                          : "border-outline-variant bg-surface"
                      }`}
                    >
                      {t}
                    </button>
                  ))}
                </div>
                <button
                  type="submit"
                  className="px-gutter-lg py-gutter-xs rounded bg-primary text-on-primary font-label text-label-md"
                >
                  Save address
                </button>
              </div>
              {addrError && (
                <p role="alert" className="font-body text-body-sm text-error">
                  {addrError}
                </p>
              )}
            </form>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md">
            {customerProfile.addresses.map((addr) => (
              <div
                key={addr.id}
                className={`rounded-md bg-surface border p-gutter-md flex flex-col gap-gutter-xs ${
                  addr.isDefault ? "border-primary" : "border-outline-variant"
                }`}
              >
                <div className="flex items-center justify-between gap-gutter-sm">
                  <span className="px-gutter-sm py-0.5 rounded-full bg-surface-container text-on-surface font-label text-label-sm">
                    {addr.addressType}
                    {addr.isDefault ? " · Default" : ""}
                  </span>
                  <div className="flex items-center gap-gutter-sm">
                    {!addr.isDefault && (
                      <button
                        type="button"
                        onClick={() => setDefaultAddress(addr.id)}
                        className="font-label text-label-sm text-primary hover:underline"
                      >
                        Set default
                      </button>
                    )}
                    {customerProfile.addresses.length > 1 && (
                      <button
                        type="button"
                        onClick={() => removeCustomerAddress(addr.id)}
                        className="font-label text-label-sm text-error hover:underline"
                      >
                        Delete
                      </button>
                    )}
                  </div>
                </div>
                <span className="font-body text-body-md text-on-surface">
                  {addr.houseNumber}, {addr.street}
                </span>
                <span className="font-body text-body-sm text-on-surface-variant">
                  {addr.area}, {addr.city}, {addr.state} — {addr.pinCode}
                </span>
              </div>
            ))}
          </div>
        </section>

        {/* Favourite Stores */}
        <section className="flex flex-col gap-gutter-md">
          <div className="flex items-baseline justify-between gap-gutter-sm">
            <h2 className="inline-flex items-center gap-2 font-headline text-title-lg text-on-surface">
              <Heart className="w-5 h-5 text-primary" strokeWidth={1.85} aria-hidden="true" />
              <span>Favourite stores ({favouriteStores.length})</span>
            </h2>
            <Link
              href="/stores"
              className="font-label text-label-md text-primary hover:underline"
            >
              Browse nearby stores
            </Link>
          </div>

          {favouriteStores.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
              {favouriteStores.map((st) => (
                <div
                  key={st.id}
                  className="rounded-md bg-surface border border-outline-variant p-gutter-md flex items-center justify-between gap-gutter-md"
                >
                  <div>
                    <Link
                      href={`/stores/${st.id}`}
                      className="font-label text-label-lg text-on-surface hover:text-primary block"
                    >
                      {st.name}
                    </Link>
                    <span className="font-body text-body-sm text-on-surface-variant tabular-nums">
                      {st.distanceKm} km · {st.isOpen ? "Open" : "Closed"}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => toggleFavouriteStore(st.id)}
                    className="font-label text-label-sm text-error hover:underline"
                  >
                    Remove
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <p className="font-body text-body-sm text-on-surface-variant">
              Tap the heart icon on any store card to save your favourite
              neighbourhood shops here.
            </p>
          )}
        </section>

        {/* Previous Orders */}
        <section className="flex flex-col gap-gutter-md">
          <h2 className="inline-flex items-center gap-2 font-headline text-title-lg text-on-surface">
            <ReceiptText className="w-5 h-5 text-primary" strokeWidth={1.85} aria-hidden="true" />
            <span>Previous orders</span>
          </h2>

          {!showEmptyDemo && customerOrders.length > 0 ? (
            <div className="flex flex-col gap-gutter-md">
              {customerOrders.map((order) => {
                const isActive =
                  order.status === "new" ||
                  order.status === "preparing" ||
                  order.status === "ready";
                const itemNames = order.items
                  .map((i) =>
                    i.quantity > 1 ? `${i.name} × ${i.quantity}` : i.name
                  )
                  .join(", ");

                return (
                  <article
                    key={order.id}
                    className="rounded-md bg-surface border border-outline-variant p-gutter-lg flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-md"
                  >
                    <div className="flex flex-col gap-1">
                      <div className="flex flex-wrap items-center gap-gutter-sm">
                        <span className="font-mono text-mono-md text-on-surface">
                          #{order.id}
                        </span>
                        <OrderStatusBadge status={order.status} />
                        <span className="font-body text-body-sm text-on-surface-variant">
                          {order.storeName}
                        </span>
                      </div>
                      <p className="font-body text-body-md text-on-surface tabular-nums">
                        {itemNames} · ₹{order.total}
                      </p>
                      <span className="font-body text-body-sm text-on-surface-variant">
                        {order.createdAtLabel} · {order.paymentLabel}
                      </span>
                    </div>

                    {isActive ? (
                      <Link
                        href={`/orders/${order.id}`}
                        className="inline-flex items-center justify-center gap-1.5 px-gutter-md py-gutter-sm rounded bg-primary text-on-primary font-label text-label-md text-center hover:opacity-90 shrink-0"
                      >
                        <PackageCheck className="w-4 h-4" strokeWidth={1.9} aria-hidden="true" />
                        <span>Track order</span>
                      </Link>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleReorder(order.id)}
                        className="px-gutter-md py-gutter-sm rounded border border-primary text-primary font-label text-label-md text-center hover:bg-secondary-container shrink-0"
                      >
                        Reorder
                      </button>
                    )}
                  </article>
                );
              })}
            </div>
          ) : (
            <EmptyState
              icon={<ReceiptText className="w-7 h-7" strokeWidth={1.75} />}
              title="No previous orders yet"
              description="Your completed pickup and delivery orders will appear here for easy one-tap reordering."
              actionLabel="Start shopping"
              actionHref="/catalogue"
            />
          )}
        </section>

        {/* Saved Products */}
        <section className="flex flex-col gap-gutter-md">
          <div className="flex items-baseline justify-between gap-gutter-sm">
            <h2 className="font-headline text-title-lg text-on-surface">
              Saved household staples
            </h2>
            <Link
              href="/catalogue"
              className="font-label text-label-md text-primary hover:underline"
            >
              Browse more
            </Link>
          </div>

          {savedProducts.length > 0 ? (
            <div className="grid grid-cols-2 md:grid-cols-4 gap-gutter-md">
              {savedProducts.map((product) => {
                const qty = getCartQuantity(product.id);
                const imgSrc =
                  product.id === "prod-tea-gold"
                    ? "/images/assam-tea.png"
                    : product.image;
                return (
                  <article
                    key={product.id}
                    className="rounded-md bg-surface border border-outline-variant p-gutter-md flex flex-col gap-gutter-sm"
                  >
                    <Link
                      href={`/products/${product.slug}`}
                      className="aspect-square w-full rounded overflow-hidden bg-surface-container flex items-center justify-center"
                    >
                      {imgSrc ? (
                        <Image
                          src={imgSrc}
                          alt={`${product.name} ${product.packSize}`}
                          width={320}
                          height={320}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <ShoppingBag
                          className="w-8 h-8 text-primary"
                          strokeWidth={1.6}
                          aria-hidden="true"
                        />
                      )}
                    </Link>

                    <Link
                      href={`/products/${product.slug}`}
                      className="font-body text-title-md text-on-surface hover:text-primary leading-snug"
                    >
                      {product.name}
                    </Link>

                    <div className="flex items-center justify-between gap-gutter-xs mt-auto">
                      <span className="font-label text-label-lg text-on-surface tabular-nums">
                        ₹{product.price}
                      </span>
                      <QuantityStepper
                        compact
                        quantity={qty}
                        maxQuantity={Math.max(1, Math.floor(product.stockQty))}
                        onAdd={() => addToCart(product.id, 1)}
                        onIncrement={() => setCartQuantity(product.id, qty + 1)}
                        onDecrement={() => setCartQuantity(product.id, qty - 1)}
                      />
                    </div>
                  </article>
                );
              })}
            </div>
          ) : (
            <div className="rounded-md bg-surface border border-outline-variant p-gutter-lg text-center">
              <p className="font-body text-body-md text-on-surface-variant">
                Tap the heart icon on any product to save monthly staples here.
              </p>
            </div>
          )}
        </section>
      </main>
    </CustomerShell>
  );
}
