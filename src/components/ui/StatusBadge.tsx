import React from "react";
import { OrderStatus } from "@/types";

export type BadgeTone =
  | "success"
  | "warning"
  | "error"
  | "accent"
  | "secondary"
  | "neutral";

const TONE_MAP: Record<BadgeTone, string> = {
  success: "bg-success-container text-on-success-container",
  warning: "bg-warning-container text-on-warning-container",
  error: "bg-error-container text-on-error-container",
  accent: "bg-accent-container text-on-accent-container",
  secondary: "bg-secondary-container text-on-secondary-container",
  neutral: "bg-surface-container text-on-surface-variant",
};

interface StatusBadgeProps {
  tone?: BadgeTone;
  dot?: boolean;
  dotTone?: "success" | "error" | "warning";
  children: React.ReactNode;
  className?: string;
}

export function StatusBadge({
  tone = "neutral",
  dot = false,
  dotTone = "success",
  children,
  className = "",
}: StatusBadgeProps) {
  const dotBg =
    dotTone === "error"
      ? "bg-error"
      : dotTone === "warning"
        ? "bg-warning"
        : "bg-success";

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-gutter-sm py-0.5 rounded-full font-label text-label-sm ${TONE_MAP[tone]} ${className}`}
    >
      {dot && <span className={`w-2 h-2 rounded-full ${dotBg}`} aria-hidden="true" />}
      <span>{children}</span>
    </span>
  );
}

export function OrderStatusBadge({ status }: { status: OrderStatus }) {
  switch (status) {
    case "new":
      return <StatusBadge tone="accent">New order</StatusBadge>;
    case "preparing":
      return <StatusBadge tone="warning">Preparing</StatusBadge>;
    case "ready":
      return <StatusBadge tone="success">Ready for pickup</StatusBadge>;
    case "collected":
      return <StatusBadge tone="success">Collected</StatusBadge>;
    case "cancelled":
      return <StatusBadge tone="error">Cancelled</StatusBadge>;
  }
}
