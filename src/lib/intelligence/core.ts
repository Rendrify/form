// FORM Intelligence: deterministic rules over the user's own records.
// Nothing here reads the database, calls a network, or changes any data.

import { decimal } from "../dates";
import type { Completion, Goal, GroomingTask, HairLog, HairRoutine, Photo, Product, Routine, SkinLog } from "../types";

export interface Dataset {
  today: string;
  dayStartHour: number;
  products: Product[];
  routines: Routine[];
  completions: Completion[];
  hairRoutines: HairRoutine[];
  hairLogs: HairLog[];
  skinLogs: SkinLog[];
  groomingTasks: GroomingTask[];
  goals: Goal[];
  photos: Photo[];
}

/** Smallest group that is ever compared. */
export const MIN_GROUP = 3;
/** Smallest gap on a 0–5 or 1–5 scale that is worth mentioning. */
export const MIN_GAP = 0.5;

export type Strength = "early" | "moderate" | "stronger";
export type EvidenceKind = "record" | "correlation" | "experiment";

export interface Finding {
  id: string;
  area: "hair" | "skin" | "routine";
  question: string;
  status: "finding" | "no-difference" | "insufficient";
  headline: string;
  detail?: string;
  evidence?: { kind: EvidenceKind; strength?: Strength; basis: string };
  rows?: { label: string; value: string; note?: string }[];
  caveats: string[];
}

export const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;

function variance(xs: number[]) {
  if (xs.length < 2) return 0;
  const m = mean(xs);
  return xs.reduce((n, x) => n + (x - m) ** 2, 0) / (xs.length - 1);
}

export interface Comparison {
  a: number;
  b: number;
  /** b minus a */
  gap: number;
  /** True only if the gap is large enough and larger than the scatter explains. */
  clear: boolean;
  strength: Strength;
}

/** Returns null when either group is too small to say anything. */
export function compare(a: number[], b: number[]): Comparison | null {
  if (a.length < MIN_GROUP || b.length < MIN_GROUP) return null;
  const ma = mean(a);
  const mb = mean(b);
  const gap = mb - ma;
  const standardError = Math.sqrt(variance(a) / a.length + variance(b) / b.length);
  const n = Math.min(a.length, b.length);
  return {
    a: ma,
    b: mb,
    gap,
    clear: Math.abs(gap) >= MIN_GAP && Math.abs(gap) >= 2 * standardError,
    strength: n >= 10 ? "stronger" : n >= 5 ? "moderate" : "early",
  };
}

export const fix = (n: number) => decimal(n);
export const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export function productName(products: Product[], id: string): string {
  const p = products.find((x) => x.id === id);
  return p ? [p.brand, p.name].filter(Boolean).join(" ") : "Borttagen produkt";
}

export const NOT_CAUSE = "Ett samband: de här sakerna har inträffat samtidigt. Det visar inte att det ena orsakade det andra.";
