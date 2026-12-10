import { useEffect, useState, type ReactNode } from "react";
import { applyTheme, saveSettings, useCollection, useSettings } from "@/lib/hooks";
import { lock, useUnlocked, type PinRecord } from "@/lib/lock";
import { href, navigate, useRoute } from "@/lib/router";
import { Icon } from "./Icon";
import { LockScreen } from "./LockScreen";
import { FirstLaunch } from "./PinSetup";
import { Host } from "./ui";

const TABS = [
  { path: "/", match: ["", "rutin"], label: "Rutiner", icon: "routines" },
  { path: "/produkter", match: ["produkter"], label: "Produkter", icon: "products" },
  { path: "/utveckling", match: ["utveckling"], label: "Utveckling", icon: "development" },
];

/** Lock and settings, top right of each main page. */
export function HeaderActions() {
  const kv = useCollection<{ id: string }>("kv");
  const hasPin = !!kv?.some((k) => k.id === "pin");
  return (
    <div className="-mr-2 flex items-center">
      {hasPin && (
        <button type="button" onClick={lock} aria-label="Lås FORM" className="flex h-11 w-11 items-center justify-center rounded-full text-muted active:bg-raised">
          <Icon name="lock" size={21} />
        </button>
      )}
      <a href={href("/installningar")} aria-label="Inställningar" className="flex h-11 w-11 items-center justify-center rounded-full text-muted active:bg-raised">
        <Icon name="settings" size={22} />
      </a>
    </div>
  );
}

function useAutoLock(active: boolean, minutes: number) {
  useEffect(() => {
    if (!active) return;
    let last = Date.now();
    let hiddenAt = 0;
    const touch = () => (last = Date.now());
    const onVisibility = () => {
      if (document.visibilityState === "hidden") {
        hiddenAt = Date.now();
        // "Directly" locks as the app is left, so the app switcher shows the lock.
        if (minutes === 0) lock();
      } else if (hiddenAt && Date.now() - hiddenAt >= minutes * 60_000) {
        lock();
      } else touch();
    };
    const id = setInterval(() => {
      if (minutes > 0 && document.visibilityState === "visible" && Date.now() - last >= minutes * 60_000) lock();
    }, 10_000);
    const events = ["pointerdown", "keydown", "scroll", "touchstart"] as const;
    for (const e of events) window.addEventListener(e, touch, { passive: true });
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      clearInterval(id);
      for (const e of events) window.removeEventListener(e, touch);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [active, minutes]);
}

/** True once a new version has taken over while this page was open. */
function useServiceWorker(): boolean {
  const [updated, setUpdated] = useState(false);
  useEffect(() => {
    if (!import.meta.env.PROD || !("serviceWorker" in navigator)) return;
    const hadController = !!navigator.serviceWorker.controller;
    const onChange = () => hadController && setUpdated(true);
    navigator.serviceWorker.addEventListener("controllerchange", onChange);
    let check: (() => void) | null = null;
    navigator.serviceWorker
      .register("./sw.js")
      .then((reg) => {
        // Look for a new version whenever FORM comes back to the front.
        check = () => {
          if (document.visibilityState === "visible") reg.update().catch(() => {});
        };
        document.addEventListener("visibilitychange", check);
      })
      .catch(() => {});
    return () => {
      navigator.serviceWorker.removeEventListener("controllerchange", onChange);
      if (check) document.removeEventListener("visibilitychange", check);
    };
  }, []);
  return updated;
}

export function Shell({ children }: { children: ReactNode }) {
  const route = useRoute();
  const settings = useSettings();
  const kv = useCollection<{ id: string }>("kv");
  const pin = kv?.find((k) => k.id === "pin") as PinRecord | undefined;
  const unlocked = useUnlocked();
  const updated = useServiceWorker();
  useAutoLock(!!pin && unlocked, settings.lockAfter);

  // Ask the browser to keep the data when the device runs low on space.
  useEffect(() => {
    navigator.storage?.persist?.().catch(() => {});
  }, []);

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

  if (!kv) return <div className="min-h-dvh bg-bg" />;
  if (pin && !unlocked) {
    return (
      <>
        <LockScreen length={pin.length} />
        <Host />
      </>
    );
  }
  if (!settings.pinAsked && !pin) {
    return (
      <>
        <FirstLaunch onDone={() => saveSettings(settings, { pinAsked: true })} />
        <Host />
      </>
    );
  }

  const section = route[0] ?? "";
  const fullScreen = route[0] === "rutin" && route[2] === "guide";

  return (
    <>
      <main className={fullScreen ? "" : "mx-auto w-full max-w-xl px-5 pt-[calc(env(safe-area-inset-top)+20px)] pb-[calc(env(safe-area-inset-bottom)+100px)]"}>
        <div key={route.join("/")} className="animate-rise">
          {children}
        </div>
      </main>

      {updated && (
        <div className="fixed inset-x-0 top-[calc(env(safe-area-inset-top)+10px)] z-[60] flex justify-center px-5">
          <button type="button" onClick={() => location.reload()} className="animate-sheet flex h-11 items-center gap-2 rounded-full border border-line bg-raised px-4 text-[14px] font-medium">
            Ny version av FORM finns <span className="text-accent">Uppdatera</span>
          </button>
        </div>
      )}

      {!fullScreen && (
        <nav aria-label="Huvudmeny" className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-bg/92 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl">
          <div className="mx-auto flex h-[64px] max-w-xl">
            {TABS.map((t) => {
              const active = t.match.includes(section);
              return (
                <button
                  key={t.path}
                  type="button"
                  onClick={() => navigate(t.path)}
                  aria-current={active ? "page" : undefined}
                  className={`flex flex-1 flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors ${active ? "text-fg" : "text-faint"}`}
                >
                  <span className={`flex h-8 w-16 items-center justify-center rounded-full transition-colors ${active ? "bg-accent-soft text-accent" : ""}`}>
                    <Icon name={t.icon} size={22} />
                  </span>
                  {t.label}
                </button>
              );
            })}
          </div>
        </nav>
      )}
      <Host />
    </>
  );
}
