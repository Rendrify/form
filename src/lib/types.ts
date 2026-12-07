export type ID = string;

export const PRODUCT_CATEGORIES = [
  "Hair styling",
  "Hair care",
  "Tools",
  "Skincare",
  "Shaving",
  "Fragrance",
  "Body",
  "Other",
] as const;
export type ProductCategory = (typeof PRODUCT_CATEGORIES)[number];

export const FREQUENCIES = [
  "Daily",
  "Several times a week",
  "Weekly",
  "Occasionally",
  "As needed",
] as const;
export type Frequency = (typeof FREQUENCIES)[number];

export interface Product {
  id: ID;
  name: string;
  brand: string;
  category: ProductCategory;
  image?: string; // resized JPEG data URL
  instructions: string;
  amountPerUse: string;
  frequency: Frequency;
  stock: number; // percent remaining, 0-100
  units: number; // containers owned
  notes: string;
  createdAt: number;
  /** When the user started using it. Used to compare skin entries before and after. */
  startedOn?: string;
}

export interface RoutineStep {
  id: ID;
  title: string;
  detail: string;
  productId?: ID;
  quantity?: string;
  durationMin: number;
  /** The user's own photo for a step with no product. Resized JPEG data URL. */
  image?: string;
}

export interface Routine {
  id: ID;
  name: string;
  time: string; // HH:MM
  days: number[]; // 0 = Monday
  enabled: boolean;
  steps: RoutineStep[];
  createdAt: number;
}

export interface Completion {
  id: string; // `${date}|${routineId}`
  date: string;
  routineId: ID;
  done: ID[];
  /** The routine's steps when this was last edited, so later edits don't rewrite history. */
  stepIds?: ID[];
  updatedAt: number;
}

export interface HairProductUse {
  productId: ID;
  quantity: string;
}

export const HAIR_STATES = ["Damp", "Towel-dried", "Dry"] as const;
export type HairState = (typeof HAIR_STATES)[number];

export interface HairRoutine {
  id: ID;
  name: string;
  hairState: HairState;
  products: HairProductUse[];
  technique: string;
  createdAt: number;
}

export const HAIR_METRICS = ["volume", "shine", "hold", "oiliness"] as const;
export type HairMetric = (typeof HAIR_METRICS)[number];
export const CHECKPOINTS = ["h0", "h4", "h8"] as const;
export type CheckpointKey = (typeof CHECKPOINTS)[number];
export const CHECKPOINT_LABEL: Record<CheckpointKey, string> = { h0: "0 h", h4: "4 h", h8: "8 h" };
export const CHECKPOINT_HOURS: Record<CheckpointKey, number> = { h0: 0, h4: 4, h8: 8 };

export interface HairCheckpoint {
  volume: number;
  shine: number;
  hold: number;
  oiliness: number;
  note: string;
  at: number;
}

export interface HairLog {
  id: ID;
  routineId: ID | null;
  routineName: string;
  date: string;
  startedAt: number;
  products: HairProductUse[];
  checkpoints: Partial<Record<CheckpointKey, HairCheckpoint>>;
  rating: number; // 0 = not rated
  notes: string;
  /** Conditions, recorded so comparisons can say when they were not alike. */
  washed?: boolean;
  experimentId?: ID;
  arm?: "A" | "B";
}

export interface SkinLog {
  id: ID;
  date: string;
  redness: number; // 0-5
  acne: number;
  dryness: number;
  productIds: ID[];
  notes: string;
  createdAt: number;
}

export const PHOTO_AREAS = ["Hair", "Face", "Skin", "Eyebrows", "Beard", "Body", "Other"] as const;
export type PhotoArea = (typeof PHOTO_AREAS)[number];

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
  data: string; // full-size JPEG data URL
}

export interface GroomingTask {
  id: ID;
  name: string;
  intervalDays: number;
  history: string[]; // ISO dates, ascending
  notes: string;
  createdAt: number;
}

export const GOAL_AREAS = ["Hair", "Skin", "Eyebrows", "Grooming", "General"] as const;
export type GoalArea = (typeof GOAL_AREAS)[number];

export interface Milestone {
  id: ID;
  text: string;
  done: boolean;
  doneOn?: string;
}

export interface Goal {
  id: ID;
  area: GoalArea;
  title: string;
  detail: string;
  targetDate: string;
  status: "active" | "paused" | "achieved";
  milestones: Milestone[];
  createdAt: number;
}

export interface Settings {
  theme: "dark" | "light" | "system";
  dayStartHour: number;
  remindersEnabled: boolean;
  remindRoutines: boolean;
  remindGrooming: boolean;
  /** Minutes in the background before the PIN is asked for again. */
  lockAfter: number;
}

export const DEFAULT_SETTINGS: Settings = {
  theme: "dark",
  dayStartHour: 4,
  remindersEnabled: false,
  remindRoutines: true,
  remindGrooming: true,
  lockAfter: 0,
};
