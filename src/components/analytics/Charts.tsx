"use client";

import React, { useState } from "react";

export interface ChartDatum {
  label: string;
  value: number;
  subLabel?: string;
  color?: string;
}

const PALETTE = ["#245C43", "#6E9F63", "#E9B85A", "#4A7C59", "#98B88C", "#737B73"];

export function LineAreaChart({
  data,
  showArea = true,
  valuePrefix = "₹",
  height = 190,
}: {
  data: ChartDatum[];
  showArea?: boolean;
  valuePrefix?: string;
  height?: number;
}) {
  const [activeIdx, setActiveIdx] = useState<number>(Math.max(0, data.length - 1));

  if (data.length === 0) return null;

  const w = 520;
  const h = height;
  const padX = 28;
  const padY = 22;
  const innerW = w - padX * 2;
  const innerH = h - padY * 2;
  const maxVal = Math.max(1, ...data.map((d) => d.value));

  const points = data.map((d, idx) => {
    const x =
      data.length === 1 ? w / 2 : padX + (idx / (data.length - 1)) * innerW;
    const y = padY + innerH - (d.value / maxVal) * innerH;
    return { x, y, ...d };
  });

  const polyline = points.map((p) => `${p.x},${p.y}`).join(" ");
  const areaPath =
    points.length > 0
      ? `M ${points[0].x},${padY + innerH} L ${points
          .map((p) => `${p.x},${p.y}`)
          .join(" L ")} L ${points[points.length - 1].x},${padY + innerH} Z`
      : "";

  const active = points[Math.min(activeIdx, points.length - 1)];

  return (
    <div className="w-full min-w-0 flex flex-col gap-2">
      <div className="flex flex-wrap items-center justify-between gap-2 text-body-sm">
        <span className="font-label text-label-md text-on-surface tabular-nums">
          {active.label}:{" "}
          <strong className="font-semibold text-primary">
            {valuePrefix}
            {active.value.toLocaleString("en-IN")}
          </strong>
          {active.subLabel ? ` · ${active.subLabel}` : ""}
        </span>
        <span className="text-[12px] text-muted">
          Hover or tap points for breakdown
        </span>
      </div>

      <svg
        viewBox={`0 0 ${w} ${h}`}
        className="w-full h-auto overflow-visible"
        role="img"
        aria-label="Trend line chart"
      >
        {[0, 0.5, 1].map((frac) => {
          const y = padY + innerH * (1 - frac);
          return (
            <line
              key={frac}
              x1={padX}
              x2={w - padX}
              y1={y}
              y2={y}
              stroke="#DCE5DD"
              strokeDasharray="3 3"
              strokeWidth="1"
            />
          );
        })}

        {showArea && areaPath && (
          <path d={areaPath} fill="#245C43" fillOpacity="0.1" />
        )}

        <polyline
          fill="none"
          stroke="#245C43"
          strokeWidth="2.5"
          strokeLinejoin="round"
          strokeLinecap="round"
          points={polyline}
        />

        {points.map((p, idx) => {
          const isCurrent = idx === activeIdx;
          return (
            <g
              key={p.label}
              tabIndex={0}
              onMouseEnter={() => setActiveIdx(idx)}
              onFocus={() => setActiveIdx(idx)}
              onClick={() => setActiveIdx(idx)}
              className="cursor-pointer outline-none"
            >
              <circle cx={p.x} cy={p.y} r="14" fill="transparent" />
              <circle
                cx={p.x}
                cy={p.y}
                r={isCurrent ? 5.5 : 3.5}
                fill={isCurrent ? "#E9B85A" : "#FFFFFF"}
                stroke="#245C43"
                strokeWidth="2"
              />
              <text
                x={p.x}
                y={h - 4}
                textAnchor="middle"
                fill={isCurrent ? "#245C43" : "#737B73"}
                fontSize="11"
                fontWeight={isCurrent ? "600" : "400"}
              >
                {p.label}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

export function DonutBreakdownChart({
  data,
  centerTitle = "Total",
  centerValue,
  selectedLabel,
  onSelect,
  valuePrefix = "₹",
}: {
  data: ChartDatum[];
  centerTitle?: string;
  centerValue: string;
  selectedLabel?: string | null;
  onSelect?: (label: string | null) => void;
  valuePrefix?: string;
}) {
  const [hovered, setHovered] = useState<string | null>(null);
  const total = Math.max(
    1,
    data.reduce((s, d) => s + d.value, 0)
  );
  const radius = 56;
  const circumference = 2 * Math.PI * radius;

  const slices = data.reduce<{
    items: Array<
      ChartDatum & {
        pct: number;
        strokeLength: number;
        offset: number;
        fillColor: string;
      }
    >;
    acc: number;
  }>(
    (state, d, idx) => {
      const pct = (d.value / total) * 100;
      const strokeLength = (d.value / total) * circumference;
      const fillColor = d.color ?? PALETTE[idx % PALETTE.length];
      return {
        items: [
          ...state.items,
          { ...d, pct, strokeLength, offset: state.acc, fillColor },
        ],
        acc: state.acc + strokeLength,
      };
    },
    { items: [], acc: 0 }
  ).items;

  const activeName = hovered ?? selectedLabel;
  const activeItem = slices.find((s) => s.label === activeName);

  return (
    <div className="grid grid-cols-1 sm:grid-cols-12 gap-gutter-md items-center">
      <div className="sm:col-span-5 flex justify-center">
        <div className="relative w-40 h-40">
          <svg viewBox="0 0 150 150" className="w-full h-full -rotate-90">
            <circle
              cx="75"
              cy="75"
              r={radius}
              fill="none"
              stroke="#F3F4EE"
              strokeWidth="22"
            />
            {slices.map((slice) => {
              const isHighlighted = !activeName || activeName === slice.label;
              return (
                <circle
                  key={slice.label}
                  cx="75"
                  cy="75"
                  r={radius}
                  fill="none"
                  stroke={slice.fillColor}
                  strokeWidth={activeName === slice.label ? "25" : "22"}
                  strokeDasharray={`${slice.strokeLength} ${circumference}`}
                  strokeDashoffset={-slice.offset}
                  opacity={isHighlighted ? 1 : 0.35}
                  className="cursor-pointer transition-all duration-150"
                  onMouseEnter={() => setHovered(slice.label)}
                  onMouseLeave={() => setHovered(null)}
                  onClick={() =>
                    onSelect?.(
                      selectedLabel === slice.label ? null : slice.label
                    )
                  }
                />
              );
            })}
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none px-4">
            <span className="font-body text-[11px] text-on-surface-variant truncate max-w-full">
              {activeItem ? activeItem.label : centerTitle}
            </span>
            <span className="font-headline text-title-md text-on-surface tabular-nums">
              {activeItem
                ? `${valuePrefix}${activeItem.value.toLocaleString("en-IN")}`
                : centerValue}
            </span>
          </div>
        </div>
      </div>

      <div className="sm:col-span-7 flex flex-col gap-1.5 min-w-0">
        {slices.map((slice) => {
          const active = activeName === slice.label;
          return (
            <button
              key={slice.label}
              type="button"
              onMouseEnter={() => setHovered(slice.label)}
              onMouseLeave={() => setHovered(null)}
              onClick={() =>
                onSelect?.(selectedLabel === slice.label ? null : slice.label)
              }
              className={`w-full flex items-center justify-between gap-2 px-2 py-1 rounded text-left transition-colors ${
                active ? "bg-surface-container" : "hover:bg-surface-container-low"
              }`}
            >
              <span className="flex items-center gap-2 min-w-0">
                <span
                  className="w-2.5 h-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: slice.fillColor }}
                />
                <span className="font-body text-body-sm text-on-surface truncate">
                  {slice.label}
                </span>
              </span>
              <span className="font-label text-label-sm text-on-surface tabular-nums shrink-0">
                {Math.round(slice.pct)}% · {valuePrefix}
                {slice.value.toLocaleString("en-IN")}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function HorizontalBarChart({
  data,
  valuePrefix = "₹",
  valueSuffix = "",
}: {
  data: ChartDatum[];
  valuePrefix?: string;
  valueSuffix?: string;
}) {
  const max = Math.max(1, ...data.map((d) => d.value));

  return (
    <div className="flex flex-col gap-2.5">
      {data.map((item, idx) => {
        const pct = Math.max(4, Math.round((item.value / max) * 100));
        return (
          <div key={item.label} className="flex flex-col gap-1">
            <div className="flex items-center justify-between gap-2 text-body-sm">
              <span className="font-label text-label-md text-on-surface truncate">
                {item.label}
              </span>
              <span className="font-label text-label-sm text-on-surface tabular-nums shrink-0">
                {valuePrefix}
                {item.value.toLocaleString("en-IN")}
                {valueSuffix}
                {item.subLabel ? ` · ${item.subLabel}` : ""}
              </span>
            </div>
            <div className="w-full h-2.5 rounded-full bg-surface-container overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-200"
                style={{
                  width: `${pct}%`,
                  backgroundColor: item.color ?? PALETTE[idx % PALETTE.length],
                }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function StackedBarChart({
  segments,
  totalLabel,
}: {
  segments: { label: string; value: number; color: string }[];
  totalLabel?: string;
}) {
  const sum = Math.max(
    1,
    segments.reduce((s, x) => s + x.value, 0)
  );

  return (
    <div className="flex flex-col gap-gutter-sm">
      <div className="w-full h-6 rounded-md overflow-hidden flex bg-surface-container">
        {segments.map((seg) => {
          const pct = (seg.value / sum) * 100;
          if (pct <= 0) return null;
          return (
            <div
              key={seg.label}
              title={`${seg.label}: ${seg.value} (${Math.round(pct)}%)`}
              style={{ width: `${pct}%`, backgroundColor: seg.color }}
              className="h-full transition-all duration-200"
            />
          );
        })}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-gutter-md">
          {segments.map((seg) => (
            <span
              key={seg.label}
              className="inline-flex items-center gap-1.5 font-body text-body-sm text-on-surface tabular-nums"
            >
              <span
                className="w-2.5 h-2.5 rounded-sm shrink-0"
                style={{ backgroundColor: seg.color }}
              />
              <span>
                {seg.label}: <strong>{seg.value}</strong>
              </span>
            </span>
          ))}
        </div>
        {totalLabel && (
          <span className="font-label text-label-sm text-on-surface-variant">
            {totalLabel}
          </span>
        )}
      </div>
    </div>
  );
}

export function ShoppingHeatmap({
  rows,
  cols,
  values,
  unitLabel = "orders",
}: {
  rows: string[];
  cols: string[];
  values: number[][];
  unitLabel?: string;
}) {
  const [hovered, setHovered] = useState<{
    r: string;
    c: string;
    v: number;
  } | null>(null);

  const flat = values.flat();
  const max = Math.max(1, ...flat);

  const toneForVal = (v: number) => {
    if (v <= 0) return "bg-surface-container text-muted";
    const ratio = v / max;
    if (ratio >= 0.75) return "bg-primary text-on-primary";
    if (ratio >= 0.45) return "bg-secondary text-on-primary";
    return "bg-secondary-container text-primary";
  };

  return (
    <div className="flex flex-col gap-2 min-w-0">
      <div className="flex flex-wrap items-center justify-between gap-2 text-body-sm min-h-[20px]">
        <span className="text-on-surface-variant">
          {hovered
            ? `${hovered.r} · ${hovered.c}: ${hovered.v} ${unitLabel}`
            : "Hover or tap any slot to see activity"}
        </span>
        <div className="flex items-center gap-1 text-[11px] text-muted">
          <span>Low</span>
          <span className="w-3 h-3 rounded-sm bg-surface-container border border-outline-variant" />
          <span className="w-3 h-3 rounded-sm bg-secondary-container" />
          <span className="w-3 h-3 rounded-sm bg-secondary" />
          <span className="w-3 h-3 rounded-sm bg-primary" />
          <span>Peak</span>
        </div>
      </div>

      <div className="overflow-x-auto">
        <div className="min-w-[340px] flex flex-col gap-1">
          <div
            className="grid gap-1 items-center text-[11px] text-on-surface-variant font-label"
            style={{
              gridTemplateColumns: `52px repeat(${cols.length}, minmax(0, 1fr))`,
            }}
          >
            <span />
            {cols.map((col) => (
              <span key={col} className="text-center truncate">
                {col}
              </span>
            ))}
          </div>

          {rows.map((rowLabel, rIdx) => (
            <div
              key={rowLabel}
              className="grid gap-1 items-center"
              style={{
                gridTemplateColumns: `52px repeat(${cols.length}, minmax(0, 1fr))`,
              }}
            >
              <span className="font-label text-[11px] text-on-surface-variant truncate">
                {rowLabel}
              </span>
              {cols.map((colLabel, cIdx) => {
                const val = values[rIdx]?.[cIdx] ?? 0;
                return (
                  <button
                    key={colLabel}
                    type="button"
                    onMouseEnter={() =>
                      setHovered({ r: rowLabel, c: colLabel, v: val })
                    }
                    onFocus={() =>
                      setHovered({ r: rowLabel, c: colLabel, v: val })
                    }
                    aria-label={`${rowLabel} ${colLabel}: ${val} ${unitLabel}`}
                    className={`h-7 rounded text-[11px] font-label tabular-nums transition-opacity hover:opacity-90 ${toneForVal(
                      val
                    )}`}
                  >
                    {val}
                  </button>
                );
              })}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
