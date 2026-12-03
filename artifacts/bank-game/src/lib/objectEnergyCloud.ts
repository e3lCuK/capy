/**
 * Stored-energy notice on a field object.
 * The stroke appears at 5 seconds on every object. Its color follows the
 * stored mix: gold only when capital-backed seconds are more than half
 * of that stock. Current capital on the object does not recolor it.
 * The yard is gray either way. The day's preset is only the fill ceiling.
 */

import type { EconomyV2ExcessState, EconomyV3RootsState } from "@/lib/api";
import { dvorishcheColumnLiveSeconds } from "@/components/v2/DvorishcheExcessColumn";

/** Gold, red, or the yard's gray. */
export type EnergyOutlineTone = "gold" | "red" | "gray";

/** Five seconds of stored energy. The same bar for every field object. */
export const OBJECT_ENERGY_OUTLINE_MIN_SECONDS = 5;

/**
 * Gold requires a strict majority of capital-backed seconds.
 * Half, or less, stays red.
 */
export const OBJECT_ENERGY_OUTLINE_GOLD_SHARE = 0.5;

export type EnergyOriginSeconds = {
  freeSeconds?: number;
  backedSeconds?: number;
} | null | undefined;

/** Share of stored seconds that were formed with capital. Missing origin is 0. */
export function energyBackedShare(
  rootOrigin: EnergyOriginSeconds,
  reserveOrigin: EnergyOriginSeconds,
): number {
  const free =
    positiveSeconds(rootOrigin?.freeSeconds) +
    positiveSeconds(reserveOrigin?.freeSeconds);
  const backed =
    positiveSeconds(rootOrigin?.backedSeconds) +
    positiveSeconds(reserveOrigin?.backedSeconds);
  const total = free + backed;
  if (total <= 0) return 0;
  return backed / total;
}

/** Gold above half backed. At half, and below, the stroke stays red. */
export function objectEnergyOutlineTone(backedShare: number): EnergyOutlineTone {
  return backedShare > OBJECT_ENERGY_OUTLINE_GOLD_SHARE ? "gold" : "red";
}

/**
 * Hidden below 5 seconds. Otherwise gold or red from the stored mix
 * of the cell and the reserve. The live preset does not hide the stroke.
 */
export function resolveObjectEnergyOutline(
  energySeconds: number,
  rootOrigin?: EnergyOriginSeconds,
  reserveOrigin?: EnergyOriginSeconds,
): EnergyOutlineTone | null {
  if (!objectEnergyOutlineVisible(energySeconds)) return null;
  return objectEnergyOutlineTone(energyBackedShare(rootOrigin, reserveOrigin));
}

/**
 * Yard notice. Same 5 second stock check, gray either way.
 */
export function resolveYardEnergyOutline(
  energySeconds: number,
): "gray" | null {
  if (!objectEnergyOutlineVisible(energySeconds)) return null;
  return "gray";
}

function positiveSeconds(raw: unknown): number {
  const n = Number(raw);
  return Number.isFinite(n) && n > 0 ? n : 0;
}

/**
 * Stock inside one object: energy still in the cell plus energy already
 * moved into that object's reserve (the transferred timer).
 * A transfer subtracts from the cell and adds to the reserve, so the sum
 * counts each second once. Energy already spent out of the reserve is not
 * added back.
 */
export function objectEnergyStockSeconds(
  rootSeconds: unknown,
  reserveSeconds: unknown,
): number {
  return positiveSeconds(rootSeconds) + positiveSeconds(reserveSeconds);
}

/**
 * Current preset length. `basePresetSeconds` is the live shared preset
 * (5…25). `dailyCapSeconds` is the same value when the base field is absent.
 * Capacity (`effectivePresetSeconds`) is not the appearance threshold.
 */
export function resolveObjectEnergyPresetSeconds(
  v3Roots:
    | Pick<EconomyV3RootsState, "basePresetSeconds" | "dailyCapSeconds">
    | null
    | undefined,
): number {
  const base = Number(v3Roots?.basePresetSeconds);
  if (Number.isFinite(base) && base > 0) return base;
  const daily = Number(v3Roots?.dailyCapSeconds);
  if (Number.isFinite(daily) && daily > 0) return daily;
  return 0;
}

/** Visible once the object's stock reaches 5 seconds. Preset is ignored. */
export function objectEnergyCloudVisible(
  energySeconds: number,
  _presetSeconds?: number,
): boolean {
  return objectEnergyOutlineVisible(energySeconds);
}

function objectEnergyOutlineVisible(energySeconds: number): boolean {
  return energySeconds >= OBJECT_ENERGY_OUTLINE_MIN_SECONDS;
}

/**
 * Day's storage ceiling: base preset plus that day's visit bonus.
 * Day 1 is 21 when the base is 20. Not the appearance threshold.
 */
export function resolveObjectEnergyFillMaxSeconds(
  v3Roots:
    | Pick<
        EconomyV3RootsState,
        | "effectivePresetSeconds"
        | "basePresetSeconds"
        | "dailyCapSeconds"
        | "activeDailyBonusSeconds"
      >
    | null
    | undefined,
): number {
  const effective = Number(v3Roots?.effectivePresetSeconds);
  if (Number.isFinite(effective) && effective > 0) return effective;
  const base = resolveObjectEnergyPresetSeconds(v3Roots);
  const bonus = Number(v3Roots?.activeDailyBonusSeconds);
  const extra = Number.isFinite(bonus) && bonus > 0 ? bonus : 0;
  return base > 0 ? base + extra : 0;
}

/**
 * Fill is stock divided by the day's available maximum.
 * 21 of 21 is full. Extra seconds stay at 100%.
 */
export function objectEnergyCloudFillRatio(
  energySeconds: number,
  maxSeconds: number,
): number {
  const cap = Number(maxSeconds);
  const energy = Number(energySeconds);
  if (!Number.isFinite(cap) || cap <= 0) return 0;
  if (!Number.isFinite(energy) || energy <= 0) return 0;
  return Math.min(1, energy / cap);
}

export type DvorishcheEnergyCloudParts = {
  /** Seconds still sitting in the yard column. */
  cellSeconds: number;
  /** Seconds already moved onto the yard's Metelka timer. */
  reserveSeconds: number;
  /** Live excess preset T. Not a hardcoded 5. */
  presetSeconds: number;
};

/**
 * Yard stock for the energy notice.
 * The column read already subtracts the transferred reserve, so the two parts
 * are added back once. An active Metelka session has spent that stock.
 */
export function dvorishcheEnergyCloudParts(input: {
  excess?: EconomyV2ExcessState | null;
  reserveSeconds?: number;
  elapsedMs?: number;
}): DvorishcheEnergyCloudParts {
  const excess = input.excess;
  const presetRaw = Number(excess?.excessPresetSeconds);
  const presetSeconds =
    Number.isFinite(presetRaw) && presetRaw > 0 ? presetRaw : 0;
  if (excess?.session?.active === true) {
    return { cellSeconds: 0, reserveSeconds: 0, presetSeconds };
  }
  const live = dvorishcheColumnLiveSeconds(excess, input.elapsedMs ?? 0);
  const stored = Math.max(0, Number(input.reserveSeconds) || 0);
  const reserveSeconds = Math.min(stored, live);
  return {
    cellSeconds: Math.max(0, live - reserveSeconds),
    reserveSeconds,
    presetSeconds,
  };
}
