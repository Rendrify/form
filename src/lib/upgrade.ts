// Moves records from the earlier FORM (database versions 1–3, backups of
// version 1) to the current model. Pure: rows in, rows out. Nothing is thrown
// away: the old stores stay in the database and in backups as they were.

import { DEFAULT_SELFTAN, DEFAULT_SETTINGS, type Category, type HairLog, type Photo, type PhotoArea, type Product, type RoutineKey, type Settings, type SkinLog, type TaskEvent } from "./types";
import { PRESETS, seedTasks } from "./seed";

type Row = { id: string } & Record<string, unknown>;
/** Rows by store name. */
export type Rows = Partial<Record<string, { id: string }[]>>;
const rows = (old: Rows, name: string) => (old[name] ?? []) as Row[];

const OLD_CATEGORY: Record<string, Category> = {
  "Hair styling": "har",
  "Hair care": "har",
  Tools: "har",
  Skincare: "hud",
  Shaving: "annat",
  Fragrance: "annat",
  Body: "annat",
  Other: "annat",
};

const OLD_FREQUENCY: Record<string, string> = {
  Daily: "Dagligen",
  "Several times a week": "Flera gånger i veckan",
  Weekly: "Varje vecka",
  Occasionally: "Ibland",
  "As needed": "Vid behov",
};

const OLD_AREA: Record<string, PhotoArea> = { Hair: "har", Face: "hud", Skin: "hud", Eyebrows: "brows", Beard: "helhet", Body: "helhet", Other: "helhet" };

const str = (v: unknown) => (typeof v === "string" ? v : "");
const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : undefined);
const noonOf = (date: string) => Date.parse(`${date}T12:00:00Z`);

export function convertProduct(r: Row): Product {
  const isNew = typeof r.ownership === "string";
  if (isNew) return r as unknown as Product;
  const category = OLD_CATEGORY[str(r.category)] ?? "annat";
  return {
    id: r.id,
    name: str(r.name),
    brand: str(r.brand),
    category,
    tool: r.category === "Tools" || undefined,
    image: str(r.image) || undefined,
    // Never assume something is still owned: the private import or the user confirms it.
    ownership: "confirm",
    purpose: "",
    quantity: str(r.amountPerUse),
    instructions: str(r.instructions),
    frequency: OLD_FREQUENCY[str(r.frequency)] ?? str(r.frequency),
    warnings: "",
    notes: str(r.notes),
    startedOn: str(r.startedOn) || undefined,
    createdAt: num(r.createdAt) ?? Date.now(),
  };
}

function routineOf(name: string): RoutineKey {
  return /kväll|evening|night/i.test(name) ? "kvall" : "morgon";
}

/** Old checklists and grooming dates become history events. */
function legacyEvents(old: Rows): TaskEvent[] {
  const out: TaskEvent[] = [];
  const routines = rows(old, "routines");
  for (const c of rows(old, "completions")) {
    const routine = routines.find((r) => r.id === c.routineId);
    const steps = (routine?.steps as Row[] | undefined) ?? [];
    for (const stepId of (c.done as string[] | undefined) ?? []) {
      const step = steps.find((s) => s.id === stepId);
      out.push({
        id: `legacy-${c.id}-${stepId}`,
        date: str(c.date),
        at: num(c.updatedAt) ?? noonOf(str(c.date)),
        taskId: `legacy-${stepId}`,
        routine: routineOf(str(routine?.name)),
        run: 1,
        status: "done",
        title: str(step?.title) || "Tidigare steg",
        productIds: step && typeof step.productId === "string" ? [step.productId] : [],
        legacy: true,
      });
    }
  }
  for (const g of rows(old, "groomingTasks")) {
    const name = str(g.name);
    const share = /rak|shav/i.test(name) ? "shave" : undefined;
    for (const date of (g.history as string[] | undefined) ?? []) {
      out.push({ id: `legacy-${g.id}-${date}`, date, at: noonOf(date), taskId: `legacy-${g.id}`, routine: "kvall", run: 1, share, status: "done", title: name, productIds: [], legacy: true });
    }
  }
  return out;
}

function convertHairLog(r: Row): HairLog {
  if (typeof r.presetName === "string") return r as unknown as HairLog;
  const cps = (r.checkpoints as Record<string, Row> | undefined) ?? {};
  const checkpoints: HairLog["checkpoints"] = {};
  for (const k of ["h0", "h4", "h8"] as const) {
    const c = cps[k];
    if (!c) continue;
    checkpoints[k] = { volume: num(c.volume), hold: num(c.hold), shine: num(c.shine), greasiness: num(c.oiliness), at: num(c.at) ?? 0, note: str(c.note) || undefined };
  }
  return {
    id: r.id,
    date: str(r.date),
    startedAt: num(r.startedAt) ?? noonOf(str(r.date)),
    preset: "",
    presetName: str(r.routineName) || "Tidigare test",
    products: (r.products as HairLog["products"] | undefined) ?? [],
    technique: "",
    checkpoints,
    notes: str(r.notes),
    washed: typeof r.washed === "boolean" ? r.washed : undefined,
  };
}

function convertSkinLog(r: Row): SkinLog {
  return {
    id: r.id,
    date: str(r.date),
    redness: num(r.redness),
    dryness: num(r.dryness),
    irritation: num(r.irritation),
    acne: num(r.acne),
    shade: num(r.shade),
    productIds: (r.productIds as string[] | undefined) ?? [],
    notes: str(r.notes),
    createdAt: num(r.createdAt) ?? Date.now(),
  };
}

function convertPhoto(r: Row): Photo {
  const area = str(r.area);
  return { ...(r as unknown as Photo), area: (OLD_AREA[area] ?? (area as PhotoArea)) || "helhet" };
}

function convertSettings(r: Row | undefined, hasPin: boolean): Settings {
  // FORM now offers a PIN on first launch. Someone who already set one is not asked again.
  const s: Settings = { ...DEFAULT_SETTINGS, times: { ...DEFAULT_SETTINGS.times }, pinAsked: hasPin };
  if (!r) return s;
  if (r.theme === "dark" || r.theme === "light" || r.theme === "system") s.theme = r.theme;
  if (typeof r.dayStartHour === "number") s.dayStartHour = r.dayStartHour;
  if (typeof r.lockAfter === "number") s.lockAfter = r.lockAfter;
  return s;
}

/**
 * The new stores, built from the old ones. Stores that did not change shape
 * (photoData, the PIN) and those no longer shown (goals, old routines) are left
 * out here and stay where they are.
 */
export function upgradeRows(old: Rows): Rows {
  const kv = rows(old, "kv");
  return {
    products: rows(old, "products").map(convertProduct),
    tasks: seedTasks(),
    presets: PRESETS,
    events: [...rows(old, "events"), ...legacyEvents(old)],
    hairLogs: rows(old, "hairLogs").map(convertHairLog),
    skinLogs: rows(old, "skinLogs").map(convertSkinLog),
    photos: rows(old, "photos").map(convertPhoto),
    tanLogs: rows(old, "tanLogs"),
    kv: [
      ...kv.filter((k) => k.id !== "settings" && k.id !== "selftan"),
      { id: "settings", ...convertSettings(kv.find((k) => k.id === "settings"), kv.some((k) => k.id === "pin")) },
      { id: "selftan", ...DEFAULT_SELFTAN },
    ],
  };
}
