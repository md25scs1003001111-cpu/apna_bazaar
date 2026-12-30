import React from "react";

interface ApnaBazaarAssistantAvatarProps {
  size?: "sm" | "md" | "lg";
  variant?: "badge" | "bare";
  showIndicator?: boolean;
  className?: string;
}

const SIZE_MAP = {
  sm: { box: "w-6 h-6", svg: 18, dot: "w-2 h-2" },
  md: { box: "w-10 h-10", svg: 26, dot: "w-2.5 h-2.5" },
  lg: { box: "w-16 h-16", svg: 42, dot: "w-3 h-3" },
} as const;

/**
 * Custom Apna Bazaar AI assistant identity ("Bazaar Buddy" / "Owner Copilot"):
 * Circular grocery-inspired assistant mark combining a woven kirana basket
 * silhouette, fresh leaf sprout, and friendly AI indicator in Forest & Leaf Green.
 */
export function ApnaBazaarAssistantAvatar({
  size = "md",
  variant = "badge",
  showIndicator = true,
  className = "",
}: ApnaBazaarAssistantAvatarProps) {
  const { box, svg, dot } = SIZE_MAP[size];

  const svgGraphic = (
    <svg
      width={svg}
      height={svg}
      viewBox="0 0 28 28"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      {/* Leaf sprout */}
      <path
        d="M14 7.5V4.8"
        stroke="#245C43"
        strokeWidth="1.75"
        strokeLinecap="round"
      />
      <path
        d="M14 5.4C14 3.5 15.8 2.4 17.8 2.7C17.6 4.6 16.1 5.7 14 5.4Z"
        fill="#6E9F63"
        stroke="#245C43"
        strokeWidth="1.35"
        strokeLinejoin="round"
      />
      {/* Grocery basket-inspired friendly face */}
      <path
        d="M5.5 11.5C5.5 9.6 7.1 8 9 8H19C20.9 8 22.5 9.6 22.5 11.5V17.5C22.5 20.5 20.1 22.8 17.2 22.8H10.8C7.9 22.8 5.5 20.5 5.5 17.5V11.5Z"
        fill="#FFFFFF"
        stroke="#245C43"
        strokeWidth="1.75"
      />
      {/* Basket handle rim accent */}
      <path
        d="M8.5 8H19.5"
        stroke="#E9B85A"
        strokeWidth="1.75"
        strokeLinecap="round"
      />
      {/* Friendly eyes */}
      <circle cx="10.8" cy="14.2" r="1.35" fill="#245C43" />
      <circle cx="17.2" cy="14.2" r="1.35" fill="#245C43" />
      {/* Gentle smile */}
      <path
        d="M11.3 17.8C12.2 18.8 15.8 18.8 16.7 17.8"
        stroke="#245C43"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </svg>
  );

  if (variant === "bare") {
    return (
      <span
        className={`relative inline-flex items-center justify-center shrink-0 ${box} ${className}`}
      >
        {svgGraphic}
      </span>
    );
  }

  return (
    <span
      className={`relative inline-flex items-center justify-center rounded-full bg-secondary-container border border-primary/25 shrink-0 transition-transform duration-150 ${box} ${className}`}
    >
      {svgGraphic}
      {showIndicator && (
        <span
          aria-hidden="true"
          className={`absolute -bottom-0.5 -right-0.5 rounded-full bg-secondary border-2 border-surface ${dot}`}
        />
      )}
    </span>
  );
}
