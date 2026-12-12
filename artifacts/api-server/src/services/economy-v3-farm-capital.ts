/**
 * Farm capital v0.4 — five object buckets, one total.
 *
 *   K_safe     = vault_balance
 *   K_tree     = active_balance
 *   K_storage  = storage_capital
 *   K_juice    = juice_capital
 *   K_cleaner  = cleaner_capital
 *
 * Ordinary energy: sun ← K_tree, fertilizer ← K_storage, water ← K_juice.
 * Excess income uses K_total.
 * Activity claim credits the object that was played; Metelka credits the vault.
 */

import { pool } from "@workspace/db";
import { isEconomyV3RootsEnabled } from "./economy-v3-feature";
import {
  persistEnergyCycleDurationDeltas,
  type EnergyCycleDurationDeltaCommit,
} from "./economy-v3-cycle-duration-delta";

export const FARM_CAPITAL_OBJECTS = [
  "safe",
  "tree",
  "storage",
  "juice",
  "cleaner",
] as const;

export type FarmCapitalObject = (typeof FARM_CAPITAL_OBJECTS)[number];

/** Objects that can receive Care / warehouse / factory activity income. */
export const FARM_ACTIVITY_INCOME_OBJECTS = [
  "tree",
  "storage",
  "juice",
] as const;

export type FarmActivityIncomeObject =
  (typeof FARM_ACTIVITY_INCOME_OBJECTS)[number];

const FARM_INCOME_COLUMNS: Record<FarmCapitalObject, string> = {
  safe: "vault_balance",
  tree: "active_balance",
  storage: "storage_capital",
  juice: "juice_capital",
  cleaner: "cleaner_capital",
};

export type FarmCapital = {
  safe: number;
  tree: number;
  storage: number;
  juice: number;
  cleaner: number;
};

export type FarmCapitalPublic = FarmCapital & { total: number };

export class EconomyV3FarmCapitalError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = "EconomyV3FarmCapitalError";
    this.status = status;
    this.code = code;
  }
}

export type FarmCapitalDbClient = {
  query: (
    text: string,
    params?: unknown[],
  ) => Promise<{ rows: Array<Record<string, unknown>> }>;
};

const FARM_CAPITAL_SELECT = `active_balance, vault_balance, storage_capital, juice_capital, cleaner_capital, active_earned`;

export function isFarmCapitalObject(raw: unknown): raw is FarmCapitalObject {
  return (
    typeof raw === "string" &&
    (FARM_CAPITAL_OBJECTS as readonly string[]).includes(raw)
  );
}

export function parseFarmMoney(raw: unknown): number {
  const n = typeof raw === "number" ? raw : parseFloat(String(raw ?? "0"));
  if (!Number.isFinite(n) || n < 0) return 0;
  return Math.round(n * 100) / 100;
}

export function isFarmActivityIncomeObject(
  raw: unknown,
): raw is FarmActivityIncomeObject {
  return (
    typeof raw === "string" &&
    (FARM_ACTIVITY_INCOME_OBJECTS as readonly string[]).includes(raw)
  );
}

/** Activity that was played → the farm object that receives its ₽. */
export function farmCapitalObjectForActivityKind(
  kind: unknown,
): FarmActivityIncomeObject | null {
  if (kind === "water") return "juice";
  if (kind === "fertilizer") return "storage";
  if (kind === "sun") return "tree";
  return null;
}

export function resolveClaimedActivityIncomeObject(input: {
  pendingObject?: unknown;
  activityKind?: unknown;
  clientHint?: unknown;
}): FarmActivityIncomeObject {
  if (isFarmActivityIncomeObject(input.pendingObject)) {
    return input.pendingObject;
  }
  // Warehouse / factory acknowledge the activity before the coin, so kind is
  // already gone. Trust the open field (clientHint) over a stale kind.
  if (isFarmActivityIncomeObject(input.clientHint)) return input.clientHint;
  const fromKind = farmCapitalObjectForActivityKind(input.activityKind);
  if (fromKind != null) return fromKind;
  return "tree";
}

/**
 * Tutorial blocks ordinary Care claims. The warehouse, apple and factory
 * activities each leave one claimable ruble on their own object.
 */
