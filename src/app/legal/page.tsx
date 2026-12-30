"use client";

import React from "react";
import Link from "next/link";
import { ArrowLeft, FileText, ShieldCheck } from "lucide-react";
import { CustomerShell } from "@/components/customer/CustomerShell";

const POLICY_SECTIONS = [
  {
    id: "cancellation",
    title: "Cancellation & Refund Policy (Draft Placeholder)",
    body: "Customers may cancel pickup or local delivery orders while the order status remains 'New' prior to packing. Final refund timelines for digital payments will be published upon Phase 2 payment gateway integration.",
  },
  {
    id: "returns",
    title: "Return & Refund Policy (Draft Placeholder)",
    body: "For damaged, expired, or incorrect items supplied by a participating kirana store, replacement or counter adjustments are coordinated directly with the fulfilling shop according to approved marketplace rules.",
  },
  {
    id: "shipping",
    title: "Shipping & Local Delivery Policy (Draft Placeholder)",
    body: "Fulfillment depends on each store's configured pickup counter readiness or local delivery radius. Delivery charges and free-delivery thresholds are set independently by participating stores and shown clearly before checkout.",
  },
  {
    id: "privacy",
    title: "Privacy Policy (Draft Placeholder)",
    body: "Apna Bazaar stores customer addresses, order history, and personal spending analytics privately for the signed-in account. Individual customer shopping histories are never shared with other retailers. No plaintext passwords or OTPs are persisted in browser storage.",
  },
  {
    id: "terms",
    title: "Terms & Conditions (Draft Placeholder)",
    body: "This text serves as a draft placeholder for Apna Bazaar's customer terms of use during Phase 1 frontend development. Official legal terms will replace these drafts prior to commercial launch.",
  },
];

export default function CustomerLegalPage() {
  return (
    <CustomerShell>
      <main className="flex-1 max-w-4xl w-full mx-auto px-page-margin md:px-gutter-xl py-gutter-xl flex flex-col gap-gutter-lg">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <Link
              href="/help"
              className="inline-flex items-center gap-1 font-label text-label-sm text-primary hover:underline mb-2"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to Help Centre</span>
            </Link>
            <h1 className="font-headline text-display-lg-mobile text-on-surface">
              Legal &amp; Policies
            </h1>
            <p className="font-body text-body-sm text-on-surface-variant">
              Draft policy placeholders for Phase 1 frontend prototype review.
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-warning-container text-on-warning-container font-label text-label-sm">
            <FileText className="w-3.5 h-3.5" />
            <span>Draft Policy Content</span>
          </span>
        </div>

        <div className="flex flex-col gap-gutter-md">
          {POLICY_SECTIONS.map((sec) => (
            <section
              key={sec.id}
              id={sec.id}
              className="rounded-md bg-surface border border-outline-variant p-gutter-lg flex flex-col gap-2"
            >
              <h2 className="font-headline text-title-lg text-on-surface flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-primary shrink-0" />
                <span>{sec.title}</span>
              </h2>
              <p className="font-body text-body-md text-on-surface-variant leading-relaxed">
                {sec.body}
              </p>
            </section>
          ))}
        </div>
      </main>
    </CustomerShell>
  );
}
