/**
 * Economy v3 farm-tutorial helpers.
 *
 * Rockets fill one object row. Finish zeros accumulated energy and leaves
 * capital, stock, apples, and XP. Excess financial time is cleared so the
 * tutorial does not dump a wait clock into live Metelka finance.
 * Does not touch Economy v2 Care bank formulas or Metelka session columns.
 */

import { pool } from "@workspace/db";
import { emptyEnergyOriginLedger } from "./economy-v3-energy-origin";
import { V3_CARE_SESSION_AND_CYCLE_SELECT_COLUMNS } from "./economy-v3-care-columns";
import { isEconomyV3RootsEnabled } from "./economy-v3-feature";
import {
  buildEconomyV3RootsPublicState,
  normalizeDailyCap,
  type EconomyV3RootsPublicState,
  type EconomyV3RootsRow,
  type RootKind,
} from "./economy-v3-roots";
import { attachV3StateRevision } from "./economy-v3-state-revision";
import { computeV3EffectivePresetSeconds } from "./economy-v3-effective-capacity";
import {
  isEconomyV2TutorialActive,
  loadCapitalForUser,
} from "./economy-v2-energy-settle";
import {
  canArmTutorialSunCatch,
  canArmTutorialWaterReward,
  classifyUnmatchedTutorialUpdate,
  TUTORIAL_SUN_CATCH_READY_UPDATE_SQL,
  TUTORIAL_WATER_REWARD_READY_UPDATE_SQL,
} from "./economy-v3-tutorial-reward";
import {
  grantTutorialAppleBoostPure,
  grantTutorialFactoryBoostPure,
  grantTutorialWarehouseBoostPure,
  shouldCloseTutorialCareCycle,
} from "./economy-v3-tutorial-pure";

export { shouldCloseTutorialCareCycle };

export class EconomyV3TutorialError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = "EconomyV3TutorialError";
    this.status = status;
    this.code = code;
  }
}

const V3_TUTORIAL_SELECT = `
  tutorial_done,
  sprout_planted,
  tutorial_warehouse_lesson_at,
  tutorial_sun_catch_ready_at,
  tutorial_sun_reward_at,
  tutorial_water_reward_ready_at,
  tutorial_water_reward_at,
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
  v3_generation_rr_cursor,
  v3_first_transferred_root,
  v3_transferred_roots,
  ${V3_CARE_SESSION_AND_CYCLE_SELECT_COLUMNS.trim()}
`;

export type GrantTutorialV3RootsResult = {
  granted: true;
  alreadyPrepared: boolean;
  changed: boolean;
  rootsSeconds: Record<RootKind, number>;
  v3Roots: EconomyV3RootsPublicState;
};

/**
 * Tutorial-only warehouse accelerator. Puts one full cell row (25s) on the
 * fertilizer root. Does not move reserves, other roots, capital, or the
 * generation clock, and does not start production.
 */
