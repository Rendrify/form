import assert from "node:assert/strict";
import { test } from "node:test";
import { irritationReported, nextPlanned, plannedOn, tanState } from "../src/lib/selftan";
import { DEFAULT_SELFTAN, type SelfTanConfig, type TanLog } from "../src/lib/types";

const cfg = (o: Partial<SelfTanConfig> = {}): SelfTanConfig => ({ ...DEFAULT_SELFTAN, ...o });
const log = (date: string, o: Partial<TanLog> = {}): TanLog => ({ id: date, date, at: Date.parse(`${date}T08:00:00Z`), drops: 3, phase: "build", notes: "", ...o });

test("the default is enabled, 3 drops, Morgon, maintenance Monday, Wednesday and Saturday", () => {
  assert.equal(DEFAULT_SELFTAN.enabled, true);
  assert.equal(DEFAULT_SELFTAN.drops, 3);
  assert.equal(DEFAULT_SELFTAN.preferred, "morgon");
  assert.deepEqual(DEFAULT_SELFTAN.days, [0, 2, 5]);
});

test("building colour allows every day; maintenance follows the chosen days", () => {
  assert.equal(plannedOn(cfg({ phase: "build" }), "2026-12-08"), true);
  const m = cfg({ phase: "maintain" });
  assert.equal(plannedOn(m, "2026-12-07"), true); // Monday
  assert.equal(plannedOn(m, "2026-12-08"), false); // Tuesday
  assert.equal(plannedOn(m, "2026-12-12"), true); // Saturday
});

test("never more than one application a day", () => {
  const s = tanState(cfg(), [log("2026-12-08")], "2026-12-08");
  assert.equal(s.kind, "done");
});

test("the developed colour must be assessed before applying again while building", () => {
  const s = tanState(cfg(), [log("2026-12-07")], "2026-12-08");
  assert.deepEqual(s, { kind: "due", assessFirst: true });
  const assessed = tanState(cfg(), [log("2026-12-07", { shade: 3 })], "2026-12-08");
  assert.deepEqual(assessed, { kind: "due", assessFirst: false });
});

test("next planned application skips today once done", () => {
  const m = cfg({ phase: "maintain" });
  // Monday done: next is Wednesday.
  assert.equal(nextPlanned(m, [log("2026-12-07")], "2026-12-07"), "2026-12-09");
  assert.deepEqual(tanState(m, [], "2026-12-08"), { kind: "rest", next: "2026-12-09" });
});

test("paused or disabled plans schedule nothing", () => {
  assert.equal(tanState(cfg({ paused: true }), [], "2026-12-08").kind, "paused");
  assert.equal(tanState(cfg({ enabled: false }), [], "2026-12-08").kind, "off");
  assert.equal(nextPlanned(cfg({ paused: true }), [], "2026-12-08"), null);
});

test("reported irritation is noticed", () => {
  assert.equal(irritationReported([log("2026-12-07", { irritation: 3 })]), true);
  assert.equal(irritationReported([log("2026-12-07", { irritation: 0 })]), false);
  assert.equal(irritationReported([], 4), true);
});
