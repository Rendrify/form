// Moves untouched English starter data to Swedish. A field is only replaced if
// it still holds exactly the original text, so anything the user has written or
// changed is left alone.

import { seedGrooming, seedHairRoutines, seedProducts, seedRoutines } from "./seed";
import * as en from "./seed-en";
import type { GroomingTask, HairLog, HairRoutine, Product, Routine } from "./types";

type Fields = Record<string, unknown>;

function swap<T extends object>(row: T, from: object | undefined, to: object | undefined, keys: string[]): T {
  if (!from || !to) return row;
  const out = { ...row } as Fields;
  for (const k of keys) {
    if (out[k] !== undefined && out[k] === (from as Fields)[k]) out[k] = (to as Fields)[k];
  }
  return out as T;
}

const byId = <T extends { id: string }>(rows: T[], id: string) => rows.find((r) => r.id === id);

/** Starter quantities, English to Swedish. They also appear in hair trials. */
function quantities(): Map<string, string> {
  const map = new Map<string, string>();
  const sv = seedHairRoutines();
  for (const r of en.seedHairRoutines()) {
    for (const use of r.products) {
      const to = byId(sv, r.id)?.products.find((p) => p.productId === use.productId)?.quantity;
      if (to) map.set(use.quantity, to);
    }
  }
  const products = seedProducts();
  for (const p of en.seedProducts()) {
    const to = byId(products, p.id)?.amountPerUse;
    if (p.amountPerUse && to) map.set(p.amountPerUse, to);
  }
  return map;
}

export const TRANSLATED_STORES = ["products", "routines", "groomingTasks", "hairRoutines", "hairLogs"] as const;

export function translateRow<T extends { id: string }>(store: string, row: T): T {
  switch (store) {
    case "products":
      return swap(row, byId<Product>(en.seedProducts(), row.id), byId<Product>(seedProducts(), row.id), ["name", "instructions", "amountPerUse"]);
    case "groomingTasks":
      return swap(row, byId<GroomingTask>(en.seedGrooming(), row.id), byId<GroomingTask>(seedGrooming(), row.id), ["name"]);
    case "routines": {
      const from = byId<Routine>(en.seedRoutines(), row.id);
      const to = byId<Routine>(seedRoutines(), row.id);
      if (!from || !to) return row;
      const r = swap(row as unknown as Routine, from, to, ["name"]);
      const steps = r.steps.map((s) => swap(s, byId(from.steps, s.id), byId(to.steps, s.id), ["title", "detail", "quantity"]));
      return { ...r, steps } as unknown as T;
    }
    case "hairRoutines": {
      const r = swap(row as unknown as HairRoutine, byId(en.seedHairRoutines(), row.id), byId(seedHairRoutines(), row.id), ["name", "technique"]);
      const q = quantities();
      return { ...r, products: r.products.map((p) => ({ ...p, quantity: q.get(p.quantity) ?? p.quantity })) } as unknown as T;
    }
    case "hairLogs": {
      const log = row as unknown as HairLog;
      const from = byId(en.seedHairRoutines(), log.routineId ?? "");
      const to = byId(seedHairRoutines(), log.routineId ?? "");
      let routineName = log.routineName === "Freestyle" ? "Fritt" : log.routineName;
      if (from && to && (routineName === from.name || routineName.startsWith(`${from.name} (`))) routineName = to.name + routineName.slice(from.name.length);
      const q = quantities();
      return { ...log, routineName, products: log.products.map((p) => ({ ...p, quantity: q.get(p.quantity) ?? p.quantity })) } as unknown as T;
    }
    default:
      return row;
  }
}
