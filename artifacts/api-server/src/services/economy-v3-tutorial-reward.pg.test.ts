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

  it("adds the three marks and does not change existing balances", async () => {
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
});
