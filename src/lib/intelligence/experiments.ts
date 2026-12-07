// One controlled experiment at a time: change a single thing, hold the rest.

import { addDays, pad, timeToMinutes } from "../dates";
import type { HairLog, HairProductUse, HairRoutine } from "../types";
import type { Change } from "./changes";
import { MIN_GROUP, compare, fix, mean, plural, productName, type Comparison, type Dataset } from "./core";
import { productSignals, setKey } from "./hair";
import { MIN_DAYS, routineStats, weakRoutine } from "./habits";

export interface HairDesign {
  baseRoutineId: string;
  productId: string;
  action: "add" | "remove";
  metric: "volume" | "hold" | "oiliness";
  arms: { A: HairProductUse[]; B: HairProductUse[] };
  trialsPerArm: number;
}
export interface HabitDesign {
  routineId: string;
  routineName: string;
  change: Change;
  before: string;
  after: string;
  /** Steps ticked out of steps scheduled, before the change. */
  baseline: { done: number; total: number };
}
export interface Experiment {
  id: string;
  /** Identifies the idea, so it is not suggested twice. */
  key: string;
  kind: "hair" | "habit";
  status: "active" | "completed" | "stopped";
  title: string;
  why: string;
  variable: string;
  constants: string[];
  startDate: string;
  endDate?: string;
  outcome?: string;
  changeId?: string;
  hair?: HairDesign;
  habit?: HabitDesign;
}

export type Draft = Omit<Experiment, "id" | "status" | "startDate">;
export type Recommendation = { type: "experiment"; draft: Draft } | { type: "baseline"; title: string; detail: string; routineId?: string };

const HAIR_CONSTANTS = (r: HairRoutine) => [
  `Start from ${r.hairState.toLowerCase()} hair each time`,
  "Wash, or skip washing, the same way for every trial",
  "Same quantities of everything else, same drying and technique",
  "Rate straight after, at 4 hours and at 8 hours",
  "Alternate A and B, on ordinary days with similar activity",
];

function hairDraft(data: Dataset, base: HairRoutine, productId: string, action: "add" | "remove", metric: HairDesign["metric"], why: string): Draft {
  const name = productName(data.products, productId);
  const product = data.products.find((p) => p.id === productId);
  const without = base.products.filter((p) => p.productId !== productId);
  const B = action === "remove" ? without : [...base.products, { productId, quantity: product?.amountPerUse ?? "" }];
  return {
    key: `hair:${base.id}:${action}:${productId}`,
    kind: "hair",
    title: `${base.name}: ${action === "remove" ? "without" : "with"} ${name}`,
    why,
    variable: `${name}. Version A is ${base.name} as it is; version B ${action === "remove" ? "leaves it out" : "adds it"}.`,
    constants: HAIR_CONSTANTS(base),
    hair: { baseRoutineId: base.id, productId, action, metric, arms: { A: base.products, B }, trialsPerArm: MIN_GROUP },
  };
}

/** The routine with the most 8-hour trials, if any has enough for a baseline. */
function baselineRoutine(data: Dataset) {
  return data.hairRoutines
    .map((r) => ({ r, trials: data.hairLogs.filter((l) => l.routineId === r.id && l.arm !== "B" && l.checkpoints.h8) }))
    .sort((a, b) => b.trials.length - a.trials.length)[0];
}

