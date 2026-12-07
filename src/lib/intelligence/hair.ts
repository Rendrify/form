import type { HairLog, HairMetric } from "../types";
import { MIN_GROUP, NOT_CAUSE, compare, fix, mean, plural, productName, type Dataset, type Finding } from "./core";

export const setKey = (log: Pick<HairLog, "products">) => [...new Set(log.products.map((p) => p.productId))].sort().join("+");

/** Trials that reflect a saved routine as designed (experiment variants are left out). */
const baseTrials = (logs: HairLog[], routineId: string) => logs.filter((l) => l.routineId === routineId && l.arm !== "B");

/** The latest checkpoint with the most data: 8 h if usable, otherwise 4 h. */
export function lateCheckpoint(logs: HairLog[]): "h8" | "h4" {
  const n8 = logs.filter((l) => l.checkpoints.h8).length;
  const n4 = logs.filter((l) => l.checkpoints.h4).length;
  return n8 >= MIN_GROUP * 2 || n8 >= n4 ? "h8" : "h4";
}

function longevity(data: Dataset, metric: "volume" | "hold"): Finding {
  const question = metric === "volume" ? "Which hair routine keeps volume longest?" : "Which hair routine keeps its hold longest?";
  const base = { id: `hair-${metric}`, area: "hair" as const, question };

  const groups = data.hairRoutines.map((r) => {
    const trials = baseTrials(data.hairLogs, r.id).filter((l) => l.checkpoints.h8);
    const end = trials.map((l) => l.checkpoints.h8![metric]);
    const drops = trials.filter((l) => l.checkpoints.h0).map((l) => l.checkpoints.h8![metric] - l.checkpoints.h0![metric]);
    return { r, trials, end, drop: drops.length ? mean(drops) : null };
  });
  const ready = groups.filter((g) => g.end.length >= MIN_GROUP).sort((a, b) => mean(b.end) - mean(a.end));
  const rows = [...groups]
    .filter((g) => g.end.length)
    .sort((a, b) => mean(b.end) - mean(a.end))
    .map((g) => ({
      label: g.r.name,
      value: g.end.length >= MIN_GROUP ? `${fix(mean(g.end))} at 8 h` : `${g.end.length} of ${MIN_GROUP} trials`,
      note:
        g.end.length >= MIN_GROUP
          ? `${plural(g.end.length, "trial")}${g.drop === null ? "" : `, ${g.drop >= 0 ? "+" : ""}${fix(g.drop)} from 0 h`}`
          : "needs more 8 h ratings",
    }));

  if (ready.length < 2) {
    return {
      ...base,
      status: "insufficient",
      headline: "Not enough data to compare routines",
      detail: `At least two routines need ${MIN_GROUP} trials each with an 8 hour rating. ${plural(ready.length, "routine")} ${ready.length === 1 ? "has" : "have"} that now.`,
      rows,
      caveats: [],
    };
  }

  const [first, second] = ready;
  const c = compare(second.end, first.end)!;
  const caveats = [NOT_CAUSE];
  if (ready.some((g) => new Set(g.trials.map(setKey)).size > 1)) caveats.push("Some routines were not used with the same products every time.");
  const washMix = new Set(ready.flatMap((g) => g.trials.map((l) => l.washed)).filter((w) => w !== undefined));
  if (washMix.size > 1) caveats.push("Trials include both washed and unwashed days, which can affect results.");

  return {
    ...base,
    status: c.clear ? "finding" : "no-difference",
    headline: c.clear ? `${first.r.name} has had the most ${metric} at 8 hours` : `No clear leader for ${metric} yet`,
    detail: c.clear
      ? `Average ${fix(c.b)} out of 5, against ${fix(c.a)} for ${second.r.name}, the next best.`
      : `${first.r.name} (${fix(c.b)}) and ${second.r.name} (${fix(c.a)}) are too close, or vary too much between trials, to separate.`,
    evidence: { kind: "correlation", strength: c.strength, basis: `${first.end.length} and ${second.end.length} trials` },
    rows,
    caveats,
  };
}

export interface ProductSignal {
  productIds: string[];
  metric: Extract<HairMetric, "oiliness" | "volume">;
  withMean: number;
  withoutMean: number;
  nWith: number;
  nWithout: number;
  strength: "early" | "moderate" | "stronger";
}

/**
 * Compares trials with and without each product. Products that always appeared
 * together cannot be told apart, so they are analysed as one unit.
 */
