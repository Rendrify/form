// Local, rule-based observations over the person's own records. Nothing is
// reported without enough data, every finding is labelled as a correlation,
// and nothing here changes a routine: suggestions need an explicit yes.

import { decimal } from "./dates";
import type { CheckpointKey, HairLog, HairMetric, HairPreset, Product, SkinLog } from "./types";

export const MIN_GROUP = 3;
export const MIN_GAP = 0.5;

export const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;

function variance(xs: number[]) {
  if (xs.length < 2) return 0;
  const m = mean(xs);
  return xs.reduce((n, x) => n + (x - m) ** 2, 0) / (xs.length - 1);
}

export interface Comparison {
  a: number;
  b: number;
  gap: number;
  /** Large enough, and larger than the scatter alone explains. */
  clear: boolean;
}

/** null when either group is too small to say anything. */
export function compare(a: number[], b: number[]): Comparison | null {
  if (a.length < MIN_GROUP || b.length < MIN_GROUP) return null;
  const ma = mean(a);
  const mb = mean(b);
  const gap = mb - ma;
  const se = Math.sqrt(variance(a) / a.length + variance(b) / b.length);
  return { a: ma, b: mb, gap, clear: Math.abs(gap) >= MIN_GAP && Math.abs(gap) >= 2 * se };
}

export const CORRELATION = "Ett samband i dina egna loggar, inte ett bevis för orsak. Annat som skiljde sig samma dagar kan förklara skillnaden.";

export interface Insight {
  id: string;
  area: "har" | "hud";
  title: string;
  status: "finding" | "no-difference" | "insufficient";
  text: string;
  /** A change the person can approve. Never applied without that. */
  suggestion?: { label: string; preset: string };
}

/** The latest rating of a metric in a log, preferring later checkpoints. */
export function lateRating(log: HairLog, metric: HairMetric, keys: CheckpointKey[] = ["h8", "h4"]): number | undefined {
  for (const k of keys) {
    const v = log.checkpoints[k]?.[metric];
    if (typeof v === "number") return v;
  }
  return undefined;
}

function presetVolume(logs: HairLog[], presets: HairPreset[], defaultPreset: string): Insight {
  const groups = presets
    .map((p) => ({ p, xs: logs.filter((l) => l.preset === p.id).map((l) => lateRating(l, "volume")).filter((x): x is number => x !== undefined) }))
    .filter((g) => g.xs.length >= MIN_GROUP)
    .sort((a, b) => mean(b.xs) - mean(a.xs));
  const base = { id: "preset-volume", area: "har" as const, title: "Vilken variant behåller volymen längst?" };
  if (groups.length < 2) {
    return { ...base, status: "insufficient", text: `Behöver minst ${MIN_GROUP} test per variant, för två varianter, med volym betygsatt efter 4 eller 8 timmar. Just nu har ${groups.length} ${groups.length === 1 ? "variant" : "varianter"} det.` };
  }
  const [best, next] = groups;
  const c = compare(next.xs, best.xs)!;
  const nums = `${decimal(c.b)} mot ${decimal(c.a)} i snitt, ${best.xs.length} och ${next.xs.length} test`;
  if (!c.clear) return { ...base, status: "no-difference", text: `Ingen tydlig skillnad mellan ${best.p.name} och ${next.p.name} än (${nums}).` };
  return {
    ...base,
    status: "finding",
    text: `${best.p.name} har behållit volymen bättre än ${next.p.name} senare under dagen (${nums}). ${CORRELATION}`,
    suggestion: best.p.id !== defaultPreset ? { label: `Gör ${best.p.name} till standard i Fixa mig`, preset: best.p.id } : undefined,
  };
}

function productGreasiness(logs: HairLog[], products: Product[]): Insight[] {
  const out: Insight[] = [];
  const rated = logs.filter((l) => lateRating(l, "greasiness") !== undefined);
  const ids = new Set(rated.flatMap((l) => l.products.map((p) => p.productId)));
  for (const id of ids) {
    const withP = rated.filter((l) => l.products.some((p) => p.productId === id)).map((l) => lateRating(l, "greasiness")!);
    const without = rated.filter((l) => !l.products.some((p) => p.productId === id)).map((l) => lateRating(l, "greasiness")!);
    const c = compare(without, withP);
    if (!c || !c.clear || c.gap <= 0) continue;
    const name = products.find((p) => p.id === id)?.name ?? "En borttagen produkt";
    out.push({
      id: `grease-${id}`,
      area: "har",
      title: "Flottighet",
      status: "finding",
      text: `Test med ${name} har fått högre flottighet senare under dagen (${decimal(c.b)} mot ${decimal(c.a)} i snitt, ${withP.length} test med och ${without.length} utan). ${CORRELATION}`,
    });
  }
  if (!out.length) {
    out.push({
      id: "grease",
      area: "har",
      title: "Hänger någon produkt ihop med flottigt hår?",
      status: rated.length >= MIN_GROUP * 2 ? "no-difference" : "insufficient",
      text:
        rated.length >= MIN_GROUP * 2
          ? "Ingen produkt skiljer ut sig tydligt än."
          : `En produkt behöver ${MIN_GROUP} test med och ${MIN_GROUP} utan, med flottighet betygsatt efter 4 eller 8 timmar. Du har ${rated.length} sådana test.`,
    });
  }
  return out;
}

function irritationAfterStart(skin: SkinLog[], products: Product[]): Insight[] {
  const out: Insight[] = [];
  const started = products.filter((p) => p.startedOn);
  for (const p of started) {
    const score = (s: SkinLog) => s.irritation ?? s.redness;
    const before = skin.filter((s) => s.date < p.startedOn! && score(s) !== undefined).map((s) => score(s)!);
    const after = skin.filter((s) => s.date >= p.startedOn! && score(s) !== undefined).map((s) => score(s)!);
    const c = compare(before, after);
    if (!c) continue;
    out.push({
      id: `start-${p.id}`,
      area: "hud",
      title: `Huden sedan du började med ${p.name}`,
      status: c.clear ? "finding" : "no-difference",
      text: c.clear
        ? `Irritationen har varit ${c.gap > 0 ? "högre" : "lägre"} efter att du började (${decimal(c.b)} mot ${decimal(c.a)} i snitt, ${after.length} anteckningar efter och ${before.length} före). ${CORRELATION}${c.gap > 0 ? " Kontakta apotek eller vården om irritationen håller i sig." : ""}`
        : `Ingen tydlig skillnad före och efter (${before.length} anteckningar före, ${after.length} efter).`,
    });
  }
  if (!out.length) {
    out.push({
      id: "start",
      area: "hud",
      title: "Har huden förändrats sedan du började med en produkt?",
      status: "insufficient",
      text: `Ange när du började med en produkt (under Produkter, Redigera) och logga huden minst ${MIN_GROUP} gånger före och ${MIN_GROUP} gånger efter.`,
    });
  }
  return out;
}

export function insights(input: { hairLogs: HairLog[]; skinLogs: SkinLog[]; products: Product[]; presets: HairPreset[]; defaultPreset: string }): Insight[] {
  return [presetVolume(input.hairLogs, input.presets, input.defaultPreset), ...productGreasiness(input.hairLogs, input.products), ...irritationAfterStart(input.skinLogs, input.products)];
}
