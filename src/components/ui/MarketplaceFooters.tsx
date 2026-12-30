"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ChevronDown, Mail, MessageSquare, Shield } from "lucide-react";
import { BrandLogo } from "@/components/ui/BrandLogo";

interface FooterLinkGroup {
  title: string;
  links: { label: string; href: string }[];
}

function CollapsibleFooterColumn({ group }: { group: FooterLinkGroup }) {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <div className="flex flex-col gap-2 border-b border-outline-variant pb-3 md:border-b-0 md:pb-0">
      <button
        type="button"
        onClick={() => setMobileOpen((v) => !v)}
        aria-expanded={mobileOpen}
        className="md:hidden flex items-center justify-between w-full font-headline text-title-md text-on-surface text-left"
      >
        <span>{group.title}</span>
        <ChevronDown
          className={`w-4 h-4 transition-transform ${
            mobileOpen ? "rotate-180" : ""
          }`}
          aria-hidden="true"
        />
      </button>

      <h3 className="hidden md:block font-headline text-title-md text-on-surface">
        {group.title}
      </h3>

      <ul
        className={`${
          mobileOpen ? "flex" : "hidden"
        } md:flex flex-col gap-1.5 text-body-sm text-on-surface-variant`}
      >
        {group.links.map((item) => (
          <li key={item.label}>
            <Link
              href={item.href}
              className="hover:text-primary transition-colors"
            >
              {item.label}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

const CUSTOMER_GROUPS: FooterLinkGroup[] = [
  {
    title: "Customer Support",
    links: [
      { label: "Help Centre", href: "/help" },
      { label: "Contact Us", href: "/help#contact" },
      { label: "Customer Support", href: "/help#support" },
      { label: "FAQs", href: "/help#faq" },
      { label: "Order & Delivery Help", href: "/help#orders" },
      { label: "Payment Help", href: "/help#payments" },
    ],
  },
  {
    title: "Account & Marketplace",
    links: [
      { label: "Account & Security", href: "/help#security" },
      { label: "Report an Issue", href: "/help#report" },
      { label: "About Apna Bazaar", href: "/help#about" },
      { label: "Nearby Stores", href: "/stores" },
      { label: "Compare Basket Prices", href: "/cart#compare" },
      { label: "Saved Shopping Lists", href: "/lists" },
    ],
  },
  {
    title: "Policies (Draft Placeholders)",
    links: [
      { label: "Cancellation & Refund Policy", href: "/legal#cancellation" },
      { label: "Return & Refund Policy", href: "/legal#returns" },
      { label: "Shipping / Delivery Policy", href: "/legal#shipping" },
      { label: "Privacy Policy", href: "/legal#privacy" },
      { label: "Terms & Conditions", href: "/legal#terms" },
    ],
  },
];

export function CustomerFooter() {
  return (
    <footer className="bg-surface border-t border-outline-variant mt-auto">
      <div className="max-w-7xl mx-auto px-page-margin md:px-gutter-xl py-gutter-xl flex flex-col gap-gutter-lg">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-gutter-lg">
          <div className="md:col-span-4 flex flex-col gap-2">
            <Link href="/home" className="inline-flex items-center gap-2">
              <BrandLogo size="sm" />
              <span className="font-headline text-title-lg text-on-surface">
                Apna Bazaar
              </span>
            </Link>
            <p className="font-body text-body-sm text-on-surface-variant max-w-xs">
              Neighbourhood grocery marketplace connecting Indian households
              with verified local kirana stores.
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-1 text-[12px] text-on-surface-variant">
              <span className="inline-flex items-center gap-1">
                <Mail className="w-3.5 h-3.5 text-primary" aria-hidden="true" />
                <span>Support Email Placeholder</span>
              </span>
              <span className="inline-flex items-center gap-1">
                <MessageSquare className="w-3.5 h-3.5 text-primary" aria-hidden="true" />
                <span>Social Channels (Phase 2)</span>
              </span>
            </div>
          </div>

          <div className="md:col-span-8 grid grid-cols-1 md:grid-cols-3 gap-gutter-lg">
            {CUSTOMER_GROUPS.map((g) => (
              <CollapsibleFooterColumn key={g.title} group={g} />
            ))}
          </div>
        </div>

        <div className="pt-gutter-md border-t border-outline-variant flex flex-wrap items-center justify-between gap-2 text-[12px] text-muted">
          <span>
            © 2026 Apna Bazaar Marketplace · Phase 1 Frontend Prototype
          </span>
          <span className="inline-flex items-center gap-1">
            <Shield className="w-3.5 h-3.5 text-primary" aria-hidden="true" />
            <span>Draft policies &amp; placeholder contacts until Phase 2 launch</span>
          </span>
        </div>
      </div>
    </footer>
  );
}

const RETAILER_GROUPS: FooterLinkGroup[] = [
  {
    title: "Retailer Support & Help",
    links: [
      { label: "Retailer Help Centre", href: "/owner/help" },
      { label: "Retailer Support", href: "/owner/help#support" },
      { label: "Contact Support", href: "/owner/help#contact" },
      { label: "Retailer FAQs", href: "/owner/help#faq" },
      { label: "Report a Problem", href: "/owner/help#report" },
      { label: "About Apna Bazaar", href: "/owner/help#about" },
    ],
  },
  {
    title: "Operations Guidelines",
    links: [
      { label: "Shop Registration Guidelines", href: "/owner/help#registration" },
      { label: "Shop Verification Process", href: "/owner/help#verification" },
      { label: "Product Listing Guidelines", href: "/owner/help#listing" },
      { label: "Inventory Management Help", href: "/owner/help#inventory" },
      { label: "Order Management Help", href: "/owner/help#orders" },
    ],
  },
  {
    title: "Partner Policies (Draft)",
    links: [
      { label: "Payment & Settlement Info", href: "/owner/help#settlement" },
      { label: "Commission & Charges Policy", href: "/owner/help#commission" },
      { label: "Retailer Terms & Conditions", href: "/owner/help#terms" },
      { label: "Privacy Policy", href: "/owner/help#privacy" },
      { label: "Data Protection & Security", href: "/owner/help#security" },
      { label: "Shop Suspension & Termination", href: "/owner/help#suspension" },
    ],
  },
];

export function OwnerFooter() {
  return (
    <footer className="bg-surface border-t border-outline-variant mt-auto">
      <div className="max-w-7xl mx-auto px-page-margin lg:px-gutter-xl py-gutter-xl flex flex-col gap-gutter-lg">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg">
          <div className="lg:col-span-4 flex flex-col gap-2">
            <Link href="/owner" className="inline-flex items-center gap-2">
              <BrandLogo size="sm" />
              <span className="font-headline text-title-lg text-on-surface">
                Apna Bazaar · Partner
              </span>
            </Link>
            <p className="font-body text-body-sm text-on-surface-variant max-w-xs">
              Storefront management, order fulfillment, and retail analytics
              for Indian neighbourhood grocery owners.
            </p>
            <span className="font-body text-[12px] text-muted">
              Partner Desk: Configurable Support Channel Placeholder
            </span>
          </div>

          <div className="lg:col-span-8 grid grid-cols-1 md:grid-cols-3 gap-gutter-lg">
            {RETAILER_GROUPS.map((g) => (
              <CollapsibleFooterColumn key={g.title} group={g} />
            ))}
          </div>
        </div>

        <div className="pt-gutter-md border-t border-outline-variant flex flex-wrap items-center justify-between gap-2 text-[12px] text-muted">
          <span>
            © 2026 Apna Bazaar Partner Portal · Phase 1 Prototype
          </span>
          <span>Draft partner guidelines &amp; placeholder policy text</span>
        </div>
      </div>
    </footer>
  );
}