export function tutorialActivityClaimAllowed(input: {
  tutorialDone: unknown;
  pendingObject: unknown;
  amount: number;
}): boolean {
  if (input.tutorialDone !== false) return true;
  return (
    (input.pendingObject === "storage" ||
      input.pendingObject === "tree" ||
      input.pendingObject === "juice") &&
    input.amount > 0
  );
}

/** Tutorial claim credits the object that earned the ruble. */
export function tutorialClaimIncomeObject(
  pending: unknown,
): FarmActivityIncomeObject {
  if (pending === "tree" || pending === "juice") return pending;
  return "storage";
}

/** Root kind → the farm object that drives its T(K). */
export function farmCapitalForRootKind(
  capital: FarmCapital,
  kind: "water" | "sun" | "fertilizer",
): number {
  if (kind === "water") return parseFarmMoney(capital.juice);
  if (kind === "fertilizer") return parseFarmMoney(capital.storage);
  return parseFarmMoney(capital.tree);
}

export function farmRootCapitals(capital: FarmCapital): {
  water: number;
  sun: number;
  fertilizer: number;
} {
  return {
    water: farmCapitalForRootKind(capital, "water"),
    sun: farmCapitalForRootKind(capital, "sun"),
    fertilizer: farmCapitalForRootKind(capital, "fertilizer"),
  };
}

export function farmEnergyCapitalChanged(
  before: FarmCapital,
  after: FarmCapital,
): boolean {
  return (
    parseFarmMoney(before.tree) !== parseFarmMoney(after.tree) ||
    parseFarmMoney(before.storage) !== parseFarmMoney(after.storage) ||
    parseFarmMoney(before.juice) !== parseFarmMoney(after.juice)
  );
}

export function farmCapitalTotal(capital: FarmCapital): number {
  return (
    parseFarmMoney(capital.safe) +
    parseFarmMoney(capital.tree) +
    parseFarmMoney(capital.storage) +
    parseFarmMoney(capital.juice) +
    parseFarmMoney(capital.cleaner)
  );
}

export function toFarmCapitalPublic(capital: FarmCapital): FarmCapitalPublic {
  const next: FarmCapital = {
    safe: parseFarmMoney(capital.safe),
    tree: parseFarmMoney(capital.tree),
    storage: parseFarmMoney(capital.storage),
    juice: parseFarmMoney(capital.juice),
    cleaner: parseFarmMoney(capital.cleaner),
  };
  return { ...next, total: farmCapitalTotal(next) };
}

export function parseFarmCapitalRow(row: Record<string, unknown>): FarmCapital {
  return {
    safe: parseFarmMoney(row.vault_balance),
    tree: parseFarmMoney(row.active_balance),
    storage: parseFarmMoney(row.storage_capital),
    juice: parseFarmMoney(row.juice_capital),
    cleaner: parseFarmMoney(row.cleaner_capital),
  };
}

const FARM_CAPITAL_PULL_ORDER: readonly FarmCapitalObject[] = [
  "safe",
  "tree",
  "storage",
  "juice",
];

export type FarmAssignableObject = Exclude<FarmCapitalObject, "cleaner">;

/** Дворище has a bucket, but transfers are closed until its energy is defined. */
export function isFarmCapitalObjectTransferable(
  object: FarmCapitalObject,
): boolean {
  return object !== "cleaner";
}

export function isFarmAssignableObject(
  raw: unknown,
): raw is FarmAssignableObject {
  return (
    raw === "safe" || raw === "tree" || raw === "storage" || raw === "juice"
  );
}

/**
 * Set one object's capital from the whole farm (except дворище).
 * Extra comes from the vault, then other objects. Surplus from a live
 * object returns to the vault; surplus from the vault goes to the tree.
 */
