import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { getOne, put, snapshot, subscribe, type StoreName } from "./db";
import { logicalDay } from "./dates";
import type { Day } from "./schedule";
import { DEFAULT_SELFTAN, DEFAULT_SETTINGS, type HairPreset, type PhotoData, type Product, type RoutineKey, type SelfTanConfig, type Settings, type TanLog, type Task, type TaskEvent } from "./types";

/** Live view of a store. `undefined` while the first read is in flight. */
export function useCollection<T>(store: StoreName): T[] | undefined {
  const sub = useCallback((fn: () => void) => subscribe(store, fn), [store]);
  return useSyncExternalStore(sub, () => snapshot<T>(store), () => undefined);
}

type KV = { id: string } & Record<string, unknown>;

export function useKV<T extends object>(id: string, fallback: T): T {
  const kv = useCollection<KV>("kv");
  return useMemo(() => {
    const row = kv?.find((k) => k.id === id) as Partial<T> | undefined;
    return { ...fallback, ...row };
  }, [kv, id, fallback]);
}

export function useSettings(): Settings {
  const s = useKV<Settings>("settings", DEFAULT_SETTINGS);
  return useMemo(() => ({ ...s, times: { ...DEFAULT_SETTINGS.times, ...s.times } }), [s]);
}

export async function saveSettings(current: Settings, patch: Partial<Settings>) {
  if (patch.theme) applyTheme(patch.theme);
  await put("kv", { id: "settings", ...current, ...patch });
}

export const useSelfTan = () => useKV<SelfTanConfig>("selftan", DEFAULT_SELFTAN);

export async function saveSelfTan(current: SelfTanConfig, patch: Partial<SelfTanConfig>) {
  await put("kv", { id: "selftan", ...current, ...patch });
}

export function applyTheme(theme: Settings["theme"]) {
  try {
    localStorage.setItem("form-theme", theme);
  } catch {}
  const resolved = theme === "system" ? (matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark") : theme;
  document.documentElement.dataset.theme = resolved;
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", resolved === "light" ? "#f4f2ed" : "#0a0a0a");
}

/** Re-renders on an interval so "today" stays current. */
export function useNow(intervalMs = 30_000): number {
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
  return logicalDay(useNow(), dayStartHour);
}

export interface FixaState {
  date: string;
  run: number;
  preset: string;
}

export function useFixa(today: string): FixaState {
  const settings = useSettings();
  const row = useKV<Partial<FixaState>>("fixa", {});
  if (row.date !== today) return { date: today, run: 1, preset: settings.defaultPreset };
  return { date: today, run: row.run ?? 1, preset: row.preset ?? settings.defaultPreset };
}

/** Everything the scheduling functions need for today. `null` while loading. */
export function useDay(): Day | null {
  const now = useNow();
  const settings = useSettings();
  const date = logicalDay(now, settings.dayStartHour);
  const tasks = useCollection<Task>("tasks");
  const products = useCollection<Product>("products");
  const events = useCollection<TaskEvent>("events");
  const tanLogs = useCollection<TanLog>("tanLogs");
  const selftan = useSelfTan();
  const fixa = useFixa(date);
  return useMemo(() => {
    if (!tasks || !products || !events || !tanLogs) return null;
    return { date, now, tasks, products, events, tanLogs, selftan, preset: fixa.preset, runs: { fixa: fixa.run } };
  }, [date, now, tasks, products, events, tanLogs, selftan, fixa.preset, fixa.run]);
}

export function usePresets(): HairPreset[] {
  const p = useCollection<HairPreset>("presets");
  return useMemo(() => [...(p ?? [])].sort((a, b) => a.order - b.order), [p]);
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

export type { RoutineKey };
