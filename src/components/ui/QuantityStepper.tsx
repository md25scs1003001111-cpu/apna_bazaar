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
        className="min-h-[38px] px-gutter-md py-gutter-xs rounded-full border border-outline-variant bg-surface-container text-on-surface-variant font-label text-label-sm cursor-not-allowed"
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
          compact
            ? "min-h-[40px] px-3.5 py-1 text-label-sm"
            : "min-h-[42px] px-4 py-1.5 text-label-md"
        } rounded-full font-label font-semibold transition-all duration-state-change active:scale-[0.97] ${
          variant === "outline"
            ? "border border-primary bg-surface text-primary hover:bg-primary hover:text-on-primary"
            : "bg-primary text-on-primary hover:opacity-92 shadow-sm"
        }`}
      >
        {addLabel}
      </button>
    );
  }

  const stepperStyles =
    variant === "outline"
      ? "border border-outline-variant bg-surface-container-low text-on-surface"
      : "bg-primary text-on-primary shadow-sm";

  return (
    <div
      className={`inline-flex items-center rounded-full overflow-hidden ${stepperStyles}`}
    >
      <button
        type="button"
        onClick={onDecrement}
        aria-label="Decrease quantity"
        className="min-w-[34px] min-h-[36px] flex items-center justify-center font-label text-title-md hover:bg-black/10 transition-colors"
      >
        −
      </button>
      <span className="px-1.5 font-label text-label-md font-semibold tabular-nums min-w-[22px] text-center">
        {quantity}
      </span>
      <button
        type="button"
        onClick={onIncrement}
        disabled={quantity >= maxQuantity}
        aria-label="Increase quantity"
        className="min-w-[34px] min-h-[36px] flex items-center justify-center font-label text-title-md hover:bg-black/10 transition-colors disabled:opacity-40"
      >
        +
      </button>
    </div>
  );
}
