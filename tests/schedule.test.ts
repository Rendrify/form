import assert from "node:assert/strict";
import { test } from "node:test";
import { allViews, progressOf, viewRoutine, viewTask } from "../src/lib/schedule";
import type { TaskEvent } from "../src/lib/types";
import { TUESDAY, TUESDAY_10, day, product, task } from "./helpers";

const ev = (o: Partial<TaskEvent>): TaskEvent => ({ id: Math.random().toString(36), date: TUESDAY, at: TUESDAY_10 - 3_600_000, taskId: "x", routine: "morgon", run: 1, status: "done", title: "", productIds: [], ...o });

test("Self Tan applied in Morgon is not asked for again in Fixa mig", () => {
  const tasks = [task("m-tan", { special: "selftan" }), task("f-tan", { routine: "fixa", special: "selftan" })];
  const d = day({ tasks, tanLogs: [{ id: "l", date: TUESDAY, at: TUESDAY_10 - 3_600_000, drops: 3, phase: "build", notes: "" }], events: [ev({ taskId: "m-tan", share: "selftan" })] });
  const f = viewTask(tasks[1], "fixa", d)!;
  assert.equal(f.status, "done");
  assert.equal(f.via?.routine, "morgon");
});

test("Self Tan is required in the preferred routine and optional in the other", () => {
  const tasks = [task("m-tan", { special: "selftan" }), task("f-tan", { routine: "fixa", special: "selftan" })];
  const d = day({ tasks });
  assert.equal(viewTask(tasks[0], "morgon", d)!.required, true);
  assert.equal(viewTask(tasks[1], "fixa", d)!.optional, true);
});

test("on a Self Tan day the moisturiser is merged, not applied twice", () => {
  const tasks = [task("fukt", { share: "moisturizer", order: 0 }), task("tan", { special: "selftan", order: 1 })];
  const v = viewRoutine("morgon", day({ tasks }));
  const fukt = v.hud.find((x) => x.task.id === "fukt")!;
  assert.equal(fukt.required, false);
  assert.match(fukt.note!, /Self Tan/);
});

test("medication appears only while treatment is confirmed, and only once a day", () => {
  const med = product("bp", { medication: true, inTreatment: false });
  const t = task("k-med", { routine: "kvall", special: "medication", productId: "bp" });
  assert.equal(viewTask(t, "kvall", day({ tasks: [t], products: [med] })), null);

  const active = { ...med, inTreatment: true };
  const fixaCopy = task("f-med", { routine: "fixa", special: "medication", productId: "bp" });
  const d = day({ tasks: [t, fixaCopy], products: [active], events: [ev({ taskId: "k-med", routine: "kvall", share: "med:bp" })] });
  const elsewhere = viewTask(fixaCopy, "fixa", d)!;
  assert.equal(elsewhere.status, "done", "switching routine does not offer a second dose");
});

test("brushing teeth counts for a few hours; brow gel can be repeated", () => {
  const m = task("m-teeth", { share: "teeth", routine: "morgon" });
  const f = task("f-teeth", { share: "teeth", routine: "fixa" });
  const recent = day({ tasks: [m, f], events: [ev({ taskId: "m-teeth", share: "teeth", at: TUESDAY_10 - 3_600_000 })] });
  assert.equal(viewTask(f, "fixa", recent)!.status, "done");
  const later = { ...recent, now: TUESDAY_10 + 5 * 3_600_000 };
  assert.equal(viewTask(f, "fixa", later)!.status, "open");

  const bm = task("m-brows", { share: "brows" });
  const bf = task("f-brows", { share: "brows", routine: "fixa" });
  const v = viewTask(bf, "fixa", day({ tasks: [bm, bf], events: [ev({ taskId: "m-brows", share: "brows" })] }))!;
  assert.equal(v.status, "open");
  assert.ok(v.earlier, "the earlier time is shown");
});

test("shaving done earlier is not repeated automatically", () => {
  const m = task("m-shave", { share: "shave", schedule: { kind: "asNeeded" } });
  const f = task("f-shave", { share: "shave", routine: "fixa", schedule: { kind: "asNeeded" } });
  const v = viewTask(f, "fixa", day({ tasks: [m, f], events: [ev({ taskId: "m-shave", share: "shave", at: TUESDAY_10 - 10 * 3_600_000 })] }))!;
  assert.equal(v.status, "done");
});

test("unowned products are never required", () => {
  const t = task("t", { productId: "p" });
  for (const ownership of ["confirm", "missing"] as const) {
    const v = viewTask(t, "morgon", day({ tasks: [t], products: [product("p", { ownership })] }))!;
    assert.equal(v.required, false, ownership);
    assert.ok(v.unavailable);
  }
});

test("skipped, not-needed and optional tasks do not lower the score", () => {
  const tasks = [task("a"), task("b"), task("c"), task("d", { optional: true })];
  const d = day({ tasks, events: [ev({ taskId: "a" }), ev({ taskId: "b", status: "skipped" }), ev({ taskId: "c", status: "notNeeded" })] });
  assert.deepEqual(progressOf(allViews(viewRoutine("morgon", d))), { done: 1, total: 1, ratio: 1 });
});

test("recurring tasks appear only on their days", () => {
  const wash = task("wash", { routine: "kvall", category: "har", schedule: { kind: "days", days: [0, 2, 4] } });
  assert.equal(viewTask(wash, "kvall", day({ tasks: [wash] })), null); // Tuesday
  assert.ok(viewTask(wash, "kvall", day({ tasks: [wash], date: "2026-12-09" }))); // Wednesday
});

test("Fixa mig shows only the active hair preset's steps", () => {
  const pre = task("s", { routine: "fixa", category: "har", presets: ["A", "C", "D"] });
  const mousse = task("m", { routine: "fixa", category: "har", presets: ["B"] });
  const fix = task("f", { routine: "fixa", category: "har", presetOptional: ["C"], presetQuantity: { C: "lite" }, quantity: "normalt" });
  const ids = (preset: string) => viewRoutine("fixa", day({ tasks: [pre, mousse, fix], preset })).har.map((v) => v.task.id);
  assert.deepEqual(ids("A"), ["s", "f"]);
  assert.deepEqual(ids("B"), ["m", "f"]);
  const c = viewRoutine("fixa", day({ tasks: [fix], preset: "C" })).har[0];
  assert.equal(c.optional, true);
  assert.equal(c.quantity, "lite");
});

test("an active treatment swaps the evening cleanser for a milder step", () => {
  const t = task("clean", { routine: "kvall", productId: "cleanser", onTreatment: { title: "Skölj med vatten", instructions: "…", productId: null } });
  const products = [product("cleanser"), product("bp", { medication: true, inTreatment: true })];
  const v = viewTask(t, "kvall", day({ tasks: [t], products }))!;
  assert.equal(v.title, "Skölj med vatten");
  assert.equal(v.product, undefined);
});

test("a second Fixa mig round starts fresh but keeps once-a-day tasks done", () => {
  const style = task("style", { routine: "fixa", category: "har" });
  const shave = task("shave", { routine: "fixa", category: "annat", share: "shave" });
  const events = [ev({ taskId: "style", routine: "fixa", run: 1 }), ev({ taskId: "shave", routine: "fixa", run: 1, share: "shave" })];
  const d = day({ tasks: [style, shave], events, runs: { fixa: 2 } });
  assert.equal(viewTask(style, "fixa", d)!.status, "open");
  assert.equal(viewTask(shave, "fixa", d)!.status, "done");
});