function candidates(data: Dataset): Draft[] {
  const out: Draft[] = [];
  const base = baselineRoutine(data);
  const hasBaseline = !!base && base.trials.length >= MIN_GROUP;
  const inBase = (id: string) => !!base?.r.products.some((p) => p.productId === id);

  // 1. A product that goes with greasy or flat hair: leave it out.
  if (hasBaseline) {
    for (const s of productSignals(data).signals) {
      const id = s.productIds[0];
      if (s.productIds.length !== 1 || !inBase(id) || base.r.products.length < 2) continue;
      const problem = s.metric === "oiliness" ? "greasier" : "flatter";
      out.push(
        hairDraft(data, base.r, id, "remove", s.metric, `In past trials ${productName(data.products, id)} went with ${problem} hair. That is only a correlation; this tests it directly.`),
      );
    }
  }

  // 2. A routine that keeps being missed: try another time. Steps are left alone
  // because their order usually matters.
  const missed = weakRoutine(routineStats(data));
  if (missed) {
    const { routine, stepsDone, stepsTotal, days } = missed;
    const minutes = timeToMinutes(routine.time);
    // Late routines try an hour earlier, early ones an hour later.
    const late = (minutes - data.dayStartHour * 60 + 1440) % 1440 >= 720;
    const next = (minutes + (late ? -60 : 60) + 1440) % 1440;
    const time = `${pad(Math.floor(next / 60))}:${pad(next % 60)}`;
    out.push({
      key: `habit:${routine.id}:${time}`,
      kind: "habit",
      title: `Try ${routine.name} at ${time}`,
      why: `Over ${days} days you ticked ${Math.round((stepsDone / stepsTotal) * 100)}% of its steps.`,
      variable: `The scheduled time, ${late ? "one hour earlier" : "one hour later"}. Nothing else changes.`,
      constants: ["Same steps in the same order", "Same days", `Compare after at least ${MIN_DAYS} scheduled days`],
      habit: {
        routineId: routine.id,
        routineName: routine.name,
        change: { kind: "routine-time", routineId: routine.id, time },
        before: `${routine.name} at ${routine.time}`,
        after: `${routine.name} at ${time}`,
        baseline: { done: stepsDone, total: stepsTotal },
      },
    });
  }

  if (!hasBaseline) return out;
  const trials = base.trials;

  // 3. Volume that fades through the day: add one volume product.
  const drops = trials.filter((l) => l.checkpoints.h0).map((l) => l.checkpoints.h8!.volume - l.checkpoints.h0!.volume);
  if (drops.length >= MIN_GROUP && mean(drops) <= -1) {
    for (const p of data.products) {
      if (p.category !== "Hair styling" || inBase(p.id) || !/powder|mousse|sidekick|pre-?styl|volum/i.test(p.name)) continue;
      out.push(hairDraft(data, base.r, p.id, "add", "volume", `${base.r.name} lost ${fix(-mean(drops))} points of volume on average between 0 and 8 hours.`));
    }
  }

  // 4. Does hairspray earn its place?
  const spray = data.products.find((p) => p.category === "Hair styling" && /elnett|spray/i.test(p.name));
  if (spray) {
    const used = inBase(spray.id);
    if (!used || base.r.products.length > 1) {
      out.push(hairDraft(data, base.r, spray.id, used ? "remove" : "add", "hold", `You have a baseline for ${base.r.name}, so you can test what hairspray adds to hold.`));
    }
  }
  return out;
}

/** The single next thing worth trying, or what is needed before anything can be. */
export function recommend(data: Dataset, experiments: Experiment[], dismissed: string[]): Recommendation | null {
  if (experiments.some((e) => e.status === "active")) return null;
  const used = new Set([...experiments.map((e) => e.key), ...dismissed]);
  const draft = candidates(data).find((d) => !used.has(d.key));
  if (draft) return { type: "experiment", draft };

  const base = baselineRoutine(data);
  if (base && base.trials.length < MIN_GROUP) {
    return {
      type: "baseline",
      title: `First, a baseline for ${base.r.name}`,
      detail: `Record ${MIN_GROUP - base.trials.length} more ${MIN_GROUP - base.trials.length === 1 ? "trial" : "trials"} of it with an 8 hour rating. Without a baseline there is nothing to compare a change against.`,
      routineId: base.r.id,
    };
  }
  return null;
}

export const armKey = (uses: HairProductUse[]) => setKey({ products: uses });

export interface HairResult {
  A: HairLog[];
  B: HairLog[];
  excluded: { log: HairLog; reason: string }[];
  comparison: Comparison | null;
  /** Which version did better on the metric, when the gap is clear. */
  winner: "A" | "B" | "none" | null;
  summary: string;
  caveats: string[];
}

