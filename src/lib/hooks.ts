"use client";

import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { getOne, put, snapshot, subscribe, type StoreName } from "./db";
import { logicalToday } from "./dates";
import { DEFAULT_SETTINGS, type PhotoData, type Settings } from "./types";

/** Live view of a store. `undefined` while the first read is in flight. */
export function useCollection<T>(store: StoreName): T[] | undefined {
  const sub = useCallback((fn: () => void) => subscribe(store, fn), [store]);
  return useSyncExternalStore(
    sub,
    () => snapshot<T>(store),
    () => undefined,
  );
}

type KV = { id: string } & Record<string, unknown>;

export function useSettings(): Settings {
  const kv = useCollection<KV>("kv");
  return useMemo(() => {
    const saved = kv?.find((k) => k.id === "settings") as Partial<Settings> | undefined;
    return { ...DEFAULT_SETTINGS, ...saved };
  }, [kv]);
}

export async function saveSettings(current: Settings, patch: Partial<Settings>) {
  const next = { ...current, ...patch };
  if (patch.theme) applyTheme(patch.theme);
  await put("kv", { id: "settings", ...next });
}

export function applyTheme(theme: Settings["theme"]) {
  try {
    localStorage.setItem("form-theme", theme);
  } catch {}
  const resolved =
    theme === "system" ? (matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark") : theme;
  document.documentElement.dataset.theme = resolved;
  document
    .querySelector('meta[name="theme-color"]')
    ?.setAttribute("content", resolved === "light" ? "#f3f1ec" : "#0a0a0a");
}

/** Re-renders on an interval so "today" and due times stay current. */
export function useNow(intervalMs = 60_000): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const tick = () => setNow(Date.now());
    const id = setInterval(tick, intervalMs);
    document.addEventListener("visibilitychange", tick);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [intervalMs]);
  return now;
}

export function useToday(): string {
  const { dayStartHour } = useSettings();
  const now = useNow();
  return logicalToday(dayStartHour, new Date(now));
}

/** Loads one full-size photo on demand. */
export function usePhotoData(id: string | null | undefined): string | null {
  const [state, setState] = useState<{ id: string; data: string } | null>(null);
  useEffect(() => {
    if (!id) return;
    let alive = true;
    getOne<PhotoData>("photoData", id).then((row) => {
      if (alive && row) setState({ id, data: row.data });
    });
    return () => {
      alive = false;
    };
  }, [id]);
  return id && state?.id === id ? state.data : null;
}
