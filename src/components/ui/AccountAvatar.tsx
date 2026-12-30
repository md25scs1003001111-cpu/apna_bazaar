import React from "react";
import { UserRound } from "lucide-react";

interface AccountAvatarProps {
  initials?: string;
  avatarUrl?: string;
  alt?: string;
  size?: "xs" | "sm" | "md" | "lg";
  tone?: "soft-green" | "neutral";
  showIconOnly?: boolean;
  className?: string;
}

const SIZE_CLASSES = {
  xs: { box: "w-6 h-6", text: "text-[11px]", icon: 14 },
  sm: { box: "w-8 h-8", text: "text-label-sm", icon: 16 },
  md: { box: "w-10 h-10", text: "text-label-md", icon: 18 },
  lg: { box: "w-14 h-14", text: "text-title-lg", icon: 24 },
} as const;

/**
 * Consistent Account avatar used across customer header, profile, mobile nav,
 * and retailer account/sidebar identity. Displays uploaded photo if available,
 * otherwise initials or a minimal UserRound profile icon.
 */
export function AccountAvatar({
  initials,
  avatarUrl,
  alt = "Profile avatar",
  size = "md",
  tone = "soft-green",
  showIconOnly = false,
  className = "",
}: AccountAvatarProps) {
  const { box, text, icon } = SIZE_CLASSES[size];
  const bg =
    tone === "neutral"
      ? "bg-surface-container text-primary border border-outline-variant"
      : "bg-secondary-container text-primary border border-outline-variant";

  const cleanInitials = initials?.trim().slice(0, 2).toUpperCase();

  if (avatarUrl) {
    return (
      <span
        className={`inline-flex items-center justify-center rounded-full shrink-0 overflow-hidden border border-outline-variant ${box} ${className}`}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={avatarUrl}
          alt={alt}
          className="w-full h-full object-cover"
        />
      </span>
    );
  }

  return (
    <span
      className={`inline-flex items-center justify-center rounded-full shrink-0 font-medium ${box} ${bg} ${className}`}
      aria-hidden="true"
    >
      {!showIconOnly && cleanInitials ? (
        <span className={text}>{cleanInitials}</span>
      ) : (
        <UserRound size={icon} strokeWidth={1.75} />
      )}
    </span>
  );
}
