import { addDays, decimal, diffDays, fmt, startOfWeek, weekdayIndex } from "../dates";
import { dayProgress, groomingLabel, groomingStatus, intervalLabel, isDue } from "../logic";
import type { Completion, Photo } from "../types";
import { fix, mean, plural, type Dataset } from "./core";
import { armKey, hairResult, nextArm, type Experiment, type Recommendation } from "./experiments";
import { firstActivity, forgottenSteps, routineStats, weakRoutine } from "./habits";

export interface ReviewRow {
  label: string;
  current: string;
  previous: string;
  /** Short description of the change, only when both weeks have data. */
  change?: string;
}

const within = <T extends { date: string }>(rows: T[], start: string) => rows.filter((r) => r.date >= start && r.date <= addDays(start, 6));

function delta(a: number | null, b: number | null, digits = 1, unit = ""): string | undefined {
  if (a === null || b === null) return undefined;
  const d = Number((a - b).toFixed(digits));
  return d === 0 ? "samma" : `${d > 0 ? "+" : ""}${decimal(d, digits)}${unit}`;
}

function routinePct(data: Dataset, comps: Map<string, Completion>, weekStart: string): number | null {
  const first = firstActivity(data);
  let done = 0;
  let total = 0;
  for (let i = 0; i < 7; i++) {
    const d = addDays(weekStart, i);
    // Today is still in progress; days before the first tick are not counted.
    if (!first || d < first || d >= data.today) continue;
    const p = dayProgress(data.routines, comps, d, data.dayStartHour, data.today);
    done += p.done;
    total += p.total;
  }
  return total ? (done / total) * 100 : null;
}

export interface PhotoPair {
  earlier: Photo;
  later: Photo;
  days: number;
}

export function weekReview(data: Dataset, weekStart: string) {
  const prev = addDays(weekStart, -7);
  const end = addDays(weekStart, 6);
  const comps = new Map(data.completions.map((c) => [c.id, c]));
  const rows: ReviewRow[] = [];
  const show = (v: number | null, f: (n: number) => string = fix) => (v === null ? "–" : f(v));
  const avg = (xs: number[]) => (xs.length ? mean(xs) : null);

  const rc = routinePct(data, comps, weekStart);
  const rp = routinePct(data, comps, prev);
  const whole = (n: number) => `${Math.round(n)} %`;
  rows.push({ label: "Avbockade rutinsteg", current: show(rc, whole), previous: show(rp, whole), change: delta(rc, rp, 0, " p.e.") });

  const hair = within(data.hairLogs, weekStart);
  const hairPrev = within(data.hairLogs, prev);
  rows.push({ label: "Hårtest", current: String(hair.length), previous: String(hairPrev.length) });
  const rating = avg(hair.filter((l) => l.rating).map((l) => l.rating));
  const ratingPrev = avg(hairPrev.filter((l) => l.rating).map((l) => l.rating));
  rows.push({ label: "Snittbetyg för håret", current: show(rating), previous: show(ratingPrev), change: delta(rating, ratingPrev) });
  const vol = avg(hair.flatMap((l) => (l.checkpoints.h8 ? [l.checkpoints.h8.volume] : [])));
  const volPrev = avg(hairPrev.flatMap((l) => (l.checkpoints.h8 ? [l.checkpoints.h8.volume] : [])));
  rows.push({ label: "Volym efter 8 h", current: show(vol), previous: show(volPrev), change: delta(vol, volPrev) });

  const skin = within(data.skinLogs, weekStart);
  const skinPrev = within(data.skinLogs, prev);
  for (const [key, label] of [
    ["redness", "Rodnad"],
    ["acne", "Akne"],
    ["dryness", "Torrhet"],
  ] as const) {
    const a = avg(skin.map((l) => l[key]));
    const b = avg(skinPrev.map((l) => l[key]));
    rows.push({ label, current: show(a), previous: show(b), change: delta(a, b) });
  }

  const groomed = (start: string) => data.groomingTasks.reduce((n, t) => n + t.history.filter((d) => d >= start && d <= addDays(start, 6)).length, 0);
  rows.push({ label: "Loggad skötsel", current: String(groomed(weekStart)), previous: String(groomed(prev)) });

  const milestones = data.goals.flatMap((g) => g.milestones.filter((m) => m.done && m.doneOn && m.doneOn >= weekStart && m.doneOn <= end).map((m) => ({ goal: g.title, text: m.text })));
  const photos = within(data.photos.filter((p) => p.kind === "progress"), weekStart);
  const overdue = data.groomingTasks.map((t) => ({ t, s: groomingStatus(t, data.today) })).filter((x) => isDue(x.s)).map((x) => `${x.t.name}: ${groomingLabel(x.s).toLowerCase()}`);

  // Pairs to look at side by side. FORM does not judge images.
  const pairs: PhotoPair[] = [];
  const progress = data.photos.filter((p) => p.kind === "progress" && p.date <= end).sort((a, b) => a.date.localeCompare(b.date));
  for (const area of new Set(progress.map((p) => p.area))) {
    const list = progress.filter((p) => p.area === area);
    const later = list[list.length - 1];
    const earlier = [...list].reverse().find((p) => diffDays(later.date, p.date) >= 21);
    if (earlier && later.date >= prev) pairs.push({ earlier, later, days: diffDays(later.date, earlier.date) });
  }

  const empty = rc === null && !hair.length && !skin.length && !groomed(weekStart) && !milestones.length && !photos.length;
  return { weekStart, end, rows, milestones, photoCount: photos.length, overdue, pairs, empty };
}