export function applyFarmCapitalAssign(
  current: FarmCapital,
  object: FarmAssignableObject,
  amount: number,
): FarmCapital {
  if (!isFarmAssignableObject(object)) {
    throw new EconomyV3FarmCapitalError(
      409,
      "object_inactive",
      "This farm object cannot receive capital yet",
    );
  }
  const base = toFarmCapitalPublic(current);
  const pool = Math.max(0, base.total - base.cleaner);
  const desired = Math.min(pool, Math.max(0, parseFarmMoney(amount)));
  const next: FarmCapital = { ...base, [object]: desired };
  let need = desired - base[object];
  if (need > 0) {
    for (const id of FARM_CAPITAL_PULL_ORDER) {
      if (id === object) continue;
      if (need <= 0) break;
      const take = Math.min(parseFarmMoney(next[id]), need);
      next[id] = parseFarmMoney(next[id] - take);
      need -= take;
    }
  } else if (need < 0) {
    if (object === "safe") {
      next.tree = parseFarmMoney(next.tree - need);
    } else {
      next.safe = parseFarmMoney(next.safe - need);
    }
  }
  return {
    safe: parseFarmMoney(next.safe),
    tree: parseFarmMoney(next.tree),
    storage: parseFarmMoney(next.storage),
    juice: parseFarmMoney(next.juice),
    cleaner: parseFarmMoney(next.cleaner),
  };
}

/**
 * Abandoned tutorial restart: every bucket, including the yard, returns to the safe.
 * Ordinary transfers cannot pull the yard, so a half-reset would leave that money hidden.
 */
export function gatherTutorialCapitalIntoSafe(current: FarmCapital): FarmCapital {
  return {
    safe: farmCapitalTotal(current),
    tree: 0,
    storage: 0,
    juice: 0,
    cleaner: 0,
  };
}

/**
 * Tutorial exchange after the apple tree is built.
 * Only the safe and the tree move. The warehouse stays where stage 7 left it.
 */
export function applyTutorialSafeTreeAssign(
  current: FarmCapital,
  amount: number,
): FarmCapital {
  const safe = parseFarmMoney(current.safe);
  const tree = parseFarmMoney(current.tree);
  const pool = safe + tree;
  const desired = Math.min(pool, Math.max(0, parseFarmMoney(amount)));
  return {
    safe: pool - desired,
    tree: desired,
    storage: parseFarmMoney(current.storage),
    juice: parseFarmMoney(current.juice),
    cleaner: parseFarmMoney(current.cleaner),
  };
}

export function applyFarmCapitalTransfer(
  current: FarmCapital,
  from: FarmCapitalObject,
  to: FarmCapitalObject,
  amount: number,
): FarmCapital {
  if (from === to) {
    throw new EconomyV3FarmCapitalError(
      400,
      "same_object",
      "Cannot transfer capital to the same object",
    );
  }
  if (!isFarmCapitalObjectTransferable(from) || !isFarmCapitalObjectTransferable(to)) {
    throw new EconomyV3FarmCapitalError(
      409,
      "object_inactive",
      "This farm object cannot receive or send capital yet",
    );
  }
  const value = parseFarmMoney(amount);
  if (!(value > 0)) {
    throw new EconomyV3FarmCapitalError(
      400,
      "invalid_amount",
      "Transfer amount must be greater than 0",
    );
  }
  const source = parseFarmMoney(current[from]);
  if (value > source + 1e-9) {
    throw new EconomyV3FarmCapitalError(
      409,
      "insufficient_capital",
      "Not enough capital on the source object",
    );
  }
  const next: FarmCapital = {
    ...current,
    [from]: parseFarmMoney(source - value),
    [to]: parseFarmMoney(current[to] + value),
  };
  return next;
}

export async function loadFarmCapitalForUser(
  client: FarmCapitalDbClient,
  userId: string | number,
): Promise<{ capital: FarmCapital; earned: number }> {
  const acc = await client.query(
    `SELECT ${FARM_CAPITAL_SELECT} FROM accounts WHERE user_id = $1`,
    [userId],
  );
  if (!acc || !Array.isArray(acc.rows) || acc.rows.length === 0) {
    return {
      capital: {
        safe: 0,
        tree: 0,
        storage: 0,
        juice: 0,
        cleaner: 0,
      },
      earned: 0,
    };
  }
  const row = acc.rows[0];
  return {
    capital: parseFarmCapitalRow(row),
    earned: parseFarmMoney(row.active_earned),
  };
}

/**
 * Credit new money into one farm object. Default is the vault (Metelka).
 * Activity claims pass tree / storage / juice. Lifetime earned still grows.
 */
