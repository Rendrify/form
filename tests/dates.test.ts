import assert from "node:assert/strict";
import { test } from "node:test";
import { addDays, diffDays, logicalDay, stockholm, weekday } from "../src/lib/dates";

test("the Kväll routine at 00:30 counts towards the day before", () => {
  // 00:30 in Stockholm on 9 December (winter, UTC+1)
  const at = Date.parse("2026-12-08T23:30:00Z");
  assert.equal(stockholm(at).date, "2026-12-09");
  assert.equal(logicalDay(at, 4), "2026-12-08");
  // At 04:00 the new day begins.
  assert.equal(logicalDay(Date.parse("2026-12-09T03:00:00Z"), 4), "2026-12-09");
});

test("Stockholm time is used whatever the device timezone, summer time included", () => {
  // 00:30 on 2 July in Stockholm is 22:30 UTC on 1 July.
  const at = Date.parse("2026-07-01T22:30:00Z");
  assert.deepEqual(stockholm(at), { date: "2026-07-02", hour: 0, minute: 30 });
  assert.equal(logicalDay(at, 4), "2026-07-01");
});

test("the night clocks go forward still belongs to the evening before", () => {
  // 29 March 2026: 02:00 becomes 03:00. 01:30 UTC is 03:30 local summer time.
  const at = Date.parse("2026-03-29T01:30:00Z");
  assert.equal(stockholm(at).hour, 3);
  assert.equal(logicalDay(at, 4), "2026-03-28");
});

test("day arithmetic does not drift across daylight saving changes", () => {
  assert.equal(addDays("2026-03-28", 1), "2026-03-29");
  assert.equal(addDays("2026-03-29", 1), "2026-03-30");
  assert.equal(addDays("2026-10-25", 1), "2026-10-26");
  assert.equal(diffDays("2026-04-01", "2026-03-25"), 7);
  assert.equal(addDays("2026-12-31", 1), "2027-01-01");
});

test("weekday counts Monday as 0", () => {
  assert.equal(weekday("2026-12-07"), 0); // Monday
  assert.equal(weekday("2026-12-13"), 6); // Sunday
});
