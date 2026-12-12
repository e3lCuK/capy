/**
 * Isolated PostgreSQL checks for the tutorial reward migration and payout.
 * Skipped unless TUTORIAL_REWARD_PG_URL points at a database that is not
 * the working cluster on port 5432.
 */
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  applyTutorialRewardMigrations,
} from "./economy-v3-tutorial-reward-migration";
import {
  classifyUnmatchedTutorialUpdate,
  TUTORIAL_SUN_REWARD_UPDATE_SQL,
  TUTORIAL_WAREHOUSE_LESSON_UPDATE_SQL,
  TUTORIAL_WATER_REWARD_READY_UPDATE_SQL,
  TUTORIAL_WATER_REWARD_UPDATE_SQL,
} from "./economy-v3-tutorial-reward";

type QueryResult = {
  rows: Array<Record<string, unknown>>;
  rowCount?: number | null;
};
type PgClient = {
  query: (text: string, params?: unknown[]) => Promise<QueryResult>;
  release: () => void;
};
type PgPool = {
  connect: () => Promise<PgClient>;
  query: (text: string, params?: unknown[]) => Promise<QueryResult>;
  end: () => Promise<void>;
};

const require = createRequire(import.meta.url);
const { Pool } = require(
  require.resolve("pg", {
    paths: [
      join(dirname(fileURLToPath(import.meta.url)), "../../../../lib/db"),
    ],
  }),
) as { Pool: new (config: { connectionString: string }) => PgPool };

const databaseUrl = process.env.TUTORIAL_REWARD_PG_URL ?? "";
const port = databaseUrl ? new URL(databaseUrl).port : "";
const isolated =
  databaseUrl.length > 0 && port !== "" && port !== "5432";