export async function creditFarmIncome(
  client: FarmCapitalDbClient,
  userId: string | number,
  amount: number,
  object: FarmCapitalObject = "safe",
): Promise<EnergyCycleDurationDeltaCommit | null> {
  const value = parseFarmMoney(amount);
  if (!(value > 0)) return null;
  const column = FARM_INCOME_COLUMNS[object];
  if (column == null) return null;
  const updated = await client.query(
    `UPDATE accounts
     SET ${column} = ${column} + $2,
         active_earned = active_earned + $2
     WHERE user_id = $1
     RETURNING ${column}`,
    [userId, value],
  );
  if (object !== "tree" && object !== "storage" && object !== "juice") {
    return null;
  }
  const raw = updated?.rows?.[0]?.[column];
  if (raw == null) return null;
  const after = parseFarmMoney(raw);
  const before = parseFarmMoney(after - value);
  return persistEnergyCycleDurationDeltas(
    client,
    userId,
    {
      tree: object === "tree" ? before : after,
      storage: object === "storage" ? before : after,
      juice: object === "juice" ? before : after,
    },
    {
      tree: object === "tree" ? after : after,
      storage: object === "storage" ? after : after,
      juice: object === "juice" ? after : after,
    },
  );
}

async function persistFarmCapital(
  client: FarmCapitalDbClient,
  userId: string,
  next: FarmCapital,
): Promise<void> {
  await client.query(
    `UPDATE accounts
     SET vault_balance = $2,
         active_balance = $3,
         storage_capital = $4,
         juice_capital = $5,
         cleaner_capital = $6
     WHERE user_id = $1`,
    [userId, next.safe, next.tree, next.storage, next.juice, next.cleaner],
  );
}

export type TransferFarmCapitalResult = {
  transferred: true;
  from: FarmCapitalObject;
  to: FarmCapitalObject;
  amount: number;
  farmCapital: FarmCapitalPublic;
  balances: {
    balance: number;
    vaultBalance: number;
    earned: number;
  };
  cycleDurationDelta: EnergyCycleDurationDeltaCommit | null;
};

export async function transferFarmCapital(
  userId: string,
  input: { from: unknown; to: unknown; amount: unknown },
): Promise<TransferFarmCapitalResult> {
  if (!isEconomyV3RootsEnabled()) {
    throw new EconomyV3FarmCapitalError(
      403,
      "v3_disabled",
      "Economy v3 roots are disabled",
    );
  }
  if (!isFarmCapitalObject(input.from) || !isFarmCapitalObject(input.to)) {
    throw new EconomyV3FarmCapitalError(
      400,
      "invalid_object",
      "Unknown farm capital object",
    );
  }
  const amount = parseFarmMoney(input.amount);
  if (!(amount > 0)) {
    throw new EconomyV3FarmCapitalError(
      400,
      "invalid_amount",
      "Transfer amount must be greater than 0",
    );
  }

  const tutorial = await pool.query(
    `SELECT tutorial_done FROM game_state WHERE user_id = $1`,
    [userId],
  );
  if (tutorial.rows.length === 0) {
    throw new EconomyV3FarmCapitalError(404, "not_found", "Game state not found");
  }
  if (tutorial.rows[0].tutorial_done === false) {
    throw new EconomyV3FarmCapitalError(
      409,
      "tutorial_active",
      "Finish the tutorial before redistributing capital",
    );
  }

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const locked = await client.query(
      `SELECT ${FARM_CAPITAL_SELECT}
       FROM accounts WHERE user_id = $1 FOR UPDATE`,
      [userId],
    );
    if (locked.rows.length === 0) {
      throw new EconomyV3FarmCapitalError(404, "not_found", "Account not found");
    }
    const current = parseFarmCapitalRow(locked.rows[0]);
    const earned = parseFarmMoney(locked.rows[0].active_earned);
    const next = applyFarmCapitalTransfer(current, input.from, input.to, amount);
    await persistFarmCapital(client, userId, next);
    const cycleDurationDelta = await persistEnergyCycleDurationDeltas(
      client,
      userId,
      current,
      next,
    );
    await client.query("COMMIT");
    const farmCapital = toFarmCapitalPublic(next);
    return {
      transferred: true,
      from: input.from,
      to: input.to,
      amount,
      farmCapital,
      balances: {
        balance: farmCapital.tree,
        vaultBalance: farmCapital.safe,
        earned,
      },
      cycleDurationDelta,
    };
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}

