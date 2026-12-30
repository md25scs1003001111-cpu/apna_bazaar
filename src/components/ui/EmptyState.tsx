import React from "react";
import Link from "next/link";

interface EmptyStateProps {
  icon: React.ReactNode;
  title: string;
  description: string;
  actionLabel?: string;
  actionHref?: string;
  onAction?: () => void;
  className?: string;
}

export function EmptyState({
  icon,
  title,
  description,
  actionLabel,
  actionHref,
  onAction,
  className = "",
}: EmptyStateProps) {
  return (
    <div
      className={`rounded-md bg-surface border border-outline-variant p-gutter-xl flex flex-col items-center text-center gap-gutter-sm ${className}`}
    >
      <div className="w-12 h-12 rounded-full bg-surface-container border border-outline-variant text-primary flex items-center justify-center">
        {icon}
      </div>
      <h3 className="font-headline text-title-md text-on-surface mt-1">
        {title}
      </h3>
      <p className="font-body text-body-md text-on-surface-variant max-w-sm">
        {description}
      </p>
      {actionLabel && actionHref && (
        <Link
          href={actionHref}
          className="mt-gutter-xs inline-flex items-center justify-center px-gutter-lg py-gutter-sm rounded bg-primary text-on-primary font-medium text-label-md hover:opacity-90 transition-colors duration-state-change"
        >
          {actionLabel}
        </Link>
      )}
      {actionLabel && !actionHref && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="mt-gutter-xs inline-flex items-center justify-center px-gutter-lg py-gutter-sm rounded bg-primary text-on-primary font-medium text-label-md hover:opacity-90 transition-colors duration-state-change"
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
}
