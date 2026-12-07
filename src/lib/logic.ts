import { addDays, diffDays, logicalToday, timeToMinutes, weekdayIndex } from "./dates";
import type { Completion, GroomingTask, Routine } from "./types";

export const completionId = (date: string, routineId: string) => `${date}|${routineId}`;

/** Routines scheduled for a date, ordered as they occur in the logical day. */
export function routinesOn(routines: Routine[], date: string, dayStartHour: number): Routine[] {
  const wd = weekdayIndex(date);
  const key = (r: Routine) => (timeToMinutes(r.time) - dayStartHour * 60 + 1440) % 1440;
  return routines
    .filter((r) => r.enabled && r.days.includes(wd) && r.steps.length > 0)
    .sort((a, b) => key(a) - key(b));
}

/** The routine with one step's own photo set, or removed when `image` is undefined. */
export function withStepImage(r: Routine, stepId: string, image: string | undefined): Routine {
  return { ...r, steps: r.steps.map((s) => (s.id === stepId ? { ...s, image } : s)) };
}

export function routineDone(r: Routine, c: Completion | undefined): number {
  if (!c) return 0;
  return r.steps.filter((s) => c.done.includes(s.id)).length;
}

/**
 * Today is measured against the routines as they are now. Past days that have a
 * record are measured against the steps as they were then, even if the routine
 * has since been edited, switched off or deleted.
 */
export function dayProgress(
  routines: Routine[],
  comps: Map<string, Completion>,
  date: string,
  dayStartHour: number,
  today = logicalToday(dayStartHour),
): { done: number; total: number } {
  let done = 0;
  let total = 0;
  const recorded = new Set<string>();
  if (date < today) {
    for (const c of comps.values()) {
      if (c.date !== date || !c.stepIds || !c.done.length) continue;
      recorded.add(c.routineId);
      total += c.stepIds.length;
      done += c.stepIds.filter((id) => c.done.includes(id)).length;
    }
  }
  for (const r of routinesOn(routines, date, dayStartHour)) {
    if (recorded.has(r.id)) continue;
    total += r.steps.length;
    done += routineDone(r, comps.get(completionId(date, r.id)));
  }
  return { done, total };
}

/** Consecutive fully completed days. An unfinished today does not break it. */
export function currentStreak(
  routines: Routine[],
  comps: Map<string, Completion>,
  today: string,
  dayStartHour: number,
): number {
  let n = 0;
  for (let i = 0; i < 400; i++) {
    const d = addDays(today, -i);
    const p = dayProgress(routines, comps, d, dayStartHour, today);
    if (p.total === 0) continue;
    if (p.done === p.total) n++;
    else if (i === 0) continue;
    else break;
  }
  return n;
}

export interface GroomingStatus {
  last: string | null;
  next: string | null;
  /** Negative when overdue. Null when never done. */
  daysLeft: number | null;
  /** 0..1 share of the interval that has elapsed. */
  elapsed: number;
}

export function groomingStatus(task: GroomingTask, today: string): GroomingStatus {
  const last = task.history.length ? task.history[task.history.length - 1] : null;
  if (!last) return { last: null, next: null, daysLeft: null, elapsed: 0 };
  const next = addDays(last, task.intervalDays);
  const daysLeft = diffDays(next, today);
  const elapsed = Math.max(0, Math.min(1, diffDays(today, last) / task.intervalDays));
  return { last, next, daysLeft, elapsed };
}

export function groomingLabel(s: GroomingStatus): string {
  if (s.daysLeft === null) return "Inte loggad än";
  if (s.daysLeft === 0) return "Dags i dag";
  if (s.daysLeft < 0) return `${-s.daysLeft} ${-s.daysLeft === 1 ? "dag" : "dagar"} försenad`;
  if (s.daysLeft === 1) return "Dags i morgon";
  return `Dags om ${s.daysLeft} dagar`;
}

export function isDue(s: GroomingStatus): boolean {
  return s.daysLeft !== null && s.daysLeft <= 0;
}

/** 3:e, 21:a, 22:a, but 11:e and 12:e. */
const ordinal = (n: number) => `${n}:${[1, 2].includes(n % 10) && ![11, 12].includes(n % 100) ? "a" : "e"}`;

export function intervalLabel(days: number): string {
  if (days === 1) return "Varje dag";
  if (days === 2) return "Varannan dag";
  if (days === 7) return "Varje vecka";
  if (days === 14) return "Varannan vecka";
  if (days % 7 === 0) return `Var ${ordinal(days / 7)} vecka`;
  return `Var ${ordinal(days)} dag`;
}
