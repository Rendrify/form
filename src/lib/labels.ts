// Swedish names for the fixed choices. The stored values stay as they are, so
// existing records and backups keep working.

import type { Frequency, GoalArea, HairState, PhotoArea, ProductCategory } from "./types";

export const CATEGORY_LABEL: Record<ProductCategory, string> = {
  "Hair styling": "Styling",
  "Hair care": "Hårvård",
  Tools: "Verktyg",
  Skincare: "Hudvård",
  Shaving: "Rakning",
  Fragrance: "Doft",
  Body: "Kropp",
  Other: "Övrigt",
};

export const FREQUENCY_LABEL: Record<Frequency, string> = {
  Daily: "Dagligen",
  "Several times a week": "Flera gånger i veckan",
  Weekly: "Varje vecka",
  Occasionally: "Ibland",
  "As needed": "Vid behov",
};

export const HAIR_STATE_LABEL: Record<HairState, string> = {
  Damp: "Fuktigt hår",
  "Towel-dried": "Handdukstorrt hår",
  Dry: "Torrt hår",
};

export const GOAL_AREA_LABEL: Record<GoalArea, string> = {
  Hair: "Hår",
  Skin: "Hud",
  Eyebrows: "Ögonbryn",
  Grooming: "Skötsel",
  General: "Allmänt",
};

export const PHOTO_AREA_LABEL: Record<PhotoArea, string> = {
  Hair: "Hår",
  Face: "Ansikte",
  Skin: "Hud",
  Eyebrows: "Ögonbryn",
  Beard: "Skägg",
  Body: "Kropp",
  Other: "Övrigt",
};