export function hairResult(experiment: Experiment, logs: HairLog[]): HairResult {
  const d = experiment.hair!;
  const arms: Record<"A" | "B", HairLog[]> = { A: [], B: [] };
  const excluded: HairResult["excluded"] = [];
  for (const log of logs.filter((l) => l.experimentId === experiment.id && l.arm)) {
    if (setKey(log) !== armKey(d.arms[log.arm!])) excluded.push({ log, reason: "products differed from the plan" });
    else if (!log.checkpoints.h8) excluded.push({ log, reason: "no 8 hour rating yet" });
    else arms[log.arm!].push(log);
  }
  const values = (list: HairLog[]) => list.map((l) => l.checkpoints.h8![d.metric]);
  const enough = arms.A.length >= d.trialsPerArm && arms.B.length >= d.trialsPerArm;
  const comparison = enough ? compare(values(arms.A), values(arms.B)) : null;

  const all = [...arms.A, ...arms.B];
  const caveats: string[] = [];
  if (new Set(all.map((l) => l.washed).filter((w) => w !== undefined)).size > 1) caveats.push("Washing was not the same across trials.");
  const quantities = (l: HairLog) => l.products.filter((p) => p.productId !== d.productId).map((p) => `${p.productId}:${p.quantity}`).sort().join("|");
  if (new Set(all.map(quantities)).size > 1) caveats.push("Quantities of the other products varied.");

  let winner: HairResult["winner"] = null;
  let summary = `A: ${arms.A.length} of ${d.trialsPerArm} trials. B: ${arms.B.length} of ${d.trialsPerArm}. No result until both are complete.`;
  if (comparison) {
    const better = d.metric === "oiliness" ? comparison.gap < 0 : comparison.gap > 0;
    winner = comparison.clear ? (better ? "B" : "A") : "none";
    const numbers = `${d.metric} at 8 hours averaged ${fix(comparison.a)} for A and ${fix(comparison.b)} for B`;
    summary =
      winner === "none"
        ? `No clear difference: ${numbers}.`
        : `Version ${winner} did better: ${numbers}${d.metric === "oiliness" ? " (lower is better)" : ""}.`;
    caveats.push("A small, self-rated comparison. It is better evidence than past correlations, but not proof of cause.");
  }
  return { ...arms, excluded, comparison, winner, summary, caveats };
}

/** The version with fewer usable or pending trials, so A and B stay balanced. */
export function nextArm(experiment: Experiment, logs: HairLog[]): "A" | "B" {
  const count = (arm: "A" | "B") => logs.filter((l) => l.experimentId === experiment.id && l.arm === arm && setKey(l) === armKey(experiment.hair!.arms[arm])).length;
  return count("B") < count("A") ? "B" : "A";
}

export function habitResult(experiment: Experiment, data: Dataset) {
  const h = experiment.habit!;
  const from = addDays(experiment.startDate, 1);
  const to = addDays(experiment.endDate ?? data.today, -1);
  const stats = routineStats(data, from, to).find((s) => s.routine.id === h.routineId);
  const days = stats?.days ?? 0;
  if (!stats || days < MIN_DAYS) {
    return { days, verdict: null, summary: `${days} of ${MIN_DAYS} days measured since the change.` };
  }
  const now = stats.stepsDone / stats.stepsTotal;
  const before = h.baseline.done / h.baseline.total;
  const verdict = now - before >= 0.2 ? ("better" as const) : now - before <= -0.2 ? ("worse" as const) : ("same" as const);
  return {
    days,
    verdict,
    summary: `${Math.round(now * 100)}% of steps ticked over ${plural(days, "day")}, against ${Math.round(before * 100)}% before. ${
      verdict === "better" ? "It went up after the change." : verdict === "worse" ? "It went down after the change." : "No clear change."
    }`,
  };
}
