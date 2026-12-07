import assert from "node:assert/strict";
import { test } from "node:test";
import { intervalLabel } from "../src/lib/logic";
import { translateRow } from "../src/lib/migrate";
import { seedGrooming, seedHairRoutines, seedProducts, seedRoutines } from "../src/lib/seed";
import * as en from "../src/lib/seed-en";
import type { HairLog, Routine } from "../src/lib/types";

const without = <T extends { createdAt: number }>({ createdAt: _, ...rest }: T) => rest;

test("untouched English starter data becomes exactly the Swedish starter data", () => {
  const cases = [
    ["products", en.seedProducts(), seedProducts()],
    ["routines", en.seedRoutines(), seedRoutines()],
    ["groomingTasks", en.seedGrooming(), seedGrooming()],
    ["hairRoutines", en.seedHairRoutines(), seedHairRoutines()],
  ] as const;
  for (const [store, from, to] of cases) {
    assert.deepEqual(
      from.map((r) => without(translateRow(store, r))),
      to.map((r) => without(r)),
      store,
    );
  }
});

test("anything the user changed or added is left alone", () => {
  const [morning] = en.seedRoutines();
  const edited: Routine = {
    ...morning,
    name: "My mornings",
    steps: [
      { ...morning.steps[0], title: "Shower", image: "data:x" },
      { id: "own", title: "Define", detail: "mine", durationMin: 1 },
    ],
  };
  const out = translateRow("routines", edited);
  assert.equal(out.name, "My mornings");
  assert.equal(out.steps[0].title, "Shower");
  assert.equal(out.steps[0].image, "data:x");
  // The instructions of that step were never touched, so they are translated.
  assert.equal(out.steps[0].detail, seedRoutines()[0].steps[0].detail);
  assert.deepEqual(out.steps[1], edited.steps[1]);
  const own = { id: "abc", name: "Shave", intervalDays: 3, history: ["2026-12-01"], notes: "", createdAt: 0 };
  assert.deepEqual(translateRow("groomingTasks", own), own);
});

test("past hair trials follow the new routine names", () => {
  const log: HairLog = { id: "l", routineId: "h-matte", routineName: "Matte texture (B)", date: "2026-12-01", startedAt: 0, products: [{ productId: "p-dynamite", quantity: "Pea-sized amount" }], checkpoints: {}, rating: 4, notes: "" };
  const out = translateRow("hairLogs", log);
  assert.equal(out.routineName, "Matt textur (B)");
  assert.equal(out.products[0].quantity, "En ärtstor klick");
  assert.equal(translateRow("hairLogs", { ...log, routineId: null, routineName: "Freestyle" }).routineName, "Fritt");
});

test("Swedish intervals", () => {
  assert.deepEqual([1, 2, 3, 7, 14, 21, 28, 22].map(intervalLabel), ["Varje dag", "Varannan dag", "Var 3:e dag", "Varje vecka", "Varannan vecka", "Var 3:e vecka", "Var 4:e vecka", "Var 22:a dag"]);
});
