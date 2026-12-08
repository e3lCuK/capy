/**
 * Economy v3 Care activity finish — store skill, mark session completed,
 * and record the result in the Care cycle journal.
 */

import { pool } from "@workspace/db";
import {
  isEconomyV2TutorialActive,
  loadCapitalForUser,
} from "./economy-v2-energy-settle";
import { calcPlayerLevel } from "./economy-v2-care-xp";
import {
  computeV3ActivityIncomeFromOrigin,
  computeV3ActivityXp,
  computeV3ActivityGears,
} from "./economy-v3-activity-rewards";
import {
  clampTreeStage,
  computeSessionAppleAward,
  resolvePersistedTreeStage,
  resolveTreeStageFromGrowthMm,
} from "./economy-v3-apple-production";
import {
  applyTreeGrowthAward,
  computeEconomyV3TreeGrowth,
} from "./economy-v3-tree-growth";
import { parseEnergySpendSnapshot } from "./economy-v3-energy-origin";
import { V3_CARE_SESSION_AND_CYCLE_SELECT_COLUMNS } from "./economy-v3-care-columns";
import {
  buildV3CareActivityResult,
  parseV3CareActivityResult,
} from "./economy-v3-care-activity-result";
import { farmCapitalObjectForActivityKind } from "./economy-v3-farm-capital";
import { isEconomyV3RootsEnabled } from "./economy-v3-feature";
import {
  classifyUnmatchedTutorialUpdate,
  decideTutorialSunGrant,
  decideTutorialWarehouseGrant,
  decideTutorialWaterGrant,
  TUTORIAL_SUN_REWARD_UPDATE_SQL,
  TUTORIAL_WAREHOUSE_LESSON_UPDATE_SQL,
  TUTORIAL_WATER_REWARD_UPDATE_SQL,
  tutorialMarkIso,
} from "./economy-v3-tutorial-reward";
import {
  buildEconomyV3RootsPublicState,
  finishEconomyV3CareActivityPure,
  parseEconomyV3Bool,
  parseNullableTimestampMs,
  parseV3CareActivityStatus,
  parseV3CareCycleStatus,
  parseV3CareSkill,
  recordCareCycleFinishPure,
  validateRootKind,
  type EconomyV3RootsPublicState,
  type EconomyV3RootsRow,
  type RootKind,
} from "./economy-v3-roots";
import { attachV3StateRevision } from "./economy-v3-state-revision";
import type { EconomyV3DbClient } from "./economy-v3-roots-settle";
import {
  clampJuiceProgressRemainder,
  computeSessionJuiceAward,
  parseFactoryCharge,
  factoryPublicFromRow,
  parseFactoryInt,
  resolveFactoryStageFromLifetime,
  storeWarehouseJuice,
  type FactoryPublicState,
} from "./economy-v3-juice-production";
import {
  clampGearProgressRemainder,
  parseWarehouseCapacity,
  parseWarehouseInt,
  resolveWarehouseStageFromCapacity,
  storeWarehouseApples,
  warehousePublicFromRow,
  type WarehousePublicState,
} from "./economy-v3-warehouse";

export class EconomyV3CareFinishError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = "EconomyV3CareFinishError";
    this.status = status;
    this.code = code;
  }
}

export type FinishEconomyV3CareActivityIncome = {
  base: number;
  bonus: number;
  total: number;
  presetSeconds: number;
};

export type FinishEconomyV3CareActivityResponse = {
  finished: true;
  alreadyCompleted: boolean;
  activity: RootKind;
  skill: number;
  /**
   * Calculated on first successful finish and stored as pending.
   * Balance is NOT credited here — coin / claimAll credits later.
   * Zeros on idempotent replay.
   */
  income: FinishEconomyV3CareActivityIncome;
  /** Unchanged balance (money stays pending until claimAll). */
  balances: { balance: number; earned: number };
  treeGrowthMM: number;
  pendingBaseReward: number;
  pendingBonusReward: number;
  /** XP awarded on this finish. Sun, water, and fertilizer all pay here. */
  xp: number;
  /** Whole apples stored on this sun finish. Zero for other activities and replays. */
  applesAwarded: number;
  /** Whole apples produced but destroyed because the warehouse was full. */
  applesDiscarded: number;
  /** Apple Progress 0–99 after this sun finish. */
  appleProgress: number;
  /** Integer millimetres added on this sun finish. */
  treeGrowthAwarded: number;
  treeGrowthRemainder: number;
  playerXp: number;
  playerLevel: number;
  v3Roots: EconomyV3RootsPublicState;
  warehouse: WarehousePublicState;
  factory: FactoryPublicState;
  gearsAwarded: number;
  /** Fractional gears this session (33% → 0.33). Zero on replay. */
  gearProgressAwarded: number;
  /** Whole juices stored this finish. Overflow losses are not included. */
  juiceAwarded: number;
  juiceDiscarded: number;
  /** Set once the warehouse lesson payout has committed. */
  tutorialWarehouseLessonAt: string | null;
  /** ΔJ as a fraction of one juice (20% → 0.2). Zero on replay. */
  juiceProgressAwarded: number;
};

