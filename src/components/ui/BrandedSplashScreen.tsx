"use client";

import React, { useEffect } from "react";
import { BrandLogo } from "@/components/ui/BrandLogo";
import { useStore } from "@/context/StoreContext";

const ORBIT_ITEMS = [
  { id: "tomato", angle: 0, label: "Tomato" },
  { id: "onion", angle: 51.4, label: "Onion" },
  { id: "rice", angle: 102.8, label: "Rice sack" },
  { id: "wheat", angle: 154.2, label: "Wheat" },
  { id: "milk", angle: 205.7, label: "Milk bottle" },
  { id: "potato", angle: 257.1, label: "Potato" },
  { id: "bag", angle: 308.5, label: "Shopping bag" },
];

function OrbitGroceryGlyph({ id }: { id: string }) {
  switch (id) {
    case "tomato":
      return (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <circle cx="12" cy="13.5" r="6.5" fill="#FDEAE7" stroke="#245C43" strokeWidth="1.6" />
          <path d="M12 7V4.5M9.5 6.8L12 8L14.5 6.8" stroke="#6E9F63" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      );
    case "onion":
      return (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path
            d="M12 5C12 5 17 9.2 17 13.8C17 16.9 14.8 19 12 19C9.2 19 7 16.9 7 13.8C7 9.2 12 5 12 5Z"
            fill="#F7EEF6"
            stroke="#245C43"
            strokeWidth="1.6"
          />
          <path d="M12 5V3.5" stroke="#6E9F63" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      );
    case "rice":
      return (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path
            d="M8.5 7.5H15.5L17.5 18.5H6.5L8.5 7.5Z"
            fill="#FFEED7"
            stroke="#245C43"
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
          <path d="M9.5 7.5C9.5 6 10.5 5 12 5C13.5 5 14.5 6 14.5 7.5" stroke="#E9B85A" strokeWidth="1.6" />
        </svg>
      );
    case "wheat":
      return (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path d="M12 20V5" stroke="#245C43" strokeWidth="1.6" strokeLinecap="round" />
          <path d="M12 14L8.5 11.5M12 10.5L8.5 8M12 14L15.5 11.5M12 10.5L15.5 8" stroke="#E9B85A" strokeWidth="1.7" strokeLinecap="round" />
        </svg>
      );
    case "milk":
      return (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path
            d="M9.5 5.5H14.5L15.5 9V19H8.5V9L9.5 5.5Z"
            fill="#EAF3EB"
            stroke="#245C43"
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
          <path d="M9.5 5.5H14.5" stroke="#6E9F63" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case "potato":
      return (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <ellipse cx="12" cy="12.5" rx="6.5" ry="5" fill="#F5E8C7" stroke="#245C43" strokeWidth="1.6" />
          <circle cx="10" cy="11.5" r="0.8" fill="#245C43" />
          <circle cx="14.2" cy="13.2" r="0.8" fill="#245C43" />
        </svg>
      );
    default:
      return (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path
            d="M6.5 9.5H17.5L16.5 19H7.5L6.5 9.5Z"
            fill="#EAF3EB"
            stroke="#245C43"
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
          <path d="M9.5 9.5V7.5C9.5 6.1 10.6 5 12 5C13.4 5 14.5 6.1 14.5 7.5V9.5" stroke="#E9B85A" strokeWidth="1.6" />
        </svg>
      );
  }
}

export function BrandedSplashOverlay() {
  const { pendingSplash, dismissSplash } = useStore();
  const [initialBootSplash, setInitialBootSplash] = React.useState(false);

  useEffect(() => {
    let startTimer: number | undefined;
    let endTimer: number | undefined;
    try {
      if (!window.sessionStorage.getItem("apna-boot-splash-seen")) {
        window.sessionStorage.setItem("apna-boot-splash-seen", "1");
        startTimer = window.setTimeout(() => setInitialBootSplash(true), 0);
        endTimer = window.setTimeout(() => setInitialBootSplash(false), 720);
      }
    } catch {
      // Ignore sessionStorage restrictions
    }
    return () => {
      if (startTimer) window.clearTimeout(startTimer);
      if (endTimer) window.clearTimeout(endTimer);
    };
  }, []);

  useEffect(() => {
    if (!pendingSplash) return;
    const timer = window.setTimeout(() => {
      dismissSplash();
    }, 1050);
    return () => window.clearTimeout(timer);
  }, [pendingSplash, dismissSplash]);

  if (!pendingSplash && !initialBootSplash) return null;

  const isRetailer = pendingSplash?.role === "retailer";
  const statusText = pendingSplash
    ? isRetailer
      ? "Preparing your store dashboard..."
      : "Finding the essentials for you..."
    : "Getting your neighbourhood bazaar ready...";

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label={statusText}
      className="fixed inset-0 z-[100] bg-background flex flex-col items-center justify-center p-gutter-xl"
    >
      <div className="relative w-52 h-52 flex items-center justify-center">
        {/* Subtle orbit guide circle */}
        <div
          aria-hidden="true"
          className="absolute inset-3 rounded-full border border-dashed border-secondary/50"
        />

        {/* Rotating grocery orbit */}
        <div aria-hidden="true" className="absolute inset-0 apna-orbit">
          {ORBIT_ITEMS.map((item) => {
            const rad = (item.angle * Math.PI) / 180;
            const radius = 84;
            const x = Math.round(Math.cos(rad) * radius);
            const y = Math.round(Math.sin(rad) * radius);
            return (
              <div
                key={item.id}
                style={{
                  transform: `translate(${x}px, ${y}px)`,
                }}
                className="absolute top-1/2 left-1/2 -ml-4 -mt-4 w-8 h-8"
              >
                <div className="w-8 h-8 rounded-full bg-surface border border-outline-variant flex items-center justify-center apna-orbit-counter">
                  <OrbitGroceryGlyph id={item.id} />
                </div>
              </div>
            );
          })}
        </div>

        {/* Center Logo */}
        <div className="relative z-10 w-20 h-20 rounded-2xl bg-surface border border-outline-variant flex flex-col items-center justify-center gap-1 floating-elevation">
          <BrandLogo size="lg" />
        </div>
      </div>

      <div className="mt-gutter-md flex flex-col items-center text-center gap-1.5">
        <span className="font-headline text-title-lg text-on-surface">
          Apna Bazaar
        </span>
        <p className="font-body text-body-md text-on-surface-variant">
          {statusText}
        </p>
        <div className="mt-2 w-40 h-1 rounded-full bg-surface-container overflow-hidden">
          <div className="h-full w-2/3 rounded-full bg-primary skeleton-shimmer" />
        </div>
        <button
          type="button"
          onClick={() => {
            setInitialBootSplash(false);
            dismissSplash();
          }}
          className="mt-3 font-label text-label-sm text-on-surface-variant hover:text-primary"
        >
          Continue immediately
        </button>
      </div>
    </div>
  );
}
