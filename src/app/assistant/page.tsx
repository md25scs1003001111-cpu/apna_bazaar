"use client";

import React, { useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, Mic, Send, ShoppingBag } from "lucide-react";
import { useRouter } from "next/navigation";
import { ApnaBazaarAssistantAvatar } from "@/components/ui/ApnaBazaarAssistantAvatar";
import { useStore } from "@/context/StoreContext";
import { ResolvedStoreProduct } from "@/types";

interface MatchedGroceryLine {
  product: ResolvedStoreProduct;
  quantity: number;
  detailLabel: string;
  lineTotal: number;
}

const SUGGESTED_PROMPTS = [
  "Mujhe 1 kg chawal, 2 litre doodh aur 500 gram chini chahiye.",
  "5 kg atta aur 1 L sarso tel",
  "Fresh tamatar aur pyaaz 1 kg",
];

function parseSimulatedQuery(
  query: string,
  products: ResolvedStoreProduct[]
): MatchedGroceryLine[] {
  const q = query.toLowerCase();
  const matches: MatchedGroceryLine[] = [];

  const pushMatch = (
    id: string,
    qty: number,
    detailLabel: string,
    lineTotal: number
  ) => {
    const product = products.find(
      (p) => p.id === id && !p.isArchived && p.isAvailable && p.stockQty > 0
    );
    if (product && !matches.some((m) => m.product.id === product.id)) {
      matches.push({ product, quantity: qty, detailLabel, lineTotal });
    }
  };

  if (q.includes("chawal") || q.includes("rice")) {
    pushMatch("prod-basmati-rice", 1, "1 kg · In stock", 110);
  }
  if (q.includes("doodh") || q.includes("milk")) {
    pushMatch("prod-milk", 2, "2 L (2 × 1 L) · In stock", 108);
  }
  if (q.includes("chini") || q.includes("cheeni") || q.includes("sugar")) {
    pushMatch("prod-sugar", 1, "500 g · In stock", 26);
  }
  if (q.includes("atta") || q.includes("aata")) {
    pushMatch("prod-chakki-atta", 1, "5 kg pack · In stock", 245);
  }
  if (q.includes("tel") || q.includes("sarso") || q.includes("oil")) {
    pushMatch("prod-mustard-oil", 1, "1 L bottle · In stock", 172);
  }
  if (q.includes("tamatar") || q.includes("tomato")) {
    pushMatch("prod-tomatoes", 1, "1 kg · In stock", 42);
  }
  if (q.includes("pyaaz") || q.includes("onion")) {
    pushMatch("prod-onions", 1, "1 kg · In stock", 38);
  }
  if (q.includes("dal") || q.includes("toor") || q.includes("arhar")) {
    pushMatch("prod-toor-dal", 1, "1 kg pack · In stock", 168);
  }
  if (q.includes("haldi") || q.includes("turmeric")) {
    pushMatch("prod-haldi", 1, "200 g pouch · In stock", 64);
  }
  if (q.includes("chai") || q.includes("tea")) {
    pushMatch("prod-tea-gold", 1, "500 g box · In stock", 275);
  }

  // Fallback general staples match if unrecognized
  if (matches.length === 0) {
    pushMatch("prod-toor-dal", 1, "1 kg pack · In stock", 168);
    pushMatch("prod-haldi", 1, "200 g pouch · In stock", 64);
  }

  return matches;
}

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
      <header className="sticky top-0 z-30 bg-surface border-b border-outline-variant">
        <div className="max-w-3xl mx-auto px-page-margin py-gutter-md flex items-center justify-between gap-gutter-sm">
          <div className="flex items-center gap-gutter-sm">
            <Link
              href="/home"
              aria-label="Back to storefront"
              className="inline-flex items-center justify-center w-9 h-9 rounded-full border border-outline-variant text-on-surface hover:bg-surface-container shrink-0"
            >
              <ArrowLeft className="w-[18px] h-[18px]" strokeWidth={1.9} aria-hidden="true" />
            </Link>
            <ApnaBazaarAssistantAvatar size="md" />
            <div>
              <h1 className="font-headline text-title-md text-on-surface">
                Bazaar Buddy · AI Shopping Assistant
              </h1>
              <span className="font-body text-body-sm text-on-surface-variant">
                Type or preview in Hindi, Hinglish, or English (Simulated UI)
              </span>
            </div>
          </div>

          <select
            aria-label="Assistant language"
            value={assistantLang}
            onChange={(e) => setAssistantLang(e.target.value)}
            className="rounded border border-outline-variant bg-surface-container px-gutter-sm py-gutter-xs font-label text-label-sm text-on-surface"
          >
            <option value="Hinglish">Hinglish</option>
            <option value="हिन्दी">हिन्दी</option>
            <option value="English">English</option>
          </select>
        </div>
      </header>

      <main className="flex-1 max-w-3xl w-full mx-auto px-page-margin py-gutter-lg flex flex-col gap-gutter-lg">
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
              className="px-gutter-sm py-1 rounded-full border border-outline-variant bg-surface text-on-surface font-label text-label-sm hover:border-primary"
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