// ---------------------------------------------------------------------------
// Plan for the coming week. A suggestion until approved; it never edits routines.
// ---------------------------------------------------------------------------

export interface PlanItem {
  id: string;
  text: string;
  reason: string;
  done?: boolean;
}
export interface Plan {
  id: string; // week start
  approvedAt: number;
  days: { date: string; items: PlanItem[] }[];
}

/** The week that is still ahead: this one on a Monday, otherwise the next. */
export const planWeek = (today: string) => (weekdayIndex(today) === 0 ? today : addDays(startOfWeek(today), 7));

export function buildPlan(data: Dataset, weekStart: string, active: Experiment | undefined, recommendation: Recommendation | null): Plan["days"] {
  const days: Plan["days"] = Array.from({ length: 7 }, (_, i) => ({ date: addDays(weekStart, i), items: [] }));
  const add = (day: number, key: string, text: string, reason: string) => days[day].items.push({ id: `${key}:${days[day].date}`, text, reason });

  for (const t of data.groomingTasks) {
    const s = groomingStatus(t, data.today);
    if (!s.next) {
      add(0, `groom:${t.id}`, `${t.name}: logga nästa gång`, "Ingen historik än, så FORM vet inte när det är dags");
      continue;
    }
    let due = s.next < weekStart ? weekStart : s.next;
    while (due <= addDays(weekStart, 6)) {
      add(diffDays(due, weekStart), `groom:${t.id}`, t.name, `${intervalLabel(t.intervalDays)}, senast ${fmt(s.last!)}`);
      due = addDays(due, Math.max(1, t.intervalDays));
    }
  }

  if (active?.hair) {
    const result = hairResult(active, data.hairLogs);
    const need = { A: Math.max(0, active.hair.trialsPerArm - result.A.length), B: Math.max(0, active.hair.trialsPerArm - result.B.length) };
    let arm = nextArm(active, data.hairLogs);
    for (const day of [0, 2, 4, 5]) {
      if (!need.A && !need.B) break;
      if (!need[arm]) arm = arm === "A" ? "B" : "A";
      const count = armKey(active.hair.arms[arm]).split("+").length;
      add(day, "experiment", `Experiment: styla med version ${arm}, betygsätt efter 0, 4 och 8 h`, `${active.title} (${plural(count, "produkt", "produkter")} i ${arm})`);
      need[arm]--;
      arm = arm === "A" ? "B" : "A";
    }
  } else if (active?.habit) {
    add(0, "experiment", `Experiment: ${active.habit.after}`, "Bocka bara av steg när du faktiskt gör dem");
  } else if (recommendation?.type === "baseline") {
    const name = data.hairRoutines.find((r) => r.id === recommendation.routineId)?.name;
    for (const day of [0, 2, 4]) add(day, "baseline", `Hårtest: ${name}`, "Bygger det utgångsläge som krävs innan en ändring testas");
  }

  const tracksSkin = data.skinLogs.length > 0 || data.products.some((p) => p.category === "Skincare") || data.goals.some((g) => g.area === "Skin" && g.status === "active");
  if (tracksSkin) for (const day of [1, 3, 6]) add(day, "skin", "Hudanteckning", "Tre anteckningar i veckan gör förändringar jämförbara");

  const lastPhoto = data.photos.filter((p) => p.kind === "progress").map((p) => p.date).sort().pop();
  if (!lastPhoto || diffDays(weekStart, lastPhoto) >= 8) {
    add(6, "photo", "Framstegsfoto, samma ljus och vinkel", lastPhoto ? `Det senaste togs ${fmt(lastPhoto)}` : "Inget foto än, så det finns inget att jämföra med");
  }

  // One focus: a whole routine if one is slipping, otherwise the most missed step.
  const stats = routineStats(data);
  const weak = weakRoutine(stats);
  const step = weak ? undefined : forgottenSteps(stats)[0];
  const focus = weak
    ? { routine: weak.routine, text: `Fokus: ${weak.routine.name}`, reason: `${Math.round((weak.stepsDone / weak.stepsTotal) * 100)} % av stegen avbockade på sistone` }
    : step
      ? { routine: step.routine, text: `Fokus: ${step.step.title} (${step.routine.name})`, reason: `Avbockat ${step.done} av ${step.days} dagar på sistone` }
      : null;
  if (focus && active?.habit?.routineId !== focus.routine.id) {
    days.forEach((d, i) => {
      if (focus.routine.days.includes(weekdayIndex(d.date))) add(i, "focus", focus.text, focus.reason);
    });
  }

  const goals = data.goals.filter((g) => g.status === "active" && g.milestones.some((m) => !m.done)).slice(0, 2);
  for (const g of goals) add(0, `goal:${g.id}`, `Delmål: ${g.milestones.find((m) => !m.done)!.text}`, g.title);

  return days;
}