export async function grantTutorialWarehouseBoost(
  userId: string | number,
  nowMs: number = Date.now(),
): Promise<GrantTutorialV3RootsResult> {
  if (!isEconomyV3RootsEnabled()) {
    throw new EconomyV3TutorialError(
      403,
      "feature_disabled",
      "Economy v3 roots are disabled",
    );
  }

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const gameRow = await client.query(
      `SELECT ${V3_TUTORIAL_SELECT}
       FROM game_state
       WHERE user_id = $1
       FOR UPDATE`,
      [String(userId)],
    );
    if (gameRow.rowCount === 0) {
      throw new EconomyV3TutorialError(404, "not_found", "Game state not found");
    }
    const locked = gameRow.rows[0] as EconomyV3RootsRow;
    if (!isEconomyV2TutorialActive(locked.tutorial_done)) {
      throw new EconomyV3TutorialError(
        409,
        "tutorial_done",
        "Tutorial already completed",
      );
    }

    const dailyCap = normalizeDailyCap(locked.v3_daily_cap_seconds);
    const effectiveCap = computeV3EffectivePresetSeconds({
      basePresetSeconds: dailyCap,
      streakDays: (locked as { streak_days?: unknown }).streak_days,
    });
    const boosted = grantTutorialWarehouseBoostPure({
      rootFertilizerSeconds: locked.v3_root_fertilizer_seconds as number,
      reserveFertilizerSeconds: Number(locked.v3_reserve_fertilizer_seconds) || 0,
      effectivePresetSeconds: effectiveCap,
    });

    const now = Number.isFinite(nowMs) ? Math.trunc(nowMs) : Date.now();
    if (boosted.changed) {
      await client.query(
        `UPDATE game_state
         SET v3_root_fertilizer_seconds = $2,
             updated_at = NOW()
         WHERE user_id = $1`,
        [String(userId), boosted.rootFertilizerSeconds],
      );
      locked.v3_root_fertilizer_seconds = boosted.rootFertilizerSeconds;
    }

    const capital = await loadCapitalForUser(client, userId);
    await attachV3StateRevision(client, userId, locked);
    const v3Roots = buildEconomyV3RootsPublicState(locked, {
      capital,
      nowMs: now,
    });
    await client.query("COMMIT");
    return {
      granted: true,
      alreadyPrepared: !boosted.changed,
      changed: boosted.changed,
      rootsSeconds: {
        water: Math.max(0, Math.floor(Number(locked.v3_root_water_seconds) || 0)),
        sun: Math.max(0, Math.floor(Number(locked.v3_root_sun_seconds) || 0)),
        fertilizer: boosted.rootFertilizerSeconds,
      },
      v3Roots,
    };
  } catch (err) {
    try {
      await client.query("ROLLBACK");
    } catch {
      /* ignore */
    }
    throw err;
  } finally {
    client.release();
  }
}

/**
 * Tutorial-only apple-tree accelerator. Puts one full cell row (25s) on the
 * sun root. Does not move reserves, other roots, capital, or the generation
 * clock, and does not start production.
 */
