"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ChartNoAxesCombined,
  ClipboardList,
  Download,
  IndianRupee,
  Info,
  MapPin,
  PackageSearch,
  Printer,
  ShoppingBag,
  Sparkles,
  TrendingUp,
} from "lucide-react";
import {
  DonutBreakdownChart,
  HorizontalBarChart,
  LineAreaChart,
  ShoppingHeatmap,
  StackedBarChart,
} from "@/components/analytics/Charts";
import { OwnerShell } from "@/components/owner/OwnerShell";
import { ApnaBazaarAssistantAvatar } from "@/components/ui/ApnaBazaarAssistantAvatar";
import { EmptyState } from "@/components/ui/EmptyState";
import {
  AnalyticsChartSkeleton,
  DashboardKpiSkeleton,
} from "@/components/ui/SkeletonLoaders";
import { useStore } from "@/context/StoreContext";

type ReportPeriod = "daily" | "weekly" | "monthly" | "quarterly" | "yearly";

export default function OwnerReportsPage() {
  const {
    isHydrated,
    ownerProducts: products,
    ownerOrders: orders,
    stockMovements,
    canonicalProducts,
    activeRetailerStore,
  } = useStore();

  const [period, setPeriod] = useState<ReportPeriod>("weekly");
  const [selectedCategoryFilter, setSelectedCategoryFilter] =
    useState<string>("all");
  const [selectedBrandFilter, setSelectedBrandFilter] = useState<string>("all");
  const [donutSelectedCat, setDonutSelectedCat] = useState<string | null>(null);
  const [showAreaFill, setShowAreaFill] = useState(true);
  const [fromDate, setFromDate] = useState("2026-12-01");
  const [toDate, setToDate] = useState("2026-12-20");

  const isSeedShop = activeRetailerStore?.id === "AB-SHOP-100001";
  const activeProducts = useMemo(
    () => products.filter((p) => !p.isArchived),
    [products]
  );

  const categoryOptions = useMemo(
    () => Array.from(new Set(activeProducts.map((p) => p.categoryLabel))),
    [activeProducts]
  );
  const brandOptions = useMemo(
    () => Array.from(new Set(activeProducts.map((p) => p.brand))),
    [activeProducts]
  );

  // Filter products for product performance table
  const filteredProducts = useMemo(() => {
    return activeProducts.filter((p) => {
      if (
        selectedCategoryFilter !== "all" &&
        p.categoryLabel !== selectedCategoryFilter
      ) {
        return false;
      }
      if (donutSelectedCat && p.categoryLabel !== donutSelectedCat) {
        return false;
      }
      if (selectedBrandFilter !== "all" && p.brand !== selectedBrandFilter) {
        return false;
      }
      return true;
    });
  }, [
    activeProducts,
    donutSelectedCat,
    selectedBrandFilter,
    selectedCategoryFilter,
  ]);

  // Live order aggregates scoped strictly to this retailer's orders
  const completedOrders = orders.filter((o) => o.status === "collected");
  const pendingOrders = orders.filter(
    (o) => o.status === "new" || o.status === "preparing" || o.status === "ready"
  );
  const cancelledOrders = orders.filter((o) => o.status === "cancelled");
  const nonCancelledOrders = orders.filter((o) => o.status !== "cancelled");

  const liveOrderRevenue = orders
    .filter((o) => o.status !== "cancelled" && o.id !== "AB-1019")
    .reduce((sum, o) => sum + o.total, 0);

  const liveItemsCount = nonCancelledOrders.reduce(
    (s, o) => s + o.items.reduce((x, i) => x + i.quantity, 0),
    0
  );

  // Cost & profit computed only from known purchaseCost per item
  const liveGrossProfit = useMemo(() => {
    let totalCost = 0;
    let totalRev = 0;
    for (const o of nonCancelledOrders) {
      for (const item of o.items) {
        const prod = activeProducts.find((p) => p.id === item.productId);
        if (prod && prod.purchaseCost > 0) {
          totalCost += prod.purchaseCost * item.quantity;
          totalRev += item.unitPrice * item.quantity;
        }
      }
    }
    return totalRev > 0
      ? {
          profit: Math.max(0, totalRev - totalCost),
          marginPct: Math.round(((totalRev - totalCost) / totalRev) * 1000) / 10,
          hasCostData: true,
        }
      : { profit: 0, marginPct: 0, hasCostData: false };
  }, [activeProducts, nonCancelledOrders]);

  // Sample showcase baselines strictly labelled as Sample Data for seed shop only
  const periodOverview = useMemo(() => {
    if (!isSeedShop) {
      const count = nonCancelledOrders.length;
      const rev = nonCancelledOrders.reduce((s, o) => s + o.total, 0);
      return {
        revenue: rev,
        deltaLabel: "Not enough prior data yet",
        ordersTotal: orders.length,
        completedCount: completedOrders.length,
        pendingCount: pendingOrders.length,
        cancelledCount: cancelledOrders.length,
        avgOrderValue: count > 0 ? Math.round(rev / count) : 0,
        avgItemsPerOrder:
          count > 0 ? Number((liveItemsCount / count).toFixed(1)) : 0,
        profit: liveGrossProfit.hasCostData ? liveGrossProfit.profit : null,
        marginPct: liveGrossProfit.hasCostData
          ? liveGrossProfit.marginPct
          : null,
        trend:
          rev > 0
            ? [
                { label: "Prior", value: 0, subLabel: "No prior history" },
                { label: "Today", value: rev, subLabel: "Live orders" },
              ]
            : [],
        isSample: false,
      };
    }

    const dailyRev = 11168 + liveOrderRevenue;
    const map: Record<
      ReportPeriod,
      {
        revenue: number;
        deltaLabel: string;
        ordersTotal: number;
        completedCount: number;
        pendingCount: number;
        cancelledCount: number;
        avgOrderValue: number;
        avgItemsPerOrder: number;
        profit: number;
        marginPct: number;
        trend: { label: string; value: number; subLabel: string }[];
      }
    > = {
      daily: {
        revenue: dailyRev,
        deltaLabel: "+12.0% vs yesterday (Sample)",
        ordersTotal: 23 + orders.length,
        completedCount: 23 + completedOrders.length,
        pendingCount: pendingOrders.length,
        cancelledCount: cancelledOrders.length,
        avgOrderValue: 510,
        avgItemsPerOrder: 5.8,
        profit: Math.round(dailyRev * 0.152),
        marginPct: 15.2,
        trend: [
          { label: "8 AM", value: 1800, subLabel: "Sample day" },
          { label: "10 AM", value: 3100, subLabel: "Sample day" },
          { label: "12 PM", value: 3400, subLabel: "Peak hour" },
          { label: "2 PM", value: 1400, subLabel: "Sample day" },
          { label: "4 PM", value: 2100, subLabel: "Sample day" },
          { label: "6 PM", value: 2900, subLabel: "Evening rush" },
          { label: "Now", value: Math.max(1700, liveOrderRevenue), subLabel: "Live + sample" },
        ],
      },
      weekly: {
        revenue: 96450 + liveOrderRevenue,
        deltaLabel: "+8.4% vs prior week (Sample)",
        ordersTotal: 184 + orders.length,
        completedCount: 178 + completedOrders.length,
        pendingCount: pendingOrders.length,
        cancelledCount: 6 + cancelledOrders.length,
        avgOrderValue: 524,
        avgItemsPerOrder: 6.2,
        profit: Math.round((96450 + liveOrderRevenue) * 0.15),
        marginPct: 15.0,
        trend: [
          { label: "Sat", value: 11200, subLabel: "Sample week" },
          { label: "Sun", value: 16800, subLabel: "Weekend peak" },
          { label: "Mon", value: 12400, subLabel: "Sample week" },
          { label: "Tue", value: 13100, subLabel: "Sample week" },
          { label: "Wed", value: 13900, subLabel: "Sample week" },
          { label: "Thu", value: 14700, subLabel: "Sample week" },
          { label: "Fri", value: 14300 + liveOrderRevenue, subLabel: "Includes live" },
        ],
      },
      monthly: {
        revenue: 284900 + liveOrderRevenue,
        deltaLabel: "+11.2% vs Nov (Sample)",
        ordersTotal: 542 + orders.length,
        completedCount: 528 + completedOrders.length,
        pendingCount: pendingOrders.length,
        cancelledCount: 14 + cancelledOrders.length,
        avgOrderValue: 526,
        avgItemsPerOrder: 6.4,
        profit: Math.round((284900 + liveOrderRevenue) * 0.15),
        marginPct: 15.0,
        trend: [
          { label: "Wk 1", value: 68000, subLabel: "Sample Dec" },
          { label: "Wk 2", value: 74000, subLabel: "Sample Dec" },
          { label: "Wk 3", value: 96450, subLabel: "Peak week" },
          { label: "Wk 4", value: 46450 + liveOrderRevenue, subLabel: "Current week" },
        ],
      },
      quarterly: {
        revenue: 842500 + liveOrderRevenue,
        deltaLabel: "+9.6% vs Q3 (Sample)",
        ordersTotal: 1612 + orders.length,
        completedCount: 1570 + completedOrders.length,
        pendingCount: pendingOrders.length,
        cancelledCount: 42 + cancelledOrders.length,
        avgOrderValue: 522,
        avgItemsPerOrder: 6.1,
        profit: Math.round((842500 + liveOrderRevenue) * 0.154),
        marginPct: 15.4,
        trend: [
          { label: "Oct", value: 274000, subLabel: "Festival demand" },
          { label: "Nov", value: 283600, subLabel: "Sample Q4" },
          { label: "Dec", value: 284900 + liveOrderRevenue, subLabel: "Current month" },
        ],
      },
      yearly: {
        revenue: 3180000 + liveOrderRevenue,
        deltaLabel: "+14.8% YoY (Sample)",
        ordersTotal: 6140 + orders.length,
        completedCount: 5990 + completedOrders.length,
        pendingCount: pendingOrders.length,
        cancelledCount: 150 + cancelledOrders.length,
        avgOrderValue: 518,
        avgItemsPerOrder: 5.9,
        profit: Math.round((3180000 + liveOrderRevenue) * 0.151),
        marginPct: 15.1,
        trend: [
          { label: "Q1", value: 710000, subLabel: "Sample FY26" },
          { label: "Q2", value: 765000, subLabel: "Sample FY26" },
          { label: "Q3", value: 862500, subLabel: "Sample FY26" },
          { label: "Q4", value: 842500 + liveOrderRevenue, subLabel: "Current Q4" },
        ],
      },
    };

    return { ...map[period], isSample: true };
  }, [
    cancelledOrders.length,
    completedOrders.length,
    isSeedShop,
    liveGrossProfit.hasCostData,
    liveGrossProfit.marginPct,
    liveGrossProfit.profit,
    liveItemsCount,
    liveOrderRevenue,
    nonCancelledOrders,
    orders.length,
    pendingOrders.length,
    period,
  ]);

  // Product performance rows calculated strictly from live orders + sample showcase quantities for seed shop
  const productMetrics = useMemo(() => {
    const liveQtyByProd = new Map<string, number>();
    for (const o of nonCancelledOrders) {
      for (const item of o.items) {
        liveQtyByProd.set(
          item.productId,
          (liveQtyByProd.get(item.productId) ?? 0) + item.quantity
        );
      }
    }

    return filteredProducts.map((p) => {
      const sampleUnits = isSeedShop
        ? p.id === "prod-chakki-atta"
          ? 42
          : p.id === "prod-basmati-rice"
            ? 28
            : p.id === "prod-toor-dal"
              ? 31
              : p.id === "prod-mustard-oil"
                ? 22
                : p.id === "prod-tomatoes"
                  ? 36
                  : p.id === "prod-onions"
                    ? 40
                    : p.id === "prod-garam-masala"
                      ? 2
                      : p.id === "prod-brown-sugar"
                        ? 1
                        : 10
        : 0;
      const unitsSold = sampleUnits + (liveQtyByProd.get(p.id) ?? 0);
      const revenue = unitsSold * p.price;
      const profit =
        p.purchaseCost > 0 ? Math.max(0, (p.price - p.purchaseCost) * unitsSold) : 0;
      const avgDailyVel = unitsSold / 7;
      const estDaysLeft =
        avgDailyVel > 0 ? Math.round((p.stockQty / avgDailyVel) * 10) / 10 : null;
      const suggestedReorder =
        p.stockQty <= p.minStockThreshold
          ? Math.max(5, Math.ceil(p.minStockThreshold * 2 - p.stockQty))
          : 0;

      return {
        product: p,
        unitsSold,
        revenue,
        profit,
        estDaysLeft,
        suggestedReorder,
      };
    });
  }, [filteredProducts, isSeedShop, nonCancelledOrders]);

  const categoryRevenueData = useMemo(() => {
    const map = new Map<string, number>();
    for (const row of productMetrics) {
      map.set(
        row.product.categoryLabel,
        (map.get(row.product.categoryLabel) ?? 0) + row.revenue
      );
    }
    return Array.from(map.entries())
      .map(([label, value]) => ({ label, value }))
      .filter((x) => x.value > 0)
      .sort((a, b) => b.value - a.value);
  }, [productMetrics]);

  const topSellingChartData = useMemo(() => {
    return [...productMetrics]
      .filter((r) => r.revenue > 0)
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 5)
      .map((r) => ({
        label: `${r.product.name} (${r.product.packSize})`,
        value: r.revenue,
        subLabel: `${r.unitsSold} sold`,
      }));
  }, [productMetrics]);

  const slowMovingList = useMemo(() => {
    return productMetrics.filter(
      (r) =>
        r.unitsSold <= 2 &&
        r.product.stockQty > r.product.minStockThreshold * 1.5
    );
  }, [productMetrics]);

  const unstockedRegionalOpportunities = useMemo(() => {
    const carriedIds = new Set(activeProducts.map((p) => p.id));
    return canonicalProducts
      .filter((cp) => !carriedIds.has(cp.id))
      .slice(0, 3);
  }, [activeProducts, canonicalProducts]);

  const wastageMovements = stockMovements.filter((m) => m.type === "wastage");

  const handleExportCsv = () => {
    const header = [
      "Product",
      "Brand",
      "Category",
      "Pack Size",
      "Units Sold",
      "Revenue (INR)",
      "Est Profit (INR)",
      "Current Stock",
      "Suggested Reorder Qty",
    ].join(",");
    const rows = productMetrics.map((r) =>
      [
        `"${r.product.name}"`,
        `"${r.product.brand}"`,
        `"${r.product.categoryLabel}"`,
        `"${r.product.packSize}"`,
        r.unitsSold,
        r.revenue,
        r.profit,
        r.product.stockQty,
        r.suggestedReorder,
      ].join(",")
    );
    const csv = [header, ...rows].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `apna-bazaar-sales-${activeRetailerStore?.id ?? "shop"}-${period}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <OwnerShell
      title="Sales & Business Intelligence"
      subtitle="Revenue analytics, product demand, regional trends, and inventory purchasing intelligence"
      headerActions={
        <div className="flex flex-wrap items-center gap-gutter-xs">
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 px-gutter-md py-1.5 rounded border border-outline-variant bg-surface text-on-surface font-label text-label-sm hover:border-primary"
          >
            <Download className="w-3.5 h-3.5 text-primary" />
            <span>Export CSV</span>
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-gutter-md py-1.5 rounded border border-outline-variant bg-surface text-on-surface font-label text-label-sm hover:border-primary print:hidden"
          >
            <Printer className="w-3.5 h-3.5 text-primary" />
            <span>Print / PDF</span>
          </button>
        </div>
      }
    >
      <main className="flex-1 p-page-margin lg:p-gutter-xl flex flex-col gap-section max-w-7xl w-full min-w-0 mx-auto">
        {/* Data Integrity Banner + Filters */}
        <section className="rounded-md bg-surface border border-outline-variant p-gutter-md flex flex-col gap-gutter-md">
          <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
            <div className="flex items-center gap-2 text-body-sm text-on-surface-variant">
              <Info className="w-4 h-4 text-primary shrink-0" strokeWidth={1.9} />
              <span>
                {isSeedShop
                  ? "Sample Data + Live Orders: Historical baseline is sample prototype data; active queue orders update totals live."
                  : "Live Session Data: Metrics reflect real orders recorded for your shop in this prototype session."}
              </span>
            </div>
            <span className="px-2 py-0.5 rounded bg-secondary-container text-on-secondary-container font-label text-[11px]">
              {isSeedShop ? "Sample Data Included" : "Zero Fabricated Baselines"}
            </span>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-gutter-sm pt-gutter-sm border-t border-outline-variant">
            {/* Period Selector */}
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: "daily", label: "Daily" },
                  { id: "weekly", label: "Weekly" },
                  { id: "monthly", label: "Monthly" },
                  { id: "quarterly", label: "Quarterly" },
                  { id: "yearly", label: "Yearly" },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setPeriod(opt.id)}
                  className={`px-3 py-1 rounded-full font-label text-label-sm border transition-colors ${
                    period === opt.id
                      ? "bg-primary text-on-primary border-primary"
                      : "bg-surface text-on-surface border-outline-variant hover:border-primary"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            {/* Category, Brand & Date Range Filters */}
            <div className="flex flex-wrap items-center gap-2">
              <select
                aria-label="Filter by category"
                value={selectedCategoryFilter}
                onChange={(e) => {
                  setSelectedCategoryFilter(e.target.value);
                  setDonutSelectedCat(null);
                }}
                className="rounded border border-outline-variant bg-surface px-2.5 py-1 text-body-sm text-on-surface"
              >
                <option value="all">All categories</option>
                {categoryOptions.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>

              <select
                aria-label="Filter by brand"
                value={selectedBrandFilter}
                onChange={(e) => setSelectedBrandFilter(e.target.value)}
                className="rounded border border-outline-variant bg-surface px-2.5 py-1 text-body-sm text-on-surface"
              >
                <option value="all">All brands</option>
                {brandOptions.map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
              </select>

              <input
                type="date"
                aria-label="From date"
                value={fromDate}
                onChange={(e) => setFromDate(e.target.value)}
                className="rounded border border-outline-variant bg-surface px-2 py-1 text-[12px] tabular-nums"
              />
              <span className="text-body-sm text-muted">to</span>
              <input
                type="date"
                aria-label="To date"
                value={toDate}
                onChange={(e) => setToDate(e.target.value)}
                className="rounded border border-outline-variant bg-surface px-2 py-1 text-[12px] tabular-nums"
              />
            </div>
          </div>
        </section>

        {/* 1. Sales Overview KPIs */}
        {!isHydrated ? (
          <DashboardKpiSkeleton count={4} />
        ) : (
          <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-gutter-md min-w-0">
            <article className="min-w-0 rounded-md bg-surface border border-outline-variant p-gutter-lg flex flex-col gap-1">
              <div className="flex items-center justify-between gap-2">
                <span className="font-label text-label-md text-on-surface-variant">
                  {period.charAt(0).toUpperCase() + period.slice(1)} revenue
                </span>
                <IndianRupee className="w-4 h-4 text-primary shrink-0" />
              </div>
              <span className="font-headline text-headline-lg text-on-surface tabular-nums">
                ₹{periodOverview.revenue.toLocaleString("en-IN")}
              </span>
              <span className="font-body text-[12px] text-success">
                {periodOverview.deltaLabel}
              </span>
            </article>

            <article className="min-w-0 rounded-md bg-surface border border-outline-variant p-gutter-lg flex flex-col gap-1">
              <div className="flex items-center justify-between gap-2">
                <span className="font-label text-label-md text-on-surface-variant">
                  Total orders
                </span>
                <ClipboardList className="w-4 h-4 text-primary shrink-0" />
              </div>
              <span className="font-headline text-headline-lg text-on-surface tabular-nums">
                {periodOverview.ordersTotal}
              </span>
              <span className="font-body text-[12px] text-on-surface-variant tabular-nums">
                {periodOverview.completedCount} done · {periodOverview.pendingCount} active · {periodOverview.cancelledCount} cancelled
              </span>
            </article>

            <article className="min-w-0 rounded-md bg-surface border border-outline-variant p-gutter-lg flex flex-col gap-1">
              <div className="flex items-center justify-between gap-2">
                <span className="font-label text-label-md text-on-surface-variant">
                  Avg. order &amp; items
                </span>
                <ShoppingBag className="w-4 h-4 text-primary shrink-0" />
              </div>
              <span className="font-headline text-headline-lg text-on-surface tabular-nums">
                ₹{periodOverview.avgOrderValue}
              </span>
              <span className="font-body text-[12px] text-on-surface-variant tabular-nums">
                Avg {periodOverview.avgItemsPerOrder} items / basket
              </span>
            </article>

            <article className="min-w-0 rounded-md bg-surface border border-outline-variant p-gutter-lg flex flex-col gap-1">
              <div className="flex items-center justify-between gap-2">
                <span className="font-label text-label-md text-on-surface-variant">
                  Est. gross profit
                </span>
                <TrendingUp className="w-4 h-4 text-primary shrink-0" />
              </div>
              <span className="font-headline text-headline-lg text-primary tabular-nums">
                {periodOverview.profit !== null
                  ? `₹${periodOverview.profit.toLocaleString("en-IN")}`
                  : "Not enough data"}
              </span>
              <span className="font-body text-[12px] text-on-surface-variant tabular-nums">
                {periodOverview.marginPct !== null
                  ? `${periodOverview.marginPct}% margin from SKU purchase cost`
                  : "Requires SKU cost & order history"}
              </span>
            </article>
          </section>
        )}

        {/* 2. Interactive Graphical Reports */}
        {!isHydrated ? (
          <AnalyticsChartSkeleton />
        ) : periodOverview.trend.length === 0 ? (
          <EmptyState
            icon={<ChartNoAxesCombined className="w-7 h-7" strokeWidth={1.75} />}
            title="Not enough sales data yet"
            description="Once orders are placed or completed for this store, interactive revenue trends, category charts, and heatmaps will populate automatically."
          />
        ) : (
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg min-w-0">
            {/* Revenue Trend Line / Area */}
            <article className="lg:col-span-7 min-w-0 rounded-md bg-surface border border-outline-variant p-gutter-lg flex flex-col gap-gutter-md">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-headline text-title-lg text-on-surface">
                    Revenue trend ({period})
                  </h2>
                  <p className="font-body text-body-sm text-on-surface-variant">
                    {periodOverview.isSample ? "Sample Data + Live Orders" : "Live Orders"}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowAreaFill((v) => !v)}
                  className="px-2.5 py-1 rounded border border-outline-variant font-label text-[12px] text-on-surface hover:border-primary"
                >
                  {showAreaFill ? "Area + Line" : "Line Only"}
                </button>
              </div>
              <LineAreaChart
                data={periodOverview.trend}
                showArea={showAreaFill}
              />
            </article>

            {/* Category Revenue Donut */}
            <article className="lg:col-span-5 min-w-0 rounded-md bg-surface border border-outline-variant p-gutter-lg flex flex-col gap-gutter-md">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-headline text-title-lg text-on-surface">
                  Revenue by category
                </h2>
                {donutSelectedCat && (
                  <button
                    type="button"
                    onClick={() => setDonutSelectedCat(null)}
                    className="font-label text-label-sm text-primary hover:underline"
                  >
                    Clear selection
                  </button>
                )}
              </div>
              {categoryRevenueData.length > 0 ? (
                <DonutBreakdownChart
                  data={categoryRevenueData}
                  centerTitle="Filtered"
                  centerValue={`₹${categoryRevenueData
                    .reduce((s, x) => s + x.value, 0)
                    .toLocaleString("en-IN")}`}
                  selectedLabel={donutSelectedCat}
                  onSelect={setDonutSelectedCat}
                />
              ) : (
                <p className="font-body text-body-sm text-on-surface-variant">
                  No category revenue matches active filters.
                </p>
              )}
            </article>

            {/* Top Products Horizontal Bar */}
            <article className="lg:col-span-6 min-w-0 rounded-md bg-surface border border-outline-variant p-gutter-lg flex flex-col gap-gutter-md">
              <h2 className="font-headline text-title-lg text-on-surface">
                Top-selling products
              </h2>
              {topSellingChartData.length > 0 ? (
                <HorizontalBarChart data={topSellingChartData} />
              ) : (
                <EmptyState
                  icon={<PackageSearch className="w-6 h-6" strokeWidth={1.75} />}
                  title="No product sales recorded yet"
                  description="Product revenue rankings appear once orders are recorded."
                  className="border-0 p-gutter-md"
                />
              )}
            </article>

            {/* Order Status Stacked Bar + Shopping Traffic Heatmap */}
            <article className="lg:col-span-6 min-w-0 rounded-md bg-surface border border-outline-variant p-gutter-lg flex flex-col gap-gutter-md">
              <h2 className="font-headline text-title-lg text-on-surface">
                Order completion &amp; busy hours
              </h2>
              <StackedBarChart
                segments={[
                  {
                    label: "Completed",
                    value: periodOverview.completedCount,
                    color: "#245C43",
                  },
                  {
                    label: "Pending",
                    value: periodOverview.pendingCount,
                    color: "#E9B85A",
                  },
                  {
                    label: "Cancelled",
                    value: periodOverview.cancelledCount,
                    color: "#B9382C",
                  },
                ]}
                totalLabel={`${periodOverview.ordersTotal} total`}
              />
              <div className="pt-2 border-t border-outline-variant">
                <ShoppingHeatmap
                  rows={["Morning", "Afternoon", "Evening"]}
                  cols={["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]}
                  values={
                    isSeedShop
                      ? [
                          [12, 11, 14, 15, 16, 24, 29],
                          [6, 7, 8, 7, 9, 13, 14],
                          [15, 17, 16, 18, 22, 26, 21],
                        ]
                      : [
                          [0, 0, 0, 0, 0, 0, pendingOrders.length],
                          [0, 0, 0, 0, 0, 0, 0],
                          [0, 0, 0, 0, 0, 0, completedOrders.length],
                        ]
                  }
                  unitLabel={isSeedShop ? "orders (Sample)" : "orders"}
                />
              </div>
            </article>
          </section>
        )}

        {/* 3. Product Demand, Slow-Moving & Owner Copilot Recommendations */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg min-w-0">
          <div className="lg:col-span-5 min-w-0 rounded-md bg-surface border border-outline-variant p-gutter-lg flex flex-col gap-gutter-md">
            <h2 className="font-headline text-title-lg text-on-surface">
              Slow-moving &amp; dead-stock risk
            </h2>
            {slowMovingList.length > 0 ? (
              <div className="divide-y divide-outline-variant">
                {slowMovingList.map(({ product, unitsSold }) => (
                  <div
                    key={product.id}
                    className="py-2.5 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <span className="font-label text-label-md text-on-surface block truncate">
                        {product.name} ({product.packSize})
                      </span>
                      <span className="font-body text-[12px] text-on-surface-variant">
                        Only {unitsSold} sold vs {product.stockQty} {product.unit} in stock
                      </span>
                    </div>
                    <span className="px-2 py-0.5 rounded-full bg-warning-container text-on-warning-container font-label text-[11px] shrink-0">
                      Low turnover
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <EmptyState
                icon={<PackageSearch className="w-6 h-6" strokeWidth={1.75} />}
                title="No slow-moving products identified yet."
                description="Products with low sales velocity and excess stock will be flagged here once enough order history exists."
                className="border-0 p-gutter-md"
              />
            )}
          </div>

          <div className="lg:col-span-7 min-w-0 rounded-md bg-secondary-container/45 border border-outline-variant p-gutter-lg flex flex-col gap-gutter-sm">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-gutter-sm">
                <ApnaBazaarAssistantAvatar size="md" />
                <div>
                  <h2 className="font-headline text-title-md text-on-surface flex items-center gap-1.5">
                    <span>Owner Copilot Intelligence</span>
                    <Sparkles className="w-4 h-4 text-primary" />
                  </h2>
                  <span className="font-body text-[12px] text-on-surface-variant">
                    Advisory recommendations derived strictly from your SKU inventory &amp; order data
                  </span>
                </div>
              </div>
              <Link
                href="/owner/copilot"
                className="font-label text-label-sm text-primary hover:underline shrink-0"
              >
                Ask Copilot
              </Link>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1 text-body-sm">
              {topSellingChartData[0] && (
                <div className="rounded bg-surface border border-outline-variant p-3">
                  <span className="font-label text-label-sm text-primary block">
                    High demand leader
                  </span>
                  <p className="text-on-surface mt-0.5">
                    <strong>{topSellingChartData[0].label}</strong> leads store
                    revenue at ₹
                    {topSellingChartData[0].value.toLocaleString("en-IN")} (
                    {topSellingChartData[0].subLabel}).
                  </p>
                </div>
              )}

              {activeProducts.some((p) => p.stockQty <= p.minStockThreshold) ? (
                <div className="rounded bg-surface border border-outline-variant p-3">
                  <span className="font-label text-label-sm text-error block">
                    Restock review needed
                  </span>
                  <p className="text-on-surface mt-0.5">
                    {
                      activeProducts.filter(
                        (p) => p.stockQty <= p.minStockThreshold
                      ).length
                    }{" "}
                    SKU(s) are at or below minimum threshold. Review Inventory before
                    weekend orders.
                  </p>
                </div>
              ) : (
                <div className="rounded bg-surface border border-outline-variant p-3">
                  <span className="font-label text-label-sm text-success block">
                    Inventory balance healthy
                  </span>
                  <p className="text-on-surface mt-0.5">
                    No active SKUs are below minimum safety thresholds right now.
                  </p>
                </div>
              )}

              {isSeedShop && (
                <div className="rounded bg-surface border border-outline-variant p-3">
                  <span className="font-label text-label-sm text-on-surface-variant block">
                    Frequent basket pair (Sample)
                  </span>
                  <p className="text-on-surface mt-0.5">
                    Customers frequently combine <strong>Chakki Atta</strong>{" "}
                    and <strong>Unpolished Toor Dal</strong> in weekend baskets.
                  </p>
                </div>
              )}

              {wastageMovements.length > 0 && (
                <div className="rounded bg-surface border border-outline-variant p-3">
                  <span className="font-label text-label-sm text-warning block">
                    Perishable wastage logged
                  </span>
                  <p className="text-on-surface mt-0.5">
                    {wastageMovements.length} wastage entry recorded (latest:{" "}
                    {wastageMovements[0].productName}).
                  </p>
                </div>
              )}
            </div>
          </div>
        </section>

        {/* 4. Regional Demand Intelligence (Aggregated & Privacy-Safe) */}
        <section className="rounded-md bg-surface border border-outline-variant p-gutter-lg flex flex-col gap-gutter-md">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-headline text-title-lg text-on-surface flex items-center gap-2">
                <MapPin className="w-5 h-5 text-primary" />
                <span>
                  Regional Demand Intelligence ·{" "}
                  {activeRetailerStore?.address.area ?? "Indiranagar"}
                </span>
              </h2>
              <p className="font-body text-body-sm text-on-surface-variant">
                Aggregated neighbourhood category trends (Sample marketplace data · No other store&apos;s private sales or customer records are exposed).
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-lg">
            <HorizontalBarChart
              data={[
                { label: "Atta & Grains (Regional share)", value: 34, subLabel: "High seasonal demand" },
                { label: "Fresh Sabzi & Morning Greens", value: 27, subLabel: "6–10 AM peak" },
                { label: "Rice & Pulses", value: 22, subLabel: "Monthly pantry" },
                { label: "Edible Oils & Ghee", value: 17, subLabel: "Steady repeat" },
              ]}
              valuePrefix=""
              valueSuffix="%"
            />

            <div className="rounded bg-surface-container-low border border-outline-variant p-gutter-md flex flex-col gap-2">
              <span className="font-label text-label-md text-on-surface">
                PIN code &amp; brand preferences (Sample aggregated insights)
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[12px] text-on-surface-variant">
                <div className="rounded bg-surface border border-outline-variant p-2.5">
                  <strong className="text-on-surface block">PIN 560038 (Indiranagar)</strong>
                  <span>High demand for Chakki Atta &amp; Fresh Sabzi (6–9 AM).</span>
                </div>
                <div className="rounded bg-surface border border-outline-variant p-2.5">
                  <strong className="text-on-surface block">PIN 560071 (Domlur)</strong>
                  <span>Top brand repeat: Amul Ghee &amp; Classic Basmati 5 kg.</span>
                </div>
              </div>
              <span className="font-label text-label-sm text-on-surface mt-1">
                Assortment gaps vs regional demand
              </span>
              {unstockedRegionalOpportunities.length > 0 ? (
                <ul className="flex flex-col gap-1.5 text-body-sm text-on-surface-variant">
                  {unstockedRegionalOpportunities.map((cp) => (
                    <li
                      key={cp.id}
                      className="flex items-center justify-between gap-2"
                    >
                      <span>
                        <strong>{cp.name}</strong> ({cp.categoryLabel})
                      </span>
                      <Link
                        href="/owner/products/new"
                        className="font-label text-label-sm text-primary hover:underline"
                      >
                        Add SKU
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="font-body text-body-sm text-on-surface-variant">
                  Your catalogue covers all top-trending neighbourhood staple categories in this sample region.
                </p>
              )}
            </div>
          </div>
        </section>

        {/* 5. Detailed Product Sales & Purchasing Intelligence Table */}
        <section className="rounded-md bg-surface border border-outline-variant p-gutter-lg flex flex-col gap-gutter-md">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-headline text-title-lg text-on-surface">
                Product-wise Sales &amp; Purchasing Intelligence
              </h2>
              <p className="font-body text-body-sm text-on-surface-variant">
                Advisory reorder estimates are never applied automatically — review and adjust manually in Inventory.
              </p>
            </div>
            <Link
              href="/owner/inventory"
              className="font-label text-label-md text-primary hover:underline"
            >
              Open Inventory Management
            </Link>
          </div>

          {(() => {
            const costTracked = activeProducts.filter(
              (p) => p.purchaseCost > 0 && p.stockQty > 0
            );
            const invValue = costTracked.reduce(
              (s, p) => s + p.purchaseCost * p.stockQty,
              0
            );
            const totalUnitsSold = productMetrics.reduce(
              (s, r) => s + r.unitsSold,
              0
            );
            const totalUnitsStock = Math.max(
              1,
              activeProducts.reduce((s, p) => s + p.stockQty, 0)
            );
            const turnover = (totalUnitsSold / totalUnitsStock).toFixed(2);
            return (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-gutter-sm">
                <div className="rounded bg-surface-container-low border border-outline-variant p-gutter-md">
                  <span className="font-body text-[12px] text-on-surface-variant block">
                    Recorded inventory value (at cost)
                  </span>
                  <span className="font-headline text-title-lg text-on-surface tabular-nums">
                    {costTracked.length > 0
                      ? `₹${Math.round(invValue).toLocaleString("en-IN")}`
                      : "No purchase costs"}
                  </span>
                </div>
                <div className="rounded bg-surface-container-low border border-outline-variant p-gutter-md">
                  <span className="font-body text-[12px] text-on-surface-variant block">
                    Est. stock turnover ratio
                  </span>
                  <span className="font-headline text-title-lg text-primary tabular-nums">
                    {totalUnitsSold > 0 ? `${turnover}×` : "Not enough data"}
                  </span>
                </div>
                <div className="rounded bg-surface-container-low border border-outline-variant p-gutter-md">
                  <span className="font-body text-[12px] text-on-surface-variant block">
                    SKUs needing reorder attention
                  </span>
                  <span className="font-headline text-title-lg text-on-surface tabular-nums">
                    {
                      productMetrics.filter((r) => r.suggestedReorder > 0)
                        .length
                    }{" "}
                    / {activeProducts.length}
                  </span>
                </div>
              </div>
            );
          })()}

          <div className="w-full overflow-x-auto rounded border border-outline-variant">
            <table className="w-full text-left border-collapse min-w-[680px]">
              <thead className="bg-surface-container border-b border-outline-variant">
                <tr>
                  <th className="px-gutter-md py-gutter-sm font-label text-label-sm text-on-surface-variant">
                    Product
                  </th>
                  <th className="px-gutter-md py-gutter-sm font-label text-label-sm text-on-surface-variant">
                    Units Sold
                  </th>
                  <th className="px-gutter-md py-gutter-sm font-label text-label-sm text-on-surface-variant">
                    Revenue
                  </th>
                  <th className="px-gutter-md py-gutter-sm font-label text-label-sm text-on-surface-variant">
                    Current Stock
                  </th>
                  <th className="px-gutter-md py-gutter-sm font-label text-label-sm text-on-surface-variant">
                    Est. Days Left
                  </th>
                  <th className="px-gutter-md py-gutter-sm font-label text-label-sm text-on-surface-variant">
                    Advisory Reorder
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant">
                {productMetrics.map(
                  ({
                    product,
                    unitsSold,
                    revenue,
                    estDaysLeft,
                    suggestedReorder,
                  }) => (
                    <tr key={product.id}>
                      <td className="px-gutter-md py-gutter-sm">
                        <span className="font-label text-label-md text-on-surface block">
                          {product.name} ({product.packSize})
                        </span>
                        <span className="font-body text-[12px] text-on-surface-variant">
                          {product.brand} · {product.categoryLabel}
                        </span>
                      </td>
                      <td className="px-gutter-md py-gutter-sm font-body text-body-md tabular-nums">
                        {unitsSold}
                      </td>
                      <td className="px-gutter-md py-gutter-sm font-body text-body-md tabular-nums">
                        ₹{revenue.toLocaleString("en-IN")}
                      </td>
                      <td className="px-gutter-md py-gutter-sm font-body text-body-md tabular-nums">
                        <span
                          className={
                            product.stockQty <= product.minStockThreshold
                              ? "text-error font-medium"
                              : "text-on-surface"
                          }
                        >
                          {product.stockQty} {product.unit}
                        </span>
                      </td>
                      <td className="px-gutter-md py-gutter-sm font-body text-body-sm tabular-nums text-on-surface-variant">
                        {estDaysLeft !== null ? `~${estDaysLeft} days` : "—"}
                      </td>
                      <td className="px-gutter-md py-gutter-sm">
                        {suggestedReorder > 0 ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-warning-container text-on-warning-container font-label text-[12px] tabular-nums">
                            <AlertTriangle className="w-3 h-3" />
                            +{suggestedReorder} {product.unit} suggested
                          </span>
                        ) : (
                          <span className="font-body text-[12px] text-success">
                            Stock sufficient
                          </span>
                        )}
                      </td>
                    </tr>
                  )
                )}
              </tbody>
            </table>
          </div>
        </section>
      </main>
    </OwnerShell>
  );
}
