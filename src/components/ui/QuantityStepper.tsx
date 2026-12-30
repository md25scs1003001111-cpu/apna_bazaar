"use client";

import React from "react";

interface QuantityStepperProps {
  quantity: number;
  maxQuantity?: number;
  onAdd: () => void;
  onIncrement: () => void;
  onDecrement: () => void;
  disabled?: boolean;
  addLabel?: string;
  compact?: boolean;
  variant?: "solid" | "outline";
}

export function QuantityStepper({
  quantity,
  maxQuantity = 99,
  onAdd,
  onIncrement,
  onDecrement,
  disabled = false,
  addLabel = "Add",
  compact = false,
  variant = "solid",
}: QuantityStepperProps) {
  if (disabled) {
    return (
      <button
        type="button"
        disabled
        className="px-gutter-md py-gutter-xs rounded border border-outline-variant bg-surface-container text-on-surface-variant font-label text-label-md cursor-not-allowed"
      >
        Unavailable
      </button>
    );
  }

  if (quantity <= 0) {
    return (
      <button
        type="button"
        onClick={onAdd}
        className={`${
          compact ? "px-gutter-sm py-1 text-label-sm" : "px-gutter-md py-gutter-xs text-label-md"
        } rounded border border-primary bg-surface text-primary font-label hover:bg-primary hover:text-on-primary transition-colors duration-state-change`}
      >
        {addLabel}
      </button>
    );
  }

  const stepperStyles =
    variant === "outline"
      ? "border border-outline-variant bg-surface-container-low text-on-surface"
      : "border border-primary bg-primary text-on-primary";

  return (
    <div
      className={`inline-flex items-center rounded ${stepperStyles}`}
    >
      <button
        type="button"
        onClick={onDecrement}
        aria-label="Decrease quantity"
        className="px-2.5 py-1 font-label text-label-md hover:opacity-80"
      >
        −
      </button>
      <span className="px-2 font-label text-label-md tabular-nums min-w-[20px] text-center">
        {quantity}
      </span>
      <button
        type="button"
        onClick={onIncrement}
        disabled={quantity >= maxQuantity}
        aria-label="Increase quantity"
        className="px-2.5 py-1 font-label text-label-md hover:opacity-80 disabled:opacity-40"
      >
        +
      </button>
    </div>
  );
}
