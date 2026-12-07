// Proposed edits to routines. Computing a change never applies it; the UI shows
// before and after, and only an explicit approval writes anything.

import type { HairProductUse, HairRoutine, Product, Routine, RoutineStep } from "../types";
import { productName, type Dataset } from "./core";
import { timeShifts } from "./habits";

export type Change =
  | { kind: "routine-time"; routineId: string; time: string }
  | { kind: "add-step"; routineId: string; step: RoutineStep; index: number }
  | { kind: "remove-step"; routineId: string; stepId: string }
  | { kind: "hair-products"; hairRoutineId: string; products: HairProductUse[] };

export interface Proposal {
  /** Stable, so a dismissed proposal stays dismissed. */
  key: string;
  title: string;
  reason: string;
  before: string;
  after: string;
  change: Change;
}

export interface Write {
  store: "routines" | "hairRoutines";
  before: Routine | HairRoutine;
  after: Routine | HairRoutine;
}

/** The records a change would rewrite. Returns [] if it no longer applies. */
export function planWrites(data: Pick<Dataset, "routines" | "hairRoutines">, change: Change): Write[] {
  if (change.kind === "hair-products") {
    const r = data.hairRoutines.find((x) => x.id === change.hairRoutineId);
    return r ? [{ store: "hairRoutines", before: r, after: { ...r, products: change.products } }] : [];
  }
  const r = data.routines.find((x) => x.id === change.routineId);
  if (!r) return [];
  const write = (before: Routine, after: Routine): Write => ({ store: "routines", before, after });

  switch (change.kind) {
    case "routine-time":
      return [write(r, { ...r, time: change.time })];
    case "add-step": {
      if (r.steps.some((s) => s.id === change.step.id)) return [];
      const steps = r.steps.slice();
      steps.splice(change.index, 0, change.step);
      return [write(r, { ...r, steps })];
    }
    case "remove-step":
      return r.steps.some((s) => s.id === change.stepId) ? [write(r, { ...r, steps: r.steps.filter((s) => s.id !== change.stepId) })] : [];
  }
}

export function timeProposals(data: Dataset): Proposal[] {
  return timeShifts(data).map((s) => ({
    key: `time:${s.routine.id}:${s.suggested}`,
    title: `Flytta ${s.routine.name} till ${s.suggested}`,
    reason: `Under ${s.days} dagar har du oftast gjort den ungefär ${Math.abs(Math.round(s.minutes / 5) * 5)} minuter ${s.minutes > 0 ? "senare" : "tidigare"} än schemalagt.`,
    before: `${s.routine.name} kl. ${s.routine.time}`,
    after: `${s.routine.name} kl. ${s.suggested}`,
    change: { kind: "routine-time", routineId: s.routine.id, time: s.suggested },
  }));
}

const isPreStyler = (name: string) => /mousse|skum|sidekick|pre-?styl|förstyl/i.test(name);
const isSpray = (name: string) => /spray|sprej|elnett/i.test(name);

/**
 * Where a new styling step belongs: pre-stylers before drying, hairspray last,
 * everything else before the hairspray. Null if the routine gives no clue.
 */
export function stepPosition(data: Pick<Dataset, "products">, routine: Routine, product: Product): number | null {
  const of = (s: RoutineStep) => data.products.find((p) => p.id === s.productId);
  const lastStyling = routine.steps.map((s) => of(s)?.category === "Hair styling").lastIndexOf(true);
  if (isPreStyler(product.name)) {
    const dryer = routine.steps.findIndex((s) => of(s)?.category === "Tools");
    return dryer >= 0 ? dryer : null;
  }
  if (!isSpray(product.name)) {
    const spray = routine.steps.findIndex((s) => isSpray(of(s)?.name ?? ""));
    if (spray >= 0) return spray;
  }
  return lastStyling >= 0 ? lastStyling + 1 : null;
}

/** After a hair experiment favours one version, offer to carry it into the routines. */
export function hairProposals(data: Dataset, hairRoutineId: string, productId: string, action: "add" | "remove", why: string): Proposal[] {
  const out: Proposal[] = [];
  const name = productName(data.products, productId);
  const list = (ids: HairProductUse[]) => ids.map((p) => productName(data.products, p.productId)).join(", ") || "Inga produkter";

  const hair = data.hairRoutines.find((r) => r.id === hairRoutineId);
  if (hair && (action === "remove") === hair.products.some((p) => p.productId === productId)) {
    const products =
      action === "remove"
        ? hair.products.filter((p) => p.productId !== productId)
        : [...hair.products, { productId, quantity: data.products.find((p) => p.id === productId)?.amountPerUse ?? "" }];
    out.push({
      key: `hair:${hair.id}:${action}:${productId}`,
      title: `${action === "remove" ? "Ta bort" : "Lägg till"} ${name} ${action === "remove" ? "från" : "i"} ${hair.name}`,
      reason: why,
      before: list(hair.products),
      after: list(products),
      change: { kind: "hair-products", hairRoutineId: hair.id, products },
    });
  }

  // Daily checklist: only suggest a removal, or an addition to the morning styling routine.
  const daily = data.routines.find((r) => r.enabled && r.steps.some((s) => s.productId && hair?.products.some((p) => p.productId === s.productId)));
  if (daily) {
    const step = daily.steps.find((s) => s.productId === productId);
    if (action === "remove" && step) {
      out.push({
        key: `daily:${daily.id}:remove:${productId}`,
        title: `Ta bort ”${step.title}” från rutinen ${daily.name}`,
        reason: why,
        before: `${daily.steps.length} steg, bland annat ${step.title} (${name})`,
        after: `${daily.steps.length - 1} steg`,
        change: { kind: "remove-step", routineId: daily.id, stepId: step.id },
      });
    }
    const product = data.products.find((p) => p.id === productId);
    const index = action === "add" && !step && product ? stepPosition(data, daily, product) : null;
    if (index !== null && product) {
      out.push({
        key: `daily:${daily.id}:add:${productId}`,
        title: `Lägg till ${name} i rutinen ${daily.name}`,
        reason: why,
        before: `${daily.steps.length} steg`,
        after: `${daily.steps.length + 1} steg, med ${name} ${index ? `efter ”${daily.steps[index - 1].title}”` : "först"}`,
        change: {
          kind: "add-step",
          routineId: daily.id,
          index,
          step: { id: `added-${productId}`, title: `Använd ${product.name}`, detail: product.instructions, productId, quantity: product.amountPerUse, durationMin: 1 },
        },
      });
    }
  }
  return out;
}