export async function grantTutorialAppleBoost(
  userId: string | number,
  nowMs: number = Date.now(),
): Promise<GrantTutorialV3RootsResult> {
  if (!isEconomyV3RootsEnabled()) {
    throw new EconomyV3TutorialError(
      403,
      "feature_disabled",
      "Economy v3 roots are disabled",
    );
  }

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const gameRow = await client.query(
      `SELECT ${V3_TUTORIAL_SELECT}
       FROM game_state
       WHERE user_id = $1
       FOR UPDATE`,
      [String(userId)],
    );
    if (gameRow.rowCount === 0) {
      throw new EconomyV3TutorialError(404, "not_found", "Game state not found");
    }
    const locked = gameRow.rows[0] as EconomyV3RootsRow;
    if (!isEconomyV2TutorialActive(locked.tutorial_done)) {
      throw new EconomyV3TutorialError(
        409,
        "tutorial_done",
        "Tutorial already completed",
      );
    }

    const dailyCap = normalizeDailyCap(locked.v3_daily_cap_seconds);
    const effectiveCap = computeV3EffectivePresetSeconds({
      basePresetSeconds: dailyCap,
      streakDays: (locked as { streak_days?: unknown }).streak_days,
    });
    const boosted = grantTutorialAppleBoostPure({
      rootSunSeconds: locked.v3_root_sun_seconds as number,
      reserveSunSeconds: Number(locked.v3_reserve_sun_seconds) || 0,
      effectivePresetSeconds: effectiveCap,
    });

    const now = Number.isFinite(nowMs) ? Math.trunc(nowMs) : Date.now();
    if (boosted.changed) {
      await client.query(
        `UPDATE game_state
         SET v3_root_sun_seconds = $2,
             updated_at = NOW()
         WHERE user_id = $1`,
        [String(userId), boosted.rootSunSeconds],
      );
      locked.v3_root_sun_seconds = boosted.rootSunSeconds;
    }

    if (
      canArmTutorialSunCatch({
        tutorialDone: locked.tutorial_done,
        sproutPlanted: locked.sprout_planted,
        lessonAt: locked.tutorial_warehouse_lesson_at,
        readyAt: locked.tutorial_sun_catch_ready_at,
        rewardAt: locked.tutorial_sun_reward_at,
      })
    ) {
      const armed = await client.query(TUTORIAL_SUN_CATCH_READY_UPDATE_SQL, [
        String(userId),
        new Date(now),
      ]);
      const armedRow = armed.rows[0] as Record<string, unknown> | undefined;
      if (armedRow) {
        locked.tutorial_sun_catch_ready_at = armedRow.tutorial_sun_catch_ready_at;
      } else {
        const again = await client.query(
          `SELECT tutorial_done, tutorial_sun_catch_ready_at, tutorial_sun_reward_at
           FROM game_state WHERE user_id = $1`,
          [String(userId)],
        );
        const seen = again.rows[0] as Record<string, unknown> | undefined;
        const reason = classifyUnmatchedTutorialUpdate({
          tutorialDone: seen?.tutorial_done,
          grantAt: seen?.tutorial_sun_catch_ready_at ?? seen?.tutorial_sun_reward_at,
        });
        if (reason === "already_granted" && seen) {
          locked.tutorial_sun_catch_ready_at = seen.tutorial_sun_catch_ready_at;
          locked.tutorial_sun_reward_at = seen.tutorial_sun_reward_at;
        }
      }
    }

    const capital = await loadCapitalForUser(client, userId);
    await attachV3StateRevision(client, userId, locked);
    const v3Roots = buildEconomyV3RootsPublicState(locked, {
      capital,
      nowMs: now,
    });
    await client.query("COMMIT");
    return {
      granted: true,
      alreadyPrepared: !boosted.changed,
      changed: boosted.changed,
      rootsSeconds: {
        water: Math.max(0, Math.floor(Number(locked.v3_root_water_seconds) || 0)),
        sun: boosted.rootSunSeconds,
        fertilizer: Math.max(
          0,
          Math.floor(Number(locked.v3_root_fertilizer_seconds) || 0),
        ),
      },
      v3Roots,
    };
  } catch (err) {
    try {
      await client.query("ROLLBACK");
    } catch {
      /* ignore */
    }
    throw err;
  } finally {
    client.release();
  }
}

/**
 * Tutorial-only factory accelerator. Puts one full cell row (25s) on the
 * water root. Does not move reserves, other roots, capital, or the generation
 * clock, and does not start production.
 */
