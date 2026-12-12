/**
 * Last confirmed change of an object's full cycle length.
 * ΔT = T(K after) − T(K before). The open cycle's fraction is not an input.
 */

import { secondsPerGameSecondForCapital } from "./economy-v2";

export const ENERGY_CYCLE_OBJECTS = ["tree", "storage", "juice"] as const;

export type EnergyCycleObject = (typeof ENERGY_CYCLE_OBJECTS)[number];

export type EnergyCycleDurationDeltas = Record<EnergyCycleObject, number | null>;

export type EnergyCycleDurationDeltaCommit = {
  stateRevision: number;
  cycleDurationDeltas: EnergyCycleDurationDeltas;
};

const DELTA_COLUMNS: Record<EnergyCycleObject, string> = {
  tree: "v3_cycle_delta_tree_seconds",
  storage: "v3_cycle_delta_storage_seconds",
  juice: "v3_cycle_delta_juice_seconds",
};

type QueryClient = {
  query: (
    text: string,
    params?: unknown[],
  ) => Promise<{ rows?: Array<Record<string, unknown>> } | undefined>;
};

/** Rounded whole seconds. 0 means the change is too small to show. */
export function cycleDurationDeltaSeconds(before: number, after: number): number {
  const previous = secondsPerGameSecondForCapital(before);
  const next = secondsPerGameSecondForCapital(after);
  if (!Number.isFinite(previous) || !Number.isFinite(next)) return 0;
  return Math.round(next - previous);
}

export function readCycleDurationDelta(raw: unknown): number | null {
  if (raw == null || raw === "") return null;
  const value = Math.trunc(Number(raw));
  return Number.isFinite(value) ? value : null;
}

export function readCycleDurationDeltas(
  row: Record<string, unknown> | null | undefined,
): EnergyCycleDurationDeltas {
  return {
    tree: readCycleDurationDelta(row?.v3_cycle_delta_tree_seconds),
    storage: readCycleDurationDelta(row?.v3_cycle_delta_storage_seconds),
    juice: readCycleDurationDelta(row?.v3_cycle_delta_juice_seconds),
  };
}

function finiteRevision(raw: unknown): number {
  const value = Math.trunc(Number(raw));
  return Number.isFinite(value) && value >= 0 ? value : 0;
}

function money(value: number): number {
  if (!Number.isFinite(value) || value < 0) return 0;
  return Math.round(value * 100) / 100;
}

/**
 * Write a new delta for every energy object whose capital actually changed.
 * Unchanged objects keep the stored value. A rounded delta of 0 replaces
 * the previous caption with a hidden one.
 */
export async function persistEnergyCycleDurationDeltas(
  client: QueryClient,
  userId: string | number,
  before: Record<EnergyCycleObject, number>,
  after: Record<EnergyCycleObject, number>,
): Promise<EnergyCycleDurationDeltaCommit | null> {
  const params: unknown[] = [String(userId)];
  const sets: string[] = [];
  for (const object of ENERGY_CYCLE_OBJECTS) {
    const previous = money(before[object]);
    const next = money(after[object]);
    if (previous === next) continue;
    params.push(cycleDurationDeltaSeconds(previous, next));
    sets.push(`${DELTA_COLUMNS[object]} = $${params.length}`);
  }
  if (sets.length === 0) return null;
  const result = await client.query(
    `UPDATE game_state
     SET ${sets.join(", ")}
     WHERE user_id = $1
     RETURNING v3_state_revision,
               v3_cycle_delta_tree_seconds,
               v3_cycle_delta_storage_seconds,
               v3_cycle_delta_juice_seconds`,
    params,
  );
  const row = result?.rows?.[0];
  return {
    stateRevision: finiteRevision(row?.v3_state_revision),
    cycleDurationDeltas: readCycleDurationDeltas(row),
  };
}

/**
 * One confirmed credit onto the apple tree (legacy excess payout).
 * Reads the balance after the credit so the delta is the whole credit,
 * not a leftover of an earlier statement in the same operation.
 */
export async function persistTreeCapitalCreditDelta(
  client: QueryClient,
  userId: string | number,
  credited: number,
): Promise<void> {
  const amount = money(credited);
  if (!(amount > 0)) return;
  const found = await client.query(
    `SELECT active_balance FROM accounts WHERE user_id = $1`,
    [String(userId)],
  );
  const after = money(Number(found?.rows?.[0]?.active_balance));
  if (!Number.isFinite(after)) return;
  const before = money(Math.max(0, after - amount));
  await persistEnergyCycleDurationDeltas(
    client,
    userId,
    { tree: before, storage: 0, juice: 0 },
    { tree: after, storage: 0, juice: 0 },
  );
}
