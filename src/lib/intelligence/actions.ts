"use client";

// The only place Intelligence writes data. Every function here is called from an
// explicit tap by the user.

import { getOne, put, remove, uid } from "../db";
import { planWrites, type Change, type Write } from "./changes";
import type { Dataset } from "./core";
import type { Draft, Experiment } from "./experiments";

export interface ChangeRecord {
  id: string;
  at: number;
  title: string;
  writes: Write[];
}

/** Applies an approved change and records how to undo it. */
export async function applyChange(data: Dataset, change: Change, title: string): Promise<string | null> {
  const writes = planWrites(data, change);
  if (!writes.length) return null;
  const id = uid();
  await put<ChangeRecord>("changes", { id, at: Date.now(), title, writes });
  for (const w of writes) await put(w.store, w.after);
  return id;
}

/** Restores the earlier version, unless the routine has been edited since. */
export async function undoChange(id: string): Promise<boolean> {
  const record = await getOne<ChangeRecord>("changes", id);
  if (!record) return false;
  for (const w of record.writes) {
    const current = await getOne(w.store, w.before.id);
    if (JSON.stringify(current) !== JSON.stringify(w.after)) return false;
  }
  for (const w of record.writes) await put(w.store, w.before);
  await remove("changes", id);
  return true;
}

export async function startExperiment(data: Dataset, draft: Draft): Promise<boolean> {
  let changeId: string | undefined;
  if (draft.habit) {
    const applied = await applyChange(data, draft.habit.change, draft.title);
    if (!applied) return false;
    changeId = applied;
  }
  await put<Experiment>("experiments", { ...draft, id: uid(), status: "active", startDate: data.today, changeId });
  return true;
}

export async function endExperiment(experiment: Experiment, today: string, status: "completed" | "stopped", outcome: string) {
  await put<Experiment>("experiments", { ...experiment, status, endDate: today, outcome });
}

type Dismissed = { id: "dismissed"; keys: string[] };

export async function dismiss(current: string[], key: string) {
  await put<Dismissed>("kv", { id: "dismissed", keys: [...new Set([...current, key])] });
}

export async function restoreDismissed() {
  await put<Dismissed>("kv", { id: "dismissed", keys: [] });
}