export function productSignals(data: Dataset) {
  const cp = lateCheckpoint(data.hairLogs);
  const logs = data.hairLogs.filter((l) => l.checkpoints[cp]);
  const usage = new Map<string, string>();
  const ids = [...new Set(logs.flatMap((l) => l.products.map((p) => p.productId)))];
  for (const id of ids) usage.set(id, logs.map((l) => (l.products.some((p) => p.productId === id) ? "1" : "0")).join(""));

  const units = new Map<string, string[]>();
  for (const [id, pattern] of usage) units.set(pattern, [...(units.get(pattern) ?? []), id]);

  const signals: ProductSignal[] = [];
  const tested: string[][] = [];
  const untestable: string[][] = [];
  for (const [pattern, productIds] of units) {
    const used = logs.filter((_, i) => pattern[i] === "1");
    const not = logs.filter((_, i) => pattern[i] === "0");
    if (used.length < MIN_GROUP || not.length < MIN_GROUP) {
      untestable.push(productIds);
      continue;
    }
    tested.push(productIds);
    for (const metric of ["oiliness", "volume"] as const) {
      const c = compare(
        not.map((l) => l.checkpoints[cp]![metric]),
        used.map((l) => l.checkpoints[cp]![metric]),
      )!;
      // Only the unwanted direction: greasier, or flatter.
      const bad = metric === "oiliness" ? c.gap > 0 : c.gap < 0;
      if (c.clear && bad) {
        signals.push({ productIds, metric, withMean: c.b, withoutMean: c.a, nWith: used.length, nWithout: not.length, strength: c.strength });
      }
    }
  }
  signals.sort((a, b) => Math.abs(b.withMean - b.withoutMean) - Math.abs(a.withMean - a.withoutMean));
  return { checkpoint: cp, total: logs.length, signals, tested, untestable };
}

function productCorrelations(data: Dataset): Finding[] {
  const question = "Which products go with greasy or flat hair?";
  const { checkpoint, total, signals, tested, untestable } = productSignals(data);
  const hours = checkpoint === "h8" ? "8" : "4";
  const names = (ids: string[]) => ids.map((id) => productName(data.products, id)).join(" + ");
  const notAssessed = untestable.length
    ? [`Not yet comparable (needs ${MIN_GROUP} trials with and ${MIN_GROUP} without): ${untestable.map(names).join(", ")}.`]
    : [];

  if (!tested.length) {
    return [
      {
        id: "hair-products",
        area: "hair",
        question,
        status: "insufficient",
        headline: "Not enough data to compare products",
        detail: `A product needs ${MIN_GROUP} trials with it and ${MIN_GROUP} without it, each rated at 4 or 8 hours. You have ${plural(total, "rated trial")}.`,
        caveats: notAssessed,
      },
    ];
  }
  if (!signals.length) {
    return [
      {
        id: "hair-products",
        area: "hair",
        question,
        status: "no-difference",
        headline: "No product stands out for greasy or flat hair",
        detail: `Checked ${plural(tested.length, "product or group", "products or groups")} against ratings at ${hours} hours.`,
        evidence: { kind: "correlation", basis: plural(total, "rated trial") },
        caveats: notAssessed,
      },
    ];
  }
  return signals.slice(0, 4).map((s) => ({
    id: `hair-product-${s.metric}-${s.productIds.join("+")}`,
    area: "hair" as const,
    question,
    status: "finding" as const,
    headline: `${names(s.productIds)} goes with ${s.metric === "oiliness" ? "greasier" : "flatter"} hair`,
    detail: `${s.metric === "oiliness" ? "Oiliness" : "Volume"} at ${hours} hours averaged ${fix(s.withMean)} with and ${fix(s.withoutMean)} without.`,
    evidence: { kind: "correlation" as const, strength: s.strength, basis: `${s.nWith} trials with, ${s.nWithout} without` },
    caveats: [
      NOT_CAUSE,
      ...(s.productIds.length > 1 ? ["These were always used together, so their effects cannot be separated."] : []),
      ...(tested.length > 2 ? ["With several products checked at once, some gaps can appear by chance."] : []),
    ],
  }));
}

function combinations(data: Dataset): Finding {
  const base = { id: "hair-combos", area: "hair" as const, question: "Which product combination do you rate highest?" };
  const groups = new Map<string, HairLog[]>();
  for (const l of data.hairLogs) {
    if (!l.rating || !l.products.length) continue;
    groups.set(setKey(l), [...(groups.get(setKey(l)) ?? []), l]);
  }
  const ready = [...groups.entries()]
    .filter(([, logs]) => logs.length >= MIN_GROUP)
    .map(([key, logs]) => ({ names: key.split("+").map((id) => productName(data.products, id)).join(" + "), ratings: logs.map((l) => l.rating) }))
    .sort((a, b) => mean(b.ratings) - mean(a.ratings));

  const rows = ready.slice(0, 4).map((g) => ({ label: g.names, value: `${fix(mean(g.ratings))} / 5`, note: plural(g.ratings.length, "trial") }));
  if (ready.length < 2) {
    return {
      ...base,
      status: "insufficient",
      headline: "Not enough data to rank combinations",
      detail: `At least two combinations need ${MIN_GROUP} trials each with an overall rating.`,
      rows,
      caveats: [],
    };
  }
  const c = compare(ready[1].ratings, ready[0].ratings)!;
  return {
    ...base,
    status: c.clear ? "finding" : "no-difference",
    headline: c.clear ? `You rate ${ready[0].names} highest` : "Your top combinations rate about the same",
    evidence: { kind: "correlation", strength: c.strength, basis: `${ready[0].ratings.length} and ${ready[1].ratings.length} trials` },
    rows,
    caveats: [NOT_CAUSE],
  };
}

export function hairFindings(data: Dataset): Finding[] {
  return [longevity(data, "volume"), ...productCorrelations(data), longevity(data, "hold"), combinations(data)];
}
