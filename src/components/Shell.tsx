"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { asset } from "@/lib/base";
import { applyTheme, useCollection, useSettings } from "@/lib/hooks";
import { lock, useUnlocked, type PinRecord } from "@/lib/lock";
import { useReminders } from "@/lib/reminders";
import { Icon } from "./Icon";
import { LockScreen } from "./LockScreen";
import { Host } from "./ui";

export const NAV = [
  { href: "/", label: "I dag", icon: "today" },
  { href: "/products", label: "Produkter", icon: "products" },
  { href: "/hair", label: "Hår", icon: "hair" },
  { href: "/skin", label: "Hud", icon: "skin" },
  { href: "/progress", label: "Framsteg", icon: "progress" },
  { href: "/grooming", label: "Skötsel", icon: "grooming" },
  { href: "/goals", label: "Mål", icon: "goals" },
  { href: "/insights", label: "Analys", icon: "insights" },
  { href: "/settings", label: "Inställningar", icon: "settings" },
];

const TABS = [NAV[0], NAV[1], NAV[2], NAV[4], { href: "/more", label: "Mer", icon: "more" }];
const UNDER_MORE = ["/more", "/insights", "/skin", "/grooming", "/goals", "/settings"];

function clean(path: string) {
  return path.length > 1 ? path.replace(/\/$/, "") : path;
}

export function Shell({ children }: { children: ReactNode }) {
  const path = clean(usePathname() || "/");
  const settings = useSettings();
  const kv = useCollection<{ id: string }>("kv");
  const pin = kv?.find((k) => k.id === "pin") as PinRecord | undefined;
  const unlocked = useUnlocked();
  useReminders();

  // Lock when the app has been in the background longer than the chosen time.
  // "Immediately" locks as it is hidden, so the app switcher preview shows the lock.
  useEffect(() => {
    if (!pin) return;
    let hiddenAt = 0;
    const onChange = () => {
      if (document.visibilityState === "hidden") {
        hiddenAt = Date.now();
        if (settings.lockAfter === 0) lock();
      } else if (hiddenAt && Date.now() - hiddenAt >= settings.lockAfter * 60_000) {
        lock();
      }
    };
    document.addEventListener("visibilitychange", onChange);
    return () => document.removeEventListener("visibilitychange", onChange);
  }, [pin, settings.lockAfter]);

  // Keep the theme in step with stored settings (e.g. after restoring a backup).
  useEffect(() => {
    if (kv) applyTheme(settings.theme);
  }, [kv, settings.theme]);

  useEffect(() => {
    if (settings.theme !== "system") return;
    const mq = matchMedia("(prefers-color-scheme: light)");
    const on = () => applyTheme("system");
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, [settings.theme]);

  useEffect(() => {
    if (process.env.NODE_ENV === "production" && "serviceWorker" in navigator) {
      navigator.serviceWorker.register(asset("/sw.js"), { scope: asset("/") }).catch(() => {});
    }
  }, []);

  const isActive = (href: string) => (href === "/" ? path === "/" || path === "/routines" : path.startsWith(href));
  const tabActive = (href: string) => (href === "/more" ? UNDER_MORE.some((p) => path.startsWith(p)) : isActive(href));

  // Render nothing from the app until it is known whether a PIN is set.
  if (!kv) return <div className="min-h-dvh bg-bg" />;
  if (pin && !unlocked) {
    return (
      <>
        <LockScreen length={pin.length} />
        <Host />
      </>
    );
  }

  return (
    <>
      {/* Sidebar, tablet and desktop */}
      <aside className="fixed inset-y-0 left-0 hidden w-56 flex-col border-r border-line px-3 py-6 md:flex">
        <div className="mb-8 px-3 text-[15px] font-semibold tracking-[0.28em]">FORM</div>
        <nav className="flex flex-col gap-0.5" aria-label="Huvudmeny">
          {NAV.map((n) => (
            <Link
              key={n.href}
              href={n.href}
              aria-current={isActive(n.href) ? "page" : undefined}
              className={`flex h-9 items-center gap-3 rounded-md px-3 text-[14px] font-medium transition-colors ${
                isActive(n.href) ? "bg-raised text-fg" : "text-muted hover:text-fg"
              }`}
            >
              <Icon name={n.icon} size={18} />
              {n.label}
            </Link>
          ))}
        </nav>
        <p className="mt-auto px-3 text-[12px] leading-snug text-faint">Sparas bara på den här enheten.</p>
      </aside>

      <main className="md:pl-56">
        <div className="animate-fade mx-auto w-full max-w-2xl px-5 pt-[calc(env(safe-area-inset-top)+24px)] pb-[calc(env(safe-area-inset-bottom)+96px)] md:pt-12 md:pb-16">
          {children}
        </div>
      </main>

      {/* Tab bar, phone */}
      <nav
        aria-label="Huvudmeny"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-bg/90 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl md:hidden"
      >
        <div className="mx-auto flex h-[62px] max-w-2xl">
          {TABS.map((n) => {
            const active = tabActive(n.href);
            return (
              <Link
                key={n.href}
                href={n.href}
                aria-current={active ? "page" : undefined}
                className={`flex flex-1 flex-col items-center justify-center gap-0.5 text-[10px] font-medium tracking-wide transition-colors ${
                  active ? "text-fg" : "text-faint"
                }`}
              >
                <span className={`flex h-7 w-14 items-center justify-center rounded-full transition-colors ${active ? "bg-accent-soft text-accent" : ""}`}>
                  <Icon name={n.icon} size={22} />
                </span>
                {n.label}
              </Link>
            );
          })}
        </div>
      </nav>
      <Host />
    </>
  );
}
