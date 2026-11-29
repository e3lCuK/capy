/**
 * One-time tutorial reward columns.
 *
 * The legacy mark is written only for rows that already exist with
 * tutorial_done = false when this migration first commits. A later boot
 * inserts the same id, conflicts, and does not mark accounts created after
 * that commit. The UPDATE does not change apples, gears, XP, capital, or
 * tutorial_done.
 */

import { TUTORIAL_REWARD_LEGACY_MIGRATION_ID } from "./economy-v3-tutorial-reward";

export type TutorialRewardMigrationClient = {
  query: (
    text: string,
    params?: unknown[],
  ) => Promise<{ rows: unknown[]; rowCount?: number | null }>;
};

export type TutorialRewardMigrationResult = {
  legacyMarked: boolean;
};

const ADD_TUTORIAL_REWARD_COLUMNS_SQL = [
  `ALTER TABLE game_state ADD COLUMN IF NOT EXISTS tutorial_warehouse_lesson_at TIMESTAMPTZ NULL`,
  `ALTER TABLE game_state ADD COLUMN IF NOT EXISTS tutorial_sun_catch_ready_at TIMESTAMPTZ NULL`,
  `ALTER TABLE game_state ADD COLUMN IF NOT EXISTS tutorial_sun_reward_at TIMESTAMPTZ NULL`,
  `ALTER TABLE game_state ADD COLUMN IF NOT EXISTS tutorial_legacy_open BOOLEAN NOT NULL DEFAULT FALSE`,
] as const;

export const MARK_TUTORIAL_LEGACY_OPEN_SQL = `
UPDATE game_state
SET tutorial_legacy_open = TRUE
WHERE tutorial_done = FALSE
`;

export async function applyTutorialRewardMigrations(
  client: TutorialRewardMigrationClient,
): Promise<TutorialRewardMigrationResult> {
  await client.query("BEGIN");
  try {
    await client.query(
      `CREATE TABLE IF NOT EXISTS schema_migration_once (
         id TEXT PRIMARY KEY,
         applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
       )`,
    );
    await client.query(`LOCK TABLE game_state IN SHARE ROW EXCLUSIVE MODE`);
    const inserted = await client.query(
      `INSERT INTO schema_migration_once (id)
       VALUES ($1)
       ON CONFLICT (id) DO NOTHING
       RETURNING id`,
      [TUTORIAL_REWARD_LEGACY_MIGRATION_ID],
    );
    for (const statement of ADD_TUTORIAL_REWARD_COLUMNS_SQL) {
      await client.query(statement);
    }
    const legacyMarked = inserted.rows.length === 1;
    if (legacyMarked) {
      await client.query(MARK_TUTORIAL_LEGACY_OPEN_SQL);
    }
    await client.query("COMMIT");
    return { legacyMarked };
  } catch (err) {
    try {
      await client.query("ROLLBACK");
    } catch {
      /* the connection may already be aborted */
    }
    throw err;
  }
}

type Connectable = {
  connect: () => Promise<TutorialRewardMigrationClient & { release: () => void }>;
};

/** Uses one connection so BEGIN and the legacy UPDATE cannot split. */
export async function applyTutorialRewardMigrationsOnPool(
  pool: Connectable,
): Promise<TutorialRewardMigrationResult> {
  const client = await pool.connect();
  try {
    return await applyTutorialRewardMigrations(client);
  } finally {
    client.release();
  }
}
