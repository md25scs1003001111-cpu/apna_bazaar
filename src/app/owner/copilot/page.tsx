"use client";

import React, { useMemo, useState } from "react";
import { Mic, Send } from "lucide-react";
import { ApnaBazaarAssistantAvatar } from "@/components/ui/ApnaBazaarAssistantAvatar";
import { OwnerShell } from "@/components/owner/OwnerShell";
import { useStore } from "@/context/StoreContext";

const QUICK_COMMANDS = [
  "Aaj ki total sale batao.",
  "Kaun se products ka stock kam hai?",
  "Aaj ke sabse zyada bikne wale products dikhao.",
  "Toor dal ka stock 10 kg increase karo.",
];

export default function OwnerCopilotPage() {
  const { ownerOrders: orders, ownerProducts: products, adjustStock } = useStore();
  const [activeQuery, setActiveQuery] = useState(QUICK_COMMANDS[0]);
  const [commandInput, setCommandInput] = useState("");
  const [pendingActionDismissed, setPendingActionDismissed] = useState(false);
  const [confirmedMsg, setConfirmedMsg] = useState("");
  const [micHint, setMicHint] = useState(false);

  const toorDal = products.find((p) => p.id === "prod-toor-dal");
  const activeProducts = products.filter((p) => !p.isArchived);
  const lowAndZero = activeProducts.filter(
    (p) => p.stockQty <= p.minStockThreshold
  );
  const completedCount =
    23 + orders.filter((o) => o.status === "collected").length;
  const todaySales =
    11924 +
    orders
      .filter((o) => o.status !== "cancelled" && o.id !== "AB-1019")
      .reduce((sum, o) => sum + o.total, 0);

  const insightCard = useMemo(() => {
    const q = activeQuery.toLowerCase();
    if (q.includes("stock") && q.includes("kam")) {
      return {
        label: `Query: "${activeQuery}"`,
        metrics: [
          {
            label: "Low / out-of-stock SKUs",
            value: `${lowAndZero.length} items`,
            tone: "error" as const,
          },
          {
            label: "Top urgent item",
            value: lowAndZero[0]?.name ?? "None",
            tone: "default" as const,
          },
          {
            label: "Current qty",
            value: lowAndZero[0]
              ? `${lowAndZero[0].stockQty} ${lowAndZero[0].unit}`
              : "Healthy",
            tone: "default" as const,
          },
        ],
      };
    }

    if (q.includes("bikne") || q.includes("best") || q.includes("top")) {
      return {
        label: `Query: "${activeQuery}"`,
        metrics: [
          { label: "#1 Best seller", value: "Shudh Chakki Atta", tone: "default" as const },
          { label: "#2 Best seller", value: "Classic Basmati Rice", tone: "default" as const },
          { label: "Fresh Sabzi", value: "Desi Red Tomatoes", tone: "default" as const },
        ],
      };
    }

    return {
      label: `Query: "${activeQuery}"`,
      metrics: [
        {
          label: "Today's sales",
          value: `₹${todaySales.toLocaleString("en-IN")}`,
          tone: "default" as const,
        },
        {
          label: "Completed orders",
          value: `${completedCount} orders`,
          tone: "default" as const,
        },
        {
          label: "Low-stock alerts",
          value: `${lowAndZero.length} items`,
          tone: "error" as const,
        },
      ],
    };
  }, [activeQuery, completedCount, lowAndZero, todaySales]);

  // Detect stock update draft command
  const stockDraft = useMemo(() => {
    const q = activeQuery.toLowerCase();
    if (q.includes("atta")) {
      const p = products.find((x) => x.id === "prod-chakki-atta");
      if (p) return { product: p, delta: 10 };
    }
    if (q.includes("ghee")) {
      const p = products.find((x) => x.id === "prod-cow-ghee-1l");
      if (p) return { product: p, delta: 6 };
    }
    if (toorDal) {
      return { product: toorDal, delta: 10 };
    }
    return null;
  }, [activeQuery, products, toorDal]);

  const handleRunCommand = (cmd: string) => {
    const trimmed = cmd.trim();
    if (!trimmed) return;
    setActiveQuery(trimmed);
    setPendingActionDismissed(false);
    setConfirmedMsg("");
    setCommandInput("");
  };

  const handleConfirmStockUpdate = () => {
    if (!stockDraft) return;
    adjustStock({
      productId: stockDraft.product.id,
      type: "stock-in",
      quantity: stockDraft.delta,
      note: "Owner AI Copilot confirmed update",
    });
    setConfirmedMsg(
      `Updated ${stockDraft.product.name} stock by +${stockDraft.delta} ${stockDraft.product.unit}.`
    );
    setPendingActionDismissed(true);
  };

  return (
    <OwnerShell
      title="Owner AI Copilot"
      subtitle="Ask sales questions or dictate stock updates in Hindi, Hinglish, or English (Simulated UI)"
      backHref="/owner"
      backLabel="Back to dashboard"
    >
      <main className="flex-1 p-page-margin lg:p-gutter-xl max-w-4xl w-full mx-auto flex flex-col gap-gutter-lg">
        <div className="rounded-md bg-surface border border-outline-variant p-gutter-md flex items-center gap-gutter-md">
          <ApnaBazaarAssistantAvatar size="md" />
          <div>
            <h2 className="font-headline text-title-md text-on-surface">
              Apna Bazaar Owner Copilot
            </h2>
            <p className="font-body text-body-sm text-on-surface-variant">
              Review sales metrics or prepare stock adjustments in Hindi, Hinglish, or English. Every inventory update requires your confirmation.
            </p>
          </div>
        </div>

        {/* Quick Example Commands */}
        <div className="flex flex-wrap items-center gap-gutter-sm">
          {QUICK_COMMANDS.map((cmd) => (
            <button
              key={cmd}
              type="button"
              onClick={() => handleRunCommand(cmd)}
              className="px-gutter-md py-gutter-xs rounded-full border border-outline-variant bg-surface text-on-surface font-label text-label-sm hover:border-primary transition-colors duration-state-change"
            >
              &ldquo;{cmd}&rdquo;
            </button>
          ))}
        </div>

        {/* Sales / Inventory Insight Response */}
        <section className="rounded-md bg-surface border border-outline-variant p-gutter-lg flex flex-col gap-gutter-sm">
          <span className="font-label text-label-sm text-primary">
            {insightCard.label}
          </span>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-gutter-md pt-gutter-xs">
            {insightCard.metrics.map((m) => (
              <div
                key={m.label}
                className="p-gutter-md rounded bg-surface-container-low border border-outline-variant"
              >
                <span className="font-body text-body-sm text-on-surface-variant block">
                  {m.label}
                </span>
                <span
                  className={`font-headline text-headline-md tabular-nums ${
                    m.tone === "error" ? "text-error" : "text-on-surface"
                  }`}
                >
                  {m.value}
                </span>
              </div>
            ))}
          </div>
        </section>

        {confirmedMsg && (
          <div
            role="status"
            className="rounded-md bg-success-container border border-outline-variant p-gutter-md flex items-center justify-between gap-gutter-sm text-on-success-container"
          >
            <span className="font-label text-label-md">{confirmedMsg}</span>
            <button
              type="button"
              onClick={() => setConfirmedMsg("")}
              className="font-label text-label-sm underline"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Voice Inventory Action Requiring Owner Confirmation */}
        {stockDraft && !pendingActionDismissed && (
          <section className="rounded-md bg-surface border border-primary p-gutter-lg flex flex-col gap-gutter-md">
            <div className="flex flex-wrap items-start justify-between gap-gutter-sm">
              <div>
                <span className="font-label text-label-sm text-primary block">
                  Voice command preview: &ldquo;
                  {activeQuery.toLowerCase().includes("increase") ||
                  activeQuery.toLowerCase().includes("stock")
                    ? activeQuery
                    : "Toor dal ka stock 10 kg increase karo."}
                  &rdquo;
                </span>
                <h2 className="font-headline text-title-md text-on-surface mt-1">
                  Confirm inventory update
                </h2>
              </div>
              <span className="px-gutter-sm py-0.5 rounded-full bg-warning-container text-on-warning-container font-label text-label-sm">
                Needs confirmation
              </span>
            </div>

            <div className="rounded bg-surface-container p-gutter-md flex items-center justify-between gap-gutter-md">
              <div>
                <span className="font-label text-label-lg text-on-surface block">
                  {stockDraft.product.brand} {stockDraft.product.name}
                </span>
                <span className="font-body text-body-sm text-on-surface-variant tabular-nums">
                  Current stock: {stockDraft.product.stockQty}{" "}
                  {stockDraft.product.unit} → New stock:{" "}
                  {stockDraft.product.stockQty + stockDraft.delta}{" "}
                  {stockDraft.product.unit} (+{stockDraft.delta}{" "}
                  {stockDraft.product.unit})
                </span>
              </div>
              <span className="font-mono text-mono-md text-success font-semibold tabular-nums shrink-0">
                +{stockDraft.delta} {stockDraft.product.unit}
              </span>
            </div>

            <div className="flex items-center justify-end gap-gutter-sm">
              <button
                type="button"
                onClick={() => setPendingActionDismissed(true)}
                className="px-gutter-md py-gutter-sm rounded border border-outline-variant text-on-surface font-label text-label-md hover:bg-surface-container"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmStockUpdate}
                className="px-gutter-lg py-gutter-sm rounded bg-primary text-on-primary font-label text-label-md hover:opacity-90"
              >
                Confirm &amp; update stock
              </button>
            </div>
          </section>
        )}

        {micHint && (
          <div
            role="status"
            className="rounded-md bg-surface-container border border-outline-variant px-gutter-md py-gutter-sm font-body text-body-sm text-on-surface-variant flex items-center justify-between gap-gutter-sm"
          >
            <span>
              Simulated voice command loaded (live speech recognition is not
              connected in Phase 1).
            </span>
            <button
              type="button"
              onClick={() => setMicHint(false)}
              className="font-label text-label-sm text-primary"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Copilot Command Bar */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleRunCommand(commandInput);
          }}
          className="mt-auto rounded-md bg-surface border border-outline-variant p-gutter-md flex items-center gap-gutter-sm"
        >
          <input
            type="text"
            value={commandInput}
            onChange={(e) => setCommandInput(e.target.value)}
            placeholder="Ask about today's sales, low stock, or dictate an update..."
            className="flex-1 rounded border border-outline-variant bg-surface-container-low px-gutter-md py-gutter-sm text-body-md text-on-surface focus:border-primary focus:bg-surface focus:outline-none focus:ring-1 focus:ring-primary"
          />
          <button
            type="button"
            onClick={() => {
              setMicHint(true);
              handleRunCommand("Toor dal ka stock 10 kg increase karo.");
            }}
            aria-label="Simulate voice command"
            className="inline-flex items-center justify-center w-11 h-11 rounded-full bg-secondary-container text-primary border border-primary hover:bg-primary hover:text-on-primary shrink-0"
          >
            <Mic className="w-5 h-5" strokeWidth={1.9} aria-hidden="true" />
          </button>
          <button
            type="submit"
            aria-label="Send command"
            className="inline-flex items-center justify-center w-11 h-11 rounded bg-primary text-on-primary hover:opacity-90 shrink-0"
          >
            <Send className="w-[18px] h-[18px]" strokeWidth={1.9} aria-hidden="true" />
          </button>
        </form>
      </main>
    </OwnerShell>
  );
}
