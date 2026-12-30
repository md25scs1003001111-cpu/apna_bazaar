import React from "react";

export function ProductCardSkeleton() {
  return (
    <div
      aria-hidden="true"
      className="h-full rounded-md bg-surface border border-outline-variant p-gutter-md flex flex-col gap-gutter-sm"
    >
      <div className="aspect-square w-full rounded skeleton-shimmer" />
      <div className="w-16 h-4 rounded-full skeleton-shimmer" />
      <div className="w-4/5 h-4 rounded skeleton-shimmer" />
      <div className="w-1/2 h-3.5 rounded skeleton-shimmer" />
      <div className="flex items-center justify-between gap-2 pt-2 mt-auto">
        <div className="w-12 h-5 rounded skeleton-shimmer" />
        <div className="w-16 h-8 rounded skeleton-shimmer" />
      </div>
    </div>
  );
}

export function StoreCardSkeleton() {
  return (
    <div
      aria-hidden="true"
      className="rounded-md bg-surface border border-outline-variant p-gutter-md flex flex-col gap-gutter-sm"
    >
      <div className="flex items-center gap-gutter-sm">
        <div className="w-12 h-12 rounded-md skeleton-shimmer shrink-0" />
        <div className="flex-1 flex flex-col gap-1.5">
          <div className="w-3/4 h-4 rounded skeleton-shimmer" />
          <div className="w-1/2 h-3.5 rounded skeleton-shimmer" />
        </div>
      </div>
      <div className="flex gap-2">
        <div className="w-16 h-5 rounded-full skeleton-shimmer" />
        <div className="w-20 h-5 rounded-full skeleton-shimmer" />
      </div>
      <div className="w-28 h-4 rounded skeleton-shimmer mt-1" />
    </div>
  );
}

export function ComparisonTableSkeleton() {
  return (
    <div
      aria-hidden="true"
      className="rounded-md bg-surface border border-outline-variant p-gutter-lg flex flex-col gap-gutter-md"
    >
      <div className="w-64 h-6 rounded skeleton-shimmer" />
      <div className="grid grid-cols-1 md:grid-cols-3 gap-gutter-md">
        {[0, 1, 2].map((i) => (
          <div
            key={i}
            className="rounded-md border border-outline-variant p-gutter-md flex flex-col gap-3"
          >
            <div className="flex justify-between">
              <div className="w-32 h-5 rounded skeleton-shimmer" />
              <div className="w-16 h-5 rounded skeleton-shimmer" />
            </div>
            <div className="w-full h-16 rounded skeleton-shimmer" />
            <div className="w-28 h-8 rounded skeleton-shimmer ml-auto" />
          </div>
        ))}
      </div>
    </div>
  );
}

export function OrderRowSkeleton() {
  return (
    <div
      aria-hidden="true"
      className="rounded-md bg-surface border border-outline-variant p-gutter-lg flex items-center justify-between gap-gutter-md"
    >
      <div className="flex flex-col gap-2 flex-1">
        <div className="w-40 h-4 rounded skeleton-shimmer" />
        <div className="w-3/4 h-4 rounded skeleton-shimmer" />
        <div className="w-48 h-3.5 rounded skeleton-shimmer" />
      </div>
      <div className="w-24 h-9 rounded skeleton-shimmer shrink-0" />
    </div>
  );
}

export function DashboardKpiSkeleton({ count = 4 }: { count?: number }) {
  return (
    <div
      aria-hidden="true"
      className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-gutter-md"
    >
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className="rounded-md bg-surface border border-outline-variant p-gutter-lg flex flex-col gap-2"
        >
          <div className="w-24 h-3.5 rounded skeleton-shimmer" />
          <div className="w-28 h-7 rounded skeleton-shimmer" />
          <div className="w-32 h-3.5 rounded skeleton-shimmer" />
        </div>
      ))}
    </div>
  );
}

export function AnalyticsChartSkeleton() {
  return (
    <div
      aria-hidden="true"
      className="rounded-md bg-surface border border-outline-variant p-gutter-lg flex flex-col gap-gutter-md"
    >
      <div className="flex items-center justify-between">
        <div className="w-48 h-5 rounded skeleton-shimmer" />
        <div className="w-24 h-4 rounded skeleton-shimmer" />
      </div>
      <div className="h-44 w-full rounded skeleton-shimmer" />
    </div>
  );
}

export function InventoryTableSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <div
      aria-hidden="true"
      className="rounded-md bg-surface border border-outline-variant divide-y divide-outline-variant"
    >
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="p-gutter-md flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 flex-1">
            <div className="w-10 h-10 rounded skeleton-shimmer shrink-0" />
            <div className="flex flex-col gap-1.5 flex-1 max-w-xs">
              <div className="w-40 h-4 rounded skeleton-shimmer" />
              <div className="w-24 h-3 rounded skeleton-shimmer" />
            </div>
          </div>
          <div className="w-20 h-5 rounded skeleton-shimmer" />
          <div className="w-24 h-8 rounded skeleton-shimmer" />
        </div>
      ))}
    </div>
  );
}
