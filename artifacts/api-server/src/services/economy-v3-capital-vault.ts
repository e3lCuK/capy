/**
 * Tutorial capital vault: plant the sprout and return stranded tutorial
 * capital to the safe. Live distribution uses assignFarmCapital.
 */

import { pool } from "@workspace/db";
import { isEconomyV3RootsEnabled } from "./economy-v3-feature";
import {
  gatherTutorialCapitalIntoSafe,
  parseFarmCapitalRow,
  toFarmCapitalPublic,
  type FarmCapitalPublic,
} from "./economy-v3-farm-capital";
import { persistEnergyCycleDurationDeltas } from "./economy-v3-cycle-duration-delta";

export class EconomyV3CapitalVaultError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = "EconomyV3CapitalVaultError";
    this.status = status;
    this.code = code;
  }
}

export type CapitalVaultBalances = {
  balance: number;
  vaultBalance: number;
  earned: number;
};

export type PlantSproutResult = {
  planted: true;
  alreadyPlanted: boolean;
  sproutPlanted: true;
  balances: CapitalVaultBalances;
};

export type RewindAbandonedTutorialResult = {
  rewound: true;
  alreadyReset: boolean;
  sproutPlanted: false;
  farmCapital: FarmCapitalPublic;
  balances: CapitalVaultBalances;
};

function parseMoney(v: unknown): number {
  const n = parseFloat(String(v ?? "0"));
  return Number.isFinite(n) ? n : 0;
}

async function loadBalances(userId: string): Promise<CapitalVaultBalances> {
  const acc = await pool.query(
    `SELECT active_balance, vault_balance, active_earned
     FROM accounts WHERE user_id = $1`,
    [userId],
  );
  if (acc.rows.length === 0) {
    throw new EconomyV3CapitalVaultError(404, "not_found", "Account not found");
  }
  const row = acc.rows[0];
  return {
    balance: parseMoney(row.active_balance),
    vaultBalance: parseMoney(row.vault_balance),
    earned: parseMoney(row.active_earned),
  };
}

async function assertTutorialActive(userId: string): Promise<{
  sproutPlanted: boolean;
}> {
  if (!isEconomyV3RootsEnabled()) {
    throw new EconomyV3CapitalVaultError(
      403,
      "v3_disabled",
      "Economy v3 roots are disabled",
    );
  }
  const gs = await pool.query(
    `SELECT tutorial_done, sprout_planted FROM game_state WHERE user_id = $1`,
    [userId],
  );
  if (gs.rows.length === 0) {
    throw new EconomyV3CapitalVaultError(404, "not_found", "Game state not found");
  }
  const row = gs.rows[0];
  if (row.tutorial_done === true) {
    throw new EconomyV3CapitalVaultError(
      409,
      "tutorial_done",
      "Tutorial already completed",
    );
  }
  return { sproutPlanted: row.sprout_planted === true };
}

/** Idempotent: unlock tree + underground roots for the tutorial plant step. */
export async function plantTutorialSprout(
  userId: string,
): Promise<PlantSproutResult> {
  const { sproutPlanted } = await assertTutorialActive(userId);
  const balances = await loadBalances(userId);

  if (sproutPlanted) {
    return {
      planted: true,
      alreadyPlanted: true,
      sproutPlanted: true,
      balances,
    };
  }

  await pool.query(
    `UPDATE game_state
     SET sprout_planted = TRUE
     WHERE user_id = $1`,
    [userId],
  );

  return {
    planted: true,
    alreadyPlanted: false,
    sproutPlanted: true,
    balances,
  };
}

/**
 * The speech log lives in the browser tab. After that tab is gone the tutorial
 * opens on the first line, but capital can still sit on the tree, warehouse,
 * factory, or yard. Pull it back into the safe and unplant the tree.
 * A finished tutorial is left untouched.
 */
export async function rewindAbandonedTutorial(
  userId: string,
): Promise<RewindAbandonedTutorialResult> {
  await assertTutorialActive(userId);
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const acc = await client.query(
      `SELECT active_balance, vault_balance, storage_capital, juice_capital, cleaner_capital, active_earned
       FROM accounts WHERE user_id = $1 FOR UPDATE`,
      [userId],
    );
    if (acc.rows.length === 0) {
      throw new EconomyV3CapitalVaultError(404, "not_found", "Account not found");
    }
    const game = await client.query(
      `SELECT sprout_planted FROM game_state WHERE user_id = $1 FOR UPDATE`,
      [userId],
    );
    const row = acc.rows[0];
    const current = parseFarmCapitalRow(row);
    const earned = parseMoney(row.active_earned);
    const sproutPlanted = game.rows[0]?.sprout_planted === true;
    const next = gatherTutorialCapitalIntoSafe(current);
    const alreadyReset =
      !sproutPlanted &&
      next.safe === current.safe &&
      current.tree === 0 &&
      current.storage === 0 &&
      current.juice === 0 &&
      current.cleaner === 0;
    if (!alreadyReset) {
      await client.query(
        `UPDATE accounts
         SET vault_balance = $2,
             active_balance = 0,
             storage_capital = 0,
             juice_capital = 0,
             cleaner_capital = 0
         WHERE user_id = $1`,
        [userId, next.safe],
      );
      await client.query(
        `UPDATE game_state
         SET sprout_planted = FALSE,
             tutorial_sun_catch_ready_at = CASE
               WHEN tutorial_sun_reward_at IS NULL THEN NULL
               ELSE tutorial_sun_catch_ready_at
             END
         WHERE user_id = $1`,
        [userId],
      );
      await persistEnergyCycleDurationDeltas(client, userId, current, next);
    }
    await client.query("COMMIT");
    const farmCapital = toFarmCapitalPublic(alreadyReset ? current : next);
    return {
      rewound: true,
      alreadyReset,
      sproutPlanted: false,
      farmCapital,
      balances: {
        balance: farmCapital.tree,
        vaultBalance: farmCapital.safe,
        earned,
      },
    };
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}