const V3_CARE_FINISH_SELECT = `
  tutorial_done,
  tutorial_warehouse_lesson_at,
  tutorial_sun_catch_ready_at,
  tutorial_sun_reward_at,
  tutorial_water_reward_ready_at,
  tutorial_water_reward_at,
  streak_days,
  tree_growth_mm,
  tree_growth_remainder,
  pending_base_reward,
  pending_bonus_reward,
  player_xp,
  player_level,
  v2_freshness,
  total_apples,
  apple_progress,
  tree_stage,
  v3_care_sun_session_stage,
  v3_long_care_cycles,
  warehouse_capacity,
  warehouse_gear_count,
  warehouse_gear_progress,
  warehouse_juice,
  factory_loaded_apples,
  factory_juice_progress,
  factory_lifetime_juice,
  factory_water_consumed_charge,
  factory_water_session_stage,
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
  v3_generation_rr_cursor,
  v3_first_transferred_root,
  v3_transferred_roots,
  ${V3_CARE_SESSION_AND_CYCLE_SELECT_COLUMNS.trim()}
`;

function httpStatusForFinishCode(code: string): number {
  switch (code) {
    case "unknown_activity":
    case "invalid_skill":
      return 400;
    case "activity_mismatch":
    case "no_active_activity":
      return 409;
    default:
      return 400;
  }
}

function parsePresetNullable(raw: unknown): number | null {
  if (raw == null || raw === "") return null;
  const n =
    typeof raw === "number" ? raw : Number.parseInt(String(raw), 10);
  if (!Number.isFinite(n) || !Number.isInteger(n) || n < 0) return null;
  return n;
}

function catchCounterColumn(activity: RootKind): string {
  switch (activity) {
    case "water":
      return "total_water_drops";
    case "sun":
      return "total_sun_catches";
    case "fertilizer":
      return "total_leaf_picks";
  }
}

/** Items caught in the minigame — counts toward catch achievements (incl. tutorial). */
function parseCollectedCount(raw: unknown): number {
  if (typeof raw === "number" && Number.isFinite(raw) && raw >= 0 && raw <= 10_000) {
    return Math.round(raw);
  }
  if (typeof raw === "string" && raw.trim() !== "") {
    const n = Number.parseInt(raw, 10);
    if (Number.isFinite(n) && n >= 0 && n <= 10_000) return n;
  }
  return 0;
}

/**
 * Finish the active v3 Care activity under FOR UPDATE.
 * Idempotent when the matching session is already completed.
 */
