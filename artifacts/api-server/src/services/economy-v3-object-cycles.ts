/**
 * Independent energy cycles for the apple tree (sun), warehouse (fertilizer)
 * and factory (water). Each object advances by elapsed / T(its own K).
 * Whole seconds stay on that object. A full pool zeroes only that fraction.
 */

import { secondsPerGameSecondForCapital, excessLedgerSecondsFromElapsedMs } from "./economy-v2";
import { v3SharedPoolRootFreeRoom } from "./economy-v3-effective-capacity";

export const V3_OBJECT_CYCLE_KINDS = ["water", "sun", "fertilizer"] as const;
export type RootKind = (typeof V3_OBJECT_CYCLE_KINDS)[number];

function normalizeGenerationProgress(raw: unknown): number {
  const n = typeof raw === "number" ? raw : parseFloat(String(raw ?? "0"));
  if (!Number.isFinite(n) || n <= 0) return 0;
  if (n < 1) return n;
  const frac = n - Math.floor(n);
  return frac < 1 ? frac : 0;
}

export type ObjectCycleProgress = Record<RootKind, number>;

export type ObjectCycleCapitals = Record<RootKind, number>;

const EMPTY_PROGRESS: ObjectCycleProgress = {
  water: 0,
  sun: 0,
  fertilizer: 0,
};

export function emptyObjectCycleProgress(): ObjectCycleProgress {
  return { ...EMPTY_PROGRESS };
}

export function readObjectCycleProgress(raw: {
  water?: unknown;
  sun?: unknown;
  fertilizer?: unknown;
}): ObjectCycleProgress | null {
  if (raw.water == null || raw.sun == null || raw.fertilizer == null) {
    return null;
  }
  return {
    water: normalizeGenerationProgress(raw.water),
    sun: normalizeGenerationProgress(raw.sun),
    fertilizer: normalizeGenerationProgress(raw.fertilizer),
  };
}

/**
 * One-time split of the shared clocks. Full pools become 0.
 * A second call with the already-split values is not this function's job;
 * callers skip it once the columns are non-null.
 */
export function migrateSharedProgressToObjects(input: {
  generationProgress: number;
  freeGenerationProgress: number;
  capitals: ObjectCycleCapitals;
  full: Record<RootKind, boolean>;
}): ObjectCycleProgress {
  const gold = normalizeGenerationProgress(input.generationProgress);
  const free = normalizeGenerationProgress(input.freeGenerationProgress);
  const allFree =
    input.capitals.water <= 0 &&
    input.capitals.sun <= 0 &&
    input.capitals.fertilizer <= 0;
  const out = emptyObjectCycleProgress();
  for (const kind of V3_OBJECT_CYCLE_KINDS) {
    if (input.full[kind]) {
      out[kind] = 0;
      continue;
    }
    if (input.capitals[kind] > 0 || allFree) out[kind] = gold;
    else out[kind] = free;
  }
  return out;
}

export type AccruedObject = {
  rootSeconds: number;
  progress: number;
  awarded: number;
  /**
   * Wall seconds from the start of the window until this object hit its cap.
   * 0 when it was already full. Null when it still had room at the end.
   */
  filledAtSeconds: number | null;
};

export function accrueIndependentObject(input: {
  progress: number;
  capital: number;
  elapsedSeconds: number;
  rootSeconds: number;
  reserveSeconds: number;
  capacitySeconds: number;
  /** Transferred / paused: the fraction stays, no seconds are minted. */
  frozen?: boolean;
}): AccruedObject {
  const progress = normalizeGenerationProgress(input.progress);
  const rootSeconds = Math.max(0, Math.floor(Number(input.rootSeconds) || 0));
  const room = v3SharedPoolRootFreeRoom({
    rootSeconds,
    reserveSeconds: input.reserveSeconds,
    capacitySeconds: input.capacitySeconds,
  });
  if (room <= 0) {
    return {
      rootSeconds,
      progress: 0,
      awarded: 0,
      filledAtSeconds: 0,
    };
  }
  if (input.frozen) {
    return {
      rootSeconds,
      progress,
      awarded: 0,
      filledAtSeconds: null,
    };
  }
  const elapsed =
    Number.isFinite(input.elapsedSeconds) && input.elapsedSeconds > 0
      ? input.elapsedSeconds
      : 0;
  const cycle = secondsPerGameSecondForCapital(input.capital);
  if (!(cycle > 0) || !Number.isFinite(cycle) || elapsed <= 0) {
    return {
      rootSeconds,
      progress,
      awarded: 0,
      filledAtSeconds: null,
    };
  }
  const total = progress + elapsed / cycle;
  const whole = Math.floor(total);
  const fraction = total - whole;
  if (whole <= 0) {
    return {
      rootSeconds,
      progress: fraction,
      awarded: 0,
      filledAtSeconds: null,
    };
  }
  if (whole < room) {
    return {
      rootSeconds: rootSeconds + whole,
      progress: fraction,
      awarded: whole,
      filledAtSeconds: null,
    };
  }
  return {
    rootSeconds: rootSeconds + room,
    progress: 0,
    awarded: room,
    filledAtSeconds: (room - progress) * cycle,
  };
}

