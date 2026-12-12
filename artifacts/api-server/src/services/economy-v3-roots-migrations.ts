/**
 * Idempotent runtime SQL for Economy v3 root / reserve storage.
 * Applied from server startup (`index.ts`); safe to re-run.
 */

export const ECONOMY_V3_ROOT_MIGRATION_SQL: readonly string[] = [
  `ALTER TABLE game_state ADD COLUMN IF NOT EXISTS v3_root_water_seconds NUMERIC NOT NULL DEFAULT 0`,
  `ALTER TABLE game_state ADD COLUMN IF NOT EXISTS v3_root_sun_seconds NUMERIC NOT NULL DEFAULT 0`,
  `ALTER TABLE game_state ADD COLUMN IF NOT EXISTS v3_root_fertilizer_seconds NUMERIC NOT NULL DEFAULT 0`,
  `ALTER TABLE game_state ADD COLUMN IF NOT EXISTS v3_reserve_water_seconds NUMERIC NOT NULL DEFAULT 0`,
  `ALTER TABLE game_state ADD COLUMN IF NOT EXISTS v3_reserve_sun_seconds NUMERIC NOT NULL DEFAULT 0`,
  `ALTER TABLE game_state ADD COLUMN IF NOT EXISTS v3_reserve_fertilizer_seconds NUMERIC NOT NULL DEFAULT 0`,
  `ALTER TABLE game_state ADD COLUMN IF NOT EXISTS v3_daily_cap_seconds INTEGER NOT NULL DEFAULT 20`,
  `ALTER TABLE game_state ADD COLUMN IF NOT EXISTS v3_day_key TEXT NULL`,
  `ALTER TABLE game_state ADD COLUMN IF NOT EXISTS v3_generation_anchor_at TIMESTAMP NULL`,
  /**
   * Monotonic order of committed game_state writes. Independent of the
   * generation clock: finish and «Уход» must not move v3_generation_anchor_at.
   */
  `ALTER TABLE game_state ADD COLUMN IF NOT EXISTS v3_state_revision BIGINT NOT NULL DEFAULT 0`,
  `ALTER TABLE game_state ADD COLUMN IF NOT EXISTS v3_generation_frozen_at TIMESTAMP NULL`,
  `ALTER TABLE game_state ADD COLUMN IF NOT EXISTS v3_insurance_deadline_at TIMESTAMP NULL`,
  `ALTER TABLE game_state ADD COLUMN IF NOT EXISTS v3_first_transferred_root TEXT NULL`,
  `ALTER TABLE game_state ADD COLUMN IF NOT EXISTS v3_transferred_roots TEXT[] NOT NULL DEFAULT '{}'`,
  `ALTER TABLE game_state ADD COLUMN IF NOT EXISTS v3_generation_progress NUMERIC NOT NULL DEFAULT 0`,
  /**
   * Fractional T(0) progress for objects with K = 0. Independent of gold /
   * Excess generation_progress so free energy keeps ticking while Excess mints.
   */
  `ALTER TABLE game_state ADD COLUMN IF NOT EXISTS v3_free_generation_progress NUMERIC NOT NULL DEFAULT 0`,
  /** Null means the profile still uses the shared clocks. */
  `ALTER TABLE game_state ADD COLUMN IF NOT EXISTS v3_water_cycle_progress NUMERIC`,
  `ALTER TABLE game_state ADD COLUMN IF NOT EXISTS v3_sun_cycle_progress NUMERIC`,
  `ALTER TABLE game_state ADD COLUMN IF NOT EXISTS v3_fertilizer_cycle_progress NUMERIC`,
  `ALTER TABLE game_state ADD COLUMN IF NOT EXISTS v3_care_activity_kind TEXT NULL`,
  `ALTER TABLE game_state ADD COLUMN IF NOT EXISTS v3_care_activity_preset_seconds INTEGER NULL`,
  `ALTER TABLE game_state ADD COLUMN IF NOT EXISTS v3_care_activity_started_at TIMESTAMP NULL`,
  `ALTER TABLE game_state ADD COLUMN IF NOT EXISTS v3_care_activity_status TEXT NULL`,
  `ALTER TABLE game_state ADD COLUMN IF NOT EXISTS v3_care_activity_skill NUMERIC NULL`,
  `ALTER TABLE game_state ADD COLUMN IF NOT EXISTS v3_care_activity_finished_at TIMESTAMP NULL`,
  `ALTER TABLE game_state ADD COLUMN IF NOT EXISTS v3_care_cycle_water_completed BOOLEAN NOT NULL DEFAULT FALSE`,
  `ALTER TABLE game_state ADD COLUMN IF NOT EXISTS v3_care_cycle_water_preset_seconds INTEGER NULL`,
  `ALTER TABLE game_state ADD COLUMN IF NOT EXISTS v3_care_cycle_water_skill NUMERIC NULL`,
  `ALTER TABLE game_state ADD COLUMN IF NOT EXISTS v3_care_cycle_sun_completed BOOLEAN NOT NULL DEFAULT FALSE`,
  `ALTER TABLE game_state ADD COLUMN IF NOT EXISTS v3_care_cycle_sun_preset_seconds INTEGER NULL`,
  `ALTER TABLE game_state ADD COLUMN IF NOT EXISTS v3_care_cycle_sun_skill NUMERIC NULL`,
  `ALTER TABLE game_state ADD COLUMN IF NOT EXISTS v3_care_cycle_fertilizer_completed BOOLEAN NOT NULL DEFAULT FALSE`,
  `ALTER TABLE game_state ADD COLUMN IF NOT EXISTS v3_care_cycle_fertilizer_preset_seconds INTEGER NULL`,
  `ALTER TABLE game_state ADD COLUMN IF NOT EXISTS v3_care_cycle_fertilizer_skill NUMERIC NULL`,
  `ALTER TABLE game_state ADD COLUMN IF NOT EXISTS v3_care_cycle_started_at TIMESTAMP NULL`,
  `ALTER TABLE game_state ADD COLUMN IF NOT EXISTS v3_care_cycle_completed_at TIMESTAMP NULL`,
  `ALTER TABLE game_state ADD COLUMN IF NOT EXISTS v3_care_cycle_finished_at TIMESTAMP NULL`,
  `ALTER TABLE game_state ADD COLUMN IF NOT EXISTS v3_care_cycle_status TEXT NULL`,
  `ALTER TABLE game_state ADD COLUMN IF NOT EXISTS v3_care_cycle_total_preset_seconds INTEGER NULL`,
  `ALTER TABLE game_state ADD COLUMN IF NOT EXISTS v3_care_cycle_average_skill NUMERIC NULL`,
  `ALTER TABLE game_state ADD COLUMN IF NOT EXISTS v3_care_cycle_claimed_at TIMESTAMP NULL`,
  `ALTER TABLE game_state ADD COLUMN IF NOT EXISTS v3_care_cycle_claimed_xp INTEGER NULL`,
  `ALTER TABLE game_state ADD COLUMN IF NOT EXISTS v3_care_cycle_claimed_tree_growth INTEGER NULL`,
  `ALTER TABLE game_state ADD COLUMN IF NOT EXISTS v3_care_cycle_claimed_base_income NUMERIC NULL`,
  `ALTER TABLE game_state ADD COLUMN IF NOT EXISTS v3_care_cycle_claimed_bonus_income NUMERIC NULL`,
  `ALTER TABLE game_state ADD COLUMN IF NOT EXISTS v3_care_cycle_claimed_total_income NUMERIC NULL`,
  `ALTER TABLE game_state ADD COLUMN IF NOT EXISTS v3_generation_rr_cursor INTEGER NOT NULL DEFAULT 0`,
  /** Roots-full → Metelka-before-transfer cycle markers. */
  `ALTER TABLE game_state ADD COLUMN IF NOT EXISTS v3_metelka_required BOOLEAN NOT NULL DEFAULT FALSE`,
  `ALTER TABLE game_state ADD COLUMN IF NOT EXISTS v3_metelka_completed_for_cycle BOOLEAN NOT NULL DEFAULT FALSE`,
  /**
   * Set when Care cycle starts at shared-pool / ordinary max — keep minting
   * financial excess while activities spend energy below max. Cleared on
   * acknowledge-cycle / excess reset. Partial-fill Care must leave this false.
   */
  `ALTER TABLE game_state ADD COLUMN IF NOT EXISTS v3_care_hold_excess BOOLEAN NOT NULL DEFAULT FALSE`,
  /**
   * Set when the transfer trio completes (markers cleared). Pauses root
   * refill while buttons still hold energy so partial collect cannot hit
   * shared-pool max before Care. Cleared on Care ack / all reserves empty.
   */
  `ALTER TABLE game_state ADD COLUMN IF NOT EXISTS v3_post_collect_pause BOOLEAN NOT NULL DEFAULT FALSE`,
  /** Tutorial: tree + underground unlock after tap-to-plant. */
  `ALTER TABLE game_state ADD COLUMN IF NOT EXISTS sprout_planted BOOLEAN NOT NULL DEFAULT FALSE`,
  /** Starting capital parked in vault until drag-to-chest (accounts). */
  `ALTER TABLE accounts ADD COLUMN IF NOT EXISTS vault_balance NUMERIC(15,2) NOT NULL DEFAULT 0`,
  /** Farm object capital — K_storage / K_juice / K_cleaner (K_tree = active_balance). */
  `ALTER TABLE accounts ADD COLUMN IF NOT EXISTS storage_capital NUMERIC(15,2) NOT NULL DEFAULT 0`,
  `ALTER TABLE accounts ADD COLUMN IF NOT EXISTS juice_capital NUMERIC(15,2) NOT NULL DEFAULT 0`,
  `ALTER TABLE accounts ADD COLUMN IF NOT EXISTS cleaner_capital NUMERIC(15,2) NOT NULL DEFAULT 0`,
  /**
   * Lifetime successful Care cycle claims (N for LongCare).
   * Never daily-reset; increments once per production claim award.
   */
  `ALTER TABLE game_state ADD COLUMN IF NOT EXISTS v3_long_care_cycles INTEGER NOT NULL DEFAULT 0`,
  /**
   * FIFO energy origin ledger (free vs capital-backed with formation K).
   * Integer root/reserve counters remain gameplay totals; this JSON is the
   * origin SoT and is hydrated as free when missing.
   */
  `ALTER TABLE game_state ADD COLUMN IF NOT EXISTS v3_energy_ledger JSONB NOT NULL DEFAULT '{}'::jsonb`,
  /** Origin snapshot of energy spent into the current Care activity (start). */
  `ALTER TABLE game_state ADD COLUMN IF NOT EXISTS v3_care_activity_energy_snapshot JSONB NULL`,
  /**
   * Exact reward of the current completed Care activity. Cleared on
   * acknowledge. Null on older sessions — do not invent a reward for those.
   */
  `ALTER TABLE game_state ADD COLUMN IF NOT EXISTS v3_care_activity_result JSONB NULL`,
  /** Per-activity origin snapshots for the current Care cycle (preview / audit). */
  `ALTER TABLE game_state ADD COLUMN IF NOT EXISTS v3_care_cycle_energy_snapshots JSONB NOT NULL DEFAULT '{}'::jsonb`,
  /**
   * Persisted tree stage (1–5) and leftover Apple Progress (0–99).
   * One-shot backfill from legacy mm thresholds; live stage is not derived
   * from mm after this.
   */
  `ALTER TABLE game_state ADD COLUMN IF NOT EXISTS tree_stage SMALLINT`,
  `ALTER TABLE game_state ADD COLUMN IF NOT EXISTS apple_progress NUMERIC NOT NULL DEFAULT 0`,
  `ALTER TABLE game_state ADD COLUMN IF NOT EXISTS v3_care_sun_session_stage SMALLINT`,
  /**
   * Farm object that should receive the current Care / warehouse / factory
   * pending ₽ (tree / storage / juice). Cleared on claim. Metelka is separate.
   */
  `ALTER TABLE game_state ADD COLUMN IF NOT EXISTS pending_income_object TEXT NULL`,
  /**
   * Last confirmed ΔT for each energy object: T(K after) − T(K before),
   * in whole seconds. Null until that object's capital changes. 0 is a real
   * change that rounded away and must stay hidden.
   */
  `ALTER TABLE game_state ADD COLUMN IF NOT EXISTS v3_cycle_delta_tree_seconds INTEGER`,
  `ALTER TABLE game_state ADD COLUMN IF NOT EXISTS v3_cycle_delta_storage_seconds INTEGER`,
  `ALTER TABLE game_state ADD COLUMN IF NOT EXISTS v3_cycle_delta_juice_seconds INTEGER`,
];

