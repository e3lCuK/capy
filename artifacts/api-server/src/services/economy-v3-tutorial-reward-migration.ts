/**
 * Tutorial reward columns for a new database.
 *
 * Each statement is idempotent. A second boot adds nothing and does not
 * update existing rows. There is no one-time mark for old accounts.
 */

export type TutorialRewardMigrationClient = {
  query: (
    text: string,
    params?: unknown[],
  ) => Promise<{ rows: unknown[]; rowCount?: number | null }>;
};

const ADD_TUTORIAL_REWARD_COLUMNS_SQL = [
  `ALTER TABLE game_state ADD COLUMN IF NOT EXISTS tutorial_warehouse_lesson_at TIMESTAMPTZ NULL`,
  `ALTER TABLE game_state ADD COLUMN IF NOT EXISTS tutorial_sun_catch_ready_at TIMESTAMPTZ NULL`,
  `ALTER TABLE game_state ADD COLUMN IF NOT EXISTS tutorial_sun_reward_at TIMESTAMPTZ NULL`,
  `ALTER TABLE game_state ADD COLUMN IF NOT EXISTS tutorial_water_reward_ready_at TIMESTAMPTZ NULL`,
  `ALTER TABLE game_state ADD COLUMN IF NOT EXISTS tutorial_water_reward_at TIMESTAMPTZ NULL`,
] as const;

export const TUTORIAL_REWARD_COLUMN_SQL = ADD_TUTORIAL_REWARD_COLUMNS_SQL;

export async function applyTutorialRewardMigrations(
  client: TutorialRewardMigrationClient,
): Promise<void> {
  for (const statement of ADD_TUTORIAL_REWARD_COLUMNS_SQL) {
    await client.query(statement);
  }
}

type Connectable = {
  connect: () => Promise<TutorialRewardMigrationClient & { release: () => void }>;
};

/** Uses one connection so the column statements stay together. */
export async function applyTutorialRewardMigrationsOnPool(
  pool: Connectable,
): Promise<void> {
  const client = await pool.connect();
  try {
    await applyTutorialRewardMigrations(client);
  } finally {
    client.release();
  }
}
