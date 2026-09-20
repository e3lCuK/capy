/**
 * Economy v3 activity palette.
 * Timer-capsule contrast: opaque rim (--ac) + 42% wash interior (flask fill).
 */

import type { EconomyV3RootKind } from "@/lib/api";

/**
 * Opaque rim / icon / transfer flight — button --ac and root border.
 */
export const V3_ACTIVITY_ENERGY_COLORS: Record<EconomyV3RootKind, string> = {
  water: "#ef4444",
  sun: "#ffc107",
  fertilizer: "#f0a020",
};

/** Button border / icon — identical to energy rim colors. */
export const V3_ACTIVITY_ACCENT_COLORS: Record<EconomyV3RootKind, string> =
  V3_ACTIVITY_ENERGY_COLORS;

/**
 * Interior fill — same activity hue as the rim, at flask wash strength (42%).
 * Excess/Metelka uses this language; pale cyan/yellow mixes were invisible
 * on the cream button (especially water / полив).
 */
export function v3ActivityFillWash(kind: EconomyV3RootKind): string {
  return `color-mix(in srgb, ${V3_ACTIVITY_ACCENT_COLORS[kind]} 42%, transparent)`;
}

export const V3_ACTIVITY_FILL_WASH_COLORS: Record<EconomyV3RootKind, string> = {
  water: v3ActivityFillWash("water"),
  sun: v3ActivityFillWash("sun"),
  fertilizer: v3ActivityFillWash("fertilizer"),
};

/**
 * Energy-cell fill — same interior wash as the activity button.
 * Empty cell shells are cream (`--field-caption-bg`), like an unfilled card.
 */
export const V3_ACTIVITY_CELL_WASH_COLORS: Record<EconomyV3RootKind, string> =
  V3_ACTIVITY_FILL_WASH_COLORS;

/** «Уход» shovel — opaque brown rim + lighter brown wash (same family as rim). */
export const V3_CARE_SHOVEL_RIM = "#92400e";
export const V3_CARE_SHOVEL_WASH = "rgba(196, 140, 96, 0.5)";

/** Metelka brush card — stone grey (same language as excess flask freeze). */
export const V3_METELKA_RIM = "#44403c";
export const V3_METELKA_WASH = "rgba(168, 162, 158, 0.5)";

/** Rim + interior wash for an activity button (same tokens as Metelka). */
export function v3ActivityChromeVars(kind: EconomyV3RootKind): {
  "--ac": string;
  "--ac-wash": string;
} {
  return {
    "--ac": V3_ACTIVITY_ACCENT_COLORS[kind],
    "--ac-wash": V3_ACTIVITY_FILL_WASH_COLORS[kind],
  };
}
