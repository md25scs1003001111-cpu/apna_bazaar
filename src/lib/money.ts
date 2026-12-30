/**
 * Monetary conversion helpers for Apna Bazaar.
 * All database monetary fields use integer PAISE (1 INR = 100 paise)
 * to avoid floating-point rounding drift.
 */

export function toPaise(inrAmount: number): number {
  if (!Number.isFinite(inrAmount)) return 0;
  return Math.round(inrAmount * 100);
}

export function fromPaise(paiseAmount: number): number {
  if (!Number.isFinite(paiseAmount)) return 0;
  return Math.round(paiseAmount) / 100;
}

export function formatPaiseINR(paiseAmount: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: paiseAmount % 100 === 0 ? 0 : 2,
  }).format(fromPaise(paiseAmount));
}
