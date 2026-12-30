"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  CreditCard,
  HelpCircle,
  Info,
  Mail,
  MessageSquareWarning,
  Package,
  Search,
  ShieldCheck,
} from "lucide-react";
import { CustomerShell } from "@/components/customer/CustomerShell";
import { ApnaBazaarAssistantAvatar } from "@/components/ui/ApnaBazaarAssistantAvatar";

const CUSTOMER_FAQS = [
  {
    q: "How does multi-store basket comparison work?",
    a: "Add daily items to your general cart first, then open Cart → Compare Basket Prices. Apna Bazaar compares identical products (matching brand, grade, pack size, and unit) across approved nearby shops and flags any missing items.",
  },
  {
    q: "How do I change or add a delivery address?",
    a: "Go to My Account → Saved Addresses to add Home, Work, or Other addresses and choose your default address.",
  },
  {
    q: "Can I cancel an order after placing it?",
    a: "Orders with status 'New' can be cancelled directly from your Order Tracking page, which restores reserved stock in this prototype.",
  },
  {
    q: "Are OTPs, online payments, or GPS lookups connected to live services?",
    a: "No. This Phase 1 frontend prototype simulates OTP codes, payment method selections, and local demo data without backend APIs.",
  },
];

export default function CustomerHelpPage() {
  const [faqSearch, setFaqSearch] = useState("");
  const [issueTopic, setIssueTopic] = useState("Order or missing item");
  const [issueDetails, setIssueDetails] = useState("");
  const [submitted, setSubmitted] = useState(false);

  const filteredFaqs = useMemo(() => {
    const q = faqSearch.trim().toLowerCase();
    if (!q) return CUSTOMER_FAQS;
    return CUSTOMER_FAQS.filter(
      (f) => f.q.toLowerCase().includes(q) || f.a.toLowerCase().includes(q)
    );
  }, [faqSearch]);

  const handleSubmitIssue = (e: React.FormEvent) => {
    e.preventDefault();
    if (issueDetails.trim().length < 5) return;
    setSubmitted(true);
    setIssueDetails("");
  };

  return (
    <CustomerShell>
      <main className="flex-1 max-w-5xl w-full mx-auto px-page-margin md:px-gutter-xl py-gutter-xl flex flex-col gap-section">
        <section className="rounded-lg bg-surface border border-outline-variant p-gutter-lg md:p-gutter-xl flex flex-col gap-gutter-md">
          <div className="flex flex-wrap items-center justify-between gap-gutter-md">
            <div>
              <span className="font-label text-label-sm text-primary uppercase tracking-wider">
                Customer Support &amp; Help Centre
              </span>
              <h1 className="font-headline text-display-lg-mobile md:text-headline-lg text-on-surface mt-1">
                How can we help with your grocery order?
              </h1>
              <p className="font-body text-body-md text-on-surface-variant mt-1">
                Browse FAQs, order and payment guides, or draft an issue report. Contact channels shown here are configurable placeholders for Phase 2.
              </p>
            </div>
            <Link
              href="/assistant"
              className="inline-flex items-center gap-2 px-gutter-md py-2 rounded border border-primary bg-secondary-container text-primary font-label text-label-md hover:opacity-90"
            >
              <ApnaBazaarAssistantAvatar size="sm" variant="bare" />
              <span>Ask Bazaar Buddy</span>
            </Link>
          </div>

          <label className="relative flex items-center max-w-lg">
            <Search className="w-4 h-4 text-on-surface-variant absolute left-3" />
            <input
              type="search"
              value={faqSearch}
              onChange={(e) => setFaqSearch(e.target.value)}
              placeholder="Search help topics (basket, address, cancellation)..."
              className="w-full rounded border border-outline-variant bg-surface-container-low pl-9 pr-3 py-2 text-body-md"
            />
          </label>
        </section>

        {/* Core Topic Cards */}
        <section className="grid grid-cols-1 md:grid-cols-3 gap-gutter-md">
          <article
            id="orders"
            className="rounded-md bg-surface border border-outline-variant p-gutter-lg flex flex-col gap-2"
          >
            <Package className="w-5 h-5 text-primary" />
            <h2 className="font-headline text-title-md text-on-surface">
              Order &amp; Delivery Help
            </h2>
            <p className="font-body text-body-sm text-on-surface-variant">
              Track live counter preparation under My Orders. Delivery slots and
              in-store pickup depend on each shop&apos;s settings.
            </p>
          </article>

          <article
            id="payments"
            className="rounded-md bg-surface border border-outline-variant p-gutter-lg flex flex-col gap-2"
          >
            <CreditCard className="w-5 h-5 text-primary" />
            <h2 className="font-headline text-title-md text-on-surface">
              Payment Help
            </h2>
            <p className="font-body text-body-sm text-on-surface-variant">
              Choose UPI or Cash at Pickup/Delivery during checkout. Payment
              gateway processing will connect in Phase 2.
            </p>
          </article>

          <article
            id="security"
            className="rounded-md bg-surface border border-outline-variant p-gutter-lg flex flex-col gap-2"
          >
            <ShieldCheck className="w-5 h-5 text-primary" />
            <h2 className="font-headline text-title-md text-on-surface">
              Account &amp; Security
            </h2>
            <p className="font-body text-body-sm text-on-surface-variant">
              Customer and Retailer portals are separated by role. Passwords and
              mock OTP codes are never stored in browser storage.
            </p>
          </article>
        </section>

        {/* FAQs */}
        <section
          id="faq"
          className="rounded-md bg-surface border border-outline-variant p-gutter-lg flex flex-col gap-gutter-md"
        >
          <h2 className="font-headline text-title-lg text-on-surface flex items-center gap-2">
            <HelpCircle className="w-5 h-5 text-primary" />
            <span>Frequently Asked Questions</span>
          </h2>
          <div className="divide-y divide-outline-variant">
            {filteredFaqs.map((item) => (
              <div key={item.q} className="py-gutter-md">
                <h3 className="font-label text-label-lg text-on-surface">
                  {item.q}
                </h3>
                <p className="font-body text-body-sm text-on-surface-variant mt-1">
                  {item.a}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Contact & Report an Issue */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg">
          <div
            id="support"
            className="lg:col-span-5 rounded-md bg-surface border border-outline-variant p-gutter-lg flex flex-col gap-gutter-sm"
          >
            <span id="contact" />
            <h2 className="font-headline text-title-lg text-on-surface flex items-center gap-2">
              <Mail className="w-5 h-5 text-primary" />
              <span>Contact Customer Support</span>
            </h2>
            <p className="font-body text-body-sm text-on-surface-variant">
              Support helpline numbers and email addresses are configurable
              placeholders in this prototype:
            </p>
            <div className="rounded bg-surface-container-low border border-outline-variant p-gutter-md text-body-sm flex flex-col gap-1.5">
              <span>
                <strong>Support Email:</strong> [Configurable Customer Support Email]
              </span>
              <span>
                <strong>Phone Desk:</strong> [Configurable Helpline Placeholder]
              </span>
              <span>
                <strong>Hours:</strong> 8:00 AM – 9:00 PM IST (Sample Schedule)
              </span>
            </div>

            <div id="about" className="pt-gutter-sm border-t border-outline-variant mt-2">
              <h3 className="font-headline text-title-md text-on-surface flex items-center gap-1.5">
                <Info className="w-4 h-4 text-primary" />
                <span>About Apna Bazaar</span>
              </h3>
              <p className="font-body text-body-sm text-on-surface-variant mt-1">
                Apna Bazaar empowers neighbourhood kirana shops and customers with
                transparent multi-store basket comparison, fresh morning arrival
                updates, and local order management.
              </p>
            </div>
          </div>

          <form
            id="report"
            onSubmit={handleSubmitIssue}
            className="lg:col-span-7 rounded-md bg-surface border border-outline-variant p-gutter-lg flex flex-col gap-gutter-md"
          >
            <h2 className="font-headline text-title-lg text-on-surface flex items-center gap-2">
              <MessageSquareWarning className="w-5 h-5 text-primary" />
              <span>Report an Issue</span>
            </h2>

            <label className="flex flex-col gap-1">
              <span className="font-label text-label-md text-on-surface">
                Issue topic
              </span>
              <select
                value={issueTopic}
                onChange={(e) => setIssueTopic(e.target.value)}
                className="rounded border border-outline-variant bg-surface px-gutter-md py-2 text-body-md"
              >
                <option>Order or missing item</option>
                <option>Price or store listing mismatch</option>
                <option>Account or address problem</option>
                <option>App feedback</option>
              </select>
            </label>

            <label className="flex flex-col gap-1">
              <span className="font-label text-label-md text-on-surface">
                Details
              </span>
              <textarea
                rows={3}
                value={issueDetails}
                onChange={(e) => setIssueDetails(e.target.value)}
                placeholder="Describe what happened..."
                className="rounded border border-outline-variant bg-surface px-gutter-md py-2 text-body-md"
              />
            </label>

            {submitted && (
              <div
                role="status"
                className="rounded bg-success-container text-on-success-container px-gutter-md py-2 flex items-center gap-2 font-label text-label-sm"
              >
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>
                  Issue draft recorded locally (backend ticketing connects in
                  Phase 2).
                </span>
              </div>
            )}

            <button
              type="submit"
              className="self-start px-gutter-lg py-2 rounded bg-primary text-on-primary font-label text-label-md hover:opacity-90"
            >
              Submit issue report
            </button>
          </form>
        </section>
      </main>
    </CustomerShell>
  );
}
