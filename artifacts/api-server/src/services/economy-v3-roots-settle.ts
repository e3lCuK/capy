/**
 * Persist Economy v3 round-robin root generation.
 * Insurance deadline thaws transfer-freeze; cell energy is never auto-collected.
 * When all activity reserves are full, diverts generation into the existing
 * v2 excess ledger (v2_excess_seconds / elapsed / base_income).
 * Does not mutate Metelka session columns or Care.
 */

import { pool } from "@workspace/db";
import {
  loadCapitalForUser,
  isEconomyV2TutorialActive,
  type EconomyV2DbClient,
} from "./economy-v2-energy-settle";
import {
  farmCapitalTotal,
  farmRootCapitals,
  loadFarmCapitalForUser,
} from "./economy-v3-farm-capital";
import {
  buildEconomyV2ExcessFromRow,
  isExcessAvailable,
  normalizeExcessSeconds,
  type EconomyV2ExcessPublicState,
} from "./economy-v2-excess";
import {
  computeBaseIncomeForElapsedMs,
  normalizeExcessBaseIncome,
  normalizeExcessElapsedMs,
} from "./economy-v2-excess-income";
import {
  emptyObjectCycleProgress,
  migrateSharedProgressToObjects,
  readObjectCycleProgress,
} from "./economy-v3-object-cycles";
import { V3_CARE_SESSION_AND_CYCLE_SELECT_COLUMNS } from "./economy-v3-care-columns";
import {
  computeV3EffectivePresetSeconds,
  V3_EFFECTIVE_CAPACITY_MAX,
} from "./economy-v3-effective-capacity";
import { isEconomyV3RootsEnabled } from "./economy-v3-feature";
import { attachV3StateRevision } from "./economy-v3-state-revision";
import {
  buildEconomyV3RootsPublicState,
  clampReserveSeconds,
  clampRootSeconds,
  economyV3DayKeyUtc,
  normalizeDailyCap,
  normalizeGenerationProgress,
  normalizeGenerationRrCursor,
  normalizeTransferredRoots,
  parseNullableTimestampMs,
  parseV3CareCycleStatus,
  settleEconomyV3Roots,
  type EconomyV3AutoTransferPublic,
  type EconomyV3RootCapitals,
  type EconomyV3RootsPublicState,
  type EconomyV3RootsRow,
  type SettleEconomyV3RootsResult,
} from "./economy-v3-roots";
import { isV3CareCycleHoldingExcess } from "./economy-v3-excess-gate";
import {
  alignEnergyOriginLocation,
} from "./economy-v3-energy-origin";
import {
  advanceV3MetelkaCycleFlags,
  computeV3RootsFull,
  isV3RootTransferLockedByMetelka,
  readV3MetelkaCompletedForCycle,
  readV3MetelkaRequired,
} from "./economy-v3-metelka-cycle";
import {
  stripRetiredTutorialWaterGrant,
  topUpTutorialReservesPure,
} from "./economy-v3-tutorial-pure";
import { missedTutorialSunXp } from "./economy-v3-activity-rewards";
import { missedTutorialFactoryJuiceReward } from "./economy-v3-juice-production";
import { calcPlayerLevel } from "./economy-v2-care-xp";

export type EconomyV3DbClient = EconomyV2DbClient;

export type PersistedEconomyV3ExcessLedger = {
  excessSeconds: number;
  excessElapsedMs: number;
  excessBaseIncome: number;
  excess: EconomyV2ExcessPublicState;
};

export type PersistedEconomyV3Roots = SettleEconomyV3RootsResult & {
  snapshot: EconomyV3RootsPublicState;
  /** Present only when this settle request auto-collected cell energy. Always null. */
  autoTransfer: EconomyV3AutoTransferPublic | null;
  /** Present when this settle wrote the shared excess ledger. */
  excessLedger: PersistedEconomyV3ExcessLedger | null;
};

