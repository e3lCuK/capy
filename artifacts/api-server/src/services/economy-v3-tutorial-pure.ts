/**
 * Pure Economy v3 Tutorial grant helpers (no DB).
 */

import {
  clampReserveSeconds,
  clampRootSeconds,
  V3_SEGMENT_SECONDS,
} from "./economy-v3-roots";
import {
  tutorialFertilizerStorageCapacity,
  V3_TUTORIAL_WAREHOUSE_BOOST_SECONDS,
} from "./economy-v3-effective-capacity";

/** Tutorial grants two segments per root (matches 10s mini-activities). */
export const V3_TUTORIAL_ROOT_SECONDS = V3_SEGMENT_SECONDS * 2; // 10

/**
 * Collect uses the seconds that are actually on the root.
 * The retired intro grant no longer floors a cell up to 10s.
 */
export function forceTutorialRootFillSeconds(
  secRaw: unknown,
  _options: { transferred: boolean; isCollecting: boolean },
): number {
  return Math.max(0, Math.floor(Number(secRaw) || 0));
}

/**
 * The intro used to leave exactly 5s or 10s on water before the factory
 * existed. Drop that leftover when water was never played and nothing has
 * been collected into its reserve. Rocket rows and later clock seconds stay.
 */
export function stripRetiredTutorialWaterGrant(
  rootWaterSeconds: number,
  reserveWaterSeconds: number,
  waterCareFinished: boolean,
): number {
  const sec = Math.max(0, Math.floor(Number(rootWaterSeconds) || 0));
  if (waterCareFinished) return sec;
  const reserve = Math.max(0, Math.floor(Number(reserveWaterSeconds) || 0));
  if (reserve > 0) return sec;
  if (sec === V3_SEGMENT_SECONDS || sec === V3_TUTORIAL_ROOT_SECONDS) return 0;
  return sec;
}

/**
 * Fill the warehouse cell row for the tutorial accelerator.
 * Sets the fertilizer root to one full row (25s) and leaves water, sun,
 * reserves, and the generation clock alone.
 */
export function grantTutorialWarehouseBoostPure(input: {
  rootFertilizerSeconds: number;
  reserveFertilizerSeconds: number;
  effectivePresetSeconds: number;
}): { rootFertilizerSeconds: number; changed: boolean } {
  const cap = tutorialFertilizerStorageCapacity(input.effectivePresetSeconds);
  const reserve = Math.min(
    cap,
    Math.max(0, Math.floor(Number(input.reserveFertilizerSeconds) || 0)),
  );
  const current = Math.min(
    cap,
    clampRootSeconds(input.rootFertilizerSeconds, cap),
  );
  const target = Math.min(
    V3_TUTORIAL_WAREHOUSE_BOOST_SECONDS,
    Math.max(0, cap - reserve),
  );
  if (current >= target) {
    return { rootFertilizerSeconds: current, changed: false };
  }
  return { rootFertilizerSeconds: target, changed: true };
}

/**
 * Fill the apple-tree cell row for the tutorial accelerator.
 * Same full row as the warehouse rocket, on the sun root only.
 */
export function grantTutorialAppleBoostPure(input: {
  rootSunSeconds: number;
  reserveSunSeconds: number;
  effectivePresetSeconds: number;
}): { rootSunSeconds: number; changed: boolean } {
  const boosted = grantTutorialWarehouseBoostPure({
    rootFertilizerSeconds: input.rootSunSeconds,
    reserveFertilizerSeconds: input.reserveSunSeconds,
    effectivePresetSeconds: input.effectivePresetSeconds,
  });
  return {
    rootSunSeconds: boosted.rootFertilizerSeconds,
    changed: boosted.changed,
  };
}

/**
 * Fill the factory cell row for the tutorial accelerator.
 * Same full row as the warehouse rocket, on the water root only.
 */
export function grantTutorialFactoryBoostPure(input: {
  rootWaterSeconds: number;
  reserveWaterSeconds: number;
  effectivePresetSeconds: number;
}): { rootWaterSeconds: number; changed: boolean } {
  const boosted = grantTutorialWarehouseBoostPure({
    rootFertilizerSeconds: input.rootWaterSeconds,
    reserveFertilizerSeconds: input.reserveWaterSeconds,
    effectivePresetSeconds: input.effectivePresetSeconds,
  });
  return {
    rootWaterSeconds: boosted.rootFertilizerSeconds,
    changed: boosted.changed,
  };
}

