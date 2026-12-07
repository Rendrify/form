import assert from "node:assert/strict";
import { test } from "node:test";
import { addDays } from "../src/lib/dates";
import { hairProposals, planWrites, stepPosition, timeProposals } from "../src/lib/intelligence/changes";
import { compare, type Dataset } from "../src/lib/intelligence/core";
import { hairResult, habitResult, nextArm, recommend, type Experiment } from "../src/lib/intelligence/experiments";
import { hairFindings, productSignals } from "../src/lib/intelligence/hair";
import { habitFindings, routineStats } from "../src/lib/intelligence/habits";
import { buildPlan, planWeek, weekReview } from "../src/lib/intelligence/review";
import { skinFindings } from "../src/lib/intelligence/skin";
import { seedGrooming, seedHairRoutines, seedProducts, seedRoutines } from "../src/lib/seed";
import type { Completion, HairLog, Product, SkinLog } from "../src/lib/types";

const TODAY = "2026-12-07";
const SEEDED = new Date(2026, 9, 1, 12).getTime();
const day = (ago: number) => addDays(TODAY, -ago);

function dataset(patch: Partial<Dataset> = {}): Dataset {
  return {
    today: TODAY,
    dayStartHour: 4,
    products: seedProducts(),
    routines: seedRoutines().map((r) => ({ ...r, createdAt: SEEDED })),
    hairRoutines: seedHairRoutines(),
    groomingTasks: seedGrooming(),
    completions: [],
    hairLogs: [],
    skinLogs: [],
    goals: [],
    photos: [],
    ...patch,
  };
}

let n = 0;
function trial(routineId: string, ago: number, v0: number, v8: number, extra: Partial<HairLog> & { oil?: number; hold?: number } = {}): HairLog {
  const { oil = 2, hold = 3, ...rest } = extra;
  const cp = (volume: number) => ({ volume, shine: 2, hold, oiliness: oil, note: "", at: 0 });
  return {
    id: `t${n++}`,
    routineId,
    routineName: routineId,
    date: day(ago),
    startedAt: 0,
    products: seedHairRoutines().find((r) => r.id === routineId)!.products,
    checkpoints: { h0: cp(v0), h8: cp(v8) },
    rating: 0,
    notes: "",
    ...rest,
  };
}

const morning = seedRoutines()[0];
function completion(ago: number, done: string[], routine = morning): Completion {
  const date = day(ago);
  return { id: `${date}|${routine.id}`, date, routineId: routine.id, done, stepIds: routine.steps.map((s) => s.id), updatedAt: 0 };
}
const allBut = (id: string) => morning.steps.map((s) => s.id).filter((s) => s !== id);

test("with no records, nothing is reported as a finding", () => {
  const data = dataset();
  const all = [...hairFindings(data), ...skinFindings(data), ...habitFindings(data)];
  assert.ok(all.length > 0);
  assert.deepEqual([...new Set(all.map((f) => f.status))], ["insufficient"]);
  assert.equal(recommend(data, [], [])?.type, "baseline");
  assert.equal(weekReview(data, day(7)).empty, true);
});

test("two trials per group is below the threshold", () => {
  assert.equal(compare([5, 5], [1, 1, 1]), null);
  const data = dataset({ hairLogs: [trial("h-matte", 1, 5, 5), trial("h-matte", 2, 5, 5), trial("h-volume", 3, 2, 1), trial("h-volume", 4, 2, 1)] });
  assert.ok(hairFindings(data).every((f) => f.status === "insufficient"));
});

test("noisy or tiny gaps are not called differences", () => {
  assert.equal(compare([1, 5, 3, 2], [4, 2, 5, 2])!.clear, false);
  assert.equal(compare([3, 3, 3], [3, 3, 4])!.clear, false);
  assert.equal(compare([2, 2, 2], [4, 4, 4])!.clear, true);
});

const longevityLogs = () => [
  trial("h-matte", 1, 4, 4), trial("h-matte", 2, 4, 4), trial("h-matte", 3, 4, 3), trial("h-matte", 4, 4, 4),
  trial("h-volume", 5, 5, 2), trial("h-volume", 6, 5, 2), trial("h-volume", 7, 5, 2),
];

