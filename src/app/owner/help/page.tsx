"use client";

import React, { useState } from "react";
import {
  CheckCircle2,
  ClipboardCheck,
  FileText,
  HelpCircle,
  Mail,
  MessageSquareWarning,
  Package,
  ShieldCheck,
  Store as StoreIcon,
  Warehouse,
} from "lucide-react";
import { OwnerShell } from "@/components/owner/OwnerShell";

export default function OwnerHelpPage() {
  const [problemType, setProblemType] = useState("Order or inventory issue");
  const [details, setDetails] = useState("");
  const [sent, setSent] = useState(false);

  const handleReport = (e: React.FormEvent) => {
    e.preventDefault();
    if (details.trim().length < 5) return;
    setSent(true);
    setDetails("");
  };

  return (
    <OwnerShell
      allowPendingAccess
      title="Retailer Help Centre & Policies"
      subtitle="Store guidelines, verification info, support, and draft partner policies"
    >
      <main className="flex-1 p-page-margin lg:p-gutter-xl max-w-6xl w-full mx-auto flex flex-col gap-section">
        {/* Guidelines Cards */}
        <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-gutter-md">
          <article
            id="registration"
            className="rounded-md bg-surface border border-outline-variant p-gutter-lg flex flex-col gap-2"
          >
            <StoreIcon className="w-5 h-5 text-primary" />
            <h2 className="font-headline text-title-md text-on-surface">
              Shop Registration Guidelines
            </h2>
            <p className="font-body text-body-sm text-on-surface-variant">
              Provide accurate owner contact info, 3–5 clear photographs of
              your storefront and shelves, and your operating hours. GSTIN is
              optional for unregistered kiranas.
            </p>
          </article>

          <article
            id="verification"
            className="rounded-md bg-surface border border-outline-variant p-gutter-lg flex flex-col gap-2"
          >
            <ClipboardCheck className="w-5 h-5 text-primary" />
            <h2 className="font-headline text-title-md text-on-surface">
              Shop Verification Process
            </h2>
            <p className="font-body text-body-sm text-on-surface-variant">
              New shop applications enter Pending Verification and are reviewed
              separately by platform administrators before becoming publicly
              visible to nearby customers.
            </p>
          </article>

          <article
            id="listing"
            className="rounded-md bg-surface border border-outline-variant p-gutter-lg flex flex-col gap-2"
          >
            <Package className="w-5 h-5 text-primary" />
            <h2 className="font-headline text-title-md text-on-surface">
              Product Listing Guidelines
            </h2>
            <p className="font-body text-body-sm text-on-surface-variant">
              Specify exact brand, pack size, grade, and unit so multi-store
              basket price comparison stays fair and accurate across shops.
            </p>
          </article>

          <article
            id="inventory"
            className="rounded-md bg-surface border border-outline-variant p-gutter-lg flex flex-col gap-2"
          >
            <Warehouse className="w-5 h-5 text-primary" />
            <h2 className="font-headline text-title-md text-on-surface">
              Inventory Management Help
            </h2>
            <p className="font-body text-body-sm text-on-surface-variant">
              Log stock-in, stock-out, and perishable wastage from Inventory.
              Advisory reorder suggestions in Sales &amp; Reports never modify
              stock automatically.
            </p>
          </article>

          <article
            id="orders"
            className="rounded-md bg-surface border border-outline-variant p-gutter-lg flex flex-col gap-2"
          >
            <CheckCircle2 className="w-5 h-5 text-primary" />
            <h2 className="font-headline text-title-md text-on-surface">
              Order Management Help
            </h2>
            <p className="font-body text-body-sm text-on-surface-variant">
              Accept incoming orders chronologically, mark bags Ready when
              packed, and mark Collected after counter handover. Cancelling an
              order restores reserved stock.
            </p>
          </article>

          <article
            id="support"
            className="rounded-md bg-surface border border-outline-variant p-gutter-lg flex flex-col gap-2"
          >
            <span id="contact" />
            <Mail className="w-5 h-5 text-primary" />
            <h2 className="font-headline text-title-md text-on-surface">
              Retailer Support &amp; Contact
            </h2>
            <p className="font-body text-body-sm text-on-surface-variant">
              Partner Desk Email: [Configurable Partner Support Email] · Phone:
              [Configurable Partner Helpline Placeholder].
            </p>
          </article>
        </section>

        {/* Partner FAQs */}
        <section
          id="faq"
          className="rounded-md bg-surface border border-outline-variant p-gutter-lg flex flex-col gap-gutter-md"
        >
          <h2 className="font-headline text-title-lg text-on-surface flex items-center gap-2">
            <HelpCircle className="w-5 h-5 text-primary" />
            <span>Retailer FAQs</span>
          </h2>
          <div className="divide-y divide-outline-variant text-body-sm">
            <div className="py-3">
              <h3 className="font-label text-label-md text-on-surface">
                Why does my new shop not appear to customers immediately?
              </h3>
              <p className="text-on-surface-variant mt-1">
                Every newly submitted shop starts in Pending Verification until
                approved by platform administration, protecting marketplace
                quality.
              </p>
            </div>
            <div className="py-3">
              <h3 className="font-label text-label-md text-on-surface">
                How does Owner Copilot work?
              </h3>
              <p className="text-on-surface-variant mt-1">
                Owner Copilot prepares stock updates and summarises metrics in
                English, Hindi, or Hinglish, and always requires your confirmation
                before applying inventory changes.
              </p>
            </div>
          </div>
        </section>

        {/* Partner Policies (Draft Placeholders) */}
        <section className="rounded-md bg-surface border border-outline-variant p-gutter-lg flex flex-col gap-gutter-md">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-headline text-title-lg text-on-surface flex items-center gap-2">
              <FileText className="w-5 h-5 text-primary" />
              <span>Partner Policies (Draft Placeholders)</span>
            </h2>
            <span className="px-2.5 py-0.5 rounded-full bg-warning-container text-on-warning-container font-label text-label-sm">
              Draft Prototype Text
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md text-body-sm">
            <div id="settlement" className="rounded bg-surface-container-low border border-outline-variant p-gutter-md">
              <h3 className="font-label text-label-md text-on-surface">
                Payment &amp; Settlement Information
              </h3>
              <p className="text-on-surface-variant mt-1">
                Cash at pickup settles directly at your counter. Online UPI
                settlement cycles and reconciliation schedules will be configured
                during Phase 2 payment onboarding.
              </p>
            </div>

            <div id="commission" className="rounded bg-surface-container-low border border-outline-variant p-gutter-md">
              <h3 className="font-label text-label-md text-on-surface">
                Commission &amp; Charges Policy
              </h3>
              <p className="text-on-surface-variant mt-1">
                Placeholder fee structure: commission rates and delivery
                facilitation terms are finalised in your signed partner agreement.
              </p>
            </div>

            <div id="terms" className="rounded bg-surface-container-low border border-outline-variant p-gutter-md">
              <h3 className="font-label text-label-md text-on-surface">
                Retailer Terms &amp; Conditions
              </h3>
              <p className="text-on-surface-variant mt-1">
                Retailers agree to display accurate pricing, honour accepted
                pickup/delivery commitments, and keep product hygiene standards.
              </p>
            </div>

            <div id="privacy" className="rounded bg-surface-container-low border border-outline-variant p-gutter-md">
              <span id="security" />
              <h3 className="font-label text-label-md text-on-surface flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-primary" />
                <span>Privacy, Data Protection &amp; Security</span>
              </h3>
              <p className="text-on-surface-variant mt-1">
                Each retailer&apos;s order queue, costs, and sales reports remain
                isolated to their shop. Regional demand insights use aggregated,
                anonymised data only.
              </p>
            </div>

            <div id="suspension" className="rounded bg-surface-container-low border border-outline-variant p-gutter-md md:col-span-2">
              <h3 className="font-label text-label-md text-on-surface">
                Shop Suspension &amp; Termination Policy
              </h3>
              <p className="text-on-surface-variant mt-1">
                Marketplace listings may be paused or moved to Additional
                Information Required if inaccurate details or repeated order
                failures occur. Draft policy for Phase 1 demonstration.
              </p>
            </div>
          </div>
        </section>

        {/* Report a Problem & About */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg">
          <form
            id="report"
            onSubmit={handleReport}
            className="lg:col-span-7 rounded-md bg-surface border border-outline-variant p-gutter-lg flex flex-col gap-gutter-sm"
          >
            <h2 className="font-headline text-title-lg text-on-surface flex items-center gap-2">
              <MessageSquareWarning className="w-5 h-5 text-primary" />
              <span>Report a Problem</span>
            </h2>
            <select
              value={problemType}
              onChange={(e) => setProblemType(e.target.value)}
              className="rounded border border-outline-variant bg-surface px-gutter-md py-2 text-body-md"
            >
              <option>Order or inventory issue</option>
              <option>Shop profile or approval query</option>
              <option>Reports / analytics question</option>
            </select>
            <textarea
              rows={3}
              value={details}
              onChange={(e) => setDetails(e.target.value)}
              placeholder="Describe the issue for Partner Support..."
              className="rounded border border-outline-variant bg-surface px-gutter-md py-2 text-body-md"
            />
            {sent && (
              <p role="status" className="font-label text-label-sm text-success">
                Problem draft logged locally (Phase 2 support integration pending).
              </p>
            )}
            <button
              type="submit"
              className="self-start px-gutter-lg py-2 rounded bg-primary text-on-primary font-label text-label-md"
            >
              Submit support ticket
            </button>
          </form>

          <div
            id="about"
            className="lg:col-span-5 rounded-md bg-surface border border-outline-variant p-gutter-lg flex flex-col gap-2"
          >
            <h2 className="font-headline text-title-lg text-on-surface">
              About Apna Bazaar Partner Portal
            </h2>
            <p className="font-body text-body-sm text-on-surface-variant leading-relaxed">
              Built for Indian neighbourhood kirana shops and local provision
              marts to digitise inventory, publish daily fresh produce, and grow
              repeat neighbourhood orders without losing personal counter trust.
            </p>
          </div>
        </section>
      </main>
    </OwnerShell>
  );
}
