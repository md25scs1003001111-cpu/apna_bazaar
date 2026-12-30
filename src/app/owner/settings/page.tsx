"use client";

import React, { useState } from "react";
import { CheckCircle2 } from "lucide-react";
import { OwnerShell } from "@/components/owner/OwnerShell";
import { useStore } from "@/context/StoreContext";

export default function OwnerSettingsPage() {
  const { storeSettings, updateStoreSettings } = useStore();

  const [shopName, setShopName] = useState(storeSettings.name);
  const [contactPhone, setContactPhone] = useState(storeSettings.contactPhone);
  const [formattedAddress, setFormattedAddress] = useState(
    storeSettings.address.formatted
  );
  const [openingTime, setOpeningTime] = useState(storeSettings.openingTime);
  const [closingTime, setClosingTime] = useState(storeSettings.closingTime);
  const [defaultPrepTime, setDefaultPrepTime] = useState(
    storeSettings.defaultPrepTime
  );
  const [isOpen, setIsOpen] = useState(storeSettings.isOpen);
  const [dashboardLanguage, setDashboardLanguage] = useState(
    storeSettings.dashboardLanguage
  );
  const [smsOrderAlert, setSmsOrderAlert] = useState(
    storeSettings.smsOrderAlert
  );
  const [morningStockSummary, setMorningStockSummary] = useState(
    storeSettings.morningStockSummary
  );
  const [savedBanner, setSavedBanner] = useState(false);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    updateStoreSettings({
      name: shopName,
      shortName: `${shopName.split("&")[0].trim()}, ${storeSettings.address.area}`,
      contactPhone,
      address: {
        ...storeSettings.address,
        formatted: formattedAddress,
      },
      openingTime,
      closingTime,
      defaultPrepTime,
      isOpen,
      dashboardLanguage,
      smsOrderAlert,
      morningStockSummary,
    });
    setSavedBanner(true);
    setTimeout(() => setSavedBanner(false), 3000);
  };

  return (
    <OwnerShell
      title="Store Settings"
      subtitle={`Configure ${storeSettings.name} hours, pickup availability, and notifications`}
      headerActions={
        <button
          type="submit"
          form="store-settings-form"
          className="px-gutter-lg py-gutter-sm rounded bg-primary text-on-primary font-label text-label-md hover:opacity-90"
        >
          Save settings
        </button>
      }
    >
      <main className="flex-1 p-page-margin lg:p-gutter-xl max-w-4xl w-full mx-auto flex flex-col gap-gutter-lg">
        {savedBanner && (
          <div
            role="status"
            className="rounded-md bg-success-container border border-outline-variant p-gutter-md flex items-center gap-gutter-sm text-on-success-container"
          >
            <CheckCircle2 className="w-5 h-5 shrink-0" strokeWidth={1.9} aria-hidden="true" />
            <span className="font-label text-label-md">
              Store settings saved for {shopName}. Customer storefront status
              updated.
            </span>
          </div>
        )}

        <form
          id="store-settings-form"
          onSubmit={handleSave}
          className="flex flex-col gap-gutter-lg"
        >
          {/* Store Information */}
          <section
            id="profile"
            className="rounded-md bg-surface border border-outline-variant p-gutter-lg flex flex-col gap-gutter-md"
          >
            <h2 className="font-headline text-title-lg text-on-surface">
              Shop details &amp; profile
            </h2>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md">
              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-on-surface">
                  Shop name
                </span>
                <input
                  type="text"
                  value={shopName}
                  onChange={(e) => setShopName(e.target.value)}
                  className="w-full rounded border border-outline-variant bg-surface px-gutter-md py-gutter-sm text-body-md text-on-surface focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                />
              </label>

              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-on-surface">
                  Contact phone
                </span>
                <input
                  type="tel"
                  value={contactPhone}
                  onChange={(e) => setContactPhone(e.target.value)}
                  className="w-full rounded border border-outline-variant bg-surface px-gutter-md py-gutter-sm text-body-md text-on-surface tabular-nums focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                />
              </label>
            </div>

            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-on-surface">
                Store address
              </span>
              <input
                type="text"
                value={formattedAddress}
                onChange={(e) => setFormattedAddress(e.target.value)}
                className="w-full rounded border border-outline-variant bg-surface px-gutter-md py-gutter-sm text-body-md text-on-surface focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
              />
            </label>
          </section>

          {/* Hours & Pickup Controls */}
          <section className="rounded-md bg-surface border border-outline-variant p-gutter-lg flex flex-col gap-gutter-md">
            <h2 className="font-headline text-title-lg text-on-surface">
              Hours &amp; order acceptance
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-gutter-md">
              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-on-surface">
                  Opening time
                </span>
                <input
                  type="text"
                  value={openingTime}
                  onChange={(e) => setOpeningTime(e.target.value)}
                  className="w-full rounded border border-outline-variant bg-surface px-gutter-md py-gutter-sm text-body-md text-on-surface"
                />
              </label>

              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-on-surface">
                  Closing time
                </span>
                <input
                  type="text"
                  value={closingTime}
                  onChange={(e) => setClosingTime(e.target.value)}
                  className="w-full rounded border border-outline-variant bg-surface px-gutter-md py-gutter-sm text-body-md text-on-surface"
                />
              </label>

              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-on-surface">
                  Default prep time
                </span>
                <select
                  value={defaultPrepTime}
                  onChange={(e) => setDefaultPrepTime(e.target.value)}
                  className="w-full rounded border border-outline-variant bg-surface px-gutter-md py-gutter-sm text-body-md text-on-surface"
                >
                  <option value="15–20 mins">15–20 mins</option>
                  <option value="25–30 mins">25–30 mins</option>
                  <option value="45 mins">45 mins</option>
                </select>
              </label>
            </div>

            <label className="flex items-center justify-between gap-gutter-md p-gutter-md rounded bg-surface-container-low border border-outline-variant cursor-pointer">
              <div>
                <span className="font-label text-label-lg text-on-surface block">
                  Store open &amp; accepting online orders
                </span>
                <span className="font-body text-body-sm text-on-surface-variant">
                  Pause during afternoon break or stocktaking
                </span>
              </div>
              <input
                type="checkbox"
                checked={isOpen}
                onChange={(e) => setIsOpen(e.target.checked)}
                className="w-5 h-5 rounded border-outline-variant text-primary focus:ring-primary"
              />
            </label>
          </section>

          {/* Language & Notifications */}
          <section className="rounded-md bg-surface border border-outline-variant p-gutter-lg flex flex-col gap-gutter-md">
            <h2 className="font-headline text-title-lg text-on-surface">
              Language &amp; notifications
            </h2>

            <label className="flex flex-col gap-gutter-xs max-w-xs">
              <span className="font-label text-label-md text-on-surface">
                Owner dashboard language
              </span>
              <select
                value={dashboardLanguage}
                onChange={(e) => setDashboardLanguage(e.target.value)}
                className="w-full rounded border border-outline-variant bg-surface px-gutter-md py-gutter-sm text-body-md text-on-surface"
              >
                <option value="English">English</option>
                <option value="हिन्दी (Hindi)">हिन्दी (Hindi)</option>
                <option value="Hinglish">Hinglish</option>
              </select>
            </label>

            <label className="flex items-center gap-gutter-sm cursor-pointer">
              <input
                type="checkbox"
                checked={smsOrderAlert}
                onChange={(e) => setSmsOrderAlert(e.target.checked)}
                className="rounded border-outline-variant text-primary focus:ring-primary"
              />
              <span className="font-body text-body-md text-on-surface">
                SMS &amp; WhatsApp alert on new customer orders
              </span>
            </label>

            <label className="flex items-center gap-gutter-sm cursor-pointer">
              <input
                type="checkbox"
                checked={morningStockSummary}
                onChange={(e) => setMorningStockSummary(e.target.checked)}
                className="rounded border-outline-variant text-primary focus:ring-primary"
              />
              <span className="font-body text-body-md text-on-surface">
                Daily morning low-stock summary
              </span>
            </label>
          </section>
        </form>
      </main>
    </OwnerShell>
  );
}
