import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { WrongPassphrase, decryptBackup, encryptBackup, makeBackup, readBackup, restorePlan } from "../src/lib/backup";
import { mergeInventory, validateInventory } from "../src/lib/inventory";
import { validPin } from "../src/lib/lock";
import { upgradeRows } from "../src/lib/upgrade";
import { DEFAULT_SELFTAN, type Product, type Task } from "../src/lib/types";
import { product } from "./helpers";

const fixture = JSON.parse(readFileSync(new URL("./fixtures/inventory-example.json", import.meta.url), "utf8"));

// A database as the earlier FORM left it (version 3).
const OLD = {
  products: [
    { id: "p1", name: "Gammal pasta", brand: "X", category: "Hair styling", instructions: "Värm", amountPerUse: "En ärta", frequency: "Daily", stock: 80, units: 1, notes: "min", image: "data:image/jpeg;base64,AA", createdAt: 1 },
    { id: "p2", name: "Kräm", brand: "", category: "Skincare", instructions: "", amountPerUse: "", frequency: "As needed", stock: 100, units: 1, notes: "", createdAt: 2 },
  ],
  routines: [{ id: "r1", name: "Kväll", time: "22:00", days: [0, 1, 2, 3, 4, 5, 6], enabled: true, steps: [{ id: "s1", title: "Borsta ur", detail: "", durationMin: 1, productId: "p1" }], createdAt: 1 }],
  completions: [{ id: "2026-11-01|r1", date: "2026-11-01", routineId: "r1", done: ["s1"], updatedAt: 5 }],
  groomingTasks: [{ id: "g1", name: "Rakning", intervalDays: 2, history: ["2026-11-02"], notes: "", createdAt: 1 }],
  hairLogs: [{ id: "h1", routineId: null, routineName: "Volym", date: "2026-11-03", startedAt: 9, products: [{ productId: "p1", quantity: "lite" }], checkpoints: { h8: { volume: 4, shine: 3, hold: 4, oiliness: 2, note: "", at: 10 } }, rating: 4, notes: "" }],
  skinLogs: [{ id: "s1", date: "2026-11-04", redness: 1, acne: 2, dryness: 0, productIds: [], notes: "", createdAt: 3 }],
  photos: [{ id: "ph1", kind: "progress", area: "Hair", date: "2026-11-05", note: "", thumb: "t", width: 1, height: 1, createdAt: 4 }],
  kv: [
    { id: "settings", theme: "light", dayStartHour: 5, lockAfter: 1 },
    { id: "pin", salt: "s", hash: "h", iterations: 1, length: 6 },
  ],
};

test("the database migration keeps products, history, logs, photos and the PIN", () => {
  const out = upgradeRows(OLD);
  const products = out.products as unknown as Product[];
  assert.equal(products.length, 2);
  assert.equal(products[0].category, "har");
  assert.equal(products[1].category, "hud");
  assert.equal(products[0].image, "data:image/jpeg;base64,AA", "photo kept");
  assert.equal(products[0].frequency, "Dagligen");
  assert.ok(products.every((p) => p.ownership === "confirm"), "never assumed owned");

  const events = out.events as unknown as { date: string; routine: string; productIds: string[]; share?: string }[];
  assert.ok(events.some((e) => e.date === "2026-11-01" && e.routine === "kvall" && e.productIds.includes("p1")), "checklist history kept");
  assert.ok(events.some((e) => e.date === "2026-11-02" && e.share === "shave"), "grooming history kept");

  const hair = out.hairLogs![0] as unknown as { presetName: string; checkpoints: { h8: { greasiness: number } } };
  assert.equal(hair.presetName, "Volym");
  assert.equal(hair.checkpoints.h8.greasiness, 2);
  assert.equal((out.photos![0] as unknown as { area: string }).area, "har");

  const kv = out.kv!;
  assert.ok(kv.some((k) => k.id === "pin"), "PIN kept");
  const settings = kv.find((k) => k.id === "settings") as unknown as { theme: string; dayStartHour: number; pinAsked: boolean; times: object };
  assert.equal(settings.theme, "light");
  assert.equal(settings.dayStartHour, 5);
  assert.equal(settings.pinAsked, true);
  assert.ok(kv.some((k) => k.id === "selftan"));

  const tasks = out.tasks as unknown as Task[];
  assert.deepEqual([...new Set(tasks.map((t) => t.routine))].sort(), ["fixa", "kvall", "morgon"]);
});

test("someone updating without a PIN is offered one once; with a PIN they are not asked", () => {
  const settingsOf = (kv: { id: string }[]) => upgradeRows({ kv }).kv!.find((k) => k.id === "settings") as unknown as { pinAsked: boolean };
  assert.equal(settingsOf([]).pinAsked, false);
  assert.equal(settingsOf([{ id: "pin" }]).pinAsked, true);
});

test("a backup from the earlier FORM is converted when restored", () => {
  const { stores } = readBackup({ app: "FORM", version: 1, exportedAt: "", includesPhotos: false, stores: OLD });
  assert.ok((stores.tasks ?? []).length > 0);
  assert.equal((stores.products as unknown as Product[])[0].category, "har");
  assert.ok(stores.routines, "the old stores travel along untouched");
});

test("backups never carry the PIN, and restoring keeps this device's PIN", () => {
  const b = makeBackup({ kv: [{ id: "pin" }, { id: "settings" }], photos: [{ id: "x" }] }, false, 4);
  assert.deepEqual(b.stores.kv, [{ id: "settings" }]);
  assert.equal(b.stores.photos, undefined);
  const plan = restorePlan(b.stores, false, { id: "pin" });
  assert.ok(plan.kv!.some((k) => k.id === "pin"));
  assert.equal(plan.photos, undefined, "photos on the device are left alone");
});

test("an encrypted backup opens with the right passphrase and not with a wrong one", async () => {
  const b = makeBackup({ products: [{ id: "p" }] }, true, 4);
  const enc = await encryptBackup(b, "en lång lösenfras");
  assert.ok(!JSON.stringify(enc).includes('"products"'), "contents are not readable");
  assert.deepEqual(await decryptBackup(enc, "en lång lösenfras"), b);
  await assert.rejects(decryptBackup(enc, "fel"), WrongPassphrase);
});

test("the private inventory imports and keeps what is already on the device", () => {
  const inv = validateInventory(fixture);
  const existing = [product("old-id", { name: "Gammal pasta", category: "har", image: "img", startedOn: "2026-01-01", ownership: "confirm" })];
  const m = mergeInventory(existing, DEFAULT_SELFTAN, inv);
  assert.equal(m.matched, 1);
  const paste = m.products.find((p) => p.name === "Exempelpasta")!;
  assert.equal(paste.id, "old-id", "history stays attached");
  assert.equal(paste.image, "img");
  assert.equal(paste.ownership, "owned");
  assert.equal(m.tasks.find((t) => t.id === "m-har-paste")!.productId, "old-id", "tasks follow the kept id");
  assert.equal(m.products.length, 4);
});

test("an inventory with an unknown category is refused", () => {
  const bad = { ...fixture, products: [{ ...fixture.products[0], category: "Tools" }] };
  assert.throws(() => validateInventory(bad));
  assert.throws(() => validateInventory({ app: "FORM", version: 1 }));
});

test("a new PIN is exactly four digits", () => {
  assert.equal(validPin("1234"), true);
  for (const p of ["123", "12345", "12a4", ""]) assert.equal(validPin(p), false, p);
});