test("names the routine that keeps volume longest, labelled as correlation", () => {
  const f = hairFindings(dataset({ hairLogs: longevityLogs() }))[0];
  assert.equal(f.status, "finding");
  assert.match(f.headline, /Matt textur/);
  assert.equal(f.evidence!.kind, "correlation");
  assert.match(f.caveats[0], /visar inte att det ena orsakade/);
});

test("flags a product that goes with greasy hair, grouping inseparable ones", () => {
  const logs = [
    ...[1, 2, 3].map((i) => trial("h-slick", i, 3, 3, { oil: 4 })),
    ...[4, 5, 6].map((i) => trial("h-matte", i, 3, 3, { oil: 1 })),
  ];
  const { signals } = productSignals(dataset({ hairLogs: logs }));
  const greasy = signals.find((s) => s.metric === "oiliness")!;
  // Pomade only ever appears in "Slick"; hairspray is in both, so it is not implicated.
  assert.deepEqual(greasy.productIds, ["p-pomade"]);
  assert.ok(!signals.some((s) => s.productIds.includes("p-elnett")));
});

const cream: Product = { ...seedProducts()[0], id: "p-cream", brand: "", name: "Cream", category: "Skincare" };
const skin = (ago: number, redness: number, used = false): SkinLog => ({
  id: `s${ago}`, date: day(ago), redness, acne: 1, dryness: 1, productIds: used ? ["p-cream"] : [], notes: "", createdAt: 0,
});

test("compares skin before and after a product, and refuses without a baseline", () => {
  const products = [...seedProducts(), cream];
  const noBaseline = skinFindings(dataset({ products, skinLogs: [skin(3, 1, true), skin(2, 1, true), skin(1, 1, true)] }))[0];
  assert.equal(noBaseline.status, "insufficient");

  const logs = [skin(20, 4), skin(18, 3), skin(16, 4), skin(10, 1, true), skin(8, 2, true), skin(6, 1, true)];
  const f = skinFindings(dataset({ products, skinLogs: logs }))[0];
  assert.equal(f.status, "finding");
  assert.match(f.headline, /Rodnad lägre sedan Cream/);
  assert.equal(f.evidence!.kind, "correlation");
});

const missedHistory = () => Array.from({ length: 10 }, (_, i) => completion(i + 1, allBut("m7")));

test("finds the forgotten step, ignoring days before first use and newly added steps", () => {
  const routines = [{ ...morning, createdAt: SEEDED, steps: [...morning.steps, { id: "new", title: "New", detail: "", durationMin: 1 }] }];
  const data = dataset({ routines, completions: missedHistory() });
  const stats = routineStats(data)[0];
  assert.equal(stats.days, 10);
  assert.equal(stats.steps.find((s) => s.step.id === "new")!.days, 0);
  const steps = habitFindings(data).find((f) => f.id === "routine-steps")!;
  assert.match(steps.headline, /Forma/);
});

test("recommends one experiment at a time and does not repeat or override", () => {
  const skippedEvening = Array.from({ length: 10 }, (_, i) => completion(i + 1, morning.steps.map((s) => s.id)));
  const data = dataset({ completions: skippedEvening });
  const first = recommend(data, [], []);
  assert.equal(first?.type, "experiment");
  const draft = first!.type === "experiment" ? first!.draft : null!;
  assert.equal(draft.title, "Testa Kväll kl. 23:30");
  // The only routine edit is its time; steps are never reshuffled.
  assert.equal(draft.habit!.change.kind, "routine-time");
  assert.equal(recommend(data, [{ ...draft, id: "e", status: "active", startDate: TODAY }], []), null);
  const again = recommend(data, [], [draft.key]);
  assert.ok(again === null || again.type !== "experiment" || again.draft.key !== draft.key);
});

test("analysis and recommendations never modify the records", () => {
  const data = dataset({ completions: missedHistory(), hairLogs: longevityLogs() });
  const freeze = (o: unknown) => {
    if (o && typeof o === "object") { Object.values(o).forEach(freeze); Object.freeze(o); }
  };
  freeze(data);
  hairFindings(data); skinFindings(data); habitFindings(data); timeProposals(data);
  const rec = recommend(data, [], []);
  buildPlan(data, planWeek(TODAY), undefined, rec);
  if (rec?.type === "experiment" && rec.draft.habit) planWrites(data, rec.draft.habit.change);
});

