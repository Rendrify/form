// The shared scheduling and completion system behind all three routines.
// Pure functions: given the day's records, work out what each task looks like.

import { weekday } from "./dates";
import { tanState, type TanState } from "./selftan";
import {
  CATEGORIES,
  type Category,
  type ID,
  type Product,
  type RoutineKey,
  type SelfTanConfig,
  type TanLog,
  type Task,
  type TaskEvent,
} from "./types";

// ---------------------------------------------------------------------------
// How a completion carries over between routines
// ---------------------------------------------------------------------------

export type ShareRule =
  /** Once per day, in whichever routine: Self Tan, shaving, medication. */
  | { mode: "day" }
  /** Counts as done for a few hours, e.g. brushing teeth. */
  | { mode: "recent"; hours: number }
  /** Can be repeated; earlier times are only shown, e.g. brow gel after a shower. */
  | { mode: "info" };

export const SHARE_RULES: Record<string, ShareRule> = {
  selftan: { mode: "day" },
  shave: { mode: "day" },
  teeth: { mode: "recent", hours: 3 },
  deodorant: { mode: "recent", hours: 6 },
  brows: { mode: "info" },
  moisturizer: { mode: "info" },
  hairstyle: { mode: "info" },
};

export function shareRule(key: string): ShareRule {
  if (key.startsWith("med:")) return { mode: "day" };
  return SHARE_RULES[key] ?? { mode: "info" };
}

/** The share key a task actually uses. Medication and Self Tan are always shared. */
export function shareKey(task: Task): string | undefined {
  if (task.special === "selftan") return "selftan";
  if (task.special === "medication" && task.productId) return `med:${task.productId}`;
  return task.share;
}

// ---------------------------------------------------------------------------
// The day
// ---------------------------------------------------------------------------

export interface Day {
  date: string;
  now: number;
  tasks: Task[];
  products: Product[];
  /** Events of any date; only `date` is looked at. */
  events: TaskEvent[];
  selftan: SelfTanConfig;
  tanLogs: TanLog[];
  /** Active Fixa mig hair preset. */
  preset: string;
  /** Current round of each routine today. Fixa mig can be done more than once. */
  runs: Partial<Record<RoutineKey, number>>;
}

export type Status = "open" | "done" | "skipped" | "notNeeded";

export interface TaskView {
  task: Task;
  title: string;
  instructions: string;
  warnings: string;
  quantity: string;
  product?: Product;
  withProducts: Product[];
  optional: boolean;
  /** Counts towards the routine's completion. */
  required: boolean;
  /** Why it cannot be done as written, e.g. the product is not owned. */
  unavailable?: string;
  status: Status;
  /** This routine's own event, which undo removes. */
  event?: TaskEvent;
  /** Done in another routine or round, which is why it shows as done here. */
  via?: TaskEvent;
  /** Done earlier today elsewhere but fine to repeat. */
  earlier?: TaskEvent;
  /** A short line about today, e.g. "Blandas med Self Tan i dag". */
  note?: string;
  tan?: TanState;
}

export const treatmentActive = (products: Product[]) =>
  products.some((p) => p.medication && p.inTreatment && p.ownership === "owned");

export function scheduledOn(task: Task, date: string): boolean {
  const s = task.schedule;
  return s.kind === "days" ? s.days.includes(weekday(date)) : true;
}

const latest = (xs: TaskEvent[]) => xs.reduce<TaskEvent | undefined>((a, e) => (!a || e.at > a.at ? e : a), undefined);