describe.skipIf(!isolated)("tutorial rewards on isolated postgres", () => {
  let pool: PgPool;

  beforeAll(async () => {
    pool = new Pool({ connectionString: databaseUrl });
    await pool.query(`DROP TABLE IF EXISTS game_state`);
    await pool.query(`
      CREATE TABLE game_state (
        user_id TEXT PRIMARY KEY,
        tutorial_done BOOLEAN NULL,
        sprout_planted BOOLEAN NOT NULL DEFAULT FALSE,
        pending_base_reward NUMERIC NOT NULL DEFAULT 0,
        pending_bonus_reward NUMERIC NOT NULL DEFAULT 0,
        pending_income_object TEXT NULL,
        warehouse_gear_count INTEGER NOT NULL DEFAULT 0,
        player_xp INTEGER NOT NULL DEFAULT 0,
        player_level SMALLINT NOT NULL DEFAULT 1,
        total_apples INTEGER NOT NULL DEFAULT 0,
        v3_root_sun_seconds NUMERIC NOT NULL DEFAULT 0,
        v3_reserve_sun_seconds NUMERIC NOT NULL DEFAULT 5,
        v3_care_activity_result JSONB NULL,
        warehouse_juice INTEGER NOT NULL DEFAULT 0,
        warehouse_capacity INTEGER NOT NULL DEFAULT 10,
        factory_lifetime_juice INTEGER NOT NULL DEFAULT 0,
        v3_root_water_seconds NUMERIC NOT NULL DEFAULT 0,
        v3_reserve_water_seconds NUMERIC NOT NULL DEFAULT 0,
        v3_care_cycle_claimed_at TIMESTAMP NULL,
        v3_care_cycle_claimed_xp INTEGER NULL,
        v3_care_cycle_claimed_tree_growth INTEGER NULL,
        v3_care_cycle_claimed_base_income NUMERIC NULL,
        v3_care_cycle_claimed_bonus_income NUMERIC NULL,
        v3_care_cycle_claimed_total_income NUMERIC NULL,
        active_balance NUMERIC NOT NULL DEFAULT 100,
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);
    await pool.query(
      `INSERT INTO game_state (user_id, tutorial_done, active_balance)
       VALUES ('old-open', FALSE, 100), ('old-done', TRUE, 250), ('old-null', NULL, 80)`,
    );
  });

  afterAll(async () => {
    await pool?.end();
  });

  it("adds the reward marks and does not change existing balances", async () => {
    const client = await pool.connect();
    try {
      await applyTutorialRewardMigrations(client);
    } finally {
      client.release();
    }

    const columns = await pool.query(
      `SELECT column_name FROM information_schema.columns
       WHERE table_name = 'game_state' AND column_name LIKE 'tutorial_%'
       ORDER BY column_name`,
    );
    expect(columns.rows.map((row) => row.column_name)).toEqual([
      "tutorial_done",
      "tutorial_sun_catch_ready_at",
      "tutorial_sun_reward_at",
      "tutorial_warehouse_lesson_at",
      "tutorial_water_reward_at",
      "tutorial_water_reward_ready_at",
    ]);
    const marker = await pool.query(`SELECT to_regclass('public.schema_migration_once') AS name`);
    expect(marker.rows[0]?.name).toBeNull();

    const before = await pool.query(
      `SELECT user_id, tutorial_done, total_apples, warehouse_gear_count,
              player_xp, active_balance
       FROM game_state ORDER BY user_id`,
    );
    const again = await pool.connect();
    try {
      await applyTutorialRewardMigrations(again);
    } finally {
      again.release();
    }
    const after = await pool.query(
      `SELECT user_id, tutorial_done, total_apples, warehouse_gear_count,
              player_xp, active_balance
       FROM game_state ORDER BY user_id`,
    );
    expect(after.rows).toEqual(before.rows);
    expect(after.rows).toEqual([
      expect.objectContaining({ user_id: "old-done", active_balance: "250", total_apples: 0 }),
      expect.objectContaining({ user_id: "old-null", active_balance: "80", warehouse_gear_count: 0 }),
      expect.objectContaining({ user_id: "old-open", active_balance: "100", player_xp: 0 }),
    ]);
  });

  it("rolls back a tutorial payout with its activity result", async () => {
    await pool.query(
      `INSERT INTO game_state (
         user_id, tutorial_done, tutorial_sun_catch_ready_at, player_xp
       ) VALUES ('rollback', FALSE, NOW(), 4)`,
    );
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      const paid = await client.query(TUTORIAL_SUN_REWARD_UPDATE_SQL, [
        "rollback",
        new Date("2026-11-29T12:00:00.000Z"),
        20,
        1,
        16,
        new Date("2026-11-29T12:00:00.000Z"),
      ]);
      expect(paid.rows).toHaveLength(1);
      await client.query(
        `UPDATE game_state SET v3_care_activity_result = $2::jsonb WHERE user_id = $1`,
        ["rollback", JSON.stringify({ apples: 3, xp: 16 })],
      );
      await client.query("ROLLBACK");
    } finally {
      client.release();
    }
    const row = await pool.query(
      `SELECT total_apples, player_xp, tutorial_sun_reward_at, v3_care_activity_result
       FROM game_state WHERE user_id = 'rollback'`,
    );
    expect(row.rows[0].total_apples).toBe(0);
    expect(row.rows[0].player_xp).toBe(4);
    expect(row.rows[0].tutorial_sun_reward_at).toBeNull();
    expect(row.rows[0].v3_care_activity_result).toBeNull();
  });

  it("pays one concurrent apple catch and keeps it after a new connection", async () => {
    await pool.query(
      `INSERT INTO game_state (
         user_id, tutorial_done, tutorial_sun_catch_ready_at,
         v3_root_sun_seconds, v3_reserve_sun_seconds
       ) VALUES ('race', FALSE, NOW(), 25, 5)`,
    );
    const first = await pool.connect();
    const second = await pool.connect();
    try {
      const pay = async (client: PgClient) => {
        await client.query("BEGIN");
        try {
        await client.query(
          `SELECT user_id FROM game_state WHERE user_id = 'race' FOR UPDATE`,
        );
        const paid = await client.query(TUTORIAL_SUN_REWARD_UPDATE_SQL, [
          "race",
          new Date(),
          11,
          1,
          11,
          new Date(),
        ]);
        if (paid.rows.length === 1) {
          await client.query(
            `UPDATE game_state
             SET v3_care_activity_result = $1::jsonb
             WHERE user_id = 'race'`,
            [JSON.stringify({ apples: 3, xp: 11 })],
          );
        } else {
          const seen = await client.query(
            `SELECT tutorial_done, tutorial_sun_reward_at
             FROM game_state WHERE user_id = 'race'`,
          );
          const reason = classifyUnmatchedTutorialUpdate({
            tutorialDone: seen.rows[0].tutorial_done,
            grantAt: seen.rows[0].tutorial_sun_reward_at,
          });
          expect(reason).toBe("already_granted");
        }
        await client.query("COMMIT");
        return paid.rows.length;
        } catch (err) {
          await client.query("ROLLBACK");
          throw err;
        }
      };
      const counts = await Promise.all([pay(first), pay(second)]);
      expect(counts.reduce((sum: number, n: number) => sum + n, 0)).toBe(1);
    } finally {
      first.release();
      second.release();
    }

    const restarted = new Pool({ connectionString: databaseUrl });
    try {
      const row = await restarted.query(
        `SELECT total_apples, player_xp, v3_root_sun_seconds, v3_reserve_sun_seconds,
                tutorial_sun_reward_at, v3_care_activity_result
         FROM game_state WHERE user_id = 'race'`,
      );
      expect(row.rows[0].total_apples).toBe(3);
      expect(row.rows[0].player_xp).toBe(11);
      expect(Number(row.rows[0].v3_root_sun_seconds)).toBe(0);
      expect(Number(row.rows[0].v3_reserve_sun_seconds)).toBe(0);
      expect(row.rows[0].tutorial_sun_reward_at).not.toBeNull();
      expect(row.rows[0].v3_care_activity_result).toEqual({ apples: 3, xp: 11 });
    } finally {
      await restarted.end();
    }
  });

  it("pays the warehouse lesson once", async () => {
    try {
      await pool.query(
        `INSERT INTO game_state (user_id, tutorial_done, player_xp)
         VALUES ('gear', FALSE, 0)`,
      );
      const client = await pool.connect();
      try {
        await client.query("BEGIN");
        const paid = await client.query(TUTORIAL_WAREHOUSE_LESSON_UPDATE_SQL, [
          "gear",
          new Date(),
          8,
          1,
        ]);
        expect(paid.rows).toHaveLength(1);
        await client.query(
          `UPDATE game_state SET v3_care_activity_result = '{"gears":1}'::jsonb
           WHERE user_id = 'gear'`,
        );
        await client.query("COMMIT");
        const again = await client.query(TUTORIAL_WAREHOUSE_LESSON_UPDATE_SQL, [
          "gear",
          new Date(),
          16,
          1,
        ]);
        expect(again.rows).toHaveLength(0);
        const seen = await client.query(
          `SELECT tutorial_done, tutorial_warehouse_lesson_at, warehouse_gear_count, player_xp
           FROM game_state WHERE user_id = 'gear'`,
        );
        expect(
          classifyUnmatchedTutorialUpdate({
            tutorialDone: seen.rows[0].tutorial_done,
            grantAt: seen.rows[0].tutorial_warehouse_lesson_at,
          }),
        ).toBe("already_granted");
        expect(seen.rows[0].warehouse_gear_count).toBe(1);
        expect(seen.rows[0].player_xp).toBe(8);
      } finally {
        client.release();
      }
    } finally {
      /* the suite pool closes in afterAll */
    }
  });

  it("opens the water lesson from the factory boost only after the apple catch", async () => {
    await pool.query(
      `INSERT INTO game_state (user_id, tutorial_done, total_apples)
       VALUES ('water-early', FALSE, 3)`,
    );
    const early = await pool.query(TUTORIAL_WATER_REWARD_READY_UPDATE_SQL, [
      "water-early",
      new Date(),
    ]);
    expect(early.rows).toHaveLength(0);
    await pool.query(
      `UPDATE game_state SET tutorial_sun_reward_at = NOW() WHERE user_id = 'water-early'`,
    );
    const armed = await pool.query(TUTORIAL_WATER_REWARD_READY_UPDATE_SQL, [
      "water-early",
      new Date("2026-11-29T12:00:00.000Z"),
    ]);
    expect(armed.rows).toHaveLength(1);
    const again = await pool.query(TUTORIAL_WATER_REWARD_READY_UPDATE_SQL, [
      "water-early",
      new Date("2026-11-29T13:00:00.000Z"),
    ]);
    expect(again.rows).toHaveLength(0);
  });

  it("rolls back the water payout, XP, activity result, and mark together", async () => {
    await pool.query(
      `INSERT INTO game_state (
         user_id, tutorial_done, tutorial_sun_reward_at, tutorial_water_reward_ready_at,
         total_apples, player_xp, pending_base_reward
       ) VALUES ('water-rollback', FALSE, NOW(), NOW(), 3, 4, 0)`,
    );
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      const paid = await client.query(TUTORIAL_WATER_REWARD_UPDATE_SQL, [
        "water-rollback",
        new Date("2026-11-29T12:00:00.000Z"),
        19,
        1,
        0,
        1,
        1,
        JSON.stringify({ activity: "water", xp: 15, juice: 1 }),
      ]);
      expect(paid.rows).toHaveLength(1);
      await client.query("ROLLBACK");
    } finally {
      client.release();
    }
    const row = await pool.query(
      `SELECT total_apples, warehouse_juice, player_xp, pending_base_reward,
              tutorial_water_reward_at, v3_care_activity_result
       FROM game_state WHERE user_id = 'water-rollback'`,
    );
    expect(row.rows[0].total_apples).toBe(3);
    expect(row.rows[0].warehouse_juice).toBe(0);
    expect(row.rows[0].player_xp).toBe(4);
    expect(Number(row.rows[0].pending_base_reward)).toBe(0);
    expect(row.rows[0].tutorial_water_reward_at).toBeNull();
    expect(row.rows[0].v3_care_activity_result).toBeNull();
  });

  it("pays one concurrent water lesson and keeps the mark for a new connection", async () => {
    await pool.query(
      `INSERT INTO game_state (
         user_id, tutorial_done, tutorial_sun_reward_at, tutorial_water_reward_ready_at,
         total_apples, player_xp
       ) VALUES ('water-race', FALSE, NOW(), NOW(), 3, 0)`,
    );
    const first = await pool.connect();
    const second = await pool.connect();
    try {
      const pay = async (client: PgClient) => {
        await client.query("BEGIN");
        try {
          await client.query(
            `SELECT user_id FROM game_state WHERE user_id = 'water-race' FOR UPDATE`,
          );
          const paid = await client.query(TUTORIAL_WATER_REWARD_UPDATE_SQL, [
            "water-race",
            new Date(),
            15,
            1,
            0,
            1,
            1,
            JSON.stringify({ activity: "water", xp: 15, juice: 1 }),
          ]);
          if (paid.rows.length !== 1) {
            const seen = await client.query(
              `SELECT tutorial_done, tutorial_water_reward_at
               FROM game_state WHERE user_id = 'water-race'`,
            );
            expect(
              classifyUnmatchedTutorialUpdate({
                tutorialDone: seen.rows[0].tutorial_done,
                grantAt: seen.rows[0].tutorial_water_reward_at,
              }),
            ).toBe("already_granted");
          }
          await client.query("COMMIT");
          return paid.rows.length;
        } catch (err) {
          await client.query("ROLLBACK");
          throw err;
        }
      };
      const counts = await Promise.all([pay(first), pay(second)]);
      expect(counts.reduce((sum: number, n: number) => sum + n, 0)).toBe(1);
    } finally {
      first.release();
      second.release();
    }

    const reopened = await pool.query(TUTORIAL_WATER_REWARD_READY_UPDATE_SQL, [
      "water-race",
      new Date(),
    ]);
    expect(reopened.rows).toHaveLength(0);
    const repeat = await pool.query(TUTORIAL_WATER_REWARD_UPDATE_SQL, [
      "water-race",
      new Date(),
      30,
      1,
      0,
      2,
      2,
      JSON.stringify({ activity: "water", xp: 15, juice: 2 }),
    ]);
    expect(repeat.rows).toHaveLength(0);

    const restarted = new Pool({ connectionString: databaseUrl });
    try {
      const row = await restarted.query(
        `SELECT total_apples, warehouse_juice, player_xp, pending_base_reward,
                pending_income_object, tutorial_water_reward_at, v3_care_activity_result,
                v3_root_water_seconds, v3_reserve_water_seconds
         FROM game_state WHERE user_id = 'water-race'`,
      );
      expect(row.rows[0].total_apples).toBe(0);
      expect(row.rows[0].warehouse_juice).toBe(1);
      expect(row.rows[0].player_xp).toBe(15);
      expect(Number(row.rows[0].pending_base_reward)).toBe(1);
      expect(row.rows[0].pending_income_object).toBe("juice");
      expect(row.rows[0].tutorial_water_reward_at).not.toBeNull();
      expect(row.rows[0].v3_care_activity_result).toEqual({
        activity: "water",
        xp: 15,
        juice: 1,
      });
      expect(Number(row.rows[0].v3_root_water_seconds)).toBe(0);
      expect(Number(row.rows[0].v3_reserve_water_seconds)).toBe(0);
    } finally {
      await restarted.end();
    }
  });

  it("does not pay the tutorial water set after the tutorial", async () => {
    await pool.query(
      `INSERT INTO game_state (
         user_id, tutorial_done, tutorial_sun_reward_at, tutorial_water_reward_ready_at,
         total_apples, warehouse_juice, player_xp
       ) VALUES ('water-live', TRUE, NOW(), NOW(), 6, 0, 0)`,
    );
    const paid = await pool.query(TUTORIAL_WATER_REWARD_UPDATE_SQL, [
      "water-live",
      new Date(),
      15,
      1,
      3,
      1,
      1,
      JSON.stringify({ activity: "water", xp: 15 }),
    ]);
    expect(paid.rows).toHaveLength(0);
    const row = await pool.query(
      `SELECT total_apples, warehouse_juice, player_xp, tutorial_water_reward_at
       FROM game_state WHERE user_id = 'water-live'`,
    );
    expect(row.rows[0].total_apples).toBe(6);
    expect(row.rows[0].warehouse_juice).toBe(0);
    expect(row.rows[0].player_xp).toBe(0);
    expect(row.rows[0].tutorial_water_reward_at).toBeNull();
  });
});

describe.skipIf(!isolated)("tutorial water finish on isolated postgres", () => {
  let pool: PgPool;
  let finishEconomyV3CareActivity: (typeof import("./economy-v3-care-finish"))["finishEconomyV3CareActivity"];

  beforeAll(async () => {
    process.env.DATABASE_URL = databaseUrl;
    process.env.ENABLE_ECONOMY_V3_ROOTS = "true";
    delete process.env.CLEAR_DB_ON_START;
    const loaded = await import("./economy-v3-care-finish");
    finishEconomyV3CareActivity = loaded.finishEconomyV3CareActivity;
    pool = new Pool({ connectionString: databaseUrl });
    await pool.query(`DROP TABLE IF EXISTS accounts`);
    await pool.query(`DROP TABLE IF EXISTS game_state`);
    await pool.query(`
      CREATE TABLE accounts (
        user_id TEXT PRIMARY KEY,
        active_balance NUMERIC NOT NULL DEFAULT 0,
        active_earned NUMERIC NOT NULL DEFAULT 0,
        vault_balance NUMERIC NOT NULL DEFAULT 0
      )
    `);
    await pool.query(`
      CREATE TABLE game_state (
        user_id TEXT PRIMARY KEY,
        tutorial_done BOOLEAN,
        last_session_time TIMESTAMPTZ,
        sprout_planted BOOLEAN NOT NULL DEFAULT FALSE,
        tutorial_warehouse_lesson_at TIMESTAMPTZ,
        tutorial_sun_catch_ready_at TIMESTAMPTZ,
        tutorial_sun_reward_at TIMESTAMPTZ,
        tutorial_water_reward_ready_at TIMESTAMPTZ,
        tutorial_water_reward_at TIMESTAMPTZ,
        streak_days INTEGER NOT NULL DEFAULT 0,
        tree_growth_mm INTEGER NOT NULL DEFAULT 0,
        tree_growth_remainder NUMERIC NOT NULL DEFAULT 0,
        pending_base_reward NUMERIC NOT NULL DEFAULT 0,
        pending_bonus_reward NUMERIC NOT NULL DEFAULT 0,
        pending_income_object TEXT,
        player_xp INTEGER NOT NULL DEFAULT 0,
        player_level SMALLINT NOT NULL DEFAULT 1,
        v2_freshness NUMERIC NOT NULL DEFAULT 1,
        total_apples INTEGER NOT NULL DEFAULT 0,
        apple_progress NUMERIC NOT NULL DEFAULT 0,
        tree_stage INTEGER,
        v3_care_sun_session_stage INTEGER,
        v3_long_care_cycles INTEGER NOT NULL DEFAULT 0,
        warehouse_capacity INTEGER NOT NULL DEFAULT 10,
        warehouse_gear_count INTEGER NOT NULL DEFAULT 0,
        warehouse_gear_progress NUMERIC NOT NULL DEFAULT 0,
        warehouse_juice INTEGER NOT NULL DEFAULT 0,
        factory_loaded_apples NUMERIC NOT NULL DEFAULT 0,
        factory_juice_progress NUMERIC NOT NULL DEFAULT 0,
        factory_lifetime_juice INTEGER NOT NULL DEFAULT 0,
        factory_water_consumed_charge NUMERIC NOT NULL DEFAULT 0,
        factory_water_session_stage INTEGER,
        v3_root_water_seconds NUMERIC NOT NULL DEFAULT 0,
        v3_root_sun_seconds NUMERIC NOT NULL DEFAULT 0,
        v3_root_fertilizer_seconds NUMERIC NOT NULL DEFAULT 0,
        v3_reserve_water_seconds NUMERIC NOT NULL DEFAULT 0,
        v3_reserve_sun_seconds NUMERIC NOT NULL DEFAULT 0,
        v3_reserve_fertilizer_seconds NUMERIC NOT NULL DEFAULT 0,
        v3_daily_cap_seconds INTEGER NOT NULL DEFAULT 25,
        v3_day_key TEXT,
        v3_generation_anchor_at TIMESTAMPTZ,
        v3_generation_frozen_at TIMESTAMPTZ,
        v3_insurance_deadline_at TIMESTAMPTZ,
        v3_generation_progress NUMERIC NOT NULL DEFAULT 0,
        v3_free_generation_progress NUMERIC NOT NULL DEFAULT 0,
        v3_generation_rr_cursor INTEGER NOT NULL DEFAULT 0,
        v3_first_transferred_root TEXT,
        v3_transferred_roots JSONB NOT NULL DEFAULT '[]',
        v3_care_activity_kind TEXT,
        v3_care_activity_preset_seconds INTEGER,
        v3_care_activity_started_at TIMESTAMPTZ,
        v3_care_activity_status TEXT,
        v3_care_activity_skill NUMERIC,
        v3_care_activity_finished_at TIMESTAMPTZ,
        v3_care_activity_energy_snapshot JSONB,
        v3_care_activity_result JSONB,
        v3_energy_ledger JSONB NOT NULL DEFAULT '{}',
        v3_care_cycle_energy_snapshots JSONB NOT NULL DEFAULT '{}',
        v3_care_cycle_water_completed BOOLEAN NOT NULL DEFAULT FALSE,
        v3_care_cycle_water_preset_seconds INTEGER,
        v3_care_cycle_water_skill NUMERIC,
        v3_care_cycle_sun_completed BOOLEAN NOT NULL DEFAULT FALSE,
        v3_care_cycle_sun_preset_seconds INTEGER,
        v3_care_cycle_sun_skill NUMERIC,
        v3_care_cycle_fertilizer_completed BOOLEAN NOT NULL DEFAULT FALSE,
        v3_care_cycle_fertilizer_preset_seconds INTEGER,
        v3_care_cycle_fertilizer_skill NUMERIC,
        v3_care_cycle_started_at TIMESTAMPTZ,
        v3_care_cycle_completed_at TIMESTAMPTZ,
        v3_care_cycle_finished_at TIMESTAMPTZ,
        v3_care_cycle_status TEXT,
        v3_care_hold_excess BOOLEAN NOT NULL DEFAULT FALSE,
        v3_post_collect_pause BOOLEAN NOT NULL DEFAULT FALSE,
        v3_care_cycle_total_preset_seconds INTEGER,
        v3_care_cycle_average_skill NUMERIC,
        v3_care_cycle_claimed_at TIMESTAMPTZ,
        v3_care_cycle_claimed_xp INTEGER,
        v3_care_cycle_claimed_tree_growth INTEGER,
        v3_care_cycle_claimed_base_income NUMERIC,
        v3_care_cycle_claimed_bonus_income NUMERIC,
        v3_care_cycle_claimed_total_income NUMERIC,
        v2_income_anchor_at BIGINT,
        v2_ordinary_income_elapsed_ms INTEGER NOT NULL DEFAULT 0,
        total_water_drops INTEGER NOT NULL DEFAULT 0,
        -- Care finish reads this after the write. The stub has no revision trigger.
        v3_state_revision BIGINT NOT NULL DEFAULT 0,
        -- Same read copies the cycle-duration captions. Nullable until a real change.
        v3_cycle_delta_tree_seconds INTEGER,
        v3_cycle_delta_storage_seconds INTEGER,
        v3_cycle_delta_juice_seconds INTEGER,
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);
  });

  afterAll(async () => {
    await pool?.end();
    const db = await import("@workspace/db");
    await db.pool.end();
  });

  async function insertWaterSession(input: {
    userId: string;
    tutorialDone: boolean;
    apples: number;
    juice?: number;
    gears?: number;
    lifetime?: number;
    consumed?: number;
    stage?: number | null;
    ready?: boolean;
    sunPaid?: boolean;
    snapshot?: unknown;
    preset?: number;
  }) {
    await pool.query(
      `INSERT INTO accounts (user_id, active_balance, active_earned)
       VALUES ($1, 100000, 0)`,
      [input.userId],
    );
    await pool.query(
      `INSERT INTO game_state (
         user_id, tutorial_done, total_apples, warehouse_juice, warehouse_capacity,
         warehouse_gear_count, factory_lifetime_juice, factory_water_consumed_charge,
         factory_water_session_stage, tutorial_sun_reward_at, tutorial_water_reward_ready_at,
         v3_care_activity_kind, v3_care_activity_preset_seconds, v3_care_activity_started_at,
         v3_care_activity_status, v3_care_activity_energy_snapshot, v3_daily_cap_seconds,
         v3_root_water_seconds, v3_reserve_water_seconds
       ) VALUES (
         $1, $2, $3, $4, 10,
         $12, $5, $6,
         $7, CASE WHEN $8::boolean THEN NOW() ELSE NULL END,
         CASE WHEN $9::boolean THEN NOW() ELSE NULL END,
         'water', $10, NOW(),
         'active', $11::jsonb, 25,
         20, 5
       )`,
      [
        input.userId,
        input.tutorialDone,
        input.apples,
        input.juice ?? 0,
        input.lifetime ?? 0,
        input.consumed ?? 0,
        input.stage ?? null,
        input.sunPaid === true,
        input.ready === true,
        input.preset ?? 25,
        input.snapshot == null ? null : JSON.stringify(input.snapshot),
        input.gears ?? 1,
      ],
    );
  }

  it("pays the lesson once, replays that session, and ignores a new charge", async () => {
    await insertWaterSession({
      userId: "water-play",
      tutorialDone: false,
      apples: 3,
      sunPaid: true,
      ready: true,
    });
    const first = await finishEconomyV3CareActivity("water-play", "water", 0.15, Date.now(), 0);
    expect(first.alreadyCompleted).toBe(false);
    expect(first.income).toMatchObject({ base: 1, bonus: 0, total: 1 });
    expect(first.juiceAwarded).toBe(1);
    expect(first.xp).toBe(15);
    expect(first.playerXp).toBe(15);
    expect(first.warehouse.apples).toBe(0);
    expect(first.warehouse.juice).toBe(1);

    const replay = await finishEconomyV3CareActivity("water-play", "water", 0.15, Date.now(), 0);
    expect(replay.alreadyCompleted).toBe(true);
    expect(replay.xp).toBe(15);
    expect(replay.juiceAwarded).toBe(1);
    expect(replay.income.total).toBe(1);
    expect(replay.pendingBaseReward).toBe(1);

    const rearmed = await pool.query(TUTORIAL_WATER_REWARD_READY_UPDATE_SQL, [
      "water-play",
      new Date(),
    ]);
    expect(rearmed.rows).toHaveLength(0);
    await pool.query(
      `UPDATE game_state
       SET v3_care_activity_status = 'active',
           v3_care_activity_skill = NULL,
           v3_care_activity_finished_at = NULL,
           v3_care_activity_result = NULL,
           factory_loaded_apples = 3,
           factory_water_consumed_charge = 3
       WHERE user_id = 'water-play'`,
    );
    const again = await finishEconomyV3CareActivity("water-play", "water", 1, Date.now(), 0);
    expect(again.alreadyCompleted).toBe(false);
    expect(again.xp).toBe(0);
    expect(again.juiceAwarded).toBe(0);
    expect(again.income.total).toBe(0);
    expect(again.pendingBaseReward).toBe(1);
    expect(again.playerXp).toBe(15);

    const row = await pool.query(
      `SELECT warehouse_juice, total_apples, player_xp, pending_base_reward,
              tutorial_water_reward_at
       FROM game_state WHERE user_id = 'water-play'`,
    );
    expect(row.rows[0].warehouse_juice).toBe(1);
    expect(row.rows[0].total_apples).toBe(0);
    expect(row.rows[0].player_xp).toBe(15);
    expect(Number(row.rows[0].pending_base_reward)).toBe(1);
    expect(row.rows[0].tutorial_water_reward_at).not.toBeNull();
  });

  it("lets two finishes of one session pay the lesson only once", async () => {
    await insertWaterSession({
      userId: "water-parallel",
      tutorialDone: false,
      apples: 3,
      sunPaid: true,
      ready: true,
    });
    const both = await Promise.all([
      finishEconomyV3CareActivity("water-parallel", "water", 0.15, Date.now(), 0),
      finishEconomyV3CareActivity("water-parallel", "water", 0.15, Date.now(), 0),
    ]);
    const paid = both.filter((row) => row.alreadyCompleted === false && row.xp === 15);
    expect(paid).toHaveLength(1);
    const row = await pool.query(
      `SELECT player_xp, pending_base_reward, warehouse_juice, tutorial_water_reward_at
       FROM game_state WHERE user_id = 'water-parallel'`,
    );
    expect(row.rows[0].player_xp).toBe(15);
    expect(Number(row.rows[0].pending_base_reward)).toBe(1);
    expect(row.rows[0].warehouse_juice).toBe(1);
    expect(row.rows[0].tutorial_water_reward_at).not.toBeNull();
  });

  it("pays ordinary water after the tutorial without the lesson mark", async () => {
    await insertWaterSession({
      userId: "water-after",
      tutorialDone: true,
      apples: 6,
      gears: 0,
      lifetime: 75,
      consumed: 9,
      stage: 3,
      preset: 25,
      snapshot: {
        totalSeconds: 25,
        freeSeconds: 0,
        backedSeconds: 25,
        portions: [{ seconds: 25, sourceK: 100000 }],
      },
    });
    const result = await finishEconomyV3CareActivity("water-after", "water", 0.9, Date.now(), 0);
    expect(result.alreadyCompleted).toBe(false);
    expect(result.xp).toBeGreaterThan(0);
    expect(result.income.total).toBeGreaterThan(0);
    expect(result.juiceAwarded).toBe(4);
    expect(result.warehouse.apples).toBe(6);
    expect(result.warehouse.juice).toBe(4);
    const row = await pool.query(
      `SELECT tutorial_water_reward_at, tutorial_water_reward_ready_at,
              warehouse_juice, total_apples, player_xp, factory_lifetime_juice
       FROM game_state WHERE user_id = 'water-after'`,
    );
    expect(row.rows[0].tutorial_water_reward_at).toBeNull();
    expect(row.rows[0].tutorial_water_reward_ready_at).toBeNull();
    expect(row.rows[0].warehouse_juice).toBe(4);
    expect(row.rows[0].total_apples).toBe(6);
    expect(row.rows[0].player_xp).toBeGreaterThan(0);
    expect(row.rows[0].factory_lifetime_juice).toBe(79);
  });
});