/**
 * Fill only NULL stages, then match the drizzle column: DEFAULT 1 and NOT NULL.
 * Existing non-null stages are left alone. Safe to re-run.
 */
export const ECONOMY_V3_TREE_STAGE_BACKFILL_SQL: readonly string[] = [
  `UPDATE game_state SET tree_stage = CASE
      WHEN COALESCE(tree_growth_mm, 0) < 50 THEN 1
      WHEN tree_growth_mm < 200 THEN 2
      WHEN tree_growth_mm < 500 THEN 3
      WHEN tree_growth_mm < 850 THEN 4
      ELSE 5
    END
    WHERE tree_stage IS NULL`,
  `ALTER TABLE game_state ALTER COLUMN tree_stage SET DEFAULT 1`,
  `ALTER TABLE game_state ALTER COLUMN tree_stage SET NOT NULL`,
];

/**
 * Warehouse v0.4 columns. Capacity is nullable on add so existing apple
 * counts can be backfilled before the DEFAULT 10 / NOT NULL are applied.
 */
export const ECONOMY_V3_WAREHOUSE_MIGRATION_SQL: readonly string[] = [
  `ALTER TABLE game_state ADD COLUMN IF NOT EXISTS warehouse_capacity INTEGER`,
  `ALTER TABLE game_state ADD COLUMN IF NOT EXISTS warehouse_gear_count INTEGER NOT NULL DEFAULT 0`,
  `ALTER TABLE game_state ADD COLUMN IF NOT EXISTS warehouse_gear_progress NUMERIC NOT NULL DEFAULT 0`,
  `ALTER TABLE game_state ADD COLUMN IF NOT EXISTS warehouse_juice INTEGER NOT NULL DEFAULT 0`,
];