const V3_SETTLE_SELECT = `
  tutorial_done,
  streak_days,
  v3_root_water_seconds,
  v3_root_sun_seconds,
  v3_root_fertilizer_seconds,
  v3_reserve_water_seconds,
  v3_reserve_sun_seconds,
  v3_reserve_fertilizer_seconds,
  v3_daily_cap_seconds,
  v3_day_key,
  v3_generation_anchor_at,
  v3_generation_frozen_at,
  v3_insurance_deadline_at,
  v3_generation_progress,
  v3_free_generation_progress,
  v3_water_cycle_progress,
  v3_sun_cycle_progress,
  v3_fertilizer_cycle_progress,
  v3_generation_rr_cursor,
  v3_first_transferred_root,
  v3_transferred_roots,
  v3_metelka_required,
  v3_metelka_completed_for_cycle,
  v3_post_collect_pause,
  v2_excess_seconds,
  v2_excess_elapsed_ms,
  v2_excess_base_income,
  v2_excess_session_active,
  v2_excess_session_version,
  v2_excess_session_started_at,
  v2_excess_session_source_seconds,
  v2_excess_session_source_elapsed_ms,
  v2_excess_session_capital,
  v2_excess_session_base_income,
  v2_excess_session_base_web_cleared,
  v2_excess_session_base_web_collection_mode,
  v2_excess_session_base_income_applied,
  v2_excess_session_preset_seconds,
  v2_excess_session_rate,
  v2_excess_session_web_count,
  v2_excess_session_layout_seed,
  v2_excess_session_cleared_web_ids,
  v2_excess_session_finished_at,
  v2_excess_session_finish_reason,
  v2_excess_session_final_cleared_count,
  v2_excess_session_final_web_count,
  v2_excess_session_skill,
  v2_excess_session_xp_max,
  v2_excess_session_xp_raw,
  v2_excess_session_xp_awarded,
  v2_excess_session_xp_applied,
  v2_excess_session_gross_income,
  v2_excess_session_payment_factor,
  v2_excess_session_paid_income,
  v2_excess_session_income_applied,
  player_xp,
  player_level,
  ${V3_CARE_SESSION_AND_CYCLE_SELECT_COLUMNS.trim()}
`;

type EconomyV3SettleRow = EconomyV3RootsRow & {
  streak_days?: unknown;
  v2_excess_seconds?: unknown;
  v2_excess_elapsed_ms?: unknown;
  v2_excess_base_income?: unknown;
  v2_excess_session_active?: unknown;
  v2_excess_session_version?: unknown;
  v2_excess_session_started_at?: unknown;
  v2_excess_session_source_seconds?: unknown;
  v2_excess_session_source_elapsed_ms?: unknown;
  v2_excess_session_capital?: unknown;
  v2_excess_session_base_income?: unknown;
  v2_excess_session_base_web_cleared?: unknown;
  v2_excess_session_base_web_collection_mode?: unknown;
  v2_excess_session_base_income_applied?: unknown;
  v2_excess_session_preset_seconds?: unknown;
  v2_excess_session_rate?: unknown;
  v2_excess_session_web_count?: unknown;
  v2_excess_session_layout_seed?: unknown;
  v2_excess_session_cleared_web_ids?: unknown;
  v2_excess_session_finished_at?: unknown;
  v2_excess_session_finish_reason?: unknown;
  v2_excess_session_final_cleared_count?: unknown;
  v2_excess_session_final_web_count?: unknown;
  v2_excess_session_skill?: unknown;
  v2_excess_session_xp_max?: unknown;
  v2_excess_session_xp_raw?: unknown;
  v2_excess_session_xp_awarded?: unknown;
  v2_excess_session_xp_applied?: unknown;
  v2_excess_session_gross_income?: unknown;
  v2_excess_session_payment_factor?: unknown;
  v2_excess_session_paid_income?: unknown;
  v2_excess_session_income_applied?: unknown;
};

/**
 * Settle v3 roots inside an open transaction.
 * After generation settle, thaws insurance freeze when due without collecting
 * remaining cell energy. When ordinaryFull, accrues into the shared v2 excess ledger.
 * Capacity-normalize overflow and transfer overflow ADD to excess (never clear).
 * Caller must hold SELECT … FOR UPDATE on game_state for this user.
 */
