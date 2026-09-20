/**
 * Atomic warehouse gear spend — FOR UPDATE so one gear cannot be used twice.
 */

import { pool } from "@workspace/db";
import {
  EconomyV3WarehouseError,
  parseWarehouseCapacity,
  parseWarehouseInt,
  spendWarehouseGears,
  warehousePublicFromRow,
  type WarehousePublicState,
} from "./economy-v3-warehouse";

export type UseWarehouseGearsResult = {
  used: true;
  spent: number;
  warehouse: WarehousePublicState;
};

export async function useWarehouseGears(
  userId: string | number,
  spendRaw: unknown = 1,
): Promise<UseWarehouseGearsResult> {
  const spend = parseWarehouseInt(spendRaw, Number.NaN);
  if (!Number.isFinite(spend) || spend < 1) {
    throw new EconomyV3WarehouseError(
      400,
      "invalid_count",
      "Must use at least 1 gear",
    );
  }

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const locked = await client.query(
      `SELECT warehouse_capacity, warehouse_gear_count, warehouse_gear_progress,
              total_apples, warehouse_juice
       FROM game_state
       WHERE user_id = $1
       FOR UPDATE`,
      [String(userId)],
    );
    if (locked.rows.length === 0) {
      throw new EconomyV3WarehouseError(404, "not_found", "Game state not found");
    }
    const row = locked.rows[0] as Record<string, unknown>;
    const decided = spendWarehouseGears({
      capacity: parseWarehouseCapacity(row.warehouse_capacity),
      gearCount: parseWarehouseInt(row.warehouse_gear_count),
      spend,
    });
    if (!decided.ok) {
      throw new EconomyV3WarehouseError(
        decided.code === "insufficient_gear" ? 409 : 400,
        decided.code,
        decided.message,
      );
    }

    const updated = await client.query(
      `UPDATE game_state
       SET warehouse_capacity = warehouse_capacity + $2,
           warehouse_gear_count = warehouse_gear_count - $2,
           updated_at = NOW()
       WHERE user_id = $1
         AND warehouse_gear_count >= $2
       RETURNING warehouse_capacity, warehouse_gear_count, warehouse_gear_progress,
                 total_apples, warehouse_juice`,
      [String(userId), decided.spent],
    );
    if (updated.rows.length === 0) {
      throw new EconomyV3WarehouseError(
        409,
        "insufficient_gear",
        "Not enough gears",
      );
    }
    await client.query("COMMIT");
    return {
      used: true,
      spent: decided.spent,
      warehouse: warehousePublicFromRow(updated.rows[0] as Record<string, unknown>),
    };
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}
