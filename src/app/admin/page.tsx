"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  CheckCircle2,
  ClipboardCheck,
  ShieldAlert,
  Store as StoreIcon,
} from "lucide-react";
import { BrandLogo } from "@/components/ui/BrandLogo";
import { useStore } from "@/context/StoreContext";
import { ApplicationStatus } from "@/types";

const APPROVAL_STATUS_OPTIONS: ApplicationStatus[] = [
  "Pending Verification",
  "Under Review",
  "Approved",
  "Additional Information Required",
  "Rejected",
];

export default function PrototypeAdminDashboardPage() {
  const { stores, retailers, updateRetailerApprovalStatus } = useStore();
  const [notesByShop, setNotesByShop] = useState<Record<string, string>>({});
  const [notice, setNotice] = useState("");

  return (
    <div className="min-h-screen bg-background text-on-background flex flex-col">
      <header className="bg-surface border-b border-outline-variant sticky top-0 z-20">
        <div className="max-w-6xl mx-auto px-page-margin md:px-gutter-xl py-gutter-md flex flex-wrap items-center justify-between gap-gutter-md">
          <div className="flex items-center gap-gutter-sm">
            <BrandLogo />
            <div>
              <h1 className="font-headline text-title-lg text-on-surface leading-tight">
                Apna Bazaar · Platform Verification Console
              </h1>
              <p className="font-body text-body-sm text-on-surface-variant">
                Development-only admin simulator for approving or reviewing retailer applications
              </p>
            </div>
          </div>

          <div className="flex items-center gap-gutter-sm">
            <span className="inline-flex items-center gap-1.5 px-gutter-sm py-1 rounded-full bg-warning-container text-on-warning-container font-label text-label-sm">
              <ShieldAlert className="w-3.5 h-3.5" strokeWidth={1.9} aria-hidden="true" />
              <span>Dev-only simulator</span>
            </span>
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 px-gutter-md py-1.5 rounded border border-outline-variant bg-surface text-on-surface font-label text-label-md hover:border-primary"
            >
              <ArrowLeft className="w-4 h-4" strokeWidth={1.9} aria-hidden="true" />
              <span>Role selection</span>
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-page-margin md:px-gutter-xl py-gutter-xl flex flex-col gap-gutter-lg">
        <section className="rounded-md bg-surface-container-low border border-outline-variant p-gutter-md flex items-start gap-gutter-sm">
          <ClipboardCheck className="w-5 h-5 text-primary shrink-0 mt-0.5" strokeWidth={1.9} aria-hidden="true" />
          <p className="font-body text-body-sm text-on-surface-variant">
            Retailer dashboards do not show approval controls. Use this separate administrator route to simulate verification states (Pending Verification, Under Review, Approved, Additional Information Required, or Rejected). Only approved shops appear in the public customer marketplace.
          </p>
        </section>

        {notice && (
          <div
            role="status"
            className="rounded-md bg-success-container border border-outline-variant px-gutter-md py-gutter-sm flex items-center justify-between gap-gutter-sm text-on-success-container"
          >
            <span className="inline-flex items-center gap-2 font-label text-label-md">
              <CheckCircle2 className="w-4 h-4 shrink-0" strokeWidth={2} aria-hidden="true" />
              {notice}
            </span>
            <button
              type="button"
              onClick={() => setNotice("")}
              className="font-label text-label-sm underline"
            >
              Dismiss
            </button>
          </div>
        )}

        <section className="grid grid-cols-1 gap-gutter-md">
          {stores.map((store) => {
            const owner = retailers.find((r) => r.shopId === store.id);
            const noteValue = notesByShop[store.id] ?? "";
            const isApproved = store.approvalStatus === "Approved";
            return (
              <article
                key={store.id}
                className="rounded-md bg-surface border border-outline-variant p-gutter-lg flex flex-col gap-gutter-md"
              >
                <div className="flex flex-wrap items-start justify-between gap-gutter-md">
                  <div className="flex items-start gap-gutter-sm min-w-0">
                    <div className="w-10 h-10 rounded bg-secondary-container text-primary flex items-center justify-center shrink-0">
                      <StoreIcon className="w-5 h-5" strokeWidth={1.85} aria-hidden="true" />
                    </div>
                    <div className="min-w-0">
                      <h2 className="font-headline text-title-lg text-on-surface">
                        {store.name}
                      </h2>
                      <p className="font-body text-body-sm text-on-surface-variant">
                        Owner: {owner?.ownerName ?? "—"} ·{" "}
                        <span className="font-mono text-on-surface">{store.id}</span>
                        {owner ? (
                          <>
                            {" "}
                            · <span className="font-mono text-on-surface">{owner.id}</span>
                          </>
                        ) : null}
                      </p>
                      <p className="font-body text-body-sm text-on-surface-variant">
                        {store.address.formatted}
                      </p>
                    </div>
                  </div>

                  <span
                    className={`px-gutter-md py-1 rounded-full font-label text-label-sm ${
                      isApproved
                        ? "bg-success-container text-on-success-container"
                        : store.approvalStatus === "Rejected"
                          ? "bg-error-container text-on-error-container"
                          : "bg-warning-container text-on-warning-container"
                    }`}
                  >
                    {store.approvalStatus}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-gutter-xs">
                  {APPROVAL_STATUS_OPTIONS.map((statusOption) => (
                    <button
                      key={statusOption}
                      type="button"
                      onClick={() => {
                        updateRetailerApprovalStatus(
                          store.id,
                          statusOption,
                          noteValue
                        );
                        setNotice(
                          `${store.name} (${store.id}) updated to "${statusOption}".`
                        );
                      }}
                      className={`px-gutter-md py-1.5 rounded font-label text-label-sm border transition-colors ${
                        store.approvalStatus === statusOption
                          ? "bg-primary text-on-primary border-primary"
                          : "bg-surface text-on-surface border-outline-variant hover:border-primary"
                      }`}
                    >
                      {statusOption}
                    </button>
                  ))}
                </div>

                <div className="flex flex-col sm:flex-row sm:items-center gap-gutter-sm">
                  <input
                    type="text"
                    value={noteValue}
                    onChange={(e) =>
                      setNotesByShop((prev) => ({
                        ...prev,
                        [store.id]: e.target.value,
                      }))
                    }
                    placeholder="Optional note or rejection reason..."
                    className="flex-1 max-w-lg rounded border border-outline-variant bg-surface-container-low px-gutter-md py-1.5 text-body-sm text-on-surface focus:border-primary focus:outline-none"
                  />
                  {store.rejectionReason && (
                    <span className="font-body text-body-sm text-error">
                      Current note: {store.rejectionReason}
                    </span>
                  )}
                  {store.additionalInfoNote && (
                    <span className="font-body text-body-sm text-on-warning-container">
                      Current note: {store.additionalInfoNote}
                    </span>
                  )}
                </div>
              </article>
            );
          })}
        </section>
      </main>
    </div>
  );
}