/**
 * Do not invent reserve seconds. A sun cell row still caps the reserve to the
 * room beside the root, and a finished sun catch drops a leftover ≤ 10s.
 */
export function topUpTutorialReservesPure(input: {
  reserveWaterSeconds: number;
  reserveSunSeconds: number;
  reserveFertilizerSeconds: number;
  effectivePresetSeconds: number;
  tutorialRootSeconds?: number;
  /** Seconds still sitting on the sun root. A leftover cell row must not be topped up. */
  rootSunSeconds?: number;
  /** Stage-8 sun catch is over. Do not refill the reserve, and drop a leftover ≤ 10s. */
  sunCareFinished?: boolean;
}): {
  reserveWaterSeconds: number;
  reserveSunSeconds: number;
  reserveFertilizerSeconds: number;
  changed: boolean;
} {
  const capacity = Math.max(
    1,
    Math.floor(Number(input.effectivePresetSeconds) || 1),
  );
  const target = Math.min(
    capacity,
    Math.max(
      1,
      Math.floor(Number(input.tutorialRootSeconds) || V3_TUTORIAL_ROOT_SECONDS),
    ),
  );
  const reserveWaterSeconds = clampReserveSeconds(
    input.reserveWaterSeconds,
    capacity,
  );
  const rootSun = Math.max(0, Math.floor(Number(input.rootSunSeconds) || 0));
  // Apple-tree cells are collected 5s at a time, same as the warehouse.
  // While any of that row is still on the root, keep the reserve inside the
  // room beside those cells. Do not add seconds that were never collected.
  let reserveSunSeconds = clampReserveSeconds(
    input.reserveSunSeconds,
    capacity,
  );
  if (rootSun > 0) {
    const room = Math.max(0, V3_TUTORIAL_WAREHOUSE_BOOST_SECONDS - rootSun);
    if (reserveSunSeconds > room) reserveSunSeconds = room;
  }
  if (
    input.sunCareFinished === true &&
    reserveSunSeconds > 0 &&
    reserveSunSeconds <= target
  ) {
    reserveSunSeconds = 0;
  }
  // Warehouse cells are collected 5s at a time. Do not invent a 6th cell.
  const reserveFertilizerSeconds = clampReserveSeconds(
    input.reserveFertilizerSeconds,
    capacity,
  );
  return {
    reserveWaterSeconds,
    reserveSunSeconds,
    reserveFertilizerSeconds,
    changed:
      reserveWaterSeconds !==
        clampReserveSeconds(input.reserveWaterSeconds, capacity) ||
      reserveSunSeconds !==
        clampReserveSeconds(input.reserveSunSeconds, capacity) ||
      reserveFertilizerSeconds !==
        clampReserveSeconds(input.reserveFertilizerSeconds, capacity),
  };
}

/**
 * Lesson sun already paid XP and apples. Close that cycle on tutorial
 * finish unless a Care activity is still being played or the cycle was claimed.
 */
export function shouldCloseTutorialCareCycle(input: {
  activityStatus: string | null;
  sunCompleted: boolean;
  claimedAt: Date | string | null;
  /** Live claim stores growth. The lesson stamp stores 0. */
  claimedTreeGrowth?: number | null;
}): boolean {
  if (input.sunCompleted !== true) return false;
  if (input.activityStatus === "active") return false;
  const growth = Number(input.claimedTreeGrowth ?? 0);
  if (input.claimedAt != null && Number.isFinite(growth) && growth > 0) {
    return false;
  }
  return true;
}

/**
 * Old lesson sun wrote `claimed_xp` and the apples, but not `claimed_at`.
 * A later live claim must not pay that sun again. A live cycle leaves
 * `claimed_xp` null until the claim itself.
 */
export function tutorialSunRewardRecordedBeforeClaim(input: {
  claimedAt: unknown;
  claimedXp: unknown;
}): boolean {
  if (input.claimedAt != null && input.claimedAt !== "") return false;
  if (input.claimedXp == null || input.claimedXp === "") return false;
  const xp =
    typeof input.claimedXp === "number"
      ? input.claimedXp
      : Number(input.claimedXp);
  return Number.isFinite(xp) && xp >= 0;
}