export function viewTask(task: Task, routine: RoutineKey, day: Day): TaskView | null {
  if (!task.enabled || task.routine !== routine) return null;
  const run = day.runs[routine] ?? 1;

  // Fixa mig hair steps belong to presets.
  let optional = task.optional || task.schedule.kind === "asNeeded";
  let quantity = task.quantity;
  if (routine === "fixa" && task.category === "har") {
    if (task.presets && !task.presets.includes(day.preset)) return null;
    if (task.presetOptional?.includes(day.preset)) optional = true;
    quantity = task.presetQuantity?.[day.preset] ?? quantity;
  }

  const byId = (id?: ID | null) => (id ? day.products.find((p) => p.id === id) : undefined);
  let title = task.title;
  let instructions = task.instructions;
  let warnings = task.warnings;
  let productId: string | null | undefined = task.productId;
  if (task.onTreatment && treatmentActive(day.products)) {
    title = task.onTreatment.title;
    instructions = task.onTreatment.instructions;
    warnings = task.onTreatment.warnings ?? warnings;
    if (task.onTreatment.productId !== undefined) productId = task.onTreatment.productId;
  }
  const product = byId(productId);

  // Medication shows only while the treatment is confirmed.
  if (task.special === "medication" && !(product && product.medication && product.inTreatment && product.ownership === "owned")) return null;

  let tan: TanState | undefined;
  if (task.special === "selftan") {
    tan = tanState(day.selftan, day.tanLogs, day.date);
    if (tan.kind === "off" || tan.kind === "paused" || tan.kind === "rest") return null;
    // In the routine that is not the preferred one it is offered, not asked for.
    if (routine !== day.selftan.preferred) optional = true;
  } else if (!scheduledOn(task, day.date)) {
    return null;
  }

  let unavailable: string | undefined;
  if (productId && !product) unavailable = "Produkten finns inte längre i listan.";
  else if (product && product.ownership !== "owned")
    unavailable = product.ownership === "confirm" ? `Bekräfta att du har ${product.name}.` : `Du har inte ${product.name}.`;

  const today = day.events.filter((e) => e.date === day.date);
  const own = latest(today.filter((e) => e.taskId === task.id && e.routine === routine && e.run === run));

  const key = shareKey(task);
  let via: TaskEvent | undefined;
  let earlier: TaskEvent | undefined;
  if (key) {
    const rule = shareRule(key);
    const others = today.filter((e) => e.share === key && e.status === "done" && e !== own && !(e.taskId === task.id && e.routine === routine && e.run === run));
    const last = latest(others);
    if (last) {
      if (rule.mode === "day") via = last;
      else if (rule.mode === "recent" && day.now - last.at < rule.hours * 3_600_000) via = last;
      else earlier = last;
    }
  }
  // Self Tan has its own log too, which also counts.
  if (task.special === "selftan" && tan?.kind === "done" && !own && !via) {
    via = { id: tan.log.id, date: tan.log.date, at: tan.log.at, taskId: "", routine: "morgon", run: 1, status: "done", title: "Self Tan", productIds: [] };
  }

  const status: Status = own ? own.status : via ? "done" : "open";
  return {
    task,
    title,
    instructions,
    warnings,
    quantity,
    product,
    withProducts: (task.withProductIds ?? []).map((id) => byId(id)).filter((p): p is Product => !!p),
    optional,
    required: !optional && !unavailable,
    unavailable,
    status,
    event: own,
    via: own ? undefined : via,
    earlier,
    tan,
  };
}

export type RoutineView = Record<Category, TaskView[]>;

export function viewRoutine(routine: RoutineKey, day: Day): RoutineView {
  const out = { hud: [], har: [], annat: [] } as RoutineView;
  const tasks = day.tasks.filter((t) => t.routine === routine).sort((a, b) => a.order - b.order);
  for (const t of tasks) {
    const v = viewTask(t, routine, day);
    if (v) out[t.category].push(v);
  }
  // On a Self Tan day the drops are mixed into the moisturiser, so it is not applied twice.
  const tan = out.hud.find((v) => v.task.special === "selftan");
  if (tan && !tan.via) {
    for (const v of out.hud) {
      if (v.task.share !== "moisturizer" || v.event) continue;
      v.required = false;
      v.note = "Blandas med Self Tan i dag";
      if (tan.status === "done") v.status = "done";
    }
  }
  return out;
}

export function allViews(view: RoutineView): TaskView[] {
  return CATEGORIES.flatMap((c) => view[c]);
}

export interface Progress {
  done: number;
  total: number;
  /** null when nothing is required today. */
  ratio: number | null;
}

/** Skipped, not needed and unavailable tasks never count against you. */
export function progressOf(views: TaskView[]): Progress {
  const counted = views.filter((v) => v.required && v.status !== "skipped" && v.status !== "notNeeded");
  const done = counted.filter((v) => v.status === "done").length;
  return { done, total: counted.length, ratio: counted.length ? done / counted.length : null };
}

/** The steps guided mode walks through: everything not yet dealt with, in order. */
export function guidedSteps(view: RoutineView): TaskView[] {
  return allViews(view).filter((v) => !v.unavailable && !v.note);
}
