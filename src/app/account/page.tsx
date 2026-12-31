"use client";

import React, { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  ChevronRight,
  Heart,
  HelpCircle,
  Languages,
  LogOut,
  MapPinned,
  PackageCheck,
  ReceiptText,
  RotateCcw,
  ShoppingBag,
} from "lucide-react";
import { CustomerShell } from "@/components/customer/CustomerShell";
import { CustomerInsightsSection } from "@/components/customer/CustomerInsightsSection";
import { CustomerSecurityCard } from "@/components/customer/CustomerSecurityCard";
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

  const liveOrder = customerOrders.find(
    (o) => o.status === "new" || o.status === "preparing" || o.status === "ready"
  );
  const totalSaved = customerOrders
    .filter((o) => o.status !== "cancelled")
    .reduce((acc, o) => acc + (o.discount || 0), 0);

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
      <main className="flex-1 max-w-5xl w-full mx-auto px-3 md:px-gutter-lg py-4 flex flex-col gap-5">
        {/* Stitch Profile Identity Card */}
        <section className="glass-strong rounded-2xl p-4 sm:p-6 flex flex-wrap items-center justify-between gap-4 floating-elevation">
          <div className="flex items-center gap-3.5 min-w-0">
            <AccountAvatar
              size="lg"
              initials={customerProfile.initials}
              avatarUrl="/images/stitch/customer-avatar.png"
            />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="font-headline text-title-lg sm:text-headline-md font-bold text-on-surface truncate">
                  {customerProfile.name}
                </h1>
                {totalSaved > 0 && (
                  <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-accent text-on-accent font-label text-[11px] font-bold">
                    Saved ₹{totalSaved}
                  </span>
                )}
              </div>
              <p className="font-body text-body-sm text-on-surface-variant tabular-nums truncate">
                {customerProfile.phone} · <span className="font-mono text-primary">{customerProfile.id}</span>
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Preferred language"
              value={language}
              onChange={(e) => setLanguage(e.target.value as LanguageMode)}
              className="min-h-[40px] rounded-full border border-outline-variant bg-surface px-3.5 font-label text-label-sm text-on-surface focus:border-primary focus:outline-none"
            >
              <option value="en">Language: English</option>
              <option value="hi">भाषा: हिन्दी</option>
              <option value="hinglish">Hinglish</option>
            </select>

            <button
              type="button"
              onClick={resetDemoData}
              className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 rounded-full border border-outline-variant bg-surface text-on-surface-variant font-label text-label-sm hover:border-primary"
            >
              <RotateCcw className="w-3.5 h-3.5" strokeWidth={1.9} aria-hidden="true" />
              <span>Reset demo</span>
            </button>

            <button
              type="button"
              onClick={() => {
                logout();
                router.push("/");
              }}
              className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 rounded-full border border-outline-variant bg-surface text-error font-label text-label-sm hover:bg-error-container"
            >
              <LogOut className="w-3.5 h-3.5" strokeWidth={1.9} aria-hidden="true" />
              <span>Sign out</span>
            </button>
          </div>
        </section>

        {/* Stitch Dark-Green Live Order Card + Grouped Account Menu */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
          {liveOrder ? (
            <div className="lg:col-span-7 glass-dark-green rounded-2xl p-5 text-white flex flex-col justify-between gap-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-accent text-on-accent font-label text-[11px] font-bold">
                  {liveOrder.status === "new"
                    ? "Order Placed"
                    : liveOrder.status === "preparing"
                      ? `Packing · ${liveOrder.estimatedReadyLabel}`
                      : "Ready for Pickup"}
                </span>
                <span className="font-mono text-mono-sm text-white/85">
                  #{liveOrder.id}
                </span>
              </div>

              <div>
                <h2 className="font-headline text-headline-sm font-bold">
                  {liveOrder.storeName}
                </h2>
                <p className="font-body text-body-sm text-white/85 mt-0.5">
                  {liveOrder.items.length} items · ₹{liveOrder.total} · {liveOrder.paymentLabel}
                </p>
              </div>

              {/* 5-step horizontal progress dots */}
              <div className="hidden sm:grid grid-cols-5 gap-2 pt-1">
                {["Placed", "Accepted", "Packing", "Ready", "Collected"].map((lbl, idx) => {
                  const activeIdx =
                    liveOrder.status === "new"
                      ? 0
                      : liveOrder.status === "preparing"
                        ? 2
                        : liveOrder.status === "ready"
                          ? 3
                          : 4;
                  const done = idx <= activeIdx;
                  return (
                    <div key={lbl} className="flex flex-col gap-1">
                      <div className={`h-1.5 rounded-full ${done ? "bg-accent" : "bg-white/25"}`} />
                      <span className={`font-label text-[11px] ${done ? "text-white font-semibold" : "text-white/60"}`}>
                        {lbl}
                      </span>
                    </div>
                  );
                })}
              </div>

              <Link
                href={`/orders/${liveOrder.id}`}
                className="w-full min-h-[46px] rounded-full bg-accent text-on-accent font-label text-label-md font-bold inline-flex items-center justify-center gap-2 hover:opacity-95 transition-opacity shadow-sm"
              >
                <span>Track Order Live</span>
                <ArrowRight className="w-4 h-4" strokeWidth={2.3} aria-hidden="true" />
              </Link>
            </div>
          ) : (
            <div className="lg:col-span-7 glass-card rounded-2xl p-5 flex flex-col justify-center gap-2">
              <h2 className="font-headline text-title-lg font-bold text-on-surface">
                No active orders right now
              </h2>
              <p className="font-body text-body-sm text-on-surface-variant">
                Browse nearby kiranas and place a pickup or delivery order.
              </p>
              <Link
                href="/catalogue"
                className="self-start mt-2 min-h-[42px] px-5 rounded-full bg-primary text-on-primary font-label text-label-sm font-semibold inline-flex items-center gap-1.5"
              >
                <span>Shop groceries</span>
                <ArrowRight className="w-4 h-4" strokeWidth={2} aria-hidden="true" />
              </Link>
            </div>
          )}

          {/* Grouped Navigation Menu Rows (Matches Stitch account_orders_support_mobile) */}
          <div className="lg:col-span-5 glass-strong rounded-2xl p-2 flex flex-col divide-y divide-outline-variant/50">
            <Link
              href="/orders"
              className="flex items-center justify-between gap-3 px-3.5 py-3 rounded-xl hover:bg-white/60 transition-colors"
            >
              <span className="flex items-center gap-3 font-label text-label-md text-on-surface">
                <ReceiptText className="w-4 h-4 text-primary" strokeWidth={2} aria-hidden="true" />
                <span>Past Orders &amp; Invoices</span>
              </span>
              <ChevronRight className="w-4 h-4 text-on-surface-variant" strokeWidth={2} aria-hidden="true" />
            </Link>
            <a
              href="#addresses"
              className="flex items-center justify-between gap-3 px-3.5 py-3 rounded-xl hover:bg-white/60 transition-colors"
            >
              <span className="flex items-center gap-3 font-label text-label-md text-on-surface">
                <MapPinned className="w-4 h-4 text-primary" strokeWidth={2} aria-hidden="true" />
                <span>Saved Delivery Addresses</span>
              </span>
              <ChevronRight className="w-4 h-4 text-on-surface-variant" strokeWidth={2} aria-hidden="true" />
            </a>
            <Link
              href="/lists"
              className="flex items-center justify-between gap-3 px-3.5 py-3 rounded-xl hover:bg-white/60 transition-colors"
            >
              <span className="flex items-center gap-3 font-label text-label-md text-on-surface">
                <ShoppingBag className="w-4 h-4 text-primary" strokeWidth={2} aria-hidden="true" />
                <span>Saved Shopping Lists</span>
              </span>
              <ChevronRight className="w-4 h-4 text-on-surface-variant" strokeWidth={2} aria-hidden="true" />
            </Link>
            <Link
              href="/help"
              className="flex items-center justify-between gap-3 px-3.5 py-3 rounded-xl hover:bg-white/60 transition-colors"
            >
              <span className="flex items-center gap-3 font-label text-label-md text-on-surface">
                <HelpCircle className="w-4 h-4 text-primary" strokeWidth={2} aria-hidden="true" />
                <span>Help, Support &amp; Legal</span>
              </span>
              <ChevronRight className="w-4 h-4 text-on-surface-variant" strokeWidth={2} aria-hidden="true" />
            </Link>
            <div className="flex items-center justify-between gap-3 px-3.5 py-3">
              <span className="flex items-center gap-3 font-label text-label-md text-on-surface">
                <Languages className="w-4 h-4 text-primary" strokeWidth={2} aria-hidden="true" />
                <span>Language (English / हिन्दी)</span>
              </span>
              <span className="font-mono text-[11px] uppercase text-primary font-semibold">
                {language}
              </span>
            </div>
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

        {/* Security & PIN (Customer ID + PIN accounts only) */}
        <CustomerSecurityCard />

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
