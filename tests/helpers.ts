import type { Day } from "../src/lib/schedule";
import { DEFAULT_SELFTAN, type Product, type Task } from "../src/lib/types";

export function product(id: string, o: Partial<Product> = {}): Product {
  return { id, name: id, brand: "", category: "hud", ownership: "owned", purpose: "", quantity: "", instructions: "", frequency: "", warnings: "", notes: "", createdAt: 0, ...o };
}

export function task(id: string, o: Partial<Task> = {}): Task {
  return { id, routine: "morgon", category: "hud", order: 0, title: id, quantity: "", instructions: "", warnings: "", minutes: 1, optional: false, enabled: true, schedule: { kind: "daily" }, createdAt: 0, ...o };
}

/** 2026-12-08 is a Tuesday. */
export const TUESDAY = "2026-12-08";
/** 10:00 in Stockholm on that Tuesday. */
export const TUESDAY_10 = Date.parse("2026-12-08T09:00:00Z");

export function day(o: Partial<Day> = {}): Day {
  return { date: TUESDAY, now: TUESDAY_10, tasks: [], products: [], events: [], selftan: { ...DEFAULT_SELFTAN }, tanLogs: [], preset: "A", runs: {}, ...o };
}