export type AssignFarmCapitalResult = {
  assigned: true;
  object: FarmAssignableObject;
  amount: number;
  farmCapital: FarmCapitalPublic;
  balances: {
    balance: number;
    vaultBalance: number;
    earned: number;
  };
  cycleDurationDelta: EnergyCycleDurationDeltaCommit | null;
};

export async function assignFarmCapital(
  userId: string,
  input: { object: unknown; amount: unknown },
): Promise<AssignFarmCapitalResult> {
  if (!isEconomyV3RootsEnabled()) {
    throw new EconomyV3FarmCapitalError(
      403,
      "v3_disabled",
      "Economy v3 roots are disabled",
    );
  }
  if (!isFarmAssignableObject(input.object)) {
    throw new EconomyV3FarmCapitalError(
      400,
      "invalid_object",
      "Unknown farm capital object",
    );
  }
  const amount = parseFarmMoney(input.amount);
  if (!Number.isFinite(amount) || amount < 0) {
    throw new EconomyV3FarmCapitalError(
      400,
      "invalid_amount",
      "Assign amount must be 0 or greater",
    );
  }

  const tutorial = await pool.query(
    `SELECT tutorial_done, sprout_planted FROM game_state WHERE user_id = $1`,
    [userId],
  );
  if (tutorial.rows.length === 0) {
    throw new EconomyV3FarmCapitalError(404, "not_found", "Game state not found");
  }
  const tutorialActive = tutorial.rows[0].tutorial_done === false;
  const sproutPlanted = tutorial.rows[0].sprout_planted === true;
  const tutorialTree =
    tutorialActive && input.object === "tree" && sproutPlanted;
  const tutorialJuice = tutorialActive && input.object === "juice";
  if (
    tutorialActive &&
    input.object !== "storage" &&
    !tutorialTree &&
    !tutorialJuice
  ) {
    throw new EconomyV3FarmCapitalError(
      409,
      "tutorial_active",
      "Finish the tutorial before redistributing capital",
    );
  }

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const locked = await client.query(
      `SELECT ${FARM_CAPITAL_SELECT}
       FROM accounts WHERE user_id = $1 FOR UPDATE`,
      [userId],
    );
    if (locked.rows.length === 0) {
      throw new EconomyV3FarmCapitalError(404, "not_found", "Account not found");
    }
    const current = parseFarmCapitalRow(locked.rows[0]);
    const earned = parseFarmMoney(locked.rows[0].active_earned);
    const next = applyFarmCapitalAssign(
      current,
      tutorialTree ? "tree" : input.object,
      amount,
    );
    if (
      tutorialActive &&
      !tutorialTree &&
      !tutorialJuice &&
      (next.tree !== current.tree ||
        next.juice !== current.juice ||
        next.cleaner !== current.cleaner)
    ) {
      throw new EconomyV3FarmCapitalError(
        409,
        "tutorial_active",
        "During the tutorial capital can only move from the safe to the warehouse",
      );
    }
    if (tutorialJuice && next.cleaner !== current.cleaner) {
      throw new EconomyV3FarmCapitalError(
        409,
        "tutorial_active",
        "During the tutorial the yard cannot fund the factory",
      );
    }
    if (
      tutorialTree &&
      (next.juice !== current.juice || next.cleaner !== current.cleaner)
    ) {
      throw new EconomyV3FarmCapitalError(
        409,
        "tutorial_active",
        "During the tutorial the apple tree can take capital from the safe and the warehouse",
      );
    }
    await persistFarmCapital(client, userId, next);
    const cycleDurationDelta = await persistEnergyCycleDurationDeltas(
      client,
      userId,
      current,
      next,
    );
    await client.query("COMMIT");
    const farmCapital = toFarmCapitalPublic(next);
    return {
      assigned: true,
      object: input.object,
      amount: farmCapital[input.object],
      farmCapital,
      balances: {
        balance: farmCapital.tree,
        vaultBalance: farmCapital.safe,
        earned,
      },
      cycleDurationDelta,
    };
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}
