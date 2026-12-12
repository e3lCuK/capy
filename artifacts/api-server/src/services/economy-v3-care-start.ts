/**
 * Economy v3 Care activity start — debit one activity reserve and open a session.
 * Opens Care cycle journal on sun start; only sun is locked until shovel ack.
 */

import { pool } from "@workspace/db";
import {
  isEconomyV2TutorialActive,
  loadCapitalForUser,
} from "./economy-v2-energy-settle";
import {
  factoryPublicFromRow,
  parseFactoryCharge,
  planFactoryWaterStart,
  resolveFactoryStageFromLifetime,
} from "./economy-v3-juice-production";
import {
  isExcessAvailable,
  normalizeExcessSeconds,
} from "./economy-v2-excess";
import { resolvePersistedTreeStage } from "./economy-v3-apple-production";
import { V3_CARE_SESSION_AND_CYCLE_SELECT_COLUMNS } from "./economy-v3-care-columns";
import { mergeCycleEnergySnapshot } from "./economy-v3-energy-origin";
import {
  computeV3OrdinaryFullState,
  isV3SharedPoolEnergyAtMaximum,
} from "./economy-v3-excess-gate";
import {
  computeV3EffectivePresetSeconds,
  tutorialFertilizerStorageCapacity,
} from "./economy-v3-effective-capacity";
import { isEconomyV3RootsEnabled } from "./economy-v3-feature";
import { tutorialTimestampSet } from "./economy-v3-tutorial-reward";
import { isCareBlockedByMetelka } from "./economy-v3-metelka-cycle";
import {
  buildEconomyV3RootsPublicState,
  clampReserveSeconds,
  clampRootSeconds,
  normalizeDailyCap,
  isCareCycleActivityCompleted,
  isV3CareCycleShovelActivity,
  parseNullableTimestampMs,
  parseV3CareActivityStatus,
  parseV3CarePresetSeconds,
  startEconomyV3CareActivityPure,
  validateRootKind,
  type EconomyV3RootsPublicState,
  type EconomyV3RootsRow,
  type RootKind,
} from "./economy-v3-roots";
import { attachV3StateRevision } from "./economy-v3-state-revision";
import {
  settleEconomyV3RootsInTransaction,
  type EconomyV3DbClient,
} from "./economy-v3-roots-settle";

export class EconomyV3CareStartError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = "EconomyV3CareStartError";
    this.status = status;
    this.code = code;
  }
}

export type StartEconomyV3CareActivityResponse = {
  started: true;
  activity: RootKind;
  presetSeconds: number;
  spentSeconds: number;
  v3Roots: EconomyV3RootsPublicState;
  factory?: ReturnType<typeof factoryPublicFromRow>;
};

const V3_CARE_START_SELECT = `
  tutorial_done,
  tutorial_warehouse_lesson_at,
  streak_days,
  tree_stage,
  tree_growth_mm,
  apple_progress,
  v3_care_sun_session_stage,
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
  v2_excess_seconds,
  v2_excess_session_active,
  factory_loaded_apples,
  factory_juice_progress,
  factory_lifetime_juice,
  total_apples,
  ${V3_CARE_SESSION_AND_CYCLE_SELECT_COLUMNS.trim()}
`;

function httpStatusForStartCode(code: string): number {
  switch (code) {
    case "unknown_activity":
    case "invalid_preset":
    case "preset_below_min":
    case "preset_above_max":
    case "preset_above_daily_cap":
    case "insufficient_reserve":
      return 400;
    case "activity_in_progress":
    case "activity_awaiting_acknowledge":
    case "activity_already_completed":
    case "metelka_required_before_care":
    case "roots_collection_incomplete":
    case "factory_apples_required":
    case "factory_charge_short":
      return 409;
    default:
      return 400;
  }
}

/**
 * Settle then start one Care activity under FOR UPDATE.
 */
