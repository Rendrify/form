import assert from "node:assert/strict";
import { test } from "node:test";
import { addDays, diffDays, logicalToday, startOfWeek, weekdayIndex } from "../src/lib/dates";
import { currentStreak, dayProgress, groomingLabel, groomingStatus, routinesOn, withStepImage } from "../src/lib/logic";
import { routinesToICS } from "../src/lib/reminders";
import { seedProducts, seedRoutines } from "../src/lib/seed";
import type { Completion, Routine } from "../src/lib/types";

const routine = (patch: Partial<Routine> = {}): Routine => ({
  id: "r", name: "Test", time: "09:00", days: [0, 1, 2, 3, 4, 5, 6], enabled: true, createdAt: 0,
  steps: [
    { id: "a", title: "A", detail: "", durationMin: 1 },
    { id: "b", title: "B", detail: "", durationMin: 1 },
  ],
  ...patch,
});
const comp = (date: string, done: string[], stepIds = ["a", "b"]): [string, Completion] => [
  `${date}|r`,
  { id: `${date}|r`, date, routineId: "r", done, stepIds, updatedAt: 0 },
];

test("the day rolls over at the configured hour, not midnight", () => {
  assert.equal(logicalToday(4, new Date(2026, 11, 8, 0, 30)), "2026-12-07");
  assert.equal(logicalToday(4, new Date(2026, 11, 8, 4, 0)), "2026-12-08");
});

test("date arithmetic survives month, year and DST boundaries", () => {
  assert.equal(addDays("2026-12-31", 1), "2027-01-01");
  assert.equal(diffDays("2026-03-30", "2026-03-28"), 2);
  assert.equal(weekdayIndex("2026-12-07"), 0);
  assert.equal(startOfWeek("2026-12-13"), "2026-12-07");
});

test("a 00:30 routine sorts after the 09:00 routine", () => {
  const list = routinesOn(seedRoutines(), "2026-12-07", 4);
  assert.deepEqual(list.map((r) => r.name), ["Morning", "Evening"]);
});

test("streak counts complete days and tolerates an unfinished today", () => {
  const comps = new Map([comp("2026-12-05", ["a", "b"]), comp("2026-12-06", ["a", "b"]), comp("2026-12-07", ["a"])]);
  assert.equal(currentStreak([routine()], comps, "2026-12-07", 4), 2);
});

test("adding a step, or deleting the routine, does not rewrite past days", () => {
  const comps = new Map([comp("2026-12-05", ["a", "b"])]);
  const edited = routine({ steps: [...routine().steps, { id: "c", title: "C", detail: "", durationMin: 1 }] });
  assert.deepEqual(dayProgress([edited], comps, "2026-12-05", 4, "2026-12-07"), { done: 2, total: 2 });
  assert.deepEqual(dayProgress([], comps, "2026-12-05", 4, "2026-12-07"), { done: 2, total: 2 });
  assert.deepEqual(dayProgress([edited], comps, "2026-12-07", 4, "2026-12-07"), { done: 0, total: 3 });
});

test("grooming due dates", () => {
  const task = { id: "g", name: "Shave", intervalDays: 2, history: ["2026-12-03"], notes: "", createdAt: 0 };
  assert.equal(groomingLabel(groomingStatus(task, "2026-12-07")), "2 days overdue");
  assert.equal(groomingLabel(groomingStatus({ ...task, history: [] }, "2026-12-07")), "Not logged yet");
});

test("calendar export shifts after-midnight routines and starts on a scheduled day", (t) => {
  t.mock.timers.enable({ apis: ["Date"], now: new Date(2026, 11, 7, 12).getTime() });
  const ics = routinesToICS([routine({ time: "00:30", days: [2] })], 4); // Wednesday night
  assert.match(ics, /BYDAY=TH/);
  assert.match(ics, /DTSTART:20261210T003000/);
});

test("starter data has no invented skincare and every step product exists", () => {
  const products = seedProducts();
  assert.ok(!products.some((p) => p.category === "Skincare"));
  const ids = new Set(products.map((p) => p.id));
  for (const r of seedRoutines()) for (const s of r.steps) if (s.productId) assert.ok(ids.has(s.productId), s.productId);
});

test("a step photo is set and removed without touching other steps", () => {
  const r = routine();
  const set = withStepImage(r, "b", "data:image/jpeg;base64,x");
  assert.equal(set.steps[1].image, "data:image/jpeg;base64,x");
  assert.equal(set.steps[0].image, undefined);
  assert.equal(r.steps[1].image, undefined);
  assert.equal(withStepImage(set, "b", undefined).steps[1].image, undefined);
});
