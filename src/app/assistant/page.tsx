"use client";

import React, { useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, Mic, Send, ShoppingBag } from "lucide-react";
import { useRouter } from "next/navigation";
import { ApnaBazaarAssistantAvatar } from "@/components/ui/ApnaBazaarAssistantAvatar";
import { useStore } from "@/context/StoreContext";
import {
  ASSISTANT_LANGUAGES,
  CUSTOMER_SUGGESTED_PROMPTS as SUGGESTED_PROMPTS,
  parseCustomerQuery as parseSimulatedQuery,
} from "@/lib/assistantLogic";

export default function CustomerAssistantPage() {
  const router = useRouter();
  const { session, products, addToCart } = useStore();

  const [assistantLang, setAssistantLang] = useState("Hinglish");
  const [activeQuery, setActiveQuery] = useState(SUGGESTED_PROMPTS[0]);
  const [draftInput, setDraftInput] = useState("");
  const [uncheckedIds, setUncheckedIds] = useState<string[]>([]);
  const [micBanner, setMicBanner] = useState(false);

  const matchedLines = useMemo(
    () => parseSimulatedQuery(activeQuery, products),
    [activeQuery, products]
  );

  const selectedLines = matchedLines.filter(
    (m) => !uncheckedIds.includes(m.product.id)
  );
  const selectedTotal = selectedLines.reduce((sum, m) => sum + m.lineTotal, 0);

  const handleToggleItem = (id: string) => {
    setUncheckedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleRunPrompt = (prompt: string) => {
    const trimmed = prompt.trim();
    if (!trimmed) return;
    setActiveQuery(trimmed);
    setUncheckedIds([]);
    setDraftInput("");
  };

  const handleConfirmAdd = () => {
    for (const line of selectedLines) {
      addToCart(line.product.id, line.quantity);
    }
    router.push("/cart");
  };

  if (session.role === "retailer") {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-page-margin">
        <div className="max-w-md rounded-lg bg-surface border border-outline-variant p-gutter-xl text-center flex flex-col gap-gutter-md">
          <h1 className="font-headline text-title-lg text-on-surface">
            Retailer Session Active
          </h1>
          <p className="font-body text-body-md text-on-surface-variant">
            Use the Owner AI Copilot for store operations, or switch to a
            Customer account at role selection.
          </p>
          <Link
            href="/owner/copilot"
            className="px-gutter-lg py-gutter-sm rounded bg-primary text-on-primary font-label text-label-md"
          >
            Open Owner AI Copilot
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-background text-on-background">
      {/* Contextual Assistant Header */}
      <header className="sticky top-0 z-30 px-2 pt-2">
        <div className="max-w-3xl mx-auto glass-strong rounded-2xl px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <Link
              href="/home"
              aria-label="Back to storefront"
              className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-surface border border-outline-variant text-on-surface hover:border-primary shrink-0"
            >
              <ArrowLeft className="w-[18px] h-[18px]" strokeWidth={1.9} aria-hidden="true" />
            </Link>
            <ApnaBazaarAssistantAvatar size="md" />
            <div className="min-w-0">
              <h1 className="font-headline text-title-md font-bold text-on-surface truncate">
                Bazaar Buddy
              </h1>
              <span className="font-body text-[12px] text-on-surface-variant block truncate">
                Hindi · English · Hinglish · Urdu · Bhojpuri · Maithili
              </span>
            </div>
          </div>

          <select
            aria-label="Assistant language"
            value={assistantLang}
            onChange={(e) => setAssistantLang(e.target.value)}
            className="min-h-[40px] rounded-full border border-outline-variant bg-surface px-3 font-label text-label-sm font-semibold text-on-surface focus:border-primary focus:outline-none"
          >
            {ASSISTANT_LANGUAGES.map((lang) => (
              <option key={lang.value} value={lang.value}>
                {lang.label}
              </option>
            ))}
          </select>
        </div>
      </header>

      <main className="flex-1 max-w-3xl w-full mx-auto px-3 py-4 flex flex-col gap-4">
        {/* Welcome Banner */}
        <div className="glass-card rounded-2xl p-4 flex items-start gap-3">
          <ApnaBazaarAssistantAvatar size="sm" />
          <div className="min-w-0">
            <p className="font-body text-body-md font-medium text-on-surface">
              Namaste! I&apos;m Bazaar Buddy. How can I help you shop today?
            </p>
            <p className="font-body text-[12px] text-on-surface-variant mt-0.5">
              Simulated preview ({assistantLang}) — supports quick discovery, price comparison, lists, and cart confirmation.
            </p>
          </div>
        </div>

        {/* Quick Actions */}
        <div className="flex flex-wrap items-center gap-2">
          {[
            { label: "Find a Product", href: "/catalogue" },
            { label: "Compare Prices", href: "/cart#compare" },
            { label: "Build My Shopping List", href: "/lists" },
            { label: "Track My Order", href: "/orders" },
            { label: "Help Me Save Money", href: "/account#insights" },
          ].map((qa) => (
            <Link
              key={qa.label}
              href={qa.href}
              className="min-h-[38px] inline-flex items-center px-3.5 rounded-full glass-card text-primary font-label text-label-sm font-semibold hover:border-primary/50"
            >
              {qa.label}
            </Link>
          ))}
        </div>

        {/* Suggested Prompts */}
        <div className="flex flex-wrap items-center gap-gutter-sm">
          <span className="font-label text-label-sm text-on-surface-variant">
            Try saying:
          </span>
          {SUGGESTED_PROMPTS.slice(1).map((prompt) => (
            <button
              key={prompt}
              type="button"
              onClick={() => handleRunPrompt(prompt)}
              className="min-h-[38px] px-3 rounded-full border border-outline-variant bg-surface text-on-surface font-label text-label-sm hover:border-primary"
            >
              &ldquo;{prompt}&rdquo;
            </button>
          ))}
        </div>

        {/* User Message Bubble */}
        <div className="self-end max-w-[85%] rounded-md bg-primary text-on-primary p-gutter-md">
          <p className="font-body text-body-md">&ldquo;{activeQuery}&rdquo;</p>
        </div>

        {/* Assistant Matched Products + Confirmation */}
        <section className="rounded-md bg-surface border border-outline-variant p-gutter-lg flex flex-col gap-gutter-md">
          <div className="flex items-center justify-between gap-gutter-sm">
            <h2 className="font-headline text-title-md text-on-surface">
              Matched items (confirm before adding)
            </h2>
            <span className="px-gutter-sm py-0.5 rounded-full bg-secondary-container text-on-secondary-container font-label text-label-sm tabular-nums">
              {matchedLines.length} found
            </span>
          </div>

          <div className="divide-y divide-outline-variant">
            {matchedLines.map(({ product, detailLabel, lineTotal }) => {
              const checked = !uncheckedIds.includes(product.id);
              return (
                <label
                  key={product.id}
                  className="py-gutter-sm flex items-center justify-between gap-gutter-sm cursor-pointer"
                >
                  <div className="flex items-center gap-gutter-sm">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => handleToggleItem(product.id)}
                      className="rounded border-outline-variant text-primary focus:ring-primary"
                    />
                    {product.image ? (
                      <Image
                        src={product.image}
                        alt={product.name}
                        width={88}
                        height={88}
                        className="w-11 h-11 rounded object-cover bg-surface-container shrink-0"
                      />
                    ) : (
                      <div className="w-11 h-11 rounded bg-surface-container flex items-center justify-center text-primary shrink-0">
                        <ShoppingBag
                          className="w-5 h-5"
                          strokeWidth={1.85}
                          aria-hidden="true"
                        />
                      </div>
                    )}
                    <div>
                      <span className="font-label text-label-lg text-on-surface block">
                        {product.name}
                      </span>
                      <span className="font-body text-body-sm text-on-surface-variant">
                        {detailLabel}
                      </span>
                    </div>
                  </div>
                  <span className="font-body text-title-md text-on-surface font-semibold tabular-nums shrink-0">
                    ₹{lineTotal}
                  </span>
                </label>
              );
            })}
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-gutter-sm pt-gutter-xs border-t border-outline-variant">
            <Link
              href="/catalogue"
              className="font-label text-label-md text-primary hover:underline text-center"
            >
              Browse catalogue manually instead
            </Link>
            <button
              type="button"
              disabled={selectedLines.length === 0}
              onClick={handleConfirmAdd}
              className="inline-flex items-center justify-center px-gutter-lg min-h-[44px] rounded bg-primary text-on-primary font-label text-label-lg hover:opacity-90 disabled:opacity-50 tabular-nums"
            >
              Confirm &amp; add {selectedLines.length}{" "}
              {selectedLines.length === 1 ? "item" : "items"} · ₹{selectedTotal}
            </button>
          </div>
        </section>

        {micBanner && (
          <div
            role="status"
            className="rounded-md bg-surface-container border border-outline-variant px-gutter-md py-gutter-sm font-body text-body-sm text-on-surface-variant flex items-center justify-between gap-gutter-sm"
          >
            <span>
              Simulated voice mode: loaded a sample Hinglish grocery request
              above (live speech recognition is not connected in Phase 1).
            </span>
            <button
              type="button"
              onClick={() => setMicBanner(false)}
              className="font-label text-label-sm text-primary shrink-0"
            >
              Dismiss
            </button>
          </div>
        )}
      </main>

      {/* Sticky Chat Input + Mic */}
      <footer className="sticky bottom-0 z-20 bg-surface border-t border-outline-variant">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleRunPrompt(draftInput);
          }}
          className="max-w-3xl mx-auto px-page-margin py-gutter-md flex items-center gap-gutter-sm"
        >
          <input
            type="text"
            value={draftInput}
            onChange={(e) => setDraftInput(e.target.value)}
            placeholder="Type items (e.g. 1 kg toor dal, 200 g haldi)..."
            className="flex-1 rounded border border-outline-variant bg-surface-container-low px-gutter-md py-gutter-sm text-body-md text-on-surface focus:border-primary focus:bg-surface focus:outline-none focus:ring-1 focus:ring-primary"
          />
          <button
            type="button"
            onClick={() => {
              setMicBanner(true);
              handleRunPrompt("5 kg atta aur 1 L sarso tel");
            }}
            aria-label="Simulate voice input"
            className="inline-flex items-center justify-center w-11 h-11 rounded-full bg-secondary-container text-primary border border-primary hover:bg-primary hover:text-on-primary shrink-0"
          >
            <Mic className="w-5 h-5" strokeWidth={1.9} aria-hidden="true" />
          </button>
          <button
            type="submit"
            aria-label="Send message"
            className="inline-flex items-center justify-center w-11 h-11 rounded bg-primary text-on-primary hover:opacity-90 shrink-0"
          >
            <Send className="w-[18px] h-[18px]" strokeWidth={1.9} aria-hidden="true" />
          </button>
        </form>
      </footer>
    </div>
  );
}
