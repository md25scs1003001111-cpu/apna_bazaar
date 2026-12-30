"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Mic, X } from "lucide-react";
import { ApnaBazaarAssistantAvatar } from "@/components/ui/ApnaBazaarAssistantAvatar";
import { useStore } from "@/context/StoreContext";

interface SimulatedMatch {
  productId: string;
  name: string;
  detail: string;
  quantity: number;
  lineTotal: number;
}

export function VoiceAssistantModal() {
  const { products, voiceModalOpen, setVoiceModalOpen, addToCart } = useStore();
  const [promptText, setPromptText] = useState(
    "Do kilo chawal, ek kilo arhar dal aur aadha kilo cheeni add kar do."
  );

  const matchedItems = useMemo<SimulatedMatch[]>(() => {
    const q = promptText.toLowerCase();
    const list: SimulatedMatch[] = [];

    const tryPush = (
      id: string,
      detail: string,
      quantity: number,
      lineTotal: number
    ) => {
      const prod = products.find((p) => p.id === id && !p.isArchived);
      if (prod && prod.isAvailable && prod.stockQty > 0) {
        list.push({
          productId: prod.id,
          name:
            prod.id === "prod-toor-dal"
              ? "Unpolished Toor (Arhar) Dal"
              : prod.name,
          detail,
          quantity,
          lineTotal,
        });
      }
    };

    if (q.includes("chawal") || q.includes("rice")) {
      tryPush("prod-basmati-rice", "2 kg · ₹220", 1, 220);
    }
    if (q.includes("dal") || q.includes("arhar") || q.includes("toor")) {
      tryPush("prod-toor-dal", "1 kg · ₹168", 1, 168);
    }
    if (q.includes("cheeni") || q.includes("chini") || q.includes("sugar")) {
      tryPush("prod-sugar", "500 g · ₹26", 1, 26);
    }
    if (q.includes("atta") || q.includes("aata")) {
      tryPush("prod-chakki-atta", "5 kg pack · ₹245", 1, 245);
    }
    if (q.includes("tel") || q.includes("oil") || q.includes("sarso")) {
      tryPush("prod-mustard-oil", "1 L bottle · ₹172", 1, 172);
    }
    if (q.includes("tamatar") || q.includes("tomato")) {
      tryPush("prod-tomatoes", "1 kg · ₹42", 1, 42);
    }
    if (q.includes("pyaaz") || q.includes("onion")) {
      tryPush("prod-onions", "1 kg · ₹38", 1, 38);
    }
    if (q.includes("doodh") || q.includes("milk")) {
      tryPush("prod-milk", "2 L (2 × 1 L) · ₹108", 2, 108);
    }

    if (list.length === 0) {
      tryPush("prod-basmati-rice", "5 kg pack · ₹545", 1, 545);
      tryPush("prod-toor-dal", "1 kg · ₹168", 1, 168);
    }

    return list;
  }, [promptText, products]);

  const [uncheckedIds, setUncheckedIds] = useState<string[]>([]);

  useEffect(() => {
    if (!voiceModalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setVoiceModalOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [voiceModalOpen, setVoiceModalOpen]);

  if (!voiceModalOpen) return null;

  const selectedItems = matchedItems.filter(
    (item) => !uncheckedIds.includes(item.productId)
  );

  const toggleItem = (id: string) => {
    setUncheckedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleConfirm = () => {
    for (const item of selectedItems) {
      addToCart(item.productId, item.quantity);
    }
    setVoiceModalOpen(false);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-on-surface/40 backdrop-blur-[2px] flex items-end md:items-center justify-center p-0 md:p-gutter-lg"
      role="presentation"
      onClick={() => setVoiceModalOpen(false)}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="voice-modal-title"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg rounded-t-2xl md:rounded-2xl glass-strong p-gutter-lg flex flex-col gap-gutter-md floating-elevation safe-area-pb"
      >
        <div className="flex items-center justify-between gap-gutter-sm">
          <div className="flex items-center gap-gutter-sm">
            <ApnaBazaarAssistantAvatar size="md" />
            <div>
              <div className="flex items-center gap-1.5">
                <h2
                  id="voice-modal-title"
                  className="font-headline text-title-md text-on-surface"
                >
                  Bazaar Buddy
                </h2>
                <Mic className="w-4 h-4 text-primary" strokeWidth={1.9} aria-hidden="true" />
              </div>
              <p className="font-body text-body-sm text-on-surface-variant">
                Hinglish / Hindi / English · Simulated preview
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setVoiceModalOpen(false)}
            aria-label="Close assistant"
            className="inline-flex items-center justify-center w-9 h-9 rounded-full border border-outline-variant text-on-surface hover:bg-surface-container"
          >
            <X className="w-[18px] h-[18px]" strokeWidth={1.9} aria-hidden="true" />
          </button>
        </div>

        <div className="rounded bg-surface-container p-gutter-md border border-outline-variant flex flex-col gap-gutter-xs">
          <label
            htmlFor="voice-modal-prompt"
            className="font-label text-label-sm text-on-surface-variant"
          >
            Recognised request (edit to test matching)
          </label>
          <input
            id="voice-modal-prompt"
            type="text"
            value={promptText}
            onChange={(e) => {
              setPromptText(e.target.value);
              setUncheckedIds([]);
            }}
            className="w-full rounded border border-outline-variant bg-surface px-gutter-sm py-gutter-xs font-body text-body-md text-on-surface focus:border-primary focus:outline-none"
          />
        </div>

        <div className="flex flex-col gap-gutter-sm">
          <div className="flex items-center justify-between">
            <span className="font-label text-label-md text-on-surface">
              Matched items (confirm before adding)
            </span>
            <Link
              href="/assistant"
              onClick={() => setVoiceModalOpen(false)}
              className="font-label text-label-sm text-primary hover:underline"
            >
              Open full assistant
            </Link>
          </div>

          {matchedItems.map((item) => {
            const checked = !uncheckedIds.includes(item.productId);
            return (
              <label
                key={item.productId}
                className="flex items-center justify-between gap-gutter-sm p-gutter-sm rounded border border-outline-variant bg-surface cursor-pointer hover:border-primary"
              >
                <div className="flex items-center gap-gutter-sm">
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleItem(item.productId)}
                    className="rounded border-outline-variant text-primary focus:ring-primary"
                  />
                  <div>
                    <span className="font-label text-label-md text-on-surface block">
                      {item.name}
                    </span>
                    <span className="font-body text-body-sm text-on-surface-variant tabular-nums">
                      {item.detail}
                    </span>
                  </div>
                </div>
              </label>
            );
          })}
        </div>

        <div className="flex items-center justify-end gap-gutter-sm pt-gutter-xs">
          <button
            type="button"
            onClick={() => setVoiceModalOpen(false)}
            className="px-gutter-md py-gutter-sm rounded border border-outline-variant bg-surface text-on-surface font-label text-label-md hover:bg-surface-container"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={selectedItems.length === 0}
            onClick={handleConfirm}
            className="px-gutter-lg py-gutter-sm rounded bg-primary text-on-primary font-label text-label-lg hover:opacity-90 disabled:opacity-50"
          >
            Confirm &amp; add {selectedItems.length}{" "}
            {selectedItems.length === 1 ? "item" : "items"}
          </button>
        </div>
      </div>
    </div>
  );
}