/** One-shot: keep existing apples, never start below 10. Safe to re-run. */
export const ECONOMY_V3_WAREHOUSE_BACKFILL_SQL: readonly string[] = [
  `UPDATE game_state
   SET warehouse_capacity = GREATEST(
     10,
     COALESCE(total_apples, 0) + COALESCE(warehouse_juice, 0)
   )
   WHERE warehouse_capacity IS NULL`,
  `ALTER TABLE game_state ALTER COLUMN warehouse_capacity SET DEFAULT 10`,
  `UPDATE game_state SET warehouse_capacity = 10 WHERE warehouse_capacity IS NULL`,
  `ALTER TABLE game_state ALTER COLUMN warehouse_capacity SET NOT NULL`,
];

/**
 * Factory juice buffer + leftover Juice Progress + lifetime produced juice.
 * Stage is derived from lifetime juice; no independent factory_stage column.
 */
export const ECONOMY_V3_FACTORY_MIGRATION_SQL: readonly string[] = [
  `ALTER TABLE game_state ADD COLUMN IF NOT EXISTS factory_loaded_apples NUMERIC(12,4) NOT NULL DEFAULT 0`,
  `ALTER TABLE game_state ADD COLUMN IF NOT EXISTS factory_juice_progress NUMERIC NOT NULL DEFAULT 0`,
  `ALTER TABLE game_state ADD COLUMN IF NOT EXISTS factory_lifetime_juice INTEGER NOT NULL DEFAULT 0`,
  `ALTER TABLE game_state ADD COLUMN IF NOT EXISTS factory_water_consumed_charge NUMERIC(12,4) NOT NULL DEFAULT 0`,
  `ALTER TABLE game_state ADD COLUMN IF NOT EXISTS factory_water_session_stage INTEGER`,
  `DO $$
   BEGIN
     IF EXISTS (
       SELECT 1 FROM information_schema.columns
       WHERE table_name = 'game_state'
         AND column_name = 'factory_loaded_apples'
         AND data_type = 'integer'
     ) THEN
       ALTER TABLE game_state
         ALTER COLUMN factory_loaded_apples TYPE NUMERIC(12,4)
         USING factory_loaded_apples::numeric;
     END IF;
   END $$`,
];