const sprayExperiment = (): Experiment => {
  const base = seedHairRoutines()[0];
  return {
    id: "x", key: "k", kind: "hair", status: "active", title: "t", why: "", variable: "", constants: [], startDate: day(14),
    hair: { baseRoutineId: base.id, productId: "p-elnett", action: "remove", metric: "hold", trialsPerArm: 3, arms: { A: base.products, B: base.products.filter((p) => p.productId !== "p-elnett") } },
  };
};
const armTrial = (e: Experiment, arm: "A" | "B", hold: number, ago: number) =>
  trial("h-matte", ago, 3, 3, { hold, arm, experimentId: e.id, products: e.hair!.arms[arm] });

test("a hair experiment gives no result early, then excludes off-plan trials", () => {
  const e = sprayExperiment();
  const early = [armTrial(e, "A", 4, 1), armTrial(e, "B", 2, 2)];
  assert.equal(hairResult(e, early).winner, null);
  assert.equal(nextArm(e, [armTrial(e, "A", 4, 1)]), "B");

  const logs = [1, 2, 3].flatMap((i) => [armTrial(e, "A", 4, i), armTrial(e, "B", 2, i + 3)]);
  logs.push(trial("h-matte", 9, 3, 3, { hold: 5, arm: "B", experimentId: e.id })); // spray not left out
  const result = hairResult(e, logs);
  assert.equal(result.winner, "A");
  assert.equal(result.excluded.length, 1);
});

test("habit experiments wait for enough days", () => {
  const e: Experiment = {
    id: "h", key: "h", kind: "habit", status: "active", title: "", why: "", variable: "", constants: [], startDate: day(3),
    habit: { routineId: "r-morning", routineName: "Morning", change: { kind: "routine-time", routineId: "r-morning", time: "10:00" }, before: "", after: "", baseline: { done: 1, total: 10 } },
  };
  assert.equal(habitResult(e, dataset({ completions: missedHistory() })).verdict, null);
});

test("proposals describe a change without applying it", () => {
  const data = dataset();
  const [hairChange, dailyChange] = hairProposals(data, "h-matte", "p-elnett", "remove", "why");
  const [write] = planWrites(data, hairChange.change);
  assert.equal(write.after.id, "h-matte");
  assert.equal(data.hairRoutines[0].products.length, 3);
  assert.equal(dailyChange.change.kind, "remove-step");
  assert.deepEqual(planWrites(data, { kind: "remove-step", routineId: "gone", stepId: "m8" }), []);
});

test("an added product is placed where it belongs in the routine", () => {
  const data = dataset();
  const at = (id: string) => stepPosition(data, data.routines[0], data.products.find((p) => p.id === id)!);
  const ids = data.routines[0].steps.map((s) => s.id);
  assert.equal(at("p-mousse"), ids.indexOf("m5")); // before blow-drying
  assert.equal(at("p-powder"), ids.indexOf("m8")); // before hairspray
  assert.equal(stepPosition(data, data.routines[1], data.products.find((p) => p.id === "p-powder")!), null);
});

test("suggests a later time only when ticks are consistently late", () => {
  const completions = Array.from({ length: 8 }, (_, i) => {
    const c = completion(i + 1, morning.steps.map((s) => s.id));
    const [y, m, d] = c.date.split("-").map(Number);
    return { ...c, updatedAt: new Date(y, m - 1, d, 10, 46).getTime() }; // 16 min of steps, so started ~10:30
  });
  const [p] = timeProposals(dataset({ completions }));
  assert.equal(p.title, "Flytta Morgon till 10:30");
  assert.deepEqual(timeProposals(dataset({ completions: completions.slice(0, 4) })), []);
});

test("the weekly plan covers the coming week and only due items", () => {
  assert.equal(planWeek("2026-12-07"), "2026-12-07");
  assert.equal(planWeek("2026-12-09"), "2026-12-14");
  const groomingTasks = [{ ...seedGrooming()[0], history: [day(1)] }];
  const days = buildPlan(dataset({ groomingTasks }), TODAY, undefined, null);
  assert.equal(days.length, 7);
  assert.deepEqual(days.filter((d) => d.items.some((i) => i.id.startsWith("groom"))).map((d) => d.date), ["2026-12-08", "2026-12-10", "2026-12-12"]);
});