export async function settleEconomyV3RootsInTransaction(
  client: EconomyV3DbClient,
  userId: string | number,
  lockedRow: EconomyV3SettleRow,
  nowMs: number = Date.now(),
  capital?: number,
  options?: {
    /**
     * Tutorial 12:00 wait expired — run main generation once without
     * completing the tutorial (fills root cells like live play).
     */
    forceGenerate?: boolean;
    /**
     * Debug fillToCapacity: never dump wait-clock / pause wall-time into
     * financial excessElapsedMs (keep the preserved ledger).
     */
    suppressExcessMinting?: boolean;
    /** K_total for excess income; defaults to tree / `capital`. */
    excessCapital?: number;
    /** Per-root T(K). Loaded from farm accounts when omitted. */
    rootCapitals?: EconomyV3RootCapitals;
  },
): Promise<PersistedEconomyV3Roots> {
  const resolvedCapital =
    capital !== undefined
      ? capital
      : await loadCapitalForUser(client, userId);
  const resolvedExcessCapital =
    options?.excessCapital != null && Number.isFinite(options.excessCapital)
      ? Number(options.excessCapital)
      : resolvedCapital;
  let resolvedRootCapitals = options?.rootCapitals;
  if (!resolvedRootCapitals) {
    const farm = await loadFarmCapitalForUser(client, userId);
    resolvedRootCapitals = farmRootCapitals(farm.capital);
  }

  const now = Number.isFinite(nowMs) ? Math.trunc(nowMs) : Date.now();
  const rowTutorialActive = isEconomyV2TutorialActive(lockedRow.tutorial_done);
  // forceGenerate: run main settle math during tutorial wait expiry, but never
  // thaw insurance freeze here (player still collects roots manually in the tutorial).
  const tutorialActive = options?.forceGenerate ? false : rowTutorialActive;
  const basePresetSeconds = normalizeDailyCap(lockedRow.v3_daily_cap_seconds);
  const streakDays = lockedRow.streak_days;
  const effectivePresetSeconds = computeV3EffectivePresetSeconds({
    basePresetSeconds,
    streakDays,
  });
  const excessBaseBefore = normalizeExcessBaseIncome(
    lockedRow.v2_excess_base_income,
  );

  const storedObjectProgress = readObjectCycleProgress({
    water: lockedRow.v3_water_cycle_progress,
    sun: lockedRow.v3_sun_cycle_progress,
    fertilizer: lockedRow.v3_fertilizer_cycle_progress,
  });
  const hadGenerationAnchor = lockedRow.v3_generation_anchor_at != null;
  const settled = settleEconomyV3Roots({
    rootWaterSeconds: clampRootSeconds(
      lockedRow.v3_root_water_seconds,
      V3_EFFECTIVE_CAPACITY_MAX,
    ),
    rootSunSeconds: clampRootSeconds(
      lockedRow.v3_root_sun_seconds,
      V3_EFFECTIVE_CAPACITY_MAX,
    ),
    rootFertilizerSeconds: clampRootSeconds(
      lockedRow.v3_root_fertilizer_seconds,
      V3_EFFECTIVE_CAPACITY_MAX,
    ),
    generationProgress: normalizeGenerationProgress(
      lockedRow.v3_generation_progress,
    ),
    freeGenerationProgress: normalizeGenerationProgress(
      lockedRow.v3_free_generation_progress,
    ),
    generationRrCursor: normalizeGenerationRrCursor(
      lockedRow.v3_generation_rr_cursor,
    ),
    generationAnchorAt: parseNullableTimestampMs(
      lockedRow.v3_generation_anchor_at,
    ),
    generationFrozenAt: parseNullableTimestampMs(
      lockedRow.v3_generation_frozen_at,
    ),
    dayKey:
      lockedRow.v3_day_key == null || String(lockedRow.v3_day_key).trim() === ""
        ? null
        : String(lockedRow.v3_day_key).trim(),
    capital: resolvedCapital,
    excessCapital: resolvedExcessCapital,
    rootCapitals: resolvedRootCapitals,
    nowMs: now,
    tutorialActive,
    // Tutorial wait expiry / debug fill: never dump wait-clock into excess.
    suppressExcessMinting:
      options?.forceGenerate === true || options?.suppressExcessMinting === true,
    transferredRoots: normalizeTransferredRoots(
      lockedRow.v3_transferred_roots,
    ),
    reserveWaterSeconds: clampReserveSeconds(
      lockedRow.v3_reserve_water_seconds,
      V3_EFFECTIVE_CAPACITY_MAX,
    ),
    reserveSunSeconds: clampReserveSeconds(
      lockedRow.v3_reserve_sun_seconds,
      V3_EFFECTIVE_CAPACITY_MAX,
    ),
    reserveFertilizerSeconds: clampReserveSeconds(
      lockedRow.v3_reserve_fertilizer_seconds,
      V3_EFFECTIVE_CAPACITY_MAX,
    ),
    dailyCapSeconds: basePresetSeconds,
    streakDays,
    excessSeconds: normalizeExcessSeconds(lockedRow.v2_excess_seconds),
    excessElapsedMs: normalizeExcessElapsedMs(lockedRow.v2_excess_elapsed_ms),
    // Capacity-path Care only: latch set at Care start when pool was max.
    careCycleHoldingExcess:
      !rowTutorialActive &&
      isV3CareCycleHoldingExcess({
        careCycleStatus: parseV3CareCycleStatus(
          lockedRow.v3_care_cycle_status,
        ),
        careHoldExcess: lockedRow.v3_care_hold_excess === true,
      }),
    careCycleStatus: parseV3CareCycleStatus(lockedRow.v3_care_cycle_status),
    postCollectPause: lockedRow.v3_post_collect_pause === true,
    energyLedger: lockedRow.v3_energy_ledger,
    ...(storedObjectProgress
      ? { objectProgress: storedObjectProgress }
      : {}),
  });
  // Null columns mean "not on independent cycles yet".
  // An existing profile that already had an anchor is migrated once from the
  // shared clock. A new profile, whose first allowed settle only plants the
  // anchor, starts the three cycles at 0 and never uses that shared clock.
  // Tutorial rows stay null so a forbidden interval is not opened early.
  const objectProgress =
    settled.objectProgress ??
    storedObjectProgress ??
    (!rowTutorialActive && hadGenerationAnchor
      ? migrateSharedProgressToObjects({
          generationProgress: settled.generationProgress,
          freeGenerationProgress: settled.freeGenerationProgress,
          capitals: resolvedRootCapitals,
          full: {
            water:
              settled.rootWaterSeconds + settled.reserveWaterSeconds >=
              settled.effectivePresetSeconds,
            sun:
              settled.rootSunSeconds + settled.reserveSunSeconds >=
              settled.effectivePresetSeconds,
            fertilizer:
              settled.rootFertilizerSeconds +
                settled.reserveFertilizerSeconds >=
              settled.effectivePresetSeconds,
          },
        })
      : !rowTutorialActive
        ? emptyObjectCycleProgress()
        : null);

  // Reserves stay at what was collected. A finished sun catch still drops a
  // leftover ≤ 10s. The retired intro grant on water is removed below.
  if (rowTutorialActive) {
    const sunCareFinished =
      lockedRow.v3_care_cycle_sun_completed === true ||
      lockedRow.v3_care_cycle_sun_completed === "true" ||
      lockedRow.v3_care_cycle_sun_completed === "t";
    const reserveSunBefore = Math.max(
      0,
      Math.floor(Number(settled.reserveSunSeconds) || 0),
    );
    const topped = topUpTutorialReservesPure({
      reserveWaterSeconds: settled.reserveWaterSeconds,
      reserveSunSeconds: settled.reserveSunSeconds,
      reserveFertilizerSeconds: settled.reserveFertilizerSeconds,
      effectivePresetSeconds,
      rootSunSeconds: settled.rootSunSeconds,
      sunCareFinished,
    });
    if (topped.changed) {
      let ledger = settled.energyLedger;
      ledger = alignEnergyOriginLocation(
        ledger,
        "water",
        "reserve",
        topped.reserveWaterSeconds,
        0,
      );
      ledger = alignEnergyOriginLocation(
        ledger,
        "sun",
        "reserve",
        topped.reserveSunSeconds,
        0,
      );
      ledger = alignEnergyOriginLocation(
        ledger,
        "fertilizer",
        "reserve",
        topped.reserveFertilizerSeconds,
        0,
      );
      settled.energyLedger = ledger;
      settled.reserveWaterSeconds = topped.reserveWaterSeconds;
      settled.reserveSunSeconds = topped.reserveSunSeconds;
      settled.reserveFertilizerSeconds = topped.reserveFertilizerSeconds;
      lockedRow.v3_reserve_water_seconds = topped.reserveWaterSeconds;
      lockedRow.v3_reserve_sun_seconds = topped.reserveSunSeconds;
      lockedRow.v3_reserve_fertilizer_seconds = topped.reserveFertilizerSeconds;
      if (sunCareFinished && topped.reserveSunSeconds === 0 && reserveSunBefore > 0) {
        settled.rootSunSeconds = 0;
        lockedRow.v3_root_sun_seconds = 0;
      }
    }
    const claimedRaw = lockedRow.v3_care_cycle_claimed_xp;
    const sunXp = missedTutorialSunXp({
      sunCompleted: sunCareFinished,
      alreadyRecorded: claimedRaw != null && claimedRaw !== "",
      presetSeconds: Math.max(
        0,
        Math.floor(Number(lockedRow.v3_care_cycle_sun_preset_seconds) || 0),
      ),
      skill01: Number(lockedRow.v3_care_cycle_sun_skill),
    });
    if (sunXp > 0) {
      const currentXp =
        parseInt(String(lockedRow.player_xp ?? "0"), 10) || 0;
      const nextXp = currentXp + sunXp;
      const nextLevel = calcPlayerLevel(nextXp);
      await client.query(
        `UPDATE game_state
         SET player_xp = $2,
             player_level = $3,
             v3_care_cycle_claimed_xp = $4,
             updated_at = NOW()
         WHERE user_id = $1`,
        [String(userId), nextXp, nextLevel, sunXp],
      );
      lockedRow.player_xp = nextXp;
      lockedRow.player_level = nextLevel;
      lockedRow.v3_care_cycle_claimed_xp = sunXp;
    }
    const waterCareFinished =
      lockedRow.v3_care_cycle_water_completed === true ||
      lockedRow.v3_care_cycle_water_completed === "true" ||
      lockedRow.v3_care_cycle_water_completed === "t";
    const strippedWater = stripRetiredTutorialWaterGrant(
      settled.rootWaterSeconds,
      settled.reserveWaterSeconds,
      waterCareFinished,
    );
    if (strippedWater !== settled.rootWaterSeconds) {
      settled.energyLedger = alignEnergyOriginLocation(
        settled.energyLedger,
        "water",
        "root",
        strippedWater,
        0,
      );
      settled.rootWaterSeconds = strippedWater;
      lockedRow.v3_root_water_seconds = strippedWater;
    }
    const stock = await client.query(
      `SELECT pending_base_reward,
              pending_bonus_reward,
              pending_income_object,
              total_apples,
              warehouse_capacity,
              warehouse_juice,
              warehouse_gear_count,
              factory_lifetime_juice
       FROM game_state
       WHERE user_id = $1`,
      [String(userId)],
    );
    const stockRow = stock.rows[0];
    const juiceBackfill =
      stockRow == null
        ? null
        : missedTutorialFactoryJuiceReward({
            waterCompleted: waterCareFinished,
            pendingBase: stockRow.pending_base_reward,
            pendingBonus: stockRow.pending_bonus_reward,
            pendingObject: stockRow.pending_income_object,
            apples: stockRow.total_apples,
            juice: stockRow.warehouse_juice,
            gearCount: stockRow.warehouse_gear_count,
            capacity: stockRow.warehouse_capacity,
            lifetimeJuice: stockRow.factory_lifetime_juice,
          });
    if (juiceBackfill != null) {
      await client.query(
        `UPDATE game_state
         SET pending_base_reward = $2,
             pending_bonus_reward = 0,
             pending_income_object = 'juice',
             total_apples = $3,
             warehouse_juice = $4,
             factory_lifetime_juice = $5,
             updated_at = NOW()
         WHERE user_id = $1`,
        [
          String(userId),
          juiceBackfill.pendingBase,
          juiceBackfill.apples,
          juiceBackfill.juice,
          juiceBackfill.lifetimeJuice,
        ],
      );
    }
  }

  const excessBaseIncrement = computeBaseIncomeForElapsedMs({
    capital: resolvedExcessCapital,
    elapsedMs: settled.excessElapsedMsGenerated,
  });
  const nextExcessBaseIncome = excessBaseBefore + excessBaseIncrement;

  // After generation: latch Metelka-required when all roots hit capacity.
  // (Auto-transfer may drain roots further below — re-advance after auto.)
  let metelkaRequired = readV3MetelkaRequired(lockedRow.v3_metelka_required);
  let metelkaCompletedForCycle = readV3MetelkaCompletedForCycle(
    lockedRow.v3_metelka_completed_for_cycle,
  );
  const cycleAfterSettle = advanceV3MetelkaCycleFlags({
    rootsFull: computeV3RootsFull({
      rootWaterSeconds: settled.rootWaterSeconds,
      rootSunSeconds: settled.rootSunSeconds,
      rootFertilizerSeconds: settled.rootFertilizerSeconds,
      capacitySeconds: effectivePresetSeconds,
    }),
    required: metelkaRequired,
    completedForCycle: metelkaCompletedForCycle,
  });
  metelkaRequired = cycleAfterSettle.required;
  metelkaCompletedForCycle = cycleAfterSettle.completedForCycle;

  const metelkaSessionActive =
    (lockedRow as { v2_excess_session_active?: unknown })
      .v2_excess_session_active === true;
  const transferLockedByMetelka = isV3RootTransferLockedByMetelka({
    required: metelkaRequired,
    completedForCycle: metelkaCompletedForCycle,
    excessAvailable: isExcessAvailable(settled.excessSeconds),
    metelkaSessionActive,
  });
  const frozenAtMs = parseNullableTimestampMs(
    lockedRow.v3_generation_frozen_at,
  );
  const deadlineAtMs = parseNullableTimestampMs(
    lockedRow.v3_insurance_deadline_at,
  );
  const thawInsurance =
    !rowTutorialActive &&
    !transferLockedByMetelka &&
    frozenAtMs != null &&
    deadlineAtMs != null &&
    now >= deadlineAtMs;

  // Always persist clamped reserves too — capacity-normalize may have reduced them.
  await client.query(
    `UPDATE game_state
     SET v3_root_water_seconds = $2,
         v3_root_sun_seconds = $3,
         v3_root_fertilizer_seconds = $4,
         v3_reserve_water_seconds = $5,
         v3_reserve_sun_seconds = $6,
         v3_reserve_fertilizer_seconds = $7,
        v3_generation_progress = $8,
        v3_free_generation_progress = $18,
        v3_water_cycle_progress = COALESCE($20::numeric, v3_water_cycle_progress),
        v3_sun_cycle_progress = COALESCE($21::numeric, v3_sun_cycle_progress),
        v3_fertilizer_cycle_progress = COALESCE($22::numeric, v3_fertilizer_cycle_progress),
        v3_generation_rr_cursor = $9,
         v3_generation_anchor_at = $10,
         v3_day_key = $11,
         v2_excess_seconds = $12,
         v2_excess_elapsed_ms = $13,
         v2_excess_base_income = $14,
         v3_metelka_required = $15,
         v3_metelka_completed_for_cycle = $16,
         v3_energy_ledger = $17::jsonb,
         v3_generation_frozen_at = CASE WHEN $19 THEN NULL ELSE v3_generation_frozen_at END,
         v3_insurance_deadline_at = CASE WHEN $19 THEN NULL ELSE v3_insurance_deadline_at END,
         updated_at = NOW()
     WHERE user_id = $1`,
    [
      String(userId),
      settled.rootWaterSeconds,
      settled.rootSunSeconds,
      settled.rootFertilizerSeconds,
      settled.reserveWaterSeconds,
      settled.reserveSunSeconds,
      settled.reserveFertilizerSeconds,
      settled.generationProgress,
      settled.generationRrCursor,
      new Date(settled.generationAnchorAt),
      settled.dayKey,
      settled.excessSeconds,
      settled.excessElapsedMs,
      nextExcessBaseIncome,
      metelkaRequired,
      metelkaCompletedForCycle,
      settled.energyLedger,
      settled.freeGenerationProgress,
      thawInsurance,
      objectProgress ? String(objectProgress.water) : null,
      objectProgress ? String(objectProgress.sun) : null,
      objectProgress ? String(objectProgress.fertilizer) : null,
    ],
  );

  lockedRow.v3_root_water_seconds = settled.rootWaterSeconds;
  lockedRow.v3_root_sun_seconds = settled.rootSunSeconds;
  lockedRow.v3_root_fertilizer_seconds = settled.rootFertilizerSeconds;
  lockedRow.v3_reserve_water_seconds = settled.reserveWaterSeconds;
  lockedRow.v3_reserve_sun_seconds = settled.reserveSunSeconds;
  lockedRow.v3_reserve_fertilizer_seconds = settled.reserveFertilizerSeconds;
  lockedRow.v3_generation_progress = settled.generationProgress;
  lockedRow.v3_free_generation_progress = settled.freeGenerationProgress;
  if (objectProgress) {
    lockedRow.v3_water_cycle_progress = objectProgress.water;
    lockedRow.v3_sun_cycle_progress = objectProgress.sun;
    lockedRow.v3_fertilizer_cycle_progress = objectProgress.fertilizer;
  }
  lockedRow.v3_generation_rr_cursor = settled.generationRrCursor;
  lockedRow.v3_generation_anchor_at = new Date(settled.generationAnchorAt);
  lockedRow.v3_day_key = settled.dayKey;
  lockedRow.v2_excess_seconds = settled.excessSeconds;
  lockedRow.v2_excess_elapsed_ms = settled.excessElapsedMs;
  lockedRow.v2_excess_base_income = nextExcessBaseIncome;
  lockedRow.v3_metelka_required = metelkaRequired;
  lockedRow.v3_metelka_completed_for_cycle = metelkaCompletedForCycle;
  lockedRow.v3_energy_ledger = settled.energyLedger;
  if (thawInsurance) {
    lockedRow.v3_generation_frozen_at = null;
    lockedRow.v3_insurance_deadline_at = null;
  }

  const excess = buildEconomyV2ExcessFromRow({
    ...lockedRow,
    v2_excess_seconds: settled.excessSeconds,
    v2_excess_elapsed_ms: settled.excessElapsedMs,
    v2_excess_base_income: nextExcessBaseIncome,
  });

  await attachV3StateRevision(client, userId, lockedRow);

  const snapshot = buildEconomyV3RootsPublicState(lockedRow, {
    capital: resolvedCapital,
    rootCapitals: resolvedRootCapitals,
    nowMs: now,
    generatingExcess: settled.generatingExcess,
    excessAvailable: isExcessAvailable(settled.excessSeconds),
    metelkaRequired,
    metelkaCompletedForCycle,
    streakDays,
    metelkaSessionActive:
      (lockedRow as { v2_excess_session_active?: unknown })
        .v2_excess_session_active === true,
    metelkaPendingResult:
      (lockedRow as { v2_excess_session_finished_at?: unknown })
        .v2_excess_session_finished_at != null,
  });

  return {
    ...settled,
    snapshot,
    autoTransfer: null,
    excessLedger: {
      excessSeconds: settled.excessSeconds,
      excessElapsedMs: settled.excessElapsedMs,
      excessBaseIncome: nextExcessBaseIncome,
      excess,
    },
  };
}

