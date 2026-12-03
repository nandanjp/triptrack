/**
 * What an owner can choose for how a trip looks. Stored as these names, never
 * as markup, and imported by the SPA as well as the API (ADR-0003), so a
 * value the page can draw is the only kind the API will keep.
 */
export const TRIP_COLORS = ["orange", "yellow", "green", "blue", "purple", "pink", "red", "brown", "gray"] as const;

export const TRIP_ICONS = [
  "map",
  "plane",
  "train",
  "car",
  "ship",
  "backpack",
  "tent",
  "mountain",
  "palm",
  "snowflake",
  "sun",
  "city",
  "landmark",
  "food",
  "camera",
  "heart",
] as const;

export const TRIP_COVERS = ["route", "peaks", "waves", "skyline", "sunrise"] as const;

export type TripColor = (typeof TRIP_COLORS)[number];
export type TripIcon = (typeof TRIP_ICONS)[number];
export type TripCover = (typeof TRIP_COVERS)[number];

// Grey and brown are left out of the defaults: an unchosen colour is there to tell trips apart at a glance.
const VIVID: TripColor[] = ["orange", "yellow", "green", "blue", "purple", "pink", "red"];

/** The colour a trip has until someone picks one: always the same for the same trip. */
export function defaultTripColor(id: string): TripColor {
  let hash = 0;
  for (const ch of id) hash = (hash * 31 + ch.charCodeAt(0)) | 0;
  return VIVID[Math.abs(hash) % VIVID.length]!;
}
