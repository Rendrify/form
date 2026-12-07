"use client";

import { useMemo } from "react";
import { useCollection, useSettings, useToday } from "../hooks";
import type { Completion, Goal, GroomingTask, HairLog, HairRoutine, Photo, Product, Routine, SkinLog } from "../types";
import type { ChangeRecord } from "./actions";
import type { Dataset } from "./core";
import type { Experiment } from "./experiments";
import type { Plan } from "./review";

/** Everything Intelligence reads, or null while loading. */
export function useIntelligence() {
  const today = useToday();
  const { dayStartHour } = useSettings();
  const products = useCollection<Product>("products");
  const routines = useCollection<Routine>("routines");
  const completions = useCollection<Completion>("completions");
  const hairRoutines = useCollection<HairRoutine>("hairRoutines");
  const hairLogs = useCollection<HairLog>("hairLogs");
  const skinLogs = useCollection<SkinLog>("skinLogs");
  const groomingTasks = useCollection<GroomingTask>("groomingTasks");
  const goals = useCollection<Goal>("goals");
  const photos = useCollection<Photo>("photos");
  const experiments = useCollection<Experiment>("experiments");
  const plans = useCollection<Plan>("plans");
  const changes = useCollection<ChangeRecord>("changes");
  const kv = useCollection<{ id: string; keys?: string[] }>("kv");

  return useMemo(() => {
    if (!products || !routines || !completions || !hairRoutines || !hairLogs || !skinLogs || !groomingTasks || !goals || !photos || !experiments || !plans || !changes || !kv) {
      return null;
    }
    const data: Dataset = { today, dayStartHour, products, routines, completions, hairRoutines, hairLogs, skinLogs, groomingTasks, goals, photos };
    return { data, experiments, plans, changes, dismissed: kv.find((k) => k.id === "dismissed")?.keys ?? [] };
  }, [today, dayStartHour, products, routines, completions, hairRoutines, hairLogs, skinLogs, groomingTasks, goals, photos, experiments, plans, changes, kv]);
}
