/**
 * Metelka button fill — same 25s visual scale as Care activity cards and the
 * grey stem, so transferring 5s is a visible 20% wash (not 1/22 ≈ 4.5%).
 *
 * T ∈ [5,25] comes from backend excessPresetSeconds (or locked session.presetSeconds).
 * Never use floor(excessSeconds): the ledger is unlimited game-seconds; T is derived from n.
 *
 * fill = min(T / 25, 21/22) — last slot unreachable so the icon never looks 100%.
 */

/** Cap divisor; last slot unreachable so the icon never looks 100% full. */
export const METELKA_FILL_DIVISIONS = 22;

export const METELKA_PRESET_MIN_SECONDS = 5;
export const METELKA_PRESET_MAX_SECONDS = 25;

/** Max reachable fill = 21/22 (preset 25). */
export const METELKA_FILL_MAX_VISUAL =
  (METELKA_PRESET_MAX_SECONDS - 4) / METELKA_FILL_DIVISIONS;

function clampMetelkaFill(raw: number): number {
  if (!Number.isFinite(raw) || raw <= 0) return 0;
  return Math.min(METELKA_FILL_MAX_VISUAL, raw);
}

/**
 * Clamp a Metelka duration preset into the visual 5…25 band.
 * Returns null when missing / below unlock.
 */
export function metelkaVisualPresetSeconds(
  presetSeconds: number,
): number | null {
  const n = Number(presetSeconds);
  if (!Number.isFinite(n) || n < METELKA_PRESET_MIN_SECONDS) return null;
  return Math.min(
    METELKA_PRESET_MAX_SECONDS,
    Math.max(METELKA_PRESET_MIN_SECONDS, Math.round(n)),
  );
}

/** presetIndex for T in 5…25 → 1…21. Invalid → 0. */
export function metelkaPresetIndex(presetSeconds: number): number {
  const visual = metelkaVisualPresetSeconds(presetSeconds);
  if (visual == null) return 0;
  return visual - 4;
}

/**
 * Soft fill for the Metelka button from economy preset T (not excess ledger).
 * Same 25s scale as Care reserves: T=5 → 20%.
 */
export function metelkaFillProgress(presetSeconds: number): number {
  const visual = metelkaVisualPresetSeconds(presetSeconds);
  if (visual == null) return 0;
  return clampMetelkaFill(visual / METELKA_PRESET_MAX_SECONDS);
}

/**
 * Button fill from collected reserve: 1s = 4%, T=5 = 20% (Care-scale).
 */
export function metelkaReserveFillProgress(reserveSeconds: number): number {
  const n = Number(reserveSeconds);
  if (!Number.isFinite(n) || n < 1) return 0;
  return clampMetelkaFill(n / METELKA_PRESET_MAX_SECONDS);
}

export const getMetelkaFillProgress = metelkaFillProgress;
