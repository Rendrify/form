import { WEEKDAYS, addDays, logicalToday, pad, timeToMinutes, weekdayIndex } from "../dates";
import { completionId } from "../logic";
import type { Routine, RoutineStep } from "../types";
import { plural, type Dataset, type Finding } from "./core";

export const MIN_DAYS = 7;
const WINDOW = 28;
/** Below this share of scheduled days, something counts as regularly missed. */
const FORGOTTEN = 0.6;

export interface StepRate {
  step: RoutineStep;
  done: number;
  days: number;
}
export interface RoutineStats {
  routine: Routine;
  days: number;
  stepsDone: number;
  stepsTotal: number;
  skippedDays: number;
  steps: StepRate[];
  weekdays: { weekday: number; done: number; total: number; days: number }[];
}

/** First day with any ticked step. Nothing before this is held against the user. */
export function firstActivity(data: Dataset): string | null {
  const dates = data.completions.filter((c) => c.done.length).map((c) => c.date);
  return dates.length ? dates.sort()[0] : null;
}

/** Adherence over the last four weeks, ending yesterday (today is still in progress). */
export function routineStats(data: Dataset, from?: string, to = addDays(data.today, -1)): RoutineStats[] {
  const first = firstActivity(data);
  if (!first) return [];
  const byId = new Map(data.completions.map((c) => [c.id, c]));
  const windowStart = from ?? addDays(to, -(WINDOW - 1));

  return data.routines
    .filter((r) => r.enabled && r.steps.length)
    .map((routine) => {
      const created = logicalToday(data.dayStartHour, new Date(routine.createdAt));
      const own = data.completions.filter((c) => c.routineId === routine.id);
      // The first day each step is known to have existed. A step missing from every
      // record of a used routine is newly added, so it is not judged yet.
      const stepSince = new Map<string, string>();
      for (const s of routine.steps) {
        const seen = own.filter((c) => c.stepIds?.includes(s.id) || c.done.includes(s.id)).map((c) => c.date);
        if (seen.length) stepSince.set(s.id, seen.sort()[0]);
        else if (!own.length) stepSince.set(s.id, created);
      }

      const stats: RoutineStats = {
        routine,
        days: 0,
        stepsDone: 0,
        stepsTotal: 0,
        skippedDays: 0,
        steps: routine.steps.map((step) => ({ step, done: 0, days: 0 })),
        weekdays: WEEKDAYS.map((_, weekday) => ({ weekday, done: 0, total: 0, days: 0 })),
      };
      const start = [windowStart, first, created].sort()[2];
      for (let d = start; d <= to; d = addDays(d, 1)) {
        const wd = weekdayIndex(d);
        if (!routine.days.includes(wd)) continue;
        const done = byId.get(completionId(d, routine.id))?.done ?? [];
        let dayDone = 0;
        let dayTotal = 0;
        for (const rate of stats.steps) {
          const since = stepSince.get(rate.step.id);
          if (!since || (own.length > 0 && d < since && !done.includes(rate.step.id))) continue;
          rate.days++;
          dayTotal++;
          if (done.includes(rate.step.id)) {
            rate.done++;
            dayDone++;
          }
        }
        if (!dayTotal) continue;
        stats.days++;
        stats.stepsDone += dayDone;
        stats.stepsTotal += dayTotal;
        if (!dayDone) stats.skippedDays++;
        const w = stats.weekdays[wd];
        w.done += dayDone;
        w.total += dayTotal;
        w.days++;
      }
      return stats;
    });
}

/** The routine missed most, if one falls below the threshold with enough history. */
export function weakRoutine(stats: RoutineStats[]): RoutineStats | undefined {
  return stats
    .filter((s) => s.days >= MIN_DAYS && s.stepsDone / s.stepsTotal < FORGOTTEN)
    .sort((a, b) => a.stepsDone / a.stepsTotal - b.stepsDone / b.stepsTotal)[0];
}

export function forgottenSteps(stats: RoutineStats[]) {
  return stats
    .flatMap((s) => s.steps.map((rate) => ({ routine: s.routine, ...rate })))
    .filter((r) => r.days >= MIN_DAYS && r.done / r.days < FORGOTTEN)
    .sort((a, b) => a.done / a.days - b.done / b.days);
}

const pct = (a: number, b: number) => `${Math.round((a / b) * 100)} %`;

export interface TimeShift {
  routine: Routine;
  suggested: string;
  days: number;
  minutes: number;
}

