"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  CheckCircle2,
  ClipboardCheck,
  ShieldCheck,
  Store as StoreIcon,
} from "lucide-react";
import { BrandLogo } from "@/components/ui/BrandLogo";
import type { ApplicationStatusApi } from "@/lib/auth/types";

interface AdminStoreRow {
  id: string;
  storeCode: string;
  name: string;
  formattedAddress: string;
  approvalStatus: ApplicationStatusApi;
  rejectionReason: string | null;
  additionalInfoNote: string | null;
  isMockSeed: boolean;
  retailer: {
    id: string;
    retailerCode: string;
    ownerName: string;
    mobile: string;
    email: string;
  };
}

const APPROVAL_OPTIONS: { value: ApplicationStatusApi; label: string }[] = [
  { value: "PENDING_VERIFICATION", label: "Pending Verification" },
  { value: "UNDER_REVIEW", label: "Under Review" },
  { value: "APPROVED", label: "Approved" },
  { value: "ADDITIONAL_INFO_REQUIRED", label: "Additional Info Required" },
  { value: "REJECTED", label: "Rejected" },
];

export function AdminConsoleClient() {
  const [stores, setStores] = useState<AdminStoreRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [notesByShop, setNotesByShop] = useState<Record<string, string>>({});
  const [savingId, setSavingId] = useState<string | null>(null);

  const loadStores = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/admin/stores", { credentials: "include" });
      const data = (await res.json()) as { stores?: AdminStoreRow[]; error?: string };
      if (!res.ok) {
        setError(data.error ?? "Unable to load stores.");
        return;
      }
      setStores(data.stores ?? []);
    } catch {
      setError("Network error while loading stores.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    fetch("/api/admin/stores", { credentials: "include" })
      .then(async (res) => {
        const data = (await res.json()) as {
          stores?: AdminStoreRow[];
          error?: string;
        };
        if (!active) return;
        if (!res.ok) {
          setError(data.error ?? "Unable to load stores.");
          return;
        }
        setStores(data.stores ?? []);
      })
      .catch(() => {
        if (active) setError("Network error while loading stores.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleStatusChange = async (
    store: AdminStoreRow,
    status: ApplicationStatusApi
  ) => {
    setSavingId(store.id);
    setError("");
    setNotice("");
    try {
      const res = await fetch(`/api/admin/stores/${store.id}/approval`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          status,
          note: notesByShop[store.id] ?? "",
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(data.error ?? "Failed to update approval status.");
        return;
      }
      setNotice(`${store.name} (${store.storeCode}) updated to ${status}.`);
      await loadStores();
    } catch {
      setError("Network error while updating approval status.");
    } finally {
      setSavingId(null);
    }
  };

  return (
    <div className="min-h-screen bg-background text-on-background flex flex-col">
      <header className="bg-surface border-b border-outline-variant sticky top-0 z-20">
        <div className="max-w-6xl mx-auto px-page-margin md:px-gutter-xl py-gutter-md flex flex-wrap items-center justify-between gap-gutter-md">
          <div className="flex items-center gap-gutter-sm">
            <BrandLogo />
            <div>
              <h1 className="font-headline text-title-lg text-on-surface leading-tight">
                Apna Bazaar · Admin Verification Console
              </h1>
              <p className="font-body text-body-sm text-on-surface-variant">
                Server-protected store verification backed by Supabase Auth &amp; PostgreSQL RBAC
              </p>
            </div>
          </div>

          <div className="flex items-center gap-gutter-sm">
            <span className="inline-flex items-center gap-1.5 px-gutter-sm py-1 rounded-full bg-success-container text-on-success-container font-label text-label-sm">
              <ShieldCheck className="w-3.5 h-3.5" strokeWidth={1.9} aria-hidden="true" />
              <span>Admin Verified</span>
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
            Every approval action is logged in <code>store_approval_logs</code> and enforced server-side. Retailers cannot modify <code>approval_status</code>.
          </p>
        </section>

        {error && (
          <p role="alert" className="rounded-md bg-error-container px-gutter-md py-gutter-sm font-body text-body-sm text-on-error-container">
            {error}
          </p>
        )}

        {notice && (
          <div role="status" className="rounded-md bg-success-container border border-outline-variant px-gutter-md py-gutter-sm flex items-center justify-between gap-gutter-sm text-on-success-container">
            <span className="inline-flex items-center gap-2 font-label text-label-md">
              <CheckCircle2 className="w-4 h-4 shrink-0" strokeWidth={2} aria-hidden="true" />
              {notice}
            </span>
            <button type="button" onClick={() => setNotice("")} className="font-label text-label-sm underline">
              Dismiss
            </button>
          </div>
        )}

        {loading ? (
          <p className="font-body text-body-md text-on-surface-variant">Loading stores...</p>
        ) : (
          <section className="grid grid-cols-1 gap-gutter-md">
            {stores.map((store) => {
              const isApproved = store.approvalStatus === "APPROVED";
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
                          {store.name}{" "}
                          {store.isMockSeed && (
                            <span className="text-label-sm font-label text-on-surface-variant">
                              (Mock seed)
                            </span>
                          )}
                        </h2>
                        <p className="font-body text-body-sm text-on-surface-variant">
                          Owner: {store.retailer.ownerName} ·{" "}
                          <span className="font-mono text-on-surface">{store.storeCode}</span> ·{" "}
                          <span className="font-mono text-on-surface">{store.retailer.retailerCode}</span>
                        </p>
                        <p className="font-body text-body-sm text-on-surface-variant">
                          {store.formattedAddress}
                        </p>
                      </div>
                    </div>

                    <span
                      className={`px-gutter-md py-1 rounded-full font-label text-label-sm ${
                        isApproved
                          ? "bg-success-container text-on-success-container"
                          : store.approvalStatus === "REJECTED"
                            ? "bg-error-container text-on-error-container"
                            : "bg-warning-container text-on-warning-container"
                      }`}
                    >
                      {store.approvalStatus}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-gutter-xs">
                    {APPROVAL_OPTIONS.map((opt) => (
                      <button
                        key={opt.value}
                        type="button"
                        disabled={savingId === store.id}
                        onClick={() => void handleStatusChange(store, opt.value)}
                        className={`min-h-[40px] px-gutter-md py-1.5 rounded font-label text-label-sm border transition-colors disabled:opacity-60 ${
                          store.approvalStatus === opt.value
                            ? "bg-primary text-on-primary border-primary"
                            : "bg-surface text-on-surface border-outline-variant hover:border-primary"
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>

                  <input
                    type="text"
                    value={notesByShop[store.id] ?? ""}
                    onChange={(e) =>
                      setNotesByShop((prev) => ({
                        ...prev,
                        [store.id]: e.target.value,
                      }))
                    }
                    placeholder="Optional note or rejection reason..."
                    className="w-full max-w-lg min-h-[40px] rounded border border-outline-variant bg-surface-container-low px-gutter-md py-1.5 text-body-sm text-on-surface focus:border-primary focus:outline-none"
                  />
                </article>
              );
            })}
          </section>
        )}
      </main>
    </div>
  );
}