export async function grantTutorialFactoryBoost(
  userId: string | number,
  nowMs: number = Date.now(),
): Promise<GrantTutorialV3RootsResult> {
  if (!isEconomyV3RootsEnabled()) {
    throw new EconomyV3TutorialError(
      403,
      "feature_disabled",
      "Economy v3 roots are disabled",
    );
  }

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const gameRow = await client.query(
      `SELECT ${V3_TUTORIAL_SELECT}
       FROM game_state
       WHERE user_id = $1
       FOR UPDATE`,
      [String(userId)],
    );
    if (gameRow.rowCount === 0) {
      throw new EconomyV3TutorialError(404, "not_found", "Game state not found");
    }
    const locked = gameRow.rows[0] as EconomyV3RootsRow;
    if (!isEconomyV2TutorialActive(locked.tutorial_done)) {
      throw new EconomyV3TutorialError(
        409,
        "tutorial_done",
        "Tutorial already completed",
      );
    }

    const dailyCap = normalizeDailyCap(locked.v3_daily_cap_seconds);
    const effectiveCap = computeV3EffectivePresetSeconds({
      basePresetSeconds: dailyCap,
      streakDays: (locked as { streak_days?: unknown }).streak_days,
    });
    const boosted = grantTutorialFactoryBoostPure({
      rootWaterSeconds: locked.v3_root_water_seconds as number,
      reserveWaterSeconds: Number(locked.v3_reserve_water_seconds) || 0,
      effectivePresetSeconds: effectiveCap,
    });

    const now = Number.isFinite(nowMs) ? Math.trunc(nowMs) : Date.now();
    if (boosted.changed) {
      await client.query(
        `UPDATE game_state
         SET v3_root_water_seconds = $2,
             updated_at = NOW()
         WHERE user_id = $1`,
        [String(userId), boosted.rootWaterSeconds],
      );
      locked.v3_root_water_seconds = boosted.rootWaterSeconds;
    }

    if (
      canArmTutorialWaterReward({
        tutorialDone: locked.tutorial_done,
        sunRewardAt: locked.tutorial_sun_reward_at,
        readyAt: locked.tutorial_water_reward_ready_at,
        rewardAt: locked.tutorial_water_reward_at,
      })
    ) {
      const armed = await client.query(TUTORIAL_WATER_REWARD_READY_UPDATE_SQL, [
        String(userId),
        new Date(now),
      ]);
      const armedRow = armed.rows[0] as Record<string, unknown> | undefined;
      if (armedRow) {
        locked.tutorial_water_reward_ready_at =
          armedRow.tutorial_water_reward_ready_at;
      } else {
        const again = await client.query(
          `SELECT tutorial_done, tutorial_water_reward_ready_at, tutorial_water_reward_at
           FROM game_state WHERE user_id = $1`,
          [String(userId)],
        );
        const seen = again.rows[0] as Record<string, unknown> | undefined;
        const reason = classifyUnmatchedTutorialUpdate({
          tutorialDone: seen?.tutorial_done,
          grantAt:
            seen?.tutorial_water_reward_ready_at ??
            seen?.tutorial_water_reward_at,
        });
        if (reason === "already_granted" && seen) {
          locked.tutorial_water_reward_ready_at =
            seen.tutorial_water_reward_ready_at;
          locked.tutorial_water_reward_at = seen.tutorial_water_reward_at;
        }
      }
    }

    const capital = await loadCapitalForUser(client, userId);
    await attachV3StateRevision(client, userId, locked);
    const v3Roots = buildEconomyV3RootsPublicState(locked, {
      capital,
      nowMs: now,
    });
    await client.query("COMMIT");
    return {
      granted: true,
      alreadyPrepared: !boosted.changed,
      changed: boosted.changed,
      rootsSeconds: {
        water: boosted.rootWaterSeconds,
        sun: Math.max(0, Math.floor(Number(locked.v3_root_sun_seconds) || 0)),
        fertilizer: Math.max(
          0,
          Math.floor(Number(locked.v3_root_fertilizer_seconds) || 0),
        ),
      },
      v3Roots,
    };
  } catch (err) {
    try {
      await client.query("ROLLBACK");
    } catch {
      /* ignore */
    }
    throw err;
  } finally {
    client.release();
  }
}

/**
 * Stage 11. Zero accumulated energy time only.
 * $2 = v3 generation anchor (timestamp, now).
 * $3 = empty energy-origin ledger.
 * $4 = v2 energy anchor (bigint epoch ms, now).
 * Does not touch capital, warehouse stock, apples, juice, or XP.
 */
export const V3_FARM_TUTORIAL_FINISH_CLEAR_SQL = `
  tutorial_done = TRUE,
  v3_root_water_seconds = 0,
  v3_root_sun_seconds = 0,
  v3_root_fertilizer_seconds = 0,
  v3_reserve_water_seconds = 0,
  v3_reserve_sun_seconds = 0,
  v3_reserve_fertilizer_seconds = 0,
  v3_generation_progress = 0,
  v3_free_generation_progress = 0,
  v3_water_cycle_progress = 0,
  v3_sun_cycle_progress = 0,
  v3_fertilizer_cycle_progress = 0,
  v3_generation_anchor_at = $2,
  v3_generation_frozen_at = NULL,
  v3_insurance_deadline_at = NULL,
  v3_energy_ledger = $3::jsonb,
  v2_excess_seconds = 0,
  v2_excess_elapsed_ms = 0,
  v2_excess_base_income = 0,
  v2_ordinary_income_elapsed_ms = 0,
  v2_excess_session_active = FALSE,
  v2_energy_seconds = 0,
  v2_energy_anchor_at = $4,
  v2_root_generation_progress = 0,
  v2_root_ready_mask = 0
`;