/** Routines that are consistently ticked off well away from their scheduled time. */
export function timeShifts(data: Dataset): TimeShift[] {
  const out: TimeShift[] = [];
  const dayStart = data.dayStartHour * 60;
  const position = (minutes: number) => (minutes - dayStart + 1440) % 1440;
  for (const routine of data.routines.filter((r) => r.enabled && r.steps.length)) {
    const duration = routine.steps.reduce((n, s) => n + s.durationMin, 0);
    const offsets = data.completions
      .filter((c) => c.routineId === routine.id && c.done.length && c.date >= addDays(data.today, -WINDOW))
      // Ignore days filled in afterwards.
      .filter((c) => logicalToday(data.dayStartHour, new Date(c.updatedAt)) === c.date)
      .map((c) => {
        const t = new Date(c.updatedAt);
        return position(t.getHours() * 60 + t.getMinutes()) - duration - position(timeToMinutes(routine.time));
      })
      .sort((a, b) => a - b);
    if (offsets.length < MIN_DAYS) continue;
    const median = offsets[Math.floor(offsets.length / 2)];
    const consistent = offsets.filter((o) => Math.abs(o - median) <= 45).length / offsets.length >= 0.7;
    if (Math.abs(median) < 45 || !consistent) continue;
    const total = (((timeToMinutes(routine.time) + Math.round(median / 15) * 15) % 1440) + 1440) % 1440;
    out.push({ routine, suggested: `${pad(Math.floor(total / 60))}:${pad(total % 60)}`, days: offsets.length, minutes: median });
  }
  return out;
}

export function habitFindings(data: Dataset): Finding[] {
  const question = "Vilka rutiner glömmer du?";
  const stats = routineStats(data);
  const ready = stats.filter((s) => s.days >= MIN_DAYS);
  if (!ready.length) {
    const most = Math.max(0, ...stats.map((s) => s.days));
    return [
      {
        id: "routine-adherence",
        area: "routine",
        question,
        status: "insufficient",
        headline: "För lite historik än",
        detail: `Kräver ${MIN_DAYS} schemalagda dagar efter att du först bockat av ett steg. Du har ${most}.`,
        caveats: [],
      },
    ];
  }

  const caveats = ["Ett steg räknas som missat om det inte bockats av, även om du gjorde det."];
  const rows = ready.map((s) => ({
    label: s.routine.name,
    value: pct(s.stepsDone, s.stepsTotal),
    note: s.skippedDays ? `helt överhoppad ${s.skippedDays} av ${plural(s.days, "dag", "dagar")}` : plural(s.days, "dag", "dagar"),
  }));
  const weak = ready.filter((s) => s.stepsDone / s.stepsTotal < FORGOTTEN).sort((a, b) => a.stepsDone / a.stepsTotal - b.stepsDone / b.stepsTotal);
  const findings: Finding[] = [
    {
      id: "routine-adherence",
      area: "routine",
      question,
      status: weak.length ? "finding" : "no-difference",
      headline: weak.length ? `${weak.map((s) => s.routine.name).join(" och ")} blir ofta inte ${weak.length === 1 ? "klar" : "klara"}` : "Ingen rutin missas regelbundet",
      evidence: { kind: "record", basis: "Din checklista de senaste fyra veckorna" },
      rows,
      caveats,
    },
  ];

  const steps = forgottenSteps(ready).slice(0, 5);
  if (steps.length) {
    findings.push({
      id: "routine-steps",
      area: "routine",
      question: "Vilka steg missar du oftast?",
      status: "finding",
      headline: `”${steps[0].step.title}” bockas av mest sällan`,
      evidence: { kind: "record", basis: "Andel schemalagda dagar då varje steg bockats av" },
      rows: steps.map((r) => ({ label: r.step.title, value: pct(r.done, r.days), note: `${r.routine.name}, ${r.done} av ${r.days} dagar` })),
      caveats,
    });
  }

  for (const s of ready) {
    const overall = s.stepsDone / s.stepsTotal;
    const worst = s.weekdays
      .filter((w) => w.days >= 3 && overall - w.done / w.total >= 0.3)
      .sort((a, b) => a.done / a.total - b.done / b.total)[0];
    if (!worst) continue;
    findings.push({
      id: `routine-weekday-${s.routine.id}`,
      area: "routine",
      question: "Finns det en dag du ofta missar?",
      status: "finding",
      headline: `${s.routine.name} halkar efter på ${["måndagar", "tisdagar", "onsdagar", "torsdagar", "fredagar", "lördagar", "söndagar"][worst.weekday]}`,
      detail: `${pct(worst.done, worst.total)} de dagarna, mot ${pct(s.stepsDone, s.stepsTotal)} totalt.`,
      evidence: { kind: "record", strength: "early", basis: plural(worst.days, "sådan dag", "sådana dagar") },
      caveats: ["Några veckor är ett litet underlag för ett veckodagsmönster."],
    });
  }
  return findings;
}