export type IndependentCycleSettle = {
  rootWaterSeconds: number;
  rootSunSeconds: number;
  rootFertilizerSeconds: number;
  objectProgress: ObjectCycleProgress;
  awarded: ObjectCycleProgress;
  /**
   * Wall seconds after which every K>0 object is full.
   * Null when excess must not run (no capital, or a K>0 object is still open).
   */
  excessAfterSeconds: number | null;
  excessGenerated: number;
  excessElapsedMs: number;
};

export function settleIndependentObjectCycles(input: {
  elapsedSeconds: number;
  capitals: ObjectCycleCapitals;
  /** Farm total. Excess stays closed at 0. */
  excessCapital: number;
  progress: ObjectCycleProgress;
  rootWaterSeconds: number;
  rootSunSeconds: number;
  rootFertilizerSeconds: number;
  reserveWaterSeconds: number;
  reserveSunSeconds: number;
  reserveFertilizerSeconds: number;
  capacitySeconds: number;
  transferred?: ReadonlySet<RootKind> | readonly RootKind[];
  /**
   * Care latched at a full capital pool: K>0 objects do not refill,
   * and the whole window can mint excess.
   */
  careHoldExcess?: boolean;
  suppressExcess?: boolean;
}): IndependentCycleSettle {
  const elapsed =
    Number.isFinite(input.elapsedSeconds) && input.elapsedSeconds > 0
      ? input.elapsedSeconds
      : 0;
  const transferred = new Set(input.transferred ?? []);
  const roots = {
    water: input.rootWaterSeconds,
    sun: input.rootSunSeconds,
    fertilizer: input.rootFertilizerSeconds,
  };
  const reserves = {
    water: input.reserveWaterSeconds,
    sun: input.reserveSunSeconds,
    fertilizer: input.reserveFertilizerSeconds,
  };
  const awarded = emptyObjectCycleProgress();
  const progress = emptyObjectCycleProgress();
  const fillAt: Record<RootKind, number | null> = {
    water: null,
    sun: null,
    fertilizer: null,
  };
  const backed: RootKind[] = [];

  for (const kind of V3_OBJECT_CYCLE_KINDS) {
    const capital = Math.max(0, Number(input.capitals[kind]) || 0);
    if (capital > 0) backed.push(kind);
    const holdCapital =
      input.careHoldExcess === true && capital > 0;
    const accrued = accrueIndependentObject({
      progress: input.progress[kind],
      capital,
      elapsedSeconds: elapsed,
      rootSeconds: roots[kind],
      reserveSeconds: reserves[kind],
      capacitySeconds: input.capacitySeconds,
      frozen: transferred.has(kind) || holdCapital,
    });
    roots[kind] = accrued.rootSeconds;
    progress[kind] = accrued.progress;
    awarded[kind] = accrued.awarded;
    fillAt[kind] = accrued.filledAtSeconds;
  }

  let excessAfterSeconds: number | null = null;
  const kTotal = Number(input.excessCapital);
  if (input.suppressExcess === true || !(kTotal > 0) || backed.length === 0) {
    excessAfterSeconds = null;
  } else if (input.careHoldExcess === true) {
    excessAfterSeconds = 0;
  } else {
    let last = 0;
    let open = false;
    for (const kind of backed) {
      const at = fillAt[kind];
      if (at == null) {
        open = true;
        break;
      }
      if (at > last) last = at;
    }
    excessAfterSeconds = open ? null : last;
  }

  const excessElapsedSeconds =
    excessAfterSeconds == null
      ? 0
      : Math.max(0, elapsed - excessAfterSeconds);
  const excessElapsedMs = excessElapsedSeconds * 1000;
  const excessGenerated =
    excessElapsedMs > 0 ? excessLedgerSecondsFromElapsedMs(excessElapsedMs) : 0;

  return {
    rootWaterSeconds: roots.water,
    rootSunSeconds: roots.sun,
    rootFertilizerSeconds: roots.fertilizer,
    objectProgress: progress,
    awarded,
    excessAfterSeconds,
    excessGenerated,
    excessElapsedMs,
  };
}
