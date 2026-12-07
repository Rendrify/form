// Self Tan scheduling. Pure functions over the configuration and the log.

import { addDays, weekday } from "./dates";
import type { SelfTanConfig, TanLog } from "./types";

export const appliedOn = (logs: TanLog[], date: string) => logs.some((l) => l.date === date);

export function lastApplication(logs: TanLog[]): TanLog | undefined {
  return logs.reduce<TanLog | undefined>((a, l) => (!a || l.at > a.at ? l : a), undefined);
}

/** Whether the plan calls for an application on this day, ignoring whether it has happened. */
export function plannedOn(cfg: SelfTanConfig, date: string): boolean {
  if (!cfg.enabled || cfg.paused) return false;
  if (cfg.phase === "build") return true;
  return cfg.days.includes(weekday(date));
}

export type TanState =
  | { kind: "off" }
  | { kind: "paused" }
  | { kind: "done"; log: TanLog }
  | { kind: "due"; assessFirst: boolean }
  | { kind: "rest"; next: string | null };

export function tanState(cfg: SelfTanConfig, logs: TanLog[], date: string): TanState {
  if (!cfg.enabled) return { kind: "off" };
  const today = logs.find((l) => l.date === date);
  // Never twice a day, whatever routine asks.
  if (today) return { kind: "done", log: today };
  if (cfg.paused) return { kind: "paused" };
  if (plannedOn(cfg, date)) {
    // While building, look at how the last one developed before adding more.
    const last = lastApplication(logs);
    const assessFirst = cfg.phase === "build" && !!last && last.shade === undefined;
    return { kind: "due", assessFirst };
  }
  return { kind: "rest", next: nextPlanned(cfg, logs, date) };
}

/** The next day an application is planned, from `from` onwards. */
export function nextPlanned(cfg: SelfTanConfig, logs: TanLog[], from: string): string | null {
  if (!cfg.enabled || cfg.paused) return null;
  for (let i = 0; i < 14; i++) {
    const d = addDays(from, i);
    if (!appliedOn(logs, d) && plannedOn(cfg, d)) return d;
  }
  return null;
}

/** Irritation recorded on the most recent application, or in a skin log since then. */
export function irritationReported(logs: TanLog[], recentSkinIrritation?: number): boolean {
  const last = lastApplication(logs);
  return (last?.irritation ?? 0) >= 2 || (recentSkinIrritation ?? 0) >= 3;
}
