export type ID = string;

// ---------------------------------------------------------------------------
// The fixed structure: exactly three routines and exactly three categories.
// ---------------------------------------------------------------------------

export const ROUTINES = ["morgon", "kvall", "fixa"] as const;
export type RoutineKey = (typeof ROUTINES)[number];
export const ROUTINE_LABEL: Record<RoutineKey, string> = { morgon: "Morgon", kvall: "Kväll", fixa: "Fixa mig" };
export const ROUTINE_MINUTES: Record<RoutineKey, string> = { morgon: "10–15 min", kvall: "5–10 min", fixa: "15–25 min" };

export const CATEGORIES = ["hud", "har", "annat"] as const;
export type Category = (typeof CATEGORIES)[number];
export const CATEGORY_LABEL: Record<Category, string> = { hud: "Hud", har: "Hår", annat: "Annat" };

// ---------------------------------------------------------------------------
// Products
// ---------------------------------------------------------------------------

/** "confirm": reported earlier but not confirmed. Neither it nor "missing" is ever required. */
export type Ownership = "owned" | "confirm" | "missing";
export const OWNERSHIP_LABEL: Record<Ownership, string> = { owned: "Äger", confirm: "Bekräfta", missing: "Saknas" };

export interface Product {
  id: ID;
  name: string;
  brand: string;
  category: Category;
  /** A tool such as a hairdryer or brush, rather than something that gets used up. */
  tool?: boolean;
  image?: string;
  ownership: Ownership;
  purpose: string;
  quantity: string;
  instructions: string;
  frequency: string;
  warnings: string;
  notes: string;
  /** A medicinal product. Its tasks appear only while `inTreatment` is confirmed. */
  medication?: boolean;
  inTreatment?: boolean;
  /** Other names it has had, so imports can recognise it. */
  aliases?: string[];
  startedOn?: string;
  createdAt: number;
}

// ---------------------------------------------------------------------------
// Tasks: the steps of the three routines.
// ---------------------------------------------------------------------------

export type Schedule = { kind: "daily" } | { kind: "days"; days: number[] } | { kind: "asNeeded" };

export interface Task {
  id: ID;
  routine: RoutineKey;
  category: Category;
  order: number;
  title: string;
  productId?: ID;
  /** Products used together with the main one, e.g. a lotion the drops are mixed into. */
  withProductIds?: ID[];
  quantity: string;
  instructions: string;
  warnings: string;
  minutes: number;
  optional: boolean;
  enabled: boolean;
  schedule: Schedule;
  /**
   * The same act in another routine. How a completion carries over is decided
   * by SHARE_RULES, e.g. Self Tan once a day, brushing teeth within a few hours.
   */
  share?: string;
  special?: "selftan" | "medication";
  /** Fixa mig, Hår: the presets that include this step. Missing means all. */
  presets?: string[];
  presetOptional?: string[];
  presetQuantity?: Record<string, string>;
  /** Used instead while a medicinal treatment is active, e.g. a milder cleanse. */
  onTreatment?: { title: string; instructions: string; productId?: ID | null; warnings?: string };
  image?: string;
  createdAt: number;
}

export interface HairPreset {
  id: string;
  name: string;
  description: string;
  order: number;
}

export type EventStatus = "done" | "skipped" | "notNeeded";

/** One thing that happened to a task. Undoing deletes the event. */
export interface TaskEvent {
  id: ID;
  /** The logical day it counts towards. */
  date: string;
  /** When it actually happened. */
  at: number;
  taskId: ID;
  routine: RoutineKey;
  run: number;
  share?: string;
  status: EventStatus;
  title: string;
  productIds: ID[];
  legacy?: boolean;
}

// ---------------------------------------------------------------------------
// Self Tan
// ---------------------------------------------------------------------------

export interface SelfTanConfig {
  enabled: boolean;
  productId?: ID;
  mixProductId?: ID;
  drops: number;
  preferred: "morgon" | "fixa";
  phase: "build" | "maintain";
  /** Maintenance days, Monday = 0. */
  days: number[];
  paused: boolean;
  patchTestDone: boolean;
}

export const DEFAULT_SELFTAN: SelfTanConfig = {
  enabled: true,
  drops: 3,
  preferred: "morgon",
  phase: "build",
  days: [0, 2, 5],
  paused: false,
  patchTestDone: false,
};

export interface TanLog {
  id: ID;
  date: string;
  at: number;
  drops: number;
  phase: SelfTanConfig["phase"];
  /** 1 = lighter than wanted, 3 = right, 5 = darker than wanted */
  shade?: number;
  /** 0 = none, 5 = strong */
  irritation?: number;
  notes: string;
}

// ---------------------------------------------------------------------------
// Utveckling
// ---------------------------------------------------------------------------

export const HAIR_METRICS = ["volume", "hold", "shine", "natural", "greasiness"] as const;
export type HairMetric = (typeof HAIR_METRICS)[number];
export const HAIR_METRIC_LABEL: Record<HairMetric, string> = {
  volume: "Volym",
  hold: "Stadga",
  shine: "Lyster",
  natural: "Naturlig känsla",
  greasiness: "Flottighet",
};

export const CHECKPOINTS = ["h0", "h4", "h8"] as const;
export type CheckpointKey = (typeof CHECKPOINTS)[number];
export const CHECKPOINT_LABEL: Record<CheckpointKey, string> = { h0: "Direkt", h4: "Efter 4 h", h8: "Efter 8 h" };

export type HairRatings = Partial<Record<HairMetric, number>> & { at: number; note?: string };

export interface HairLog {
  id: ID;
  date: string;
  startedAt: number;
  preset: string;
  presetName: string;
  products: { productId: ID; quantity: string }[];
  technique: string;
  checkpoints: Partial<Record<CheckpointKey, HairRatings>>;
  notes: string;
  washed?: boolean;
}

export interface SkinLog {
  id: ID;
  date: string;
  redness?: number;
  dryness?: number;
  irritation?: number;
  acne?: number;
  /** Self Tan shade, 1 = lighter than wanted … 5 = darker than wanted */
  shade?: number;
  productIds: ID[];
  notes: string;
  createdAt: number;
}

export const PHOTO_AREAS = ["har", "hud", "brows", "helhet"] as const;
export type PhotoArea = (typeof PHOTO_AREAS)[number];
export const PHOTO_AREA_LABEL: Record<PhotoArea, string> = { har: "Hår", hud: "Hud", brows: "Ögonbryn", helhet: "Helhet" };

export interface Photo {
  id: ID;
  kind: "progress" | "reference";
  area: PhotoArea;
  date: string;
  note: string;
  thumb: string;
  width: number;
  height: number;
  createdAt: number;
}

export interface PhotoData {
  id: ID;
  data: string;
}

// ---------------------------------------------------------------------------
// Settings
// ---------------------------------------------------------------------------

export interface Settings {
  theme: "dark" | "light" | "system";
  /** Before this hour it still counts as the day before. */
  dayStartHour: number;
  times: { morgon: string; kvall: string };
  /** Minutes without use before the PIN is asked for again. 0 = as soon as the app is left. */
  lockAfter: number;
  defaultPreset: string;
  /** Whether the first-launch PIN question has been answered. */
  pinAsked: boolean;
}

export const DEFAULT_SETTINGS: Settings = {
  theme: "dark",
  dayStartHour: 4,
  times: { morgon: "09:00", kvall: "00:30" },
  lockAfter: 5,
  defaultPreset: "A",
  pinAsked: false,
};
