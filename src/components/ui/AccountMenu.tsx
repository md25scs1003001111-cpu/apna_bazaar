"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ChevronDown,
  HelpCircle,
  LogOut,
  Settings,
  ShieldCheck,
  UserRound,
} from "lucide-react";
import { AccountAvatar } from "@/components/ui/AccountAvatar";
import { useStore } from "@/context/StoreContext";
import { UserRole } from "@/types";

interface AccountMenuProps {
  role: UserRole;
  name: string;
  idCode: string;
  initials?: string;
  avatarUrl?: string;
  subtitle?: string;
}

export function AccountMenu({
  role,
  name,
  idCode,
  initials,
  avatarUrl,
  subtitle,
}: AccountMenuProps) {
  const router = useRouter();
  const { session, logout } = useStore();
  const [open, setOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open && !confirmOpen) return;
    const onDocClick = (e: PointerEvent) => {
      if (open && menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        setConfirmOpen(false);
      }
    };
    document.addEventListener("pointerdown", onDocClick);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onDocClick);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open, confirmOpen]);

  const isSignedIn = session.role === role;
  const profileHref = role === "customer" ? "/account" : "/owner/settings#profile";
  const settingsHref = role === "customer" ? "/account#addresses" : "/owner/settings";
  const helpHref = role === "customer" ? "/help" : "/owner/help";
  const privacyHref = role === "customer" ? "/legal#privacy" : "/owner/help#privacy";

  const handleConfirmLogout = () => {
    setConfirmOpen(false);
    setOpen(false);
    logout();
    router.push("/");
  };

  return (
    <>
      <div ref={menuRef} className="relative">
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          aria-label="Open account menu"
          title="Account menu"
          className="inline-flex items-center gap-1.5 min-h-[40px] min-w-[40px] justify-center pl-1 pr-2 py-1 rounded-full border border-outline-variant bg-surface hover:border-primary transition-colors"
        >
          <AccountAvatar
            size="sm"
            initials={isSignedIn ? initials : undefined}
            avatarUrl={avatarUrl}
            alt={name}
            showIconOnly={!isSignedIn && !avatarUrl}
          />
          <ChevronDown
            className="w-3.5 h-3.5 text-on-surface-variant hidden sm:inline"
            strokeWidth={2}
            aria-hidden="true"
          />
        </button>

        {open && (
          <div
            role="menu"
            aria-label="Account options"
            className="absolute right-0 mt-2 w-64 rounded-lg bg-surface border border-outline-variant floating-elevation z-50 overflow-hidden"
          >
            <div className="px-gutter-md py-gutter-sm border-b border-outline-variant bg-surface-container-low">
              <p className="font-label text-label-md text-on-surface truncate">
                {isSignedIn ? name : "Guest Preview"}
              </p>
              <p className="font-body text-[12px] text-on-surface-variant truncate">
                {subtitle ?? (role === "customer" ? "Customer Account" : "Retailer Account")}
              </p>
              {isSignedIn && (
                <span className="font-mono text-[11px] text-primary block mt-0.5">
                  {idCode}
                </span>
              )}
            </div>

            <div className="p-1.5 flex flex-col gap-0.5">
              <Link
                href={profileHref}
                role="menuitem"
                onClick={() => setOpen(false)}
                className="flex items-center gap-2.5 px-gutter-sm py-2 rounded text-body-md text-on-surface hover:bg-surface-container transition-colors"
              >
                <UserRound className="w-4 h-4 text-primary shrink-0" strokeWidth={1.85} />
                <span>My Profile</span>
              </Link>

              <Link
                href={settingsHref}
                role="menuitem"
                onClick={() => setOpen(false)}
                className="flex items-center gap-2.5 px-gutter-sm py-2 rounded text-body-md text-on-surface hover:bg-surface-container transition-colors"
              >
                <Settings className="w-4 h-4 text-primary shrink-0" strokeWidth={1.85} />
                <span>Account Settings</span>
              </Link>

              <Link
                href={helpHref}
                role="menuitem"
                onClick={() => setOpen(false)}
                className="flex items-center gap-2.5 px-gutter-sm py-2 rounded text-body-md text-on-surface hover:bg-surface-container transition-colors"
              >
                <HelpCircle className="w-4 h-4 text-primary shrink-0" strokeWidth={1.85} />
                <span>Help and Support</span>
              </Link>

              <Link
                href={privacyHref}
                role="menuitem"
                onClick={() => setOpen(false)}
                className="flex items-center gap-2.5 px-gutter-sm py-2 rounded text-body-md text-on-surface hover:bg-surface-container transition-colors"
              >
                <ShieldCheck className="w-4 h-4 text-primary shrink-0" strokeWidth={1.85} />
                <span>Privacy and Security</span>
              </Link>

              <div className="my-1 border-t border-outline-variant" />

              {isSignedIn ? (
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setOpen(false);
                    setConfirmOpen(true);
                  }}
                  className="w-full flex items-center gap-2.5 px-gutter-sm py-2 rounded text-left text-body-md text-error hover:bg-error-container transition-colors"
                >
                  <LogOut className="w-4 h-4 shrink-0" strokeWidth={1.9} />
                  <span>Sign Out</span>
                </button>
              ) : (
                <Link
                  href={role === "customer" ? "/auth/customer/login" : "/owner/login"}
                  role="menuitem"
                  onClick={() => setOpen(false)}
                  className="w-full flex items-center gap-2.5 px-gutter-sm py-2 rounded text-body-md text-primary hover:bg-secondary-container transition-colors"
                >
                  <UserRound className="w-4 h-4 shrink-0" strokeWidth={1.9} />
                  <span>Sign In</span>
                </Link>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Sign Out Confirmation Modal */}
      {confirmOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="signout-confirm-title"
          onClick={() => setConfirmOpen(false)}
          className="fixed inset-0 z-[90] bg-on-surface/40 backdrop-blur-[2px] flex items-center justify-center p-page-margin"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm glass-strong rounded-2xl p-gutter-lg flex flex-col gap-gutter-md floating-elevation"
          >
            <div className="flex items-start gap-gutter-sm">
              <div className="w-10 h-10 rounded-full bg-error-container text-error flex items-center justify-center shrink-0">
                <LogOut className="w-5 h-5" strokeWidth={1.9} aria-hidden="true" />
              </div>
              <div>
                <h2
                  id="signout-confirm-title"
                  className="font-headline text-title-lg text-on-surface"
                >
                  Sign out of Apna Bazaar?
                </h2>
                <p className="font-body text-body-sm text-on-surface-variant mt-1">
                  Your saved orders, addresses, and shop records stay intact on
                  this device. You will be returned to role selection.
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-gutter-sm">
              <button
                type="button"
                onClick={() => setConfirmOpen(false)}
                className="px-gutter-md py-2 rounded border border-outline-variant bg-surface text-on-surface font-label text-label-md hover:bg-surface-container"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmLogout}
                className="px-gutter-lg py-2 rounded bg-error text-on-error font-label text-label-md hover:opacity-90"
              >
                Sign Out
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
