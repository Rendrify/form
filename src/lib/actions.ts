// Writes that change the day: completing, skipping and undoing tasks.

import { getAll, put, remove, uid } from "./db";
import { shareKey, type Day, type TaskView } from "./schedule";
import type { EventStatus, RoutineKey, TanLog, TaskEvent } from "./types";

export async function setStatus(view: TaskView, routine: RoutineKey, day: Day, status: EventStatus, at = Date.now()): Promise<void> {
  const run = day.runs[routine] ?? 1;
  const task = view.task;

  if (task.special === "selftan" && status === "done") {
    // One application a day, whichever routine asks. Read from storage, not the
    // screen, so two quick taps cannot both get through.
    const logs = await getAll<TanLog>("tanLogs");
    if (!logs.some((l) => l.date === day.date)) {
      await put<TanLog>("tanLogs", { id: uid(), date: day.date, at, drops: day.selftan.drops, phase: day.selftan.phase, notes: "" });
    }
  }
  if (task.special === "medication" && status === "done") {
    const key = shareKey(task);
    const events = await getAll<TaskEvent>("events");
    if (events.some((e) => e.date === day.date && e.share === key && e.status === "done")) return;
  }

  if (view.event) await remove("events", view.event.id);
  await put<TaskEvent>("events", {
    id: uid(),
    date: day.date,
    at,
    taskId: task.id,
    routine,
    run,
    share: shareKey(task),
    status,
    title: view.title,
    productIds: status === "done" ? [view.product?.id, ...view.withProducts.map((p) => p.id)].filter((x): x is string => !!x) : [],
  });
}

/** Removes whatever made the task done or skipped, here or in the routine where it happened. */
export async function undo(view: TaskView, day: Day): Promise<void> {
  const ev = view.event ?? view.via;
  if (ev && ev.taskId) await remove("events", ev.id);
  if (view.task.special === "selftan" && (ev?.status === "done" || view.tan?.kind === "done")) {
    const logs = await getAll<TanLog>("tanLogs");
    for (const l of logs.filter((x) => x.date === day.date)) await remove("tanLogs", l.id);
    // The same application may have been recorded from another routine as well.
    const events = await getAll<TaskEvent>("events");
    for (const e of events.filter((x) => x.date === day.date && x.share === "selftan")) await remove("events", e.id);
  }
}

export async function startNewFixaRound(day: Day): Promise<void> {
  await put("kv", { id: "fixa", date: day.date, run: (day.runs.fixa ?? 1) + 1, preset: day.preset });
}

export async function setFixaPreset(day: Day, preset: string): Promise<void> {
  await put("kv", { id: "fixa", date: day.date, run: day.runs.fixa ?? 1, preset });
}
