"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowLeft, Banknote, QrCode, ShoppingBasket, Store as StoreIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { EmptyState } from "@/components/ui/EmptyState";
import { useStore } from "@/context/StoreContext";
import { FulfillmentType, PaymentMethod, PickupSlot } from "@/types";

const PICKUP_SLOTS: PickupSlot[] = [
  "In 20 mins",
  "5:00 – 6:00 PM",
  "7:00 – 8:00 PM",
];

export default function CheckoutPage() {
  const router = useRouter();
  const {
    session,
    cart,
    cartTotals,
    selectedStore,
    basketComparisons,
    splitBasketSuggestion,
    customerProfile,
    placeOrder,
  } = useStore();

  const [customerName, setCustomerName] = useState(customerProfile.name);
  const [customerPhone, setCustomerPhone] = useState(customerProfile.phone);
  const [fulfillmentType, setFulfillmentType] =
    useState<FulfillmentType>("pickup");
  const defaultAddress =
    customerProfile.addresses.find((a) => a.isDefault) ??
    customerProfile.addresses[0];
  const [selectedAddressId, setSelectedAddressId] = useState(
    defaultAddress?.id ?? ""
  );
  const [pickupSlot, setPickupSlot] = useState<PickupSlot>("In 20 mins");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("upi");
  const [errors, setErrors] = useState<{ name?: string; phone?: string }>({});

  if (session.role === "retailer") {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-page-margin">
        <div className="max-w-md rounded-lg bg-surface border border-outline-variant p-gutter-xl text-center flex flex-col gap-gutter-md">
          <h1 className="font-headline text-title-lg text-on-surface">
            Retailer session active
          </h1>
          <p className="font-body text-body-md text-on-surface-variant">
            Switch to a Customer account at the role-selection screen to place a
            customer order.
          </p>
          <Link
            href="/owner"
            className="px-gutter-lg py-gutter-sm rounded bg-primary text-on-primary font-label text-label-md"
          >
            Return to Retailer Dashboard
          </Link>
        </div>
      </div>
    );
  }

  const isSplit = Boolean(cart.splitPlanAccepted && splitBasketSuggestion);
  const canHomeDeliver = !isSplit && selectedStore.services.homeDelivery;
  const activeComparison = basketComparisons.find(
    (c) => c.store.id === selectedStore.id
  );
  const deliveryFee =
    fulfillmentType === "delivery" && canHomeDeliver
      ? (activeComparison?.deliveryFee ?? selectedStore.deliveryCharge)
      : 0;
  const amountPayable =
    (isSplit && splitBasketSuggestion
      ? splitBasketSuggestion.finalCombinedCost
      : cartTotals.total) + deliveryFee;

  const chosenAddress = customerProfile.addresses.find(
    (a) => a.id === selectedAddressId
  );

  const validateAndSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSplit && !selectedStore.isOpen) return;

    const nextErrors: { name?: string; phone?: string } = {};
    if (customerName.trim().length < 2) {
      nextErrors.name = "Please enter your full name for order collection.";
    }
    const digits = customerPhone.replace(/\D/g, "");
    if (digits.length < 10) {
      nextErrors.phone = "Please enter a valid 10-digit mobile number.";
    }
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    setErrors({});
    const placedOrders = placeOrder({
      customerName,
      customerPhone,
      fulfillmentType: canHomeDeliver ? fulfillmentType : "pickup",
      deliveryAddressLabel: chosenAddress
        ? `${chosenAddress.houseNumber}, ${chosenAddress.street}, ${chosenAddress.area} ${chosenAddress.pinCode}`
        : undefined,
      pickupSlot,
      paymentMethod,
    });

    if (placedOrders.length > 0) {
      const ids = placedOrders.map((o) => o.id).join(",");
      router.push(`/order-confirmation?orderIds=${encodeURIComponent(ids)}`);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-background text-on-background">
      {/* Task Flow Back Header */}
      <header className="sticky top-0 z-30 bg-surface border-b border-outline-variant">
        <div className="max-w-5xl mx-auto px-page-margin md:px-gutter-xl py-gutter-md flex items-center justify-between gap-gutter-sm">
          <Link
            href="/cart"
            aria-label="Back to cart"
            className="inline-flex items-center gap-gutter-xs text-on-surface hover:text-primary"
          >
            <ArrowLeft className="w-[18px] h-[18px]" strokeWidth={1.9} aria-hidden="true" />
            <span className="font-label text-label-lg">Back</span>
          </Link>
          <span className="font-headline text-title-md text-on-surface">
            Checkout
          </span>
          <span className="font-label text-label-sm text-primary">Step 2 of 2</span>
        </div>
      </header>

      <main className="flex-1 max-w-5xl w-full mx-auto px-page-margin md:px-gutter-xl py-gutter-lg">
        {cartTotals.detailedItems.length === 0 ? (
          <EmptyState
            icon={<ShoppingBasket className="w-7 h-7" strokeWidth={1.75} />}
            title="Your basket is empty"
            description="Add groceries to your basket before choosing pickup or delivery."
            actionLabel="Browse daily staples"
            actionHref="/catalogue"
            className="max-w-md mx-auto my-gutter-xl"
          />
        ) : (
          <form
            onSubmit={validateAndSubmit}
            className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-xl items-start"
            noValidate
          >
            <div className="lg:col-span-7 flex flex-col gap-gutter-lg">
              <h1 className="font-headline text-display-lg-mobile text-on-surface">
                {canHomeDeliver ? "Pickup / Delivery & Payment" : "Pickup & Payment"}
              </h1>

              {!isSplit && !selectedStore.isOpen && (
                <div
                  role="alert"
                  className="rounded-md bg-error-container border border-outline-variant p-gutter-md flex items-center gap-gutter-sm text-on-error-container"
                >
                  <StoreIcon
                    className="w-5 h-5 shrink-0"
                    strokeWidth={1.9}
                    aria-hidden="true"
                  />
                  <span className="font-label text-label-md">
                    {selectedStore.name} is currently closed and paused for new
                    orders. Choose another open store in your basket.
                  </span>
                </div>
              )}

              {/* Customer Details */}
              <section className="rounded-md bg-surface border border-outline-variant p-gutter-lg flex flex-col gap-gutter-md">
                <h2 className="font-headline text-title-md text-on-surface">
                  Customer details
                </h2>

                <label className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-md text-on-surface">
                    Full name
                  </span>
                  <input
                    type="text"
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    aria-invalid={Boolean(errors.name)}
                    className={`w-full rounded border bg-surface px-gutter-md py-gutter-sm text-body-md text-on-surface focus:outline-none focus:ring-1 ${
                      errors.name
                        ? "border-error focus:border-error focus:ring-error"
                        : "border-outline-variant focus:border-primary focus:ring-primary"
                    }`}
                  />
                  {errors.name && (
                    <span
                      role="alert"
                      className="font-body text-body-sm text-error"
                    >
                      {errors.name}
                    </span>
                  )}
                </label>

                <label className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-md text-on-surface">
                    Mobile number
                  </span>
                  <input
                    type="tel"
                    inputMode="numeric"
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    aria-invalid={Boolean(errors.phone)}
                    className={`w-full rounded border bg-surface px-gutter-md py-gutter-sm text-body-md text-on-surface tabular-nums focus:outline-none focus:ring-1 ${
                      errors.phone
                        ? "border-error focus:border-error focus:ring-error"
                        : "border-outline-variant focus:border-primary focus:ring-primary"
                    }`}
                  />
                  {errors.phone ? (
                    <span
                      role="alert"
                      className="font-body text-body-sm text-error"
                    >
                      {errors.phone}
                    </span>
                  ) : (
                    <span className="font-body text-body-sm text-on-surface-variant">
                      We&apos;ll send an SMS/WhatsApp alert when your bag is
                      ready
                    </span>
                  )}
                </label>
              </section>

              {/* Collect at Shop / Delivery */}
              <section className="rounded-md bg-surface border border-outline-variant p-gutter-lg flex flex-col gap-gutter-md">
                <div className="flex items-start justify-between gap-gutter-sm">
                  <div>
                    <h2 className="font-headline text-title-md text-on-surface">
                      {isSplit
                        ? "Split basket pickup"
                        : fulfillmentType === "delivery"
                          ? "Home delivery"
                          : "Collect at shop"}
                    </h2>
                    <p className="font-body text-body-sm text-on-surface-variant">
                      {isSplit && splitBasketSuggestion
                        ? splitBasketSuggestion.allocations
                            .map((a) => a.store.name)
                            .join(" + ")
                        : selectedStore.address.formatted}
                    </p>
                  </div>
                  <span className="px-gutter-sm py-0.5 rounded-full bg-success-container text-on-success-container font-label text-label-sm">
                    {deliveryFee === 0 ? "Free" : `₹${deliveryFee}`}
                  </span>
                </div>

                {canHomeDeliver && (
                  <div className="grid grid-cols-2 gap-gutter-sm">
                    <button
                      type="button"
                      onClick={() => setFulfillmentType("pickup")}
                      className={`p-gutter-sm rounded font-label text-label-md border ${
                        fulfillmentType === "pickup"
                          ? "border-2 border-primary bg-secondary-container text-on-secondary-container"
                          : "border-outline-variant bg-surface text-on-surface"
                      }`}
                    >
                      In-store pickup (Free)
                    </button>
                    <button
                      type="button"
                      onClick={() => setFulfillmentType("delivery")}
                      className={`p-gutter-sm rounded font-label text-label-md border ${
                        fulfillmentType === "delivery"
                          ? "border-2 border-primary bg-secondary-container text-on-secondary-container"
                          : "border-outline-variant bg-surface text-on-surface"
                      }`}
                    >
                      Home delivery (
                      {activeComparison?.deliveryFee === 0
                        ? "Free"
                        : `₹${activeComparison?.deliveryFee ?? selectedStore.deliveryCharge}`}
                      )
                    </button>
                  </div>
                )}

                {fulfillmentType === "delivery" &&
                  canHomeDeliver &&
                  customerProfile.addresses.length > 0 && (
                    <div className="flex flex-col gap-gutter-xs">
                      <span className="font-label text-label-md text-on-surface">
                        Delivery address
                      </span>
                      <select
                        value={selectedAddressId}
                        onChange={(e) => setSelectedAddressId(e.target.value)}
                        className="w-full rounded border border-outline-variant bg-surface px-gutter-md py-gutter-sm text-body-md text-on-surface"
                      >
                        {customerProfile.addresses.map((addr) => (
                          <option key={addr.id} value={addr.id}>
                            [{addr.addressType}] {addr.houseNumber},{" "}
                            {addr.street}, {addr.area} ({addr.pinCode})
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                <div className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-md text-on-surface">
                    Preferred time slot
                  </span>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-gutter-sm">
                    {PICKUP_SLOTS.map((slot) => {
                      const active = pickupSlot === slot;
                      return (
                        <label
                          key={slot}
                          className={`flex items-center justify-center gap-gutter-xs p-gutter-sm rounded cursor-pointer transition-colors duration-state-change ${
                            active
                              ? "border-2 border-primary bg-secondary-container text-on-secondary-container"
                              : "border border-outline-variant bg-surface text-on-surface hover:border-primary"
                          }`}
                        >
                          <input
                            type="radio"
                            name="pickup_slot"
                            checked={active}
                            onChange={() => setPickupSlot(slot)}
                            className="sr-only"
                          />
                          <span className="font-label text-label-md">
                            {slot}
                          </span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              </section>

              {/* Payment Method (UI selection only) */}
              <section className="rounded-md bg-surface border border-outline-variant p-gutter-lg flex flex-col gap-gutter-md">
                <div className="flex items-center justify-between gap-gutter-sm">
                  <h2 className="font-headline text-title-md text-on-surface">
                    Payment method
                  </h2>
                  <span className="font-body text-body-sm text-on-surface-variant">
                    Demo selection only
                  </span>
                </div>

                <div className="flex flex-col gap-gutter-sm">
                  <label
                    className={`flex items-center justify-between gap-gutter-sm p-gutter-md rounded cursor-pointer transition-colors duration-state-change ${
                      paymentMethod === "upi"
                        ? "border-2 border-primary bg-secondary-container"
                        : "border border-outline-variant bg-surface hover:border-primary"
                    }`}
                  >
                    <div className="flex items-center gap-gutter-sm">
                      <input
                        type="radio"
                        name="payment"
                        checked={paymentMethod === "upi"}
                        onChange={() => setPaymentMethod("upi")}
                        className="text-primary focus:ring-primary"
                      />
                      <div>
                        <span className="font-label text-label-lg text-on-surface block">
                          UPI Payment (GPay, PhonePe, Paytm)
                        </span>
                        <span className="font-body text-body-sm text-on-surface-variant">
                          Pay now or scan counter QR (simulated)
                        </span>
                      </div>
                    </div>
                    <QrCode
                      className={`w-5 h-5 ${
                        paymentMethod === "upi"
                          ? "text-primary"
                          : "text-on-surface-variant"
                      }`}
                      strokeWidth={1.85}
                      aria-hidden="true"
                    />
                  </label>

                  <label
                    className={`flex items-center justify-between gap-gutter-sm p-gutter-md rounded cursor-pointer transition-colors duration-state-change ${
                      paymentMethod === "cash"
                        ? "border-2 border-primary bg-secondary-container"
                        : "border border-outline-variant bg-surface hover:border-primary"
                    }`}
                  >
                    <div className="flex items-center gap-gutter-sm">
                      <input
                        type="radio"
                        name="payment"
                        checked={paymentMethod === "cash"}
                        onChange={() => setPaymentMethod("cash")}
                        className="text-primary focus:ring-primary"
                      />
                      <div>
                        <span className="font-label text-label-lg text-on-surface block">
                          {fulfillmentType === "delivery" && canHomeDeliver
                            ? "Cash on delivery"
                            : "Cash at pickup"}
                        </span>
                        <span className="font-body text-body-sm text-on-surface-variant">
                          Pay directly on collection
                        </span>
                      </div>
                    </div>
                    <Banknote
                      className={`w-5 h-5 ${
                        paymentMethod === "cash"
                          ? "text-primary"
                          : "text-on-surface-variant"
                      }`}
                      strokeWidth={1.85}
                      aria-hidden="true"
                    />
                  </label>
                </div>
              </section>
            </div>

            {/* Order Summary */}
            <aside className="lg:col-span-5 rounded-md bg-surface border border-outline-variant p-gutter-lg flex flex-col gap-gutter-md">
              <h2 className="font-headline text-title-lg text-on-surface tabular-nums">
                Order summary ({cartTotals.itemCount}{" "}
                {cartTotals.itemCount === 1 ? "item" : "items"})
              </h2>

              <div className="divide-y divide-outline-variant text-body-md">
                {cartTotals.detailedItems.map(
                  ({ product, quantity, lineTotal }) => (
                    <div
                      key={product.id}
                      className="py-gutter-sm flex items-center justify-between gap-gutter-sm"
                    >
                      <span className="font-body text-body-md text-on-surface">
                        {product.name} ({product.packSize}) × {quantity}
                      </span>
                      <span className="font-body text-body-md text-on-surface tabular-nums shrink-0">
                        ₹{lineTotal}
                      </span>
                    </div>
                  )
                )}
              </div>

              <div className="border-t border-outline-variant pt-gutter-sm flex flex-col gap-gutter-xs">
                <div className="flex items-center justify-between">
                  <span className="font-body text-body-md text-on-surface-variant tabular-nums">
                    Delivery / Pickup fee
                  </span>
                  <span className="font-body text-body-md text-on-surface tabular-nums">
                    {deliveryFee === 0 ? "Free" : `₹${deliveryFee}`}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="font-body text-title-md text-on-surface font-semibold">
                    Amount payable
                  </span>
                  <span className="font-headline text-headline-md text-on-surface tabular-nums">
                    ₹{amountPayable}
                  </span>
                </div>
              </div>

              <button
                type="submit"
                disabled={!isSplit && !selectedStore.isOpen}
                className="w-full inline-flex items-center justify-center gap-gutter-sm px-gutter-lg min-h-[44px] rounded bg-primary text-on-primary font-label text-label-lg hover:opacity-90 transition-colors duration-state-change tabular-nums disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {!isSplit && !selectedStore.isOpen
                  ? "Store paused"
                  : isSplit
                    ? `Place split orders · ₹${amountPayable}`
                    : `Place order · ₹${amountPayable}`}
              </button>
            </aside>
          </form>
        )}
      </main>
    </div>
  );
}
