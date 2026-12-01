/**
 * Tutorial warehouse, apple-catch, and factory-water grants.
 * No database import: the decisions stay testable without DATABASE_URL.
 *
 * Active tutorial is exactly tutorial_done = false.
 * A client flag is not a right to be paid.
 * A conditional UPDATE that matches zero rows is not proof of a parallel payout.
 */

export type TutorialGrantDecision =
  | "grant"
  | "replay"
  | "already_granted"
  | "no_right";

export type UnmatchedTutorialUpdate =
  | "already_granted"
  | "no_right"
  | "not_parallel";

export function tutorialTimestampSet(value: unknown): boolean {
  return value != null && value !== "";
}

export function tutorialMarkIso(value: unknown): string | null {
  if (!tutorialTimestampSet(value)) return null;
  const date = value instanceof Date ? value : new Date(String(value));
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

export function decideTutorialWarehouseGrant(input: {
  alreadyCompleted: boolean;
  tutorialDone: unknown;
  lessonAt: unknown;
}): TutorialGrantDecision {
  if (input.alreadyCompleted) return "replay";
  if (input.tutorialDone !== false) return "no_right";
  if (tutorialTimestampSet(input.lessonAt)) return "already_granted";
  return "grant";
}

export function decideTutorialSunGrant(input: {
  alreadyCompleted: boolean;
  tutorialDone: unknown;
  readyAt: unknown;
  rewardAt: unknown;
}): TutorialGrantDecision {
  if (input.alreadyCompleted) return "replay";
  if (input.tutorialDone !== false) return "no_right";
  if (tutorialTimestampSet(input.rewardAt)) return "already_granted";
  if (!tutorialTimestampSet(input.readyAt)) return "no_right";
  return "grant";
}

/** Factory boost opens the lesson. Finish pays it once. A client flag does not. */
export function decideTutorialWaterGrant(input: {
  alreadyCompleted: boolean;
  tutorialDone: unknown;
  readyAt: unknown;
  rewardAt: unknown;
}): TutorialGrantDecision {
  if (input.alreadyCompleted) return "replay";
  if (input.tutorialDone !== false) return "no_right";
  if (tutorialTimestampSet(input.rewardAt)) return "already_granted";
  if (!tutorialTimestampSet(input.readyAt)) return "no_right";
  return "grant";
}

/**
 * The UPDATE matched nothing. The locked row, read again, says why.
 * `not_parallel` means the right was still open and the reward was still
 * unpaid: this request must not invent a payout.
 */
export function classifyUnmatchedTutorialUpdate(input: {
  tutorialDone: unknown;
  grantAt: unknown;
}): UnmatchedTutorialUpdate {
  if (input.tutorialDone !== false) return "no_right";
  if (tutorialTimestampSet(input.grantAt)) return "already_granted";
  return "not_parallel";
}

/**
 * Factory boost may open the water reward after the apple catch is paid.
 * It does not pay the ruble, the juice, or the XP.
 */
export function canArmTutorialWaterReward(input: {
  tutorialDone: unknown;
  sunRewardAt: unknown;
  readyAt: unknown;
  rewardAt: unknown;
}): boolean {
  if (input.tutorialDone !== false) return false;
  if (tutorialTimestampSet(input.rewardAt)) return false;
  if (tutorialTimestampSet(input.readyAt)) return false;
  return tutorialTimestampSet(input.sunRewardAt);
}

/** Apple boost may open the catch after the warehouse lesson. It does not pay it. */
export function canArmTutorialSunCatch(input: {
  tutorialDone: unknown;
  sproutPlanted: unknown;
  lessonAt: unknown;
  readyAt: unknown;
  rewardAt: unknown;
}): boolean {
  if (input.tutorialDone !== false) return false;
  if (input.sproutPlanted !== true) return false;
  if (tutorialTimestampSet(input.rewardAt)) return false;
  if (tutorialTimestampSet(input.readyAt)) return false;
  return tutorialTimestampSet(input.lessonAt);
}

/** One statement: the lesson mark, the gear, the ruble, and the XP. */
export const TUTORIAL_WAREHOUSE_LESSON_UPDATE_SQL = `
UPDATE game_state
SET tutorial_warehouse_lesson_at = $2,
    pending_base_reward = pending_base_reward + 1,
    pending_income_object = 'storage',
    warehouse_gear_count = warehouse_gear_count + 1,
    player_xp = $3,
    player_level = $4,
    updated_at = NOW()
WHERE user_id = $1
  AND tutorial_done = FALSE
  AND tutorial_warehouse_lesson_at IS NULL
RETURNING pending_base_reward, pending_bonus_reward, warehouse_gear_count,
          player_xp, player_level, tutorial_warehouse_lesson_at
`;

/** One statement: the catch mark, three apples, one ruble, XP, and the sun cells. */
export const TUTORIAL_SUN_REWARD_UPDATE_SQL = `
UPDATE game_state
SET tutorial_sun_reward_at = $2::timestamptz,
    pending_base_reward = pending_base_reward + 1,
    pending_income_object = 'tree',
    total_apples = total_apples + 3,
    v3_root_sun_seconds = 0,
    v3_reserve_sun_seconds = 0,
    player_xp = $3,
    player_level = $4,
    v3_care_cycle_claimed_at = $6::timestamp,
    v3_care_cycle_claimed_xp = $5,
    v3_care_cycle_claimed_tree_growth = 0,
    v3_care_cycle_claimed_base_income = 0,
    v3_care_cycle_claimed_bonus_income = 0,
    v3_care_cycle_claimed_total_income = 0,
    updated_at = NOW()
WHERE user_id = $1
  AND tutorial_done = FALSE
  AND tutorial_sun_catch_ready_at IS NOT NULL
  AND tutorial_sun_reward_at IS NULL
RETURNING pending_base_reward, pending_bonus_reward, total_apples,
          player_xp, player_level, tutorial_sun_reward_at,
          v3_root_sun_seconds, v3_reserve_sun_seconds
`;

export const TUTORIAL_SUN_CATCH_READY_UPDATE_SQL = `
UPDATE game_state
SET tutorial_sun_catch_ready_at = $2,
    updated_at = NOW()
WHERE user_id = $1
  AND tutorial_done = FALSE
  AND sprout_planted = TRUE
  AND tutorial_sun_reward_at IS NULL
  AND tutorial_sun_catch_ready_at IS NULL
  AND tutorial_warehouse_lesson_at IS NOT NULL
RETURNING tutorial_sun_catch_ready_at
`;

/**
 * One statement: the water mark, one ruble, the stored juice, the apples
 * left after the lesson, the XP, and the activity result.
 * $5/$6/$7 are the warehouse figures already computed for this locked row.
 */
export const TUTORIAL_WATER_REWARD_UPDATE_SQL = `
UPDATE game_state
SET tutorial_water_reward_at = $2::timestamptz,
    pending_base_reward = pending_base_reward + 1,
    pending_income_object = 'juice',
    total_apples = $5,
    warehouse_juice = $6,
    factory_lifetime_juice = $7,
    v3_root_water_seconds = 0,
    v3_reserve_water_seconds = 0,
    player_xp = $3,
    player_level = $4,
    v3_care_activity_result = $8::jsonb,
    updated_at = NOW()
WHERE user_id = $1
  AND tutorial_done = FALSE
  AND tutorial_water_reward_ready_at IS NOT NULL
  AND tutorial_water_reward_at IS NULL
RETURNING pending_base_reward, pending_bonus_reward, total_apples,
          warehouse_juice, factory_lifetime_juice, player_xp, player_level,
          tutorial_water_reward_at, v3_root_water_seconds, v3_reserve_water_seconds,
          v3_care_activity_result
`;

/** Factory boost opens the water lesson. A second rocket does not reopen it. */
export const TUTORIAL_WATER_REWARD_READY_UPDATE_SQL = `
UPDATE game_state
SET tutorial_water_reward_ready_at = $2,
    updated_at = NOW()
WHERE user_id = $1
  AND tutorial_done = FALSE
  AND tutorial_sun_reward_at IS NOT NULL
  AND tutorial_water_reward_ready_at IS NULL
  AND tutorial_water_reward_at IS NULL
RETURNING tutorial_water_reward_ready_at
`;