export async function startEconomyV3CareActivity(
  userId: string | number,
  activityRaw: unknown,
  presetSecondsRaw: unknown,
  nowMs: number = Date.now(),
): Promise<StartEconomyV3CareActivityResponse> {
  if (!isEconomyV3RootsEnabled()) {
    throw new EconomyV3CareStartError(
      403,
      "feature_disabled",
      "Economy v3 roots are disabled",
    );
  }

  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const gameRow = await client.query(
      `SELECT ${V3_CARE_START_SELECT}
       FROM game_state
       WHERE user_id = $1
       FOR UPDATE`,
      [String(userId)],
    );

    if (gameRow.rows.length === 0) {
      await client.query("ROLLBACK");
      throw new EconomyV3CareStartError(
        404,
        "not_found",
        "Game state not found",
      );
    }

    const locked = gameRow.rows[0] as EconomyV3RootsRow;
    const capital = await loadCapitalForUser(
      client as EconomyV3DbClient,
      userId,
    );

    await settleEconomyV3RootsInTransaction(
      client as EconomyV3DbClient,
      userId,
      locked,
      nowMs,
      capital,
    );

    // Same SoT as public metelkaCycle.careLocked / Metelka start card.
    const excessRow = locked as EconomyV3RootsRow & {
      v2_excess_seconds?: unknown;
      v2_excess_session_active?: unknown;
    };
    if (
      isCareBlockedByMetelka({
        excessAvailable: isExcessAvailable(
          normalizeExcessSeconds(excessRow.v2_excess_seconds),
        ),
        metelkaSessionActive:
          excessRow.v2_excess_session_active === true ||
          excessRow.v2_excess_session_active === "true" ||
          excessRow.v2_excess_session_active === 1 ||
          excessRow.v2_excess_session_active === "1",
      })
    ) {
      await client.query("COMMIT");
      throw new EconomyV3CareStartError(
        409,
        "metelka_required_before_care",
        "Clear excess with Metelka before starting Care",
      );
    }

    const basePresetSeconds = normalizeDailyCap(locked.v3_daily_cap_seconds);
    const effectivePresetSeconds = computeV3EffectivePresetSeconds({
      basePresetSeconds,
      streakDays: locked.streak_days,
    });
    const activityKind =
      validateRootKind(activityRaw) ? activityRaw : null;
    // Latch BEFORE spending the first sun activity — capacity path must see max pool.
    const openingCareCycle =
      activityKind === "sun" && locked.v3_care_cycle_status == null;
    const careHoldExcess = openingCareCycle
      ? computeV3OrdinaryFullState({
          reserveWaterSeconds: locked.v3_reserve_water_seconds,
          reserveSunSeconds: locked.v3_reserve_sun_seconds,
          reserveFertilizerSeconds: locked.v3_reserve_fertilizer_seconds,
          effectivePresetSeconds,
        }).ordinaryFull ||
        isV3SharedPoolEnergyAtMaximum({
          rootWaterSeconds: clampRootSeconds(
            locked.v3_root_water_seconds,
            effectivePresetSeconds,
          ),
          rootSunSeconds: clampRootSeconds(
            locked.v3_root_sun_seconds,
            effectivePresetSeconds,
          ),
          rootFertilizerSeconds: clampRootSeconds(
            locked.v3_root_fertilizer_seconds,
            effectivePresetSeconds,
          ),
          reserveWaterSeconds: locked.v3_reserve_water_seconds,
          reserveSunSeconds: locked.v3_reserve_sun_seconds,
          reserveFertilizerSeconds: locked.v3_reserve_fertilizer_seconds,
          rootCapacitySeconds: effectivePresetSeconds,
        })
      : locked.v3_care_hold_excess === true;
    const tutorialActive = isEconomyV2TutorialActive(locked.tutorial_done);
    if (
      tutorialActive &&
      activityKind === "fertilizer" &&
      tutorialTimestampSet(locked.tutorial_warehouse_lesson_at)
    ) {
      await client.query("COMMIT");
      throw new EconomyV3CareStartError(
        409,
        "tutorial_warehouse_lesson_done",
        "Tutorial warehouse lesson is already paid",
      );
    }
    const cellCapSeconds = tutorialActive
      ? tutorialFertilizerStorageCapacity(effectivePresetSeconds)
      : effectivePresetSeconds;
    const requestedPreset =
      parseV3CarePresetSeconds(presetSecondsRaw) ?? cellCapSeconds;
    const waterPlan =
      activityKind === "water"
        ? planFactoryWaterStart({
            charge: parseFactoryCharge(locked.factory_loaded_apples),
            stage: resolveFactoryStageFromLifetime(
              locked.factory_lifetime_juice,
            ),
            reserveSeconds: clampReserveSeconds(
              locked.v3_reserve_water_seconds,
              cellCapSeconds,
            ),
            requestedSeconds: requestedPreset,
          })
        : null;
    if (waterPlan && !waterPlan.ok) {
      await client.query("COMMIT");
      throw new EconomyV3CareStartError(
        409,
        waterPlan.code,
        waterPlan.message,
      );
    }

    const started = startEconomyV3CareActivityPure({
      activity: activityRaw,
      presetSeconds: waterPlan?.ok ? waterPlan.T : presetSecondsRaw,
      reserveWaterSeconds: clampReserveSeconds(
        locked.v3_reserve_water_seconds,
        cellCapSeconds,
      ),
      reserveSunSeconds: clampReserveSeconds(
        locked.v3_reserve_sun_seconds,
        cellCapSeconds,
      ),
      reserveFertilizerSeconds: clampReserveSeconds(
        locked.v3_reserve_fertilizer_seconds,
        cellCapSeconds,
      ),
      dailyCapSeconds: cellCapSeconds,
      careActivityStatus: parseV3CareActivityStatus(
        locked.v3_care_activity_status,
      ),
      careCycleActivityCompleted:
        activityKind != null &&
        isV3CareCycleShovelActivity(activityKind) &&
        isCareCycleActivityCompleted(locked, activityKind),
      nowMs,
      energyLedger: locked.v3_energy_ledger,
    });

    if (!started.ok) {
      await client.query("COMMIT");
      throw new EconomyV3CareStartError(
        httpStatusForStartCode(started.code),
        started.code,
        started.message,
      );
    }

    const bindCareCycle = started.activity === "sun";
    const cycleStartedAtExisting = parseNullableTimestampMs(
      locked.v3_care_cycle_started_at,
    );
    const cycleStartedAt =
      cycleStartedAtExisting == null
        ? started.careActivityStartedAt
        : cycleStartedAtExisting;

    const cycleEnergySnapshots = mergeCycleEnergySnapshot(
      locked.v3_care_cycle_energy_snapshots,
      started.activity,
      started.energySnapshot,
    );

    const persistedStage = resolvePersistedTreeStage({
      treeStage: locked.tree_stage,
      treeGrowthMm: locked.tree_growth_mm,
    });
    const snapshotSunStage = started.activity === "sun";

    await client.query(
      `UPDATE game_state
       SET v3_reserve_water_seconds = $2,
           v3_reserve_sun_seconds = $3,
           v3_reserve_fertilizer_seconds = $4,
           v3_care_activity_kind = $5,
           v3_care_activity_preset_seconds = $6,
           v3_care_activity_started_at = $7,
           v3_care_activity_status = $8,
           v3_care_activity_skill = NULL,
           v3_care_activity_finished_at = NULL,
           v3_care_activity_result = NULL,
           v3_care_cycle_started_at = CASE
             WHEN $11::boolean THEN COALESCE(v3_care_cycle_started_at, $9)
             ELSE v3_care_cycle_started_at
           END,
           v3_care_cycle_status = CASE
             WHEN NOT $11::boolean THEN v3_care_cycle_status
             WHEN v3_care_cycle_status IS NULL THEN 'in_progress'
             WHEN v3_care_cycle_status = 'finished' THEN v3_care_cycle_status
             ELSE COALESCE(v3_care_cycle_status, 'in_progress')
           END,
           v3_care_hold_excess = CASE
             WHEN $11::boolean AND v3_care_cycle_status IS NULL THEN $10
             ELSE v3_care_hold_excess
           END,
           v3_energy_ledger = $12::jsonb,
           v3_care_activity_energy_snapshot = $13::jsonb,
           v3_care_cycle_energy_snapshots = $14::jsonb,
           tree_stage = COALESCE(tree_stage, $15),
           v3_care_sun_session_stage = CASE
             WHEN $16::boolean THEN $15
             ELSE v3_care_sun_session_stage
           END,
           factory_loaded_apples = CASE
             WHEN $17::boolean THEN $18
             ELSE factory_loaded_apples
           END,
           factory_water_consumed_charge = CASE
             WHEN $17::boolean THEN $19
             ELSE factory_water_consumed_charge
           END,
           factory_water_session_stage = CASE
             WHEN $17::boolean THEN $20
             ELSE factory_water_session_stage
           END,
           updated_at = NOW()
       WHERE user_id = $1`,
      [
        String(userId),
        started.reserveWaterSeconds,
        started.reserveSunSeconds,
        started.reserveFertilizerSeconds,
        started.careActivityKind,
        started.careActivityPresetSeconds,
        new Date(started.careActivityStartedAt),
        started.careActivityStatus,
        new Date(cycleStartedAt),
        careHoldExcess,
        bindCareCycle,
        started.energyLedger,
        started.energySnapshot,
        cycleEnergySnapshots,
        persistedStage,
        snapshotSunStage,
        waterPlan?.ok === true,
        waterPlan?.ok ? waterPlan.nextCharge : 0,
        waterPlan?.ok ? waterPlan.consumed : 0,
        waterPlan?.ok ? waterPlan.stage : null,
      ],
    );
    if (waterPlan?.ok) {
      locked.factory_loaded_apples = waterPlan.nextCharge;
      locked.factory_water_consumed_charge = waterPlan.consumed;
      locked.factory_water_session_stage = waterPlan.stage;
    }

    locked.v3_reserve_water_seconds = started.reserveWaterSeconds;
    locked.v3_reserve_sun_seconds = started.reserveSunSeconds;
    locked.v3_reserve_fertilizer_seconds = started.reserveFertilizerSeconds;
    locked.v3_care_activity_kind = started.careActivityKind;
    locked.v3_care_activity_preset_seconds = started.careActivityPresetSeconds;
    locked.v3_care_activity_started_at = new Date(started.careActivityStartedAt);
    locked.v3_care_activity_status = started.careActivityStatus;
    locked.v3_care_activity_skill = null;
    locked.v3_care_activity_finished_at = null;
    locked.v3_energy_ledger = started.energyLedger;
    locked.v3_care_activity_energy_snapshot = started.energySnapshot;
    locked.v3_care_cycle_energy_snapshots = cycleEnergySnapshots;
    locked.tree_stage = persistedStage;
    if (snapshotSunStage) {
      locked.v3_care_sun_session_stage = persistedStage;
    }
    if (bindCareCycle) {
      locked.v3_care_cycle_started_at = new Date(cycleStartedAt);
      if (locked.v3_care_cycle_status !== "finished") {
        if (locked.v3_care_cycle_status == null) {
          locked.v3_care_hold_excess = careHoldExcess;
        }
        locked.v3_care_cycle_status =
          locked.v3_care_cycle_status == null
            ? "in_progress"
            : locked.v3_care_cycle_status;
      }
    }

    await attachV3StateRevision(client, userId, locked);
    await client.query("COMMIT");

    return {
      started: true,
      activity: started.activity,
      presetSeconds: started.presetSeconds,
      spentSeconds: started.presetSeconds,
      v3Roots: buildEconomyV3RootsPublicState(locked, {
        capital,
        streakDays: locked.streak_days,
      }),
      factory: factoryPublicFromRow(locked as unknown as Record<string, unknown>),
    };
  } catch (err) {
    if (!(err instanceof EconomyV3CareStartError)) {
      try {
        await client.query("ROLLBACK");
      } catch {
        // ignore
      }
    }
    throw err;
  } finally {
    client.release();
  }
}