export async function finishEconomyV3CareActivity(
  userId: string | number,
  activityRaw: unknown,
  skillRaw: unknown,
  nowMs: number = Date.now(),
  collectedRaw: unknown = 0,
): Promise<FinishEconomyV3CareActivityResponse> {
  if (!isEconomyV3RootsEnabled()) {
    throw new EconomyV3CareFinishError(
      403,
      "feature_disabled",
      "Economy v3 roots are disabled",
    );
  }

  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const gameRow = await client.query(
      `SELECT ${V3_CARE_FINISH_SELECT}
       FROM game_state
       WHERE user_id = $1
       FOR UPDATE`,
      [String(userId)],
    );

    if (gameRow.rows.length === 0) {
      await client.query("ROLLBACK");
      throw new EconomyV3CareFinishError(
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

    const kindRaw = locked.v3_care_activity_kind;
    const careActivityKind =
      kindRaw != null && validateRootKind(kindRaw) ? kindRaw : null;

    const finished = finishEconomyV3CareActivityPure({
      activity: activityRaw,
      skill: skillRaw,
      careActivityKind,
      careActivityStatus: parseV3CareActivityStatus(
        locked.v3_care_activity_status,
      ),
      careActivityPresetSeconds: parsePresetNullable(
        locked.v3_care_activity_preset_seconds,
      ),
      careActivityStartedAt: parseNullableTimestampMs(
        locked.v3_care_activity_started_at,
      ),
      careActivitySkill: parseV3CareSkill(locked.v3_care_activity_skill),
      careActivityFinishedAt: parseNullableTimestampMs(
        locked.v3_care_activity_finished_at,
      ),
      nowMs,
    });

    if (!finished.ok) {
      await client.query("ROLLBACK");
      throw new EconomyV3CareFinishError(
        httpStatusForFinishCode(finished.code),
        finished.code,
        finished.message,
      );
    }

    const writeCycleJournal = finished.activity === "sun";
    const cycle = recordCareCycleFinishPure({
      activity: finished.activity,
      presetSeconds: finished.presetSeconds,
      skill: finished.skill,
      nowMs: finished.finishedAt,
      waterCompleted: parseEconomyV3Bool(locked.v3_care_cycle_water_completed),
      waterPresetSeconds: parsePresetNullable(
        locked.v3_care_cycle_water_preset_seconds,
      ),
      waterSkill: parseV3CareSkill(locked.v3_care_cycle_water_skill),
      sunCompleted: parseEconomyV3Bool(locked.v3_care_cycle_sun_completed),
      sunPresetSeconds: parsePresetNullable(
        locked.v3_care_cycle_sun_preset_seconds,
      ),
      sunSkill: parseV3CareSkill(locked.v3_care_cycle_sun_skill),
      fertilizerCompleted: parseEconomyV3Bool(
        locked.v3_care_cycle_fertilizer_completed,
      ),
      fertilizerPresetSeconds: parsePresetNullable(
        locked.v3_care_cycle_fertilizer_preset_seconds,
      ),
      fertilizerSkill: parseV3CareSkill(locked.v3_care_cycle_fertilizer_skill),
      cycleCompletedAt: parseNullableTimestampMs(
        locked.v3_care_cycle_completed_at,
      ),
      cycleStatus: parseV3CareCycleStatus(locked.v3_care_cycle_status),
    });

    if (!finished.alreadyCompleted || (writeCycleJournal && cycle.recorded)) {
      if (writeCycleJournal) {
        await client.query(
          `UPDATE game_state
           SET v3_care_activity_skill = $2,
               v3_care_activity_finished_at = $3,
               v3_care_activity_status = $4,
               v3_care_cycle_water_completed = $5,
               v3_care_cycle_water_preset_seconds = $6,
               v3_care_cycle_water_skill = $7,
               v3_care_cycle_sun_completed = $8,
               v3_care_cycle_sun_preset_seconds = $9,
               v3_care_cycle_sun_skill = $10,
               v3_care_cycle_fertilizer_completed = $11,
               v3_care_cycle_fertilizer_preset_seconds = $12,
               v3_care_cycle_fertilizer_skill = $13,
               v3_care_cycle_completed_at = $14,
               v3_care_cycle_status = $15,
               updated_at = NOW()
           WHERE user_id = $1`,
          [
            String(userId),
            finished.skill,
            new Date(finished.finishedAt),
            finished.careActivityStatus,
            cycle.waterCompleted,
            cycle.waterPresetSeconds,
            cycle.waterSkill,
            cycle.sunCompleted,
            cycle.sunPresetSeconds,
            cycle.sunSkill,
            cycle.fertilizerCompleted,
            cycle.fertilizerPresetSeconds,
            cycle.fertilizerSkill,
            cycle.cycleCompletedAt == null
              ? null
              : new Date(cycle.cycleCompletedAt),
            cycle.cycleStatus,
          ],
        );
        locked.v3_care_cycle_water_completed = cycle.waterCompleted;
        locked.v3_care_cycle_water_preset_seconds = cycle.waterPresetSeconds;
        locked.v3_care_cycle_water_skill = cycle.waterSkill;
        locked.v3_care_cycle_sun_completed = cycle.sunCompleted;
        locked.v3_care_cycle_sun_preset_seconds = cycle.sunPresetSeconds;
        locked.v3_care_cycle_sun_skill = cycle.sunSkill;
        locked.v3_care_cycle_fertilizer_completed = cycle.fertilizerCompleted;
        locked.v3_care_cycle_fertilizer_preset_seconds =
          cycle.fertilizerPresetSeconds;
        locked.v3_care_cycle_fertilizer_skill = cycle.fertilizerSkill;
        locked.v3_care_cycle_completed_at =
          cycle.cycleCompletedAt == null
            ? null
            : new Date(cycle.cycleCompletedAt);
        locked.v3_care_cycle_status = cycle.cycleStatus;
      } else {
        await client.query(
          `UPDATE game_state
           SET v3_care_activity_skill = $2,
               v3_care_activity_finished_at = $3,
               v3_care_activity_status = $4,
               updated_at = NOW()
           WHERE user_id = $1`,
          [
            String(userId),
            finished.skill,
            new Date(finished.finishedAt),
            finished.careActivityStatus,
          ],
        );
      }

      locked.v3_care_activity_skill = finished.skill;
      locked.v3_care_activity_finished_at = new Date(finished.finishedAt);
      locked.v3_care_activity_status = finished.careActivityStatus;
    }

    const presetSeconds =
      typeof finished.presetSeconds === "number" &&
      Number.isFinite(finished.presetSeconds)
        ? Math.max(0, Math.floor(finished.presetSeconds))
        : 0;

    let income: FinishEconomyV3CareActivityIncome = {
      base: 0,
      bonus: 0,
      total: 0,
      presetSeconds,
    };
    let treeGrowthMM =
      typeof locked.tree_growth_mm === "number"
        ? locked.tree_growth_mm
        : parseInt(String(locked.tree_growth_mm ?? "0"), 10) || 0;
    let balance = capital;
    let earned = capital;

    const accRow = await client.query(
      `SELECT active_balance::float8 AS balance, active_earned::float8 AS earned
       FROM accounts WHERE user_id = $1 FOR UPDATE`,
      [String(userId)],
    );
    if (accRow.rows.length > 0) {
      const row = accRow.rows[0] as {
        balance?: unknown;
        earned?: unknown;
        active_balance?: unknown;
        active_earned?: unknown;
      };
      balance =
        Number(row.balance ?? row.active_balance) || capital;
      earned = Number(row.earned ?? row.active_earned) || 0;
    }

    // First successful finish: calculate income into pending (do not credit balance).
    // Coin click → claimAll applies pending to accounts + history (mm is Care claim).
    // Tutorial skips skill income. Stage-8 sun catch pays fixed apples and one ruble,
    // plus the same skill XP as the warehouse gear activity.
    let pendingBase =
      parseFloat(String(locked.pending_base_reward ?? "0")) || 0;
    let pendingBonus =
      parseFloat(String(locked.pending_bonus_reward ?? "0")) || 0;
    const tutorialActive = isEconomyV2TutorialActive(locked.tutorial_done);
    const itemCount = parseCollectedCount(collectedRaw);

    let xpAwarded = 0;
    let gearsAwarded = 0;
    let gearProgressAwarded = 0;
    let juiceAwarded = 0;
    let juiceDiscarded = 0;
    let juiceProgressAwarded = 0;
    let applesAwarded = 0;
    let applesDiscarded = 0;
    let appleProgressOut = 0;
    let treeGrowthAwarded = 0;
    let treeGrowthRemainderOut = 0;
    let playerXp =
      parseInt(String(locked.player_xp ?? "0"), 10) || 0;
    let playerLevel =
      parseInt(String(locked.player_level ?? "1"), 10) || 1;

    if (!finished.alreadyCompleted) {
      // Catch counters always count (including tutorial) for achievements.
      if (itemCount > 0) {
        const counterCol = catchCounterColumn(finished.activity);
        await client.query(
          `UPDATE game_state
           SET ${counterCol} = COALESCE(${counterCol}, 0) + $2,
               updated_at = NOW()
           WHERE user_id = $1`,
          [String(userId), itemCount],
        );
      }

      const awarded = computeV3ActivityIncomeFromOrigin({
        snapshot: parseEnergySpendSnapshot(
          locked.v3_care_activity_energy_snapshot,
        ),
        skill01: finished.skill,
      });
      income = {
        base: awarded.base,
        bonus: awarded.bonus,
        total: awarded.total,
        presetSeconds,
      };

      const warehouseGrant = decideTutorialWarehouseGrant({
        alreadyCompleted: finished.alreadyCompleted,
        tutorialDone: locked.tutorial_done,
        lessonAt: locked.tutorial_warehouse_lesson_at,
      });
      if (
        warehouseGrant === "grant" &&
        finished.activity === "fertilizer"
      ) {
        const lessonXp = computeV3ActivityXp(presetSeconds, finished.skill);
        const lessonLevel = calcPlayerLevel(playerXp + lessonXp);
        const paid = await client.query(
          TUTORIAL_WAREHOUSE_LESSON_UPDATE_SQL,
          [String(userId), new Date(nowMs), playerXp + lessonXp, lessonLevel],
        );
        const paidRow = paid.rows[0] as Record<string, unknown> | undefined;
        if (paidRow) {
          income = {
            base: 1,
            bonus: 0,
            total: 1,
            presetSeconds,
          };
          pendingBase = Number(paidRow.pending_base_reward) || 0;
          pendingBonus = Number(paidRow.pending_bonus_reward) || 0;
          xpAwarded = lessonXp;
          playerXp = Number(paidRow.player_xp) || 0;
          playerLevel = Number(paidRow.player_level) || lessonLevel;
          gearsAwarded = 1;
          gearProgressAwarded = 1;
          locked.pending_base_reward = pendingBase;
          locked.pending_bonus_reward = pendingBonus;
          locked.player_xp = playerXp;
          locked.player_level = playerLevel;
          locked.warehouse_gear_count = paidRow.warehouse_gear_count;
          locked.tutorial_warehouse_lesson_at =
            paidRow.tutorial_warehouse_lesson_at;
        } else {
          const again = await client.query(
            `SELECT tutorial_done, tutorial_warehouse_lesson_at
             FROM game_state WHERE user_id = $1`,
            [String(userId)],
          );
          const seen = again.rows[0] as Record<string, unknown> | undefined;
          const reason = classifyUnmatchedTutorialUpdate({
            tutorialDone: seen?.tutorial_done,
            grantAt: seen?.tutorial_warehouse_lesson_at,
          });
          if (reason === "already_granted" && seen) {
            locked.tutorial_warehouse_lesson_at = seen.tutorial_warehouse_lesson_at;
          }
        }
      }

      const sunGrant = decideTutorialSunGrant({
        alreadyCompleted: finished.alreadyCompleted,
        tutorialDone: locked.tutorial_done,
        readyAt: locked.tutorial_sun_catch_ready_at,
        rewardAt: locked.tutorial_sun_reward_at,
      });
      if (sunGrant === "grant" && finished.activity === "sun") {
        const catchXp = computeV3ActivityXp(presetSeconds, finished.skill);
        const catchLevel = calcPlayerLevel(playerXp + catchXp);
        const settledAt = new Date(nowMs);
        const paid = await client.query(TUTORIAL_SUN_REWARD_UPDATE_SQL, [
          String(userId),
          settledAt,
          playerXp + catchXp,
          catchLevel,
          catchXp,
          settledAt,
        ]);
        const paidRow = paid.rows[0] as Record<string, unknown> | undefined;
        if (paidRow) {
          income = {
            base: 1,
            bonus: 0,
            total: 1,
            presetSeconds,
          };
          pendingBase = Number(paidRow.pending_base_reward) || 0;
          pendingBonus = Number(paidRow.pending_bonus_reward) || 0;
          xpAwarded = catchXp;
          playerXp = Number(paidRow.player_xp) || 0;
          playerLevel = Number(paidRow.player_level) || catchLevel;
          applesAwarded = 3;
          locked.pending_base_reward = pendingBase;
          locked.pending_bonus_reward = pendingBonus;
          locked.total_apples = paidRow.total_apples;
          locked.player_xp = playerXp;
          locked.player_level = playerLevel;
          locked.v3_root_sun_seconds = 0;
          locked.v3_reserve_sun_seconds = 0;
          locked.tutorial_sun_reward_at = paidRow.tutorial_sun_reward_at;
          locked.v3_care_cycle_claimed_at = settledAt;
          locked.v3_care_cycle_claimed_xp = catchXp;
          locked.v3_care_cycle_claimed_tree_growth = 0;
          locked.v3_care_cycle_claimed_base_income = 0;
          locked.v3_care_cycle_claimed_bonus_income = 0;
          locked.v3_care_cycle_claimed_total_income = 0;
        } else {
          const again = await client.query(
            `SELECT tutorial_done, tutorial_sun_reward_at
             FROM game_state WHERE user_id = $1`,
            [String(userId)],
          );
          const seen = again.rows[0] as Record<string, unknown> | undefined;
          const reason = classifyUnmatchedTutorialUpdate({
            tutorialDone: seen?.tutorial_done,
            grantAt: seen?.tutorial_sun_reward_at,
          });
          if (reason === "already_granted" && seen) {
            locked.tutorial_sun_reward_at = seen.tutorial_sun_reward_at;
          }
        }
      }

      if (tutorialActive && finished.activity === "water") {
        income = { base: 0, bonus: 0, total: 0, presetSeconds };
        const waterGrant = decideTutorialWaterGrant({
          alreadyCompleted: finished.alreadyCompleted,
          tutorialDone: locked.tutorial_done,
          readyAt: locked.tutorial_water_reward_ready_at,
          rewardAt: locked.tutorial_water_reward_at,
        });
        if (waterGrant === "grant") {
          const waterXp = computeV3ActivityXp(presetSeconds, finished.skill);
          const waterLevel = calcPlayerLevel(playerXp + waterXp);
          const applesNow = parseWarehouseInt(locked.total_apples);
          const usedApples = Math.min(3, applesNow);
          const nextApples = applesNow - usedApples;
          const stored = storeWarehouseJuice({
            capacity: parseWarehouseCapacity(locked.warehouse_capacity),
            apples: nextApples,
            juice: parseWarehouseInt(locked.warehouse_juice),
            gearCount: parseWarehouseInt(locked.warehouse_gear_count),
            addJuice: 1,
          });
          const nextLifetime =
            parseFactoryInt(locked.factory_lifetime_juice) + stored.stored;
          const nextXp = playerXp + waterXp;
          const activityResult = buildV3CareActivityResult({
            activity: "water",
            presetSeconds,
            skill: finished.skill,
            xp: waterXp,
            income: { base: 1, bonus: 0, total: 1 },
            applesAwarded: 0,
            applesDiscarded: 0,
            juiceAwarded: stored.stored,
            juiceDiscarded: stored.discarded,
            gearsAwarded: 0,
            appleProgress: appleProgressOut,
            gearProgressAwarded: 0,
            juiceProgressAwarded: stored.stored > 0 ? 1 : 0,
            treeGrowthAwarded: 0,
            treeGrowthRemainder: treeGrowthRemainderOut,
            playerXp: nextXp,
            playerLevel: waterLevel,
          });
          const paid = await client.query(TUTORIAL_WATER_REWARD_UPDATE_SQL, [
            String(userId),
            new Date(nowMs),
            nextXp,
            waterLevel,
            nextApples,
            stored.juice,
            nextLifetime,
            JSON.stringify(activityResult),
          ]);
          const paidRow = paid.rows[0] as Record<string, unknown> | undefined;
          if (paidRow) {
            income = { base: 1, bonus: 0, total: 1, presetSeconds };
            pendingBase = Number(paidRow.pending_base_reward) || 0;
            pendingBonus = Number(paidRow.pending_bonus_reward) || 0;
            xpAwarded = waterXp;
            playerXp = Number(paidRow.player_xp) || 0;
            playerLevel = Number(paidRow.player_level) || waterLevel;
            juiceAwarded = stored.stored;
            juiceDiscarded = stored.discarded;
            juiceProgressAwarded = stored.stored > 0 ? 1 : 0;
            locked.pending_base_reward = pendingBase;
            locked.pending_bonus_reward = pendingBonus;
            locked.total_apples = paidRow.total_apples;
            locked.warehouse_juice = paidRow.warehouse_juice;
            locked.factory_lifetime_juice = paidRow.factory_lifetime_juice;
            locked.player_xp = playerXp;
            locked.player_level = playerLevel;
            locked.v3_root_water_seconds = 0;
            locked.v3_reserve_water_seconds = 0;
            locked.tutorial_water_reward_at = paidRow.tutorial_water_reward_at;
            locked.v3_care_activity_result = activityResult;
          } else {
            const again = await client.query(
              `SELECT tutorial_done, tutorial_water_reward_at
               FROM game_state WHERE user_id = $1`,
              [String(userId)],
            );
            const seen = again.rows[0] as Record<string, unknown> | undefined;
            const reason = classifyUnmatchedTutorialUpdate({
              tutorialDone: seen?.tutorial_done,
              grantAt: seen?.tutorial_water_reward_at,
            });
            if (reason === "already_granted" && seen) {
              locked.tutorial_water_reward_at = seen.tutorial_water_reward_at;
            }
          }
        }
      }

      if (
        !tutorialActive &&
        (awarded.base > 0 || awarded.bonus > 0)
      ) {
        pendingBase += awarded.base;
        pendingBonus += awarded.bonus;
        const incomeObject =
          farmCapitalObjectForActivityKind(finished.activity) ?? "tree";
        await client.query(
          `UPDATE game_state
           SET pending_base_reward = $2,
               pending_bonus_reward = $3,
               pending_income_object = $4,
               updated_at = NOW()
           WHERE user_id = $1`,
          [String(userId), pendingBase, pendingBonus, incomeObject],
        );
        locked.pending_base_reward = pendingBase;
        locked.pending_bonus_reward = pendingBonus;
      }

      const tutorialLessonActivity =
        tutorialActive &&
        (finished.activity === "fertilizer" || finished.activity === "sun");
      const tutorialWaterLesson =
        tutorialActive && finished.activity === "water";
      if (
        !tutorialLessonActivity &&
        finished.activity !== "sun" &&
        !tutorialWaterLesson
      ) {
        xpAwarded = computeV3ActivityXp(presetSeconds, finished.skill);
        if (xpAwarded > 0) {
          playerXp = playerXp + xpAwarded;
          playerLevel = calcPlayerLevel(playerXp);
          await client.query(
            `UPDATE game_state
             SET player_xp = $2,
                 player_level = $3,
                 updated_at = NOW()
             WHERE user_id = $1`,
            [String(userId), playerXp, playerLevel],
          );
          locked.player_xp = playerXp;
          locked.player_level = playerLevel;
        }
      }

      if (finished.activity === "water" && !tutorialActive) {
        const consumedCharge = parseFactoryCharge(
          locked.factory_water_consumed_charge,
        );
        const snapshotStage = Number(locked.factory_water_session_stage);
        if (consumedCharge > 0 && snapshotStage >= 1 && snapshotStage <= 5) {
          const juiceAward = computeSessionJuiceAward({
            consumedCharge,
            T: presetSeconds,
            skill: finished.skill,
            stage: snapshotStage,
            currentProgress: clampJuiceProgressRemainder(
              locked.factory_juice_progress,
            ),
          });
          const stored = storeWarehouseJuice({
            capacity: parseWarehouseCapacity(locked.warehouse_capacity),
            apples: parseWarehouseInt(locked.total_apples),
            juice: parseWarehouseInt(locked.warehouse_juice),
            gearCount: parseWarehouseInt(locked.warehouse_gear_count),
            addJuice: juiceAward.wholeJuices,
          });
          const nextLifetime =
            parseFactoryInt(locked.factory_lifetime_juice) +
            juiceAward.wholeJuices;
          await client.query(
            `UPDATE game_state
             SET factory_juice_progress = $2,
                 factory_lifetime_juice = $3,
                 warehouse_juice = $4,
                 factory_water_consumed_charge = 0,
                 factory_water_session_stage = NULL,
                 updated_at = NOW()
             WHERE user_id = $1`,
            [
              String(userId),
              juiceAward.nextProgress,
              nextLifetime,
              stored.juice,
            ],
          );
          locked.factory_juice_progress = juiceAward.nextProgress;
          locked.factory_lifetime_juice = nextLifetime;
          locked.warehouse_juice = stored.juice;
          locked.factory_water_consumed_charge = 0;
          locked.factory_water_session_stage = null;
          juiceAwarded = stored.stored;
          juiceDiscarded = stored.discarded;
          juiceProgressAwarded = juiceAward.awardedPercent / 100;
        } else {
          await client.query(
            `UPDATE game_state
             SET factory_water_consumed_charge = 0,
                 factory_water_session_stage = NULL,
                 updated_at = NOW()
             WHERE user_id = $1`,
            [String(userId)],
          );
          locked.factory_water_consumed_charge = 0;
          locked.factory_water_session_stage = null;
        }
      }

      if (finished.activity === "fertilizer" && !tutorialActive) {
        const currentGearProgress = clampGearProgressRemainder(
          locked.warehouse_gear_progress,
        );
        const gearAward = computeV3ActivityGears("fertilizer", {
          skill01: finished.skill,
          presetSeconds,
          stage: resolveWarehouseStageFromCapacity(locked.warehouse_capacity),
          currentProgress: currentGearProgress,
        });
        if (gearAward.wholeGears > 0 || gearAward.awardedPercent > 0) {
          const nextCount =
            parseWarehouseInt(locked.warehouse_gear_count) + gearAward.wholeGears;
          await client.query(
            `UPDATE game_state
             SET warehouse_gear_count = $2,
                 warehouse_gear_progress = $3,
                 updated_at = NOW()
             WHERE user_id = $1`,
            [String(userId), nextCount, gearAward.nextProgress],
          );
          locked.warehouse_gear_count = nextCount;
          locked.warehouse_gear_progress = gearAward.nextProgress;
          gearsAwarded = gearAward.wholeGears;
          gearProgressAwarded =
            Math.round(gearAward.awardedPercent) / 100;
        }
      }

      if (finished.activity === "sun" && !tutorialActive) {
        const sunPreset = presetSeconds;
        const sunSkill = finished.skill;
        let appleProgress =
          Number(locked.apple_progress);
        if (!Number.isFinite(appleProgress) || appleProgress < 0) appleProgress = 0;
        let treeGrowthRemainder =
          Number(locked.tree_growth_remainder);
        if (!Number.isFinite(treeGrowthRemainder) || treeGrowthRemainder < 0) {
          treeGrowthRemainder = 0;
        }
        let totalApples = parseWarehouseInt(locked.total_apples);
        let longCareCycles = parseWarehouseInt(locked.v3_long_care_cycles);
        const treeStageNow = resolvePersistedTreeStage({
          treeStage: locked.tree_stage,
          treeGrowthMm: treeGrowthMM,
        });
        const sessionStage = clampTreeStage(
          locked.v3_care_sun_session_stage != null &&
            locked.v3_care_sun_session_stage !== ""
            ? locked.v3_care_sun_session_stage
            : treeStageNow,
        );
        xpAwarded = computeV3ActivityXp(sunPreset, sunSkill);
        if (xpAwarded > 0) {
          playerXp = playerXp + xpAwarded;
          playerLevel = calcPlayerLevel(playerXp);
        }
        const appleAward = computeSessionAppleAward({
          T: sunPreset,
          skill: sunSkill,
          stage: sessionStage,
          currentProgress: appleProgress,
        });
        const storedApples = storeWarehouseApples({
          capacity: parseWarehouseCapacity(locked.warehouse_capacity),
          apples: totalApples,
          juice: parseWarehouseInt(locked.warehouse_juice),
          gearCount: parseWarehouseInt(locked.warehouse_gear_count),
          addApples: appleAward.wholeApples,
        });
        applesAwarded = storedApples.stored;
        applesDiscarded = storedApples.discarded;
        appleProgress = appleAward.nextProgress;
        totalApples = storedApples.apples;
        const growth = computeEconomyV3TreeGrowth({
          water: { presetSeconds: 5, skill: 0 },
          sun: { presetSeconds: sunPreset, skill: sunSkill },
          fertilizer: { presetSeconds: 5, skill: 0 },
          longCareCycles,
        });
        const appliedGrowth = applyTreeGrowthAward({
          currentMm: treeGrowthMM,
          currentRemainder: treeGrowthRemainder,
          growthMm:
            growth.growthMm > 0 ? growth.growthMm : growth.awardedMm,
        });
        treeGrowthMM = appliedGrowth.treeGrowthMm;
        treeGrowthRemainder = appliedGrowth.treeGrowthRemainder;
        treeGrowthAwarded = appliedGrowth.awardedMm;
        const treeStage = resolveTreeStageFromGrowthMm(treeGrowthMM);
        longCareCycles = longCareCycles + 1;
        appleProgressOut = appleProgress;
        treeGrowthRemainderOut = treeGrowthRemainder;
        await client.query(
          `UPDATE game_state
           SET player_xp = $2,
               player_level = $3,
               total_apples = $4,
               apple_progress = $5,
               tree_stage = $6,
               v3_long_care_cycles = $7,
               tree_growth_mm = $8,
               tree_growth_remainder = $9,
               v3_care_cycle_water_completed = FALSE,
               v3_care_cycle_water_preset_seconds = NULL,
               v3_care_cycle_water_skill = NULL,
               v3_care_cycle_sun_completed = FALSE,
               v3_care_cycle_sun_preset_seconds = NULL,
               v3_care_cycle_sun_skill = NULL,
               v3_care_cycle_fertilizer_completed = FALSE,
               v3_care_cycle_fertilizer_preset_seconds = NULL,
               v3_care_cycle_fertilizer_skill = NULL,
               v3_care_cycle_started_at = NULL,
               v3_care_cycle_completed_at = NULL,
               v3_care_cycle_finished_at = NULL,
               v3_care_cycle_status = NULL,
               v3_care_hold_excess = FALSE,
               v3_post_collect_pause = FALSE,
               v3_care_cycle_total_preset_seconds = NULL,
               v3_care_cycle_average_skill = NULL,
               v3_care_cycle_claimed_at = NULL,
               v3_care_cycle_claimed_xp = NULL,
               v3_care_cycle_claimed_tree_growth = NULL,
               v3_care_cycle_claimed_base_income = NULL,
               v3_care_cycle_claimed_bonus_income = NULL,
               v3_care_cycle_claimed_total_income = NULL,
               v3_care_cycle_energy_snapshots = '{}'::jsonb,
               updated_at = NOW()
           WHERE user_id = $1`,
          [
            String(userId),
            playerXp,
            playerLevel,
            totalApples,
            appleProgress,
            treeStage,
            longCareCycles,
            treeGrowthMM,
            treeGrowthRemainder,
          ],
        );
        locked.player_xp = playerXp;
        locked.player_level = playerLevel;
        locked.total_apples = totalApples;
        locked.apple_progress = appleProgress;
        locked.tree_stage = treeStage;
        locked.tree_growth_mm = treeGrowthMM;
        locked.tree_growth_remainder = treeGrowthRemainder;
        locked.v3_long_care_cycles = longCareCycles;
        locked.v3_care_cycle_water_completed = false;
        locked.v3_care_cycle_water_preset_seconds = null;
        locked.v3_care_cycle_water_skill = null;
        locked.v3_care_cycle_sun_completed = false;
        locked.v3_care_cycle_sun_preset_seconds = null;
        locked.v3_care_cycle_sun_skill = null;
        locked.v3_care_cycle_fertilizer_completed = false;
        locked.v3_care_cycle_fertilizer_preset_seconds = null;
        locked.v3_care_cycle_fertilizer_skill = null;
        locked.v3_care_cycle_started_at = null;
        locked.v3_care_cycle_completed_at = null;
        locked.v3_care_cycle_finished_at = null;
        locked.v3_care_cycle_status = null;
        locked.v3_care_hold_excess = false;
        locked.v3_post_collect_pause = false;
        locked.v3_care_cycle_total_preset_seconds = null;
        locked.v3_care_cycle_average_skill = null;
        locked.v3_care_cycle_claimed_at = null;
        locked.v3_care_cycle_claimed_xp = null;
        locked.v3_care_cycle_claimed_tree_growth = null;
        locked.v3_care_cycle_claimed_base_income = null;
        locked.v3_care_cycle_claimed_bonus_income = null;
        locked.v3_care_cycle_claimed_total_income = null;
      }
    }

    if (!finished.alreadyCompleted) {
      const activityResult = buildV3CareActivityResult({
        activity: finished.activity,
        presetSeconds,
        skill: finished.skill,
        xp: xpAwarded,
        income,
        applesAwarded,
        applesDiscarded,
        juiceAwarded,
        juiceDiscarded,
        gearsAwarded,
        appleProgress: appleProgressOut,
        gearProgressAwarded,
        juiceProgressAwarded,
        treeGrowthAwarded,
        treeGrowthRemainder: treeGrowthRemainderOut,
        playerXp,
        playerLevel,
      });
      await client.query(
        `UPDATE game_state
         SET v3_care_activity_result = $2::jsonb,
             updated_at = NOW()
         WHERE user_id = $1`,
        [String(userId), JSON.stringify(activityResult)],
      );
      locked.v3_care_activity_result = activityResult;
    } else {
      const saved = parseV3CareActivityResult(locked.v3_care_activity_result);
      if (saved && saved.activity === finished.activity) {
        xpAwarded = saved.xp;
        income = {
          base: saved.income.base,
          bonus: saved.income.bonus,
          total: saved.income.total,
          presetSeconds: saved.presetSeconds,
        };
        applesAwarded = saved.stored.apples;
        applesDiscarded = saved.discarded.apples;
        juiceAwarded = saved.stored.juice;
        juiceDiscarded = saved.discarded.juice;
        gearsAwarded = saved.stored.gears;
        gearProgressAwarded = saved.progress.gear;
        juiceProgressAwarded = saved.progress.juice;
        appleProgressOut = saved.progress.apple;
        treeGrowthAwarded = saved.treeGrowthAwarded;
        treeGrowthRemainderOut = saved.treeGrowthRemainder;
        playerXp = saved.playerXp;
        playerLevel = saved.playerLevel;
      }
    }

    await attachV3StateRevision(client, userId, locked);
    await client.query("COMMIT");

    return {
      finished: true,
      alreadyCompleted: finished.alreadyCompleted,
      activity: finished.activity,
      skill: finished.skill,
      income,
      balances: { balance, earned },
      treeGrowthMM,
      pendingBaseReward: pendingBase,
      pendingBonusReward: pendingBonus,
      xp: xpAwarded,
      applesAwarded,
      applesDiscarded,
      appleProgress: appleProgressOut,
      treeGrowthAwarded,
      treeGrowthRemainder: treeGrowthRemainderOut,
      playerXp,
      playerLevel,
      v3Roots: buildEconomyV3RootsPublicState(locked, {
        capital: balance,
      }),
      warehouse: warehousePublicFromRow(locked),
      factory: factoryPublicFromRow(locked),
      gearsAwarded,
      gearProgressAwarded,
      juiceAwarded,
      juiceDiscarded,
      juiceProgressAwarded,
      tutorialWarehouseLessonAt: tutorialMarkIso(
        locked.tutorial_warehouse_lesson_at,
      ),
    };
  } catch (err) {
    if (!(err instanceof EconomyV3CareFinishError)) {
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
