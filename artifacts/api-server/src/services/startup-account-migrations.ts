/**
 * One-time-looking startup updates that still run on every boot.
 *
 * Historical rule (d30efee, "Introduce an interactive tutorial"):
 * existing players who already have last_session_time are tutorial-complete.
 * New accounts are inserted with tutorial_done false and last_session_time null
 * (POST /game/init) and must stay in the tutorial.
 *
 * 9946faa then plants the sprout for live (tutorial-complete) accounts and
 * re-parks capital only for accounts still mid-tutorial. Those two statements
 * must run after the existing-player classification. Otherwise the first boot
 * treats a played account as mid-tutorial (moves money into the vault) and
 * only the second boot plants the sprout.
 */

export type StartupMigrationClient = {
  query: (text: string) => Promise<unknown>;
};

/** Mark played accounts tutorial-complete. New inserts have a null session time. */
export const MARK_EXISTING_PLAYERS_TUTORIAL_DONE_SQL =
  `UPDATE game_state SET tutorial_done = TRUE WHERE tutorial_done = FALSE AND last_session_time IS NOT NULL`;

/** Existing live accounts: vault stays put, sprout is already planted. */
export const PLANT_SPROUT_FOR_LIVE_ACCOUNTS_SQL = `UPDATE game_state SET sprout_planted = TRUE
     WHERE sprout_planted = FALSE
       AND (tutorial_done = TRUE OR tutorial_done IS NULL)`;

/** Mid-tutorial accounts created before vault: park capital until drag-to-chest. */
export const REPARK_MID_TUTORIAL_CAPITAL_SQL = `UPDATE accounts a
     SET vault_balance = a.active_balance,
         active_balance = 0
     FROM game_state g
     WHERE g.user_id = a.user_id::text
       AND g.tutorial_done = FALSE
       AND COALESCE(g.sprout_planted, FALSE) = FALSE
       AND COALESCE(a.vault_balance, 0) = 0
       AND COALESCE(a.active_balance, 0) > 0`;

export const STARTUP_ACCOUNT_RECONCILE_SQL = [
  MARK_EXISTING_PLAYERS_TUTORIAL_DONE_SQL,
  PLANT_SPROUT_FOR_LIVE_ACCOUNTS_SQL,
  REPARK_MID_TUTORIAL_CAPITAL_SQL,
] as const;

export async function applyStartupAccountMigrations(
  client: StartupMigrationClient,
): Promise<void> {
  for (const statement of STARTUP_ACCOUNT_RECONCILE_SQL) {
    await client.query(statement);
  }
}

export type StartupGameRow = {
  userId: string;
  tutorialDone: boolean | null;
  lastSessionTime: number | null;
  sproutPlanted: boolean;
};

export type StartupAccountRow = {
  userId: string;
  activeBalance: number;
  vaultBalance: number;
};

/** In-memory mirror of STARTUP_ACCOUNT_RECONCILE_SQL. Does not touch other columns. */
export function reconcileStartupAccounts(
  games: readonly StartupGameRow[],
  accounts: readonly StartupAccountRow[],
): { games: StartupGameRow[]; accounts: StartupAccountRow[] } {
  const nextGames = games.map((row) => ({ ...row }));
  const nextAccounts = accounts.map((row) => ({ ...row }));

  for (const row of nextGames) {
    if (row.tutorialDone === false && row.lastSessionTime != null) {
      row.tutorialDone = true;
    }
  }
  for (const row of nextGames) {
    if (
      row.sproutPlanted === false &&
      (row.tutorialDone === true || row.tutorialDone == null)
    ) {
      row.sproutPlanted = true;
    }
  }
  for (const account of nextAccounts) {
    const game = nextGames.find((row) => row.userId === account.userId);
    if (!game) continue;
    if (
      game.tutorialDone === false &&
      game.sproutPlanted === false &&
      account.vaultBalance === 0 &&
      account.activeBalance > 0
    ) {
      account.vaultBalance = account.activeBalance;
      account.activeBalance = 0;
    }
  }

  return { games: nextGames, accounts: nextAccounts };
}

export function startupMoneyTotal(account: StartupAccountRow): number {
  return account.activeBalance + account.vaultBalance;
}
