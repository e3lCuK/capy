/**
 * Atomic factory apple load / unload — warehouse ↔ factory_loaded_apples.
 */

import { pool } from "@workspace/db";
import {
  EconomyV3FactoryError,
  factoryPublicFromRow,
  isFactoryWaterSessionLocked,
  parseFactoryInt,
  planFactoryAppleLoad,
  planFactoryAppleUnload,
  planFactoryFill,
  type FactoryPublicState,
} from "./economy-v3-juice-production";
import {
  warehousePublicFromRow,
  type WarehousePublicState,
} from "./economy-v3-warehouse";

export type FactoryAppleMoveResponse = {
  moved: true;
  direction: "load" | "unload";
  count: number;
  factory: FactoryPublicState;
  warehouse: WarehousePublicState;
};

const FACTORY_LOAD_SELECT = `
  factory_loaded_apples,
  factory_juice_progress,
  factory_lifetime_juice,
  total_apples,
  warehouse_juice,
  warehouse_capacity,
  warehouse_gear_count,
  warehouse_gear_progress,
  v3_care_activity_kind,
  v3_care_activity_status
`;

function throwMoveError(
  decided: Extract<ReturnType<typeof planFactoryAppleLoad>, { ok: false }>,
): never {
  const status =
    decided.code === "invalid_count"
      ? 400
      : 409;
  throw new EconomyV3FactoryError(status, decided.code, decided.message);
}

export async function fillFactoryApples(
  userId: string | number,
): Promise<FactoryAppleMoveResponse> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const locked = await client.query(
      `SELECT ${FACTORY_LOAD_SELECT}
       FROM game_state
       WHERE user_id = $1
       FOR UPDATE`,
      [String(userId)],
    );
    if (locked.rows.length === 0) {
      throw new EconomyV3FactoryError(404, "not_found", "Game state not found");
    }
    const row = locked.rows[0] as Record<string, unknown>;
    const decided = planFactoryFill({
      loadedApples: row.factory_loaded_apples,
      lifetimeJuice: row.factory_lifetime_juice,
      warehouseApples: row.total_apples,
      warehouseJuice: row.warehouse_juice,
      sessionLocked: isFactoryWaterSessionLocked({
        activityKind: row.v3_care_activity_kind,
        activityStatus: row.v3_care_activity_status,
      }),
    });
    if (!decided.ok) throwMoveError(decided);
    const updated = await client.query(
      `UPDATE game_state
       SET factory_loaded_apples = $2,
           total_apples = $3,
           updated_at = NOW()
       WHERE user_id = $1
       RETURNING ${FACTORY_LOAD_SELECT}`,
      [String(userId), decided.loadedApples, decided.warehouseApples],
    );
    if (updated.rows.length === 0) {
      throw new EconomyV3FactoryError(404, "not_found", "Game state not found");
    }
    await client.query("COMMIT");
    const next = updated.rows[0] as Record<string, unknown>;
    return {
      moved: true,
      direction: "load",
      count: decided.moved,
      factory: factoryPublicFromRow(next),
      warehouse: warehousePublicFromRow(next),
    };
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}

export async function loadFactoryApples(
  userId: string | number,
  countRaw: unknown = 3,
): Promise<FactoryAppleMoveResponse> {
  return moveFactoryApples(userId, "load", countRaw);
}

export async function unloadFactoryApples(
  userId: string | number,
  countRaw: unknown = 3,
): Promise<FactoryAppleMoveResponse> {
  return moveFactoryApples(userId, "unload", countRaw);
}

async function moveFactoryApples(
  userId: string | number,
  direction: "load" | "unload",
  countRaw: unknown,
): Promise<FactoryAppleMoveResponse> {
  const count = parseFactoryInt(countRaw, Number.NaN);
  if (!Number.isFinite(count) || count < 1) {
    throw new EconomyV3FactoryError(
      400,
      "invalid_count",
      "Must move a positive apple count",
    );
  }

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const locked = await client.query(
      `SELECT ${FACTORY_LOAD_SELECT}
       FROM game_state
       WHERE user_id = $1
       FOR UPDATE`,
      [String(userId)],
    );
    if (locked.rows.length === 0) {
      throw new EconomyV3FactoryError(404, "not_found", "Game state not found");
    }
    const row = locked.rows[0] as Record<string, unknown>;
    const sessionLocked = isFactoryWaterSessionLocked({
      activityKind: row.v3_care_activity_kind,
      activityStatus: row.v3_care_activity_status,
    });
    const decided =
      direction === "load"
        ? planFactoryAppleLoad({
            count,
            loadedApples: row.factory_loaded_apples,
            lifetimeJuice: row.factory_lifetime_juice,
            warehouseApples: row.total_apples,
            warehouseJuice: row.warehouse_juice,
            warehouseCapacity: row.warehouse_capacity,
            sessionLocked,
          })
        : planFactoryAppleUnload({
            count,
            loadedApples: row.factory_loaded_apples,
            warehouseApples: row.total_apples,
            warehouseJuice: row.warehouse_juice,
            warehouseCapacity: row.warehouse_capacity,
            warehouseGearCount: row.warehouse_gear_count,
            sessionLocked,
          });
    if (!decided.ok) throwMoveError(decided);

    const updated = await client.query(
      `UPDATE game_state
       SET factory_loaded_apples = $2,
           total_apples = $3,
           updated_at = NOW()
       WHERE user_id = $1
       RETURNING ${FACTORY_LOAD_SELECT}`,
      [String(userId), decided.loadedApples, decided.warehouseApples],
    );
    if (updated.rows.length === 0) {
      throw new EconomyV3FactoryError(404, "not_found", "Game state not found");
    }
    await client.query("COMMIT");
    const next = updated.rows[0] as Record<string, unknown>;
    return {
      moved: true,
      direction,
      count: decided.moved,
      factory: factoryPublicFromRow(next),
      warehouse: warehousePublicFromRow(next),
    };
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}
