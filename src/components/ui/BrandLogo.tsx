import React from "react";

interface BrandLogoProps {
  size?: "sm" | "md" | "lg";
}

export function BrandLogo({ size = "md" }: BrandLogoProps) {
  const boxClass =
    size === "sm"
      ? "w-8 h-8 rounded"
      : size === "lg"
        ? "w-12 h-12 rounded-md"
        : "w-9 h-9 rounded";
  const svgSize = size === "sm" ? 18 : size === "lg" ? 24 : 20;

  return (
    <div
      className={`${boxClass} bg-primary flex items-center justify-center shrink-0`}
    >
      <svg
        width={svgSize}
        height={svgSize}
        viewBox="0 0 24 24"
        fill="none"
        aria-hidden="true"
      >
        <path
          d="M5 10L7 19H17L19 10H5Z"
          stroke="#FFFFFF"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
        <path
          d="M9 10V7C9 5.34315 10.3431 4 12 4C13.6569 4 15 5.34315 15 7V10"
          stroke="#E9B85A"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
      </svg>
    </div>
  );
}
