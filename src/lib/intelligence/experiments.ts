// One controlled experiment at a time: change a single thing, hold the rest.

import { addDays, pad, timeToMinutes } from "../dates";
import { HAIR_STATE_LABEL } from "../labels";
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
  `Börja med ${HAIR_STATE_LABEL[r.hairState].toLowerCase()} varje gång`,
  "Tvätta, eller låt bli, på samma sätt vid varje test",
  "Samma mängd av allt annat, samma torkning och teknik",
  "Betygsätt direkt efteråt, efter 4 timmar och efter 8 timmar",
  "Varva A och B, på vanliga dagar med liknande aktiviteter",
];

function hairDraft(data: Dataset, base: HairRoutine, productId: string, action: "add" | "remove", metric: HairDesign["metric"], why: string): Draft {
  const name = productName(data.products, productId);
  const product = data.products.find((p) => p.id === productId);
  const without = base.products.filter((p) => p.productId !== productId);
  const B = action === "remove" ? without : [...base.products, { productId, quantity: product?.amountPerUse ?? "" }];
  return {
    key: `hair:${base.id}:${action}:${productId}`,
    kind: "hair",
    title: `${base.name}: ${action === "remove" ? "utan" : "med"} ${name}`,
    why,
    variable: `${name}. Version A är ${base.name} som den är, version B ${action === "remove" ? "utesluter produkten" : "lägger till produkten"}.`,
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
      const problem = s.metric === "oiliness" ? "flottigare" : "plattare";
      out.push(
        hairDraft(data, base.r, id, "remove", s.metric, `I tidigare test har ${productName(data.products, id)} hängt ihop med ${problem} hår. Det är bara ett samband, det här testar det direkt.`),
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
      title: `Testa ${routine.name} kl. ${time}`,
      why: `Under ${days} dagar har du bockat av ${Math.round((stepsDone / stepsTotal) * 100)} % av stegen.`,
      variable: `Den schemalagda tiden, ${late ? "en timme tidigare" : "en timme senare"}. Inget annat ändras.`,
      constants: ["Samma steg i samma ordning", "Samma dagar", `Jämför efter minst ${MIN_DAYS} schemalagda dagar`],
      habit: {
        routineId: routine.id,
        routineName: routine.name,
        change: { kind: "routine-time", routineId: routine.id, time },
        before: `${routine.name} kl. ${routine.time}`,
        after: `${routine.name} kl. ${time}`,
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
      if (p.category !== "Hair styling" || inBase(p.id) || !/powder|puder|mousse|skum|sidekick|pre-?styl|förstyl|volym|volum/i.test(p.name)) continue;
      out.push(hairDraft(data, base.r, p.id, "add", "volume", `${base.r.name} har i snitt tappat ${fix(-mean(drops))} poäng i volym mellan 0 och 8 timmar.`));
    }
  }

  // 4. Does hairspray earn its place?
  const spray = data.products.find((p) => p.category === "Hair styling" && /elnett|spray|sprej/i.test(p.name));
  if (spray) {
    const used = inBase(spray.id);
    if (!used || base.r.products.length > 1) {
      out.push(hairDraft(data, base.r, spray.id, used ? "remove" : "add", "hold", `Du har ett utgångsläge för ${base.r.name}, så du kan testa vad hårsprayen tillför för stadgan.`));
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
      title: `Först ett utgångsläge för ${base.r.name}`,
      detail: `Registrera ${MIN_GROUP - base.trials.length} test till med betyg efter 8 timmar. Utan ett utgångsläge finns inget att jämföra en ändring med.`,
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
    if (setKey(log) !== armKey(d.arms[log.arm!])) excluded.push({ log, reason: "andra produkter än planerat" });
    else if (!log.checkpoints.h8) excluded.push({ log, reason: "betyg efter 8 timmar saknas" });
    else arms[log.arm!].push(log);
  }
  const values = (list: HairLog[]) => list.map((l) => l.checkpoints.h8![d.metric]);
  const enough = arms.A.length >= d.trialsPerArm && arms.B.length >= d.trialsPerArm;
  const comparison = enough ? compare(values(arms.A), values(arms.B)) : null;

  const all = [...arms.A, ...arms.B];
  const caveats: string[] = [];
  if (new Set(all.map((l) => l.washed).filter((w) => w !== undefined)).size > 1) caveats.push("Håret tvättades inte på samma sätt i alla test.");
  const quantities = (l: HairLog) => l.products.filter((p) => p.productId !== d.productId).map((p) => `${p.productId}:${p.quantity}`).sort().join("|");
  if (new Set(all.map(quantities)).size > 1) caveats.push("Mängden av de andra produkterna varierade.");

  let winner: HairResult["winner"] = null;
  let summary = `A: ${arms.A.length} av ${d.trialsPerArm} test. B: ${arms.B.length} av ${d.trialsPerArm}. Inget resultat förrän båda är klara.`;
  if (comparison) {
    const better = d.metric === "oiliness" ? comparison.gap < 0 : comparison.gap > 0;
    winner = comparison.clear ? (better ? "B" : "A") : "none";
    const numbers = `${{ volume: "volymen", hold: "stadgan", oiliness: "fettet" }[d.metric]} efter 8 timmar var i snitt ${fix(comparison.a)} för A och ${fix(comparison.b)} för B`;
    summary =
      winner === "none"
        ? `Ingen tydlig skillnad: ${numbers}.`
        : `Version ${winner} gick bättre: ${numbers}${d.metric === "oiliness" ? " (lägre är bättre)" : ""}.`;
    caveats.push("En liten jämförelse med egna betyg. Den säger mer än tidigare samband men bevisar inte orsaken.");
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
    return { days, verdict: null, summary: `${days} av ${MIN_DAYS} dagar uppmätta sedan ändringen.` };
  }
  const now = stats.stepsDone / stats.stepsTotal;
  const before = h.baseline.done / h.baseline.total;
  const verdict = now - before >= 0.2 ? ("better" as const) : now - before <= -0.2 ? ("worse" as const) : ("same" as const);
  return {
    days,
    verdict,
    summary: `${Math.round(now * 100)} % av stegen avbockade under ${plural(days, "dag", "dagar")}, mot ${Math.round(before * 100)} % tidigare. ${
      verdict === "better" ? "Andelen gick upp efter ändringen." : verdict === "worse" ? "Andelen gick ned efter ändringen." : "Ingen tydlig förändring."
    }`,
  };
}
