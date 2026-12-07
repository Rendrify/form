import assert from "node:assert/strict";
import { test } from "node:test";
import { PRESETS, seedTasks } from "../src/lib/seed";
import { CATEGORIES, CATEGORY_LABEL, ROUTINE_LABEL, ROUTINES } from "../src/lib/types";

test("there are exactly three routine types: Morgon, Kväll, Fixa mig", () => {
  assert.deepEqual([...ROUTINES], ["morgon", "kvall", "fixa"]);
  assert.deepEqual(ROUTINES.map((r) => ROUTINE_LABEL[r]), ["Morgon", "Kväll", "Fixa mig"]);
});

test("there are exactly three categories: Hud, Hår, Annat", () => {
  assert.deepEqual([...CATEGORIES], ["hud", "har", "annat"]);
  assert.deepEqual(CATEGORIES.map((c) => CATEGORY_LABEL[c]), ["Hud", "Hår", "Annat"]);
});

test("every starter task uses one of the three routines and categories", () => {
  const tasks = seedTasks();
  for (const t of tasks) {
    assert.ok(ROUTINES.includes(t.routine), t.id);
    assert.ok(CATEGORIES.includes(t.category), t.id);
  }
  // Each routine has something in each category.
  for (const r of ROUTINES) for (const c of CATEGORIES) assert.ok(tasks.some((t) => t.routine === r && t.category === c), `${r}/${c}`);
  assert.equal(new Set(tasks.map((t) => t.id)).size, tasks.length, "task ids are unique");
});

test("the starter names no brands and schedules no SPF", () => {
  const tasks = seedTasks();
  assert.ok(tasks.every((t) => !t.productId), "the starter points at no product");
  const text = JSON.stringify(tasks).toLowerCase();
  for (const word of ["spf", "solskydd"]) assert.ok(!text.includes(word), word);
});

test("weekly maintenance lives inside the routines, on the right days", () => {
  const tasks = seedTasks();
  const wash = tasks.find((t) => t.id === "k-har-tvatt")!;
  assert.deepEqual(wash.schedule, { kind: "days", days: [0, 2, 4] });
  for (const id of ["k-annat-brynvard", "k-annat-borstar", "k-annat-orngott"]) {
    assert.deepEqual(tasks.find((t) => t.id === id)!.schedule, { kind: "days", days: [6] }, id);
  }
  assert.equal(tasks.find((t) => t.id === "m-annat-raka")!.schedule.kind, "asNeeded");
});

test("hair presets are four variants inside Fixa mig, not routines", () => {
  assert.deepEqual(PRESETS.map((p) => p.id), ["A", "B", "C", "D"]);
  const presetTasks = seedTasks().filter((t) => t.presets);
  assert.ok(presetTasks.every((t) => t.routine === "fixa" && t.category === "har"));
});
