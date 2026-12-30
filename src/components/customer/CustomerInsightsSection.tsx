"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  Download,
  IndianRupee,
  Printer,
  ReceiptText,
  Scale,
  Sparkles,
  TrendingDown,
} from "lucide-react";
import {
  DonutBreakdownChart,
  HorizontalBarChart,
  LineAreaChart,
  ShoppingHeatmap,
  StackedBarChart,
} from "@/components/analytics/Charts";
import { ApnaBazaarAssistantAvatar } from "@/components/ui/ApnaBazaarAssistantAvatar";
import { EmptyState } from "@/components/ui/EmptyState";
import { useStore } from "@/context/StoreContext";

type SpendingPeriod = "week" | "month" | "year";

export function CustomerInsightsSection({
  simulateEmpty = false,
}: {
  simulateEmpty?: boolean;
}) {
  const {
    customerOrders,
    canonicalProducts,
    approvedStores,
    storeProducts,
    priceAlertProductIds,
  } = useStore();

  const [period, setPeriod] = useState<SpendingPeriod>("month");
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);

  const nonCancelled = useMemo(
    () =>
      simulateEmpty
        ? []
        : customerOrders.filter((o) => o.status !== "cancelled"),
    [customerOrders, simulateEmpty]
  );

  // Compute live session numbers + clearly labelled sample baseline for charts when non-empty
  const liveOrderSpend = nonCancelled.reduce((s, o) => s + o.total, 0);
  const liveSavings = nonCancelled.reduce((s, o) => s + o.discount, 0);
  const orderCount = nonCancelled.length;
  const avgOrderVal =
    orderCount > 0 ? Math.round(liveOrderSpend / orderCount) : 0;

  // Spending by category derived directly from customerOrders
  const categoryBreakdown = useMemo(() => {
    const map = new Map<string, number>();
    for (const order of nonCancelled) {
      for (const item of order.items) {
        const prod = canonicalProducts.find((p) => p.id === item.productId);
        const cat = prod?.categoryLabel ?? "Groceries";
        map.set(cat, (map.get(cat) ?? 0) + item.unitPrice * item.quantity);
      }
    }
    return Array.from(map.entries())
      .map(([label, value]) => ({ label, value }))
      .sort((a, b) => b.value - a.value);
  }, [canonicalProducts, nonCancelled]);

  // Spending by store derived from customerOrders
  const storeSegments = useMemo(() => {
    const colors = ["#245C43", "#6E9F63", "#E9B85A", "#737B73"];
    const map = new Map<string, number>();
    for (const o of nonCancelled) {
      map.set(o.storeName, (map.get(o.storeName) ?? 0) + o.total);
    }
    return Array.from(map.entries()).map(([label, value], idx) => ({
      label,
      value,
      color: colors[idx % colors.length],
    }));
  }, [nonCancelled]);

  // Frequently purchased products & brands
  const topProducts = useMemo(() => {
    const map = new Map<string, { spend: number; qty: number; brand: string }>();
    for (const o of nonCancelled) {
      for (const item of o.items) {
        const prod = canonicalProducts.find((p) => p.id === item.productId);
        const prev = map.get(item.name) ?? {
          spend: 0,
          qty: 0,
          brand: prod?.brand ?? "Kirana Staple",
        };
        map.set(item.name, {
          spend: prev.spend + item.unitPrice * item.quantity,
          qty: prev.qty + item.quantity,
          brand: prev.brand,
        });
      }
    }
    return Array.from(map.entries())
      .map(([label, meta]) => ({
        label,
        value: meta.spend,
        subLabel: `${meta.qty}× · ${meta.brand}`,
      }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 5);
  }, [canonicalProducts, nonCancelled]);

  // Lower-priced opportunities across approved stores for frequently ordered items
  const cheaperOffers = useMemo(() => {
    if (nonCancelled.length === 0) return [];
    const seen = new Set<string>();
    const results: Array<{
      productId: string;
      name: string;
      packSize: string;
      lowestPrice: number;
      lowestStore: string;
      highestPrice: number;
    }> = [];

    for (const o of nonCancelled) {
      for (const item of o.items) {
        if (seen.has(item.productId)) continue;
        seen.add(item.productId);
        const offers = storeProducts
          .filter(
            (sp) =>
              sp.productId === item.productId &&
              sp.isAvailable &&
              !sp.isArchived &&
              approvedStores.some((s) => s.id === sp.storeId)
          )
          .sort((a, b) => a.sellingPrice - b.sellingPrice);
        if (offers.length >= 2) {
          const low = offers[0];
          const high = offers[offers.length - 1];
          if (high.sellingPrice > low.sellingPrice) {
            const st = approvedStores.find((s) => s.id === low.storeId);
            results.push({
              productId: item.productId,
              name: item.name,
              packSize: item.packSize,
              lowestPrice: low.sellingPrice,
              lowestStore: st?.name ?? "Nearby store",
              highestPrice: high.sellingPrice,
            });
          }
        }
      }
    }
    return results.slice(0, 4);
  }, [approvedStores, nonCancelled, storeProducts]);

  // Sample period trend series cleanly scaled to session context + explicitly labelled
  const trendData = useMemo(() => {
    if (nonCancelled.length === 0) return [];
    if (period === "week") {
      return [
        { label: "Mon", value: 0, subLabel: "Sample baseline" },
        { label: "Wed", value: 420, subLabel: "Sample baseline" },
        { label: "Fri", value: 680, subLabel: "Sample baseline" },
        { label: "Today", value: liveOrderSpend, subLabel: "Live orders" },
      ];
    }
    if (period === "year") {
      return [
        { label: "Sep", value: 2150, subLabel: "Sample history" },
        { label: "Oct", value: 2490, subLabel: "Sample history" },
        { label: "Nov", value: 2320, subLabel: "Sample history" },
        { label: "Dec", value: liveOrderSpend + 890, subLabel: "Includes Dec orders" },
      ];
    }
    return [
      { label: "Wk 1", value: 620, subLabel: "Sample history" },
      { label: "Wk 2", value: 780, subLabel: "Sample history" },
      { label: "Wk 3", value: 540, subLabel: "Sample history" },
      { label: "Current", value: liveOrderSpend, subLabel: "Live orders" },
    ];
  }, [liveOrderSpend, nonCancelled.length, period]);

  const handleExportSummary = () => {
    const lines = [
      "Apna Bazaar — Personal Monthly Shopping Report (Prototype)",
      `Orders placed: ${orderCount}`,
      `Total recorded spend: ₹${liveOrderSpend}`,
      `Discount savings: ₹${liveSavings}`,
      `Average order value: ₹${avgOrderVal}`,
      `Top category: ${categoryBreakdown[0]?.label ?? "N/A"}`,
      `Most frequent item: ${topProducts[0]?.label ?? "N/A"}`,
    ].join("\n");
    const blob = new Blob([lines], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "apna-bazaar-shopping-report.txt";
    a.click();
    URL.revokeObjectURL(url);
  };

  if (nonCancelled.length === 0) {
    return (
      <section id="insights" className="flex flex-col gap-gutter-md">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-headline text-title-lg text-on-surface">
            My Shopping Insights
          </h2>
          <span className="font-label text-label-sm text-muted">
            Personal &amp; private to your account
          </span>
        </div>
        <EmptyState
          icon={<ReceiptText className="w-7 h-7" strokeWidth={1.75} />}
          title="Not enough data yet"
          description="Place or complete an order to unlock category spending charts, store savings insights, and your monthly grocery report."
          actionLabel="Browse marketplace"
          actionHref="/catalogue"
        />
      </section>
    );
  }

  return (
    <section id="insights" className="flex flex-col gap-gutter-lg">
      {/* Section Header & Period Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-gutter-md">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="font-headline text-headline-md text-on-surface">
              My Shopping Insights
            </h2>
            <span className="px-2 py-0.5 rounded bg-surface-container border border-outline-variant font-label text-[11px] text-on-surface-variant">
              Live Orders + Sample Trend Data
            </span>
          </div>
          <p className="font-body text-body-sm text-on-surface-variant">
            Private grocery spending breakdown, store comparison savings, and monthly summary.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-gutter-xs">
          {(
            [
              { id: "week", label: "This Week" },
              { id: "month", label: "This Month" },
              { id: "year", label: "This Year" },
            ] as const
          ).map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => setPeriod(p.id)}
              className={`px-3 py-1.5 rounded-full font-label text-label-sm border transition-colors ${
                period === p.id
                  ? "bg-primary text-on-primary border-primary"
                  : "bg-surface text-on-surface border-outline-variant hover:border-primary"
              }`}
            >
              {p.label}
            </button>
          ))}

          <button
            type="button"
            onClick={handleExportSummary}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded border border-outline-variant bg-surface text-on-surface font-label text-label-sm hover:border-primary"
          >
            <Download className="w-3.5 h-3.5 text-primary" />
            <span>Export summary</span>
          </button>

          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded border border-outline-variant bg-surface text-on-surface font-label text-label-sm hover:border-primary print:hidden"
          >
            <Printer className="w-3.5 h-3.5 text-primary" />
            <span>Print</span>
          </button>
        </div>
      </div>

      {/* Spending Overview KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-gutter-md">
        <article className="rounded-md bg-surface border border-outline-variant p-gutter-md flex flex-col gap-1">
          <span className="font-label text-label-sm text-on-surface-variant flex items-center justify-between">
            <span>Recorded spend</span>
            <IndianRupee className="w-4 h-4 text-primary" />
          </span>
          <span className="font-headline text-headline-md text-on-surface tabular-nums">
            ₹{liveOrderSpend.toLocaleString("en-IN")}
          </span>
          <span className="font-body text-[12px] text-on-surface-variant tabular-nums">
            Across {orderCount} {orderCount === 1 ? "order" : "orders"}
          </span>
        </article>

        <article className="rounded-md bg-surface border border-outline-variant p-gutter-md flex flex-col gap-1">
          <span className="font-label text-label-sm text-on-surface-variant flex items-center justify-between">
            <span>Avg. order value</span>
            <ReceiptText className="w-4 h-4 text-primary" />
          </span>
          <span className="font-headline text-headline-md text-on-surface tabular-nums">
            ₹{avgOrderVal.toLocaleString("en-IN")}
          </span>
          <span className="font-body text-[12px] text-on-surface-variant">
            Computed from active history
          </span>
        </article>

        <article className="rounded-md bg-surface border border-outline-variant p-gutter-md flex flex-col gap-1">
          <span className="font-label text-label-sm text-on-surface-variant flex items-center justify-between">
            <span>Total MRP savings</span>
            <TrendingDown className="w-4 h-4 text-success" />
          </span>
          <span className="font-headline text-headline-md text-success tabular-nums">
            ₹{liveSavings.toLocaleString("en-IN")}
          </span>
          <span className="font-body text-[12px] text-on-surface-variant">
            Direct store discounts
          </span>
        </article>

        <article className="rounded-md bg-surface border border-outline-variant p-gutter-md flex flex-col gap-1">
          <span className="font-label text-label-sm text-on-surface-variant flex items-center justify-between">
            <span>Tracked price alerts</span>
            <Scale className="w-4 h-4 text-primary" />
          </span>
          <span className="font-headline text-headline-md text-primary tabular-nums">
            {priceAlertProductIds.length}
          </span>
          <span className="font-body text-[12px] text-on-surface-variant">
            {cheaperOffers.length} items lower elsewhere
          </span>
        </article>
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-gutter-lg">
        {/* Category Donut */}
        <article className="rounded-md bg-surface border border-outline-variant p-gutter-lg flex flex-col gap-gutter-md">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-headline text-title-md text-on-surface">
              Spending by category
            </h3>
            {selectedCategory && (
              <button
                type="button"
                onClick={() => setSelectedCategory(null)}
                className="font-label text-label-sm text-primary hover:underline"
              >
                Clear slice
              </button>
            )}
          </div>
          <DonutBreakdownChart
            data={categoryBreakdown}
            centerTitle="Total"
            centerValue={`₹${liveOrderSpend.toLocaleString("en-IN")}`}
            selectedLabel={selectedCategory}
            onSelect={setSelectedCategory}
          />
        </article>

        {/* Spending Trend Line */}
        <article className="rounded-md bg-surface border border-outline-variant p-gutter-lg flex flex-col gap-gutter-md">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-headline text-title-md text-on-surface">
              Spending trend ({period})
            </h3>
            <span className="font-label text-[11px] text-muted">Sample baseline</span>
          </div>
          <LineAreaChart data={trendData} />
        </article>

        {/* Top Products Horizontal Bars */}
        <article className="rounded-md bg-surface border border-outline-variant p-gutter-lg flex flex-col gap-gutter-md">
          <h3 className="font-headline text-title-md text-on-surface">
            Most frequently purchased staples
          </h3>
          <HorizontalBarChart data={topProducts} />
        </article>

        {/* Store Spending Stacked + Shopping Frequency Heatmap */}
        <article className="rounded-md bg-surface border border-outline-variant p-gutter-lg flex flex-col gap-gutter-md">
          <h3 className="font-headline text-title-md text-on-surface">
            Spending by store &amp; shopping frequency
          </h3>
          <StackedBarChart
            segments={storeSegments}
            totalLabel={`₹${liveOrderSpend.toLocaleString("en-IN")} total`}
          />
          <div className="pt-2 border-t border-outline-variant">
            <ShoppingHeatmap
              rows={["Morning", "Evening"]}
              cols={["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]}
              values={[
                [0, 1, 0, 1, 0, 2, 1],
                [1, 0, 1, 0, 1, 0, 1],
              ]}
              unitLabel="sample trips"
            />
          </div>
        </article>
      </div>

      {/* Price Intelligence & Bazaar Buddy Insights */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg">
        <article className="lg:col-span-7 rounded-md bg-surface border border-outline-variant p-gutter-lg flex flex-col gap-gutter-md">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="font-headline text-title-md text-on-surface">
                Price intelligence on your regular items
              </h3>
              <p className="font-body text-body-sm text-on-surface-variant">
                Equivalent items currently priced lower at another participating store
              </p>
            </div>
            <Link
              href="/cart#compare"
              className="font-label text-label-sm text-primary hover:underline shrink-0"
            >
              Compare basket
            </Link>
          </div>

          {cheaperOffers.length > 0 ? (
            <div className="divide-y divide-outline-variant">
              {cheaperOffers.map((item) => (
                <div
                  key={item.productId}
                  className="py-2.5 flex items-center justify-between gap-gutter-sm"
                >
                  <div className="min-w-0">
                    <span className="font-label text-label-md text-on-surface block truncate">
                      {item.name} ({item.packSize})
                    </span>
                    <span className="font-body text-[12px] text-on-surface-variant">
                      Best at <strong>{item.lowestStore}</strong> vs up to ₹
                      {item.highestPrice} elsewhere
                    </span>
                  </div>
                  <div className="text-right shrink-0">
                    <span className="font-headline text-title-md text-primary tabular-nums block">
                      ₹{item.lowestPrice}
                    </span>
                    <span className="font-label text-[11px] text-success tabular-nums">
                      Save ₹{item.highestPrice - item.lowestPrice}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="font-body text-body-sm text-on-surface-variant">
              No cross-store price differences detected for your ordered items yet.
            </p>
          )}
        </article>

        {/* Bazaar Buddy Savings Summary */}
        <article className="lg:col-span-5 rounded-md bg-secondary-container/45 border border-outline-variant p-gutter-lg flex flex-col gap-gutter-sm">
          <div className="flex items-center gap-gutter-sm">
            <ApnaBazaarAssistantAvatar size="md" />
            <div>
              <h3 className="font-headline text-title-md text-on-surface flex items-center gap-1.5">
                <span>Bazaar Buddy Insights</span>
                <Sparkles className="w-4 h-4 text-primary" />
              </h3>
              <span className="font-body text-[12px] text-on-surface-variant">
                Explained from your recorded order history
              </span>
            </div>
          </div>

          <ul className="flex flex-col gap-2 text-body-sm text-on-surface pt-1">
            {categoryBreakdown[0] && (
              <li className="rounded bg-surface border border-outline-variant p-2.5">
                <strong>{categoryBreakdown[0].label}</strong> makes up{" "}
                <strong className="tabular-nums">
                  {Math.round(
                    (categoryBreakdown[0].value / Math.max(1, liveOrderSpend)) *
                      100
                  )}
                  %
                </strong>{" "}
                (₹{categoryBreakdown[0].value}) of your recorded spending.
              </li>
            )}
            {topProducts[0] && (
              <li className="rounded bg-surface border border-outline-variant p-2.5">
                Most ordered item: <strong>{topProducts[0].label}</strong> (
                {topProducts[0].subLabel}).
              </li>
            )}
            {cheaperOffers[0] && (
              <li className="rounded bg-surface border border-outline-variant p-2.5">
                <strong>{cheaperOffers[0].name}</strong> is currently ₹
                {cheaperOffers[0].highestPrice - cheaperOffers[0].lowestPrice}{" "}
                cheaper at <strong>{cheaperOffers[0].lowestStore}</strong>.
              </li>
            )}
          </ul>

          <Link
            href="/assistant"
            className="mt-auto inline-flex items-center justify-center py-2 rounded bg-primary text-on-primary font-label text-label-sm hover:opacity-90"
          >
            Ask Bazaar Buddy to plan a budget basket
          </Link>
        </article>
      </div>
    </section>
  );
}