/** Which farm object a history row came from. Null on rows written before this. */
export const INCOME_HISTORY_SOURCE_MIGRATION_SQL: readonly string[] = [
  `ALTER TABLE income_history ADD COLUMN IF NOT EXISTS source TEXT NULL`,
];

/**
 * Bump v3_state_revision on every game_state UPDATE. The statement itself
 * does not mention the column; the trigger assigns the next number in the
 * same row write, under the caller's lock.
 */
export const ECONOMY_V3_STATE_REVISION_SQL: readonly string[] = [
  `CREATE OR REPLACE FUNCTION bump_game_state_v3_revision()
   RETURNS trigger
   LANGUAGE plpgsql
   AS $fn$
   BEGIN
     NEW.v3_state_revision := COALESCE(OLD.v3_state_revision, 0) + 1;
     RETURN NEW;
   END;
   $fn$`,
  `DROP TRIGGER IF EXISTS bump_game_state_v3_revision ON game_state`,
  `CREATE TRIGGER bump_game_state_v3_revision
   BEFORE UPDATE ON game_state
   FOR EACH ROW
   EXECUTE FUNCTION bump_game_state_v3_revision()`,
];

export type EconomyV3MigrationClient = {
  query: (text: string) => Promise<unknown>;
};

export async function applyEconomyV3RootMigrations(
  client: EconomyV3MigrationClient,
): Promise<void> {
  for (const sql of ECONOMY_V3_ROOT_MIGRATION_SQL) {
    await client.query(sql);
  }
  for (const sql of ECONOMY_V3_STATE_REVISION_SQL) {
    await client.query(sql);
  }
  for (const sql of ECONOMY_V3_TREE_STAGE_BACKFILL_SQL) {
    await client.query(sql);
  }
  for (const sql of ECONOMY_V3_WAREHOUSE_MIGRATION_SQL) {
    await client.query(sql);
  }
  for (const sql of ECONOMY_V3_WAREHOUSE_BACKFILL_SQL) {
    await client.query(sql);
  }
  for (const sql of ECONOMY_V3_FACTORY_MIGRATION_SQL) {
    await client.query(sql);
  }
  for (const sql of INCOME_HISTORY_SOURCE_MIGRATION_SQL) {
    await client.query(sql);
  }
}