export type CompleteV3FarmTutorialResult = {
  completed: true;
  alreadyComplete: boolean;
};

/**
 * The lesson sun already granted its XP and apples. Drop that cycle's
 * journal so the live claim cannot pay the same sun again. Does not
 * touch XP, apples, growth, pending income, or an activity still in play.
 */
export const V3_TUTORIAL_CARE_CYCLE_CLOSE_SQL = `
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
  v3_care_activity_kind = NULL,
  v3_care_activity_preset_seconds = NULL,
  v3_care_activity_started_at = NULL,
  v3_care_activity_finished_at = NULL,
  v3_care_activity_status = NULL,
  v3_care_activity_skill = NULL,
  v3_care_activity_energy_snapshot = NULL,
  v3_care_activity_result = NULL,
  v3_care_cycle_energy_snapshots = '{}'::jsonb
`;

/**
 * Finish the farm tutorial once. A second call, a refresh, or a repeated
 * click sees tutorial_done and does not zero energy again.
 */
export async function completeV3FarmTutorial(
  userId: string,
  nowMs: number = Date.now(),
): Promise<CompleteV3FarmTutorialResult> {
  if (!isEconomyV3RootsEnabled()) {
    throw new EconomyV3TutorialError(
      403,
      "feature_disabled",
      "Economy v3 roots are disabled",
    );
  }
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const existing = await client.query(
      `SELECT tutorial_done,
              v3_care_activity_status,
              v3_care_cycle_sun_completed,
              v3_care_cycle_claimed_at,
              v3_care_cycle_claimed_tree_growth
       FROM game_state WHERE user_id = $1 FOR UPDATE`,
      [userId],
    );
    if (existing.rows.length === 0) {
      throw new EconomyV3TutorialError(404, "not_found", "Game state not found");
    }
    const locked = existing.rows[0];
    if (locked?.tutorial_done === true) {
      await client.query("COMMIT");
      return { completed: true, alreadyComplete: true };
    }
    const updated = await client.query(
      `UPDATE game_state
       SET ${V3_FARM_TUTORIAL_FINISH_CLEAR_SQL},
           updated_at = NOW()
       WHERE user_id = $1 AND tutorial_done IS NOT TRUE`,
      [userId, new Date(nowMs), JSON.stringify(emptyEnergyOriginLedger()), nowMs],
    );
    if (updated.rowCount !== 1) {
      throw new EconomyV3TutorialError(
        409,
        "tutorial_done",
        "Tutorial already completed",
      );
    }
    if (
      shouldCloseTutorialCareCycle({
        activityStatus:
          locked?.v3_care_activity_status == null
            ? null
            : String(locked.v3_care_activity_status),
        sunCompleted: locked?.v3_care_cycle_sun_completed === true,
        claimedAt: locked?.v3_care_cycle_claimed_at ?? null,
        claimedTreeGrowth:
          locked?.v3_care_cycle_claimed_tree_growth == null
            ? 0
            : Number(locked.v3_care_cycle_claimed_tree_growth),
      })
    ) {
      await client.query(
        `UPDATE game_state
         SET ${V3_TUTORIAL_CARE_CYCLE_CLOSE_SQL},
             updated_at = NOW()
         WHERE user_id = $1`,
        [userId],
      );
    }
    await client.query("COMMIT");
    return { completed: true, alreadyComplete: false };
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}