/**
 * Begin/commit settle for GET /game/state (and future callers).
 * No-op when feature flag is off — returns null without touching the DB.
 */
export async function settleAndPersistEconomyV3Roots(
  userId: string | number,
  nowMs: number = Date.now(),
): Promise<PersistedEconomyV3Roots | null> {
  if (!isEconomyV3RootsEnabled()) {
    return null;
  }

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const gameRow = await client.query(
      `SELECT ${V3_SETTLE_SELECT}
       FROM game_state
       WHERE user_id = $1
       FOR UPDATE`,
      [String(userId)],
    );

    if (gameRow.rows.length === 0) {
      await client.query("ROLLBACK");
      return null;
    }

    const locked = gameRow.rows[0] as EconomyV3SettleRow;
    const farm = await loadFarmCapitalForUser(
      client as EconomyV3DbClient,
      userId,
    );
    const persisted = await settleEconomyV3RootsInTransaction(
      client as EconomyV3DbClient,
      userId,
      locked,
      nowMs,
      farm.capital.tree,
      {
        excessCapital: farmCapitalTotal(farm.capital),
        rootCapitals: farmRootCapitals(farm.capital),
      },
    );
    await client.query("COMMIT");
    return persisted;
  } catch (err) {
    try {
      await client.query("ROLLBACK");
    } catch {
      // ignore rollback errors
    }
    throw err;
  } finally {
    client.release();
  }
}

/** Test helper: UTC day key for a fixed nowMs. */
export function economyV3DayKeyForTests(nowMs: number): string {
  return economyV3DayKeyUtc(nowMs);
}
