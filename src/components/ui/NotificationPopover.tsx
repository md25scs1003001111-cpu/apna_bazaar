"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Bell,
  CheckCheck,
  PackageCheck,
  Tag,
  TrendingDown,
} from "lucide-react";
import { useStore } from "@/context/StoreContext";
import { NotificationItem, UserRole } from "@/types";

export function NotificationPopover({ role }: { role: UserRole }) {
  const { notifications, markNotificationRead, markAllNotificationsRead } =
    useStore();
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement | null>(null);

  const roleNotifications = notifications.filter((n) => n.role === role);
  const unreadCount = roleNotifications.filter((n) => !n.read).length;

  useEffect(() => {
    if (!open) return;
    const onDocClick = (e: PointerEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", onDocClick);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onDocClick);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  const iconForType = (type: NotificationItem["type"]) => {
    switch (type) {
      case "order":
        return <PackageCheck className="w-4 h-4 text-primary shrink-0" strokeWidth={1.9} />;
      case "stock":
        return <AlertTriangle className="w-4 h-4 text-warning shrink-0" strokeWidth={1.9} />;
      case "price-drop":
        return <TrendingDown className="w-4 h-4 text-success shrink-0" strokeWidth={1.9} />;
      default:
        return <Tag className="w-4 h-4 text-primary shrink-0" strokeWidth={1.9} />;
    }
  };

  return (
    <div ref={wrapRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label={`Notifications, ${unreadCount} unread`}
        aria-expanded={open}
        className="relative inline-flex items-center justify-center w-10 h-10 rounded-full border border-outline-variant bg-surface text-on-surface hover:bg-surface-container hover:border-primary transition-colors duration-state-change"
      >
        <Bell className="w-[18px] h-[18px]" strokeWidth={1.9} aria-hidden="true" />
        {unreadCount > 0 && (
          <span
            aria-hidden="true"
            className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 px-1 rounded-full bg-primary text-on-primary text-[10px] font-semibold leading-4 text-center tabular-nums"
          >
            {unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Notification centre"
          className="absolute right-0 mt-2 w-80 max-w-[90vw] rounded-lg bg-surface border border-outline-variant floating-elevation z-50 overflow-hidden"
        >
          <div className="px-gutter-md py-gutter-sm border-b border-outline-variant flex items-center justify-between gap-2 bg-surface-container-low">
            <span className="font-headline text-title-md text-on-surface">
              Notifications
            </span>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={() => markAllNotificationsRead(role)}
                className="inline-flex items-center gap-1 font-label text-label-sm text-primary hover:underline"
              >
                <CheckCheck className="w-3.5 h-3.5" strokeWidth={2} aria-hidden="true" />
                <span>Mark all read</span>
              </button>
            )}
          </div>

          <div className="max-h-80 overflow-y-auto divide-y divide-outline-variant">
            {roleNotifications.length > 0 ? (
              roleNotifications.map((item) => {
                const body = (
                  <div
                    className={`p-gutter-md flex items-start gap-gutter-sm transition-colors hover:bg-surface-container-low ${
                      item.read ? "opacity-75" : "bg-surface"
                    }`}
                  >
                    <span className="mt-0.5">{iconForType(item.type)}</span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-label text-label-md text-on-surface truncate">
                          {item.title}
                        </span>
                        {!item.read && (
                          <span className="w-2 h-2 rounded-full bg-primary shrink-0" />
                        )}
                      </div>
                      <p className="font-body text-body-sm text-on-surface-variant mt-0.5">
                        {item.message}
                      </p>
                      <span className="font-body text-[11px] text-muted mt-1 block">
                        {item.timestampLabel}
                      </span>
                    </div>
                  </div>
                );

                return item.href ? (
                  <Link
                    key={item.id}
                    href={item.href}
                    onClick={() => {
                      markNotificationRead(item.id);
                      setOpen(false);
                    }}
                    className="block"
                  >
                    {body}
                  </Link>
                ) : (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => markNotificationRead(item.id)}
                    className="w-full text-left block"
                  >
                    {body}
                  </button>
                );
              })
            ) : (
              <div className="p-gutter-lg text-center font-body text-body-sm text-on-surface-variant">
                No notifications right now.
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
