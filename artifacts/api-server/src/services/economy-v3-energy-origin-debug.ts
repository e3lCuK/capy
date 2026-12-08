/**
 * Debug-only mutations for Kapitsa v0.4 energy origin.
 *
 * Mints free (sourceK=0) or capital-backed (sourceK = object K at click)
 * seconds into a root bank. Does not change production settle, T(K),
 * presets, farm-capital allocation, or Excess.
 */

import { pool } from "@workspace/db";
import { V3_CARE_SESSION_AND_CYCLE_SELECT_COLUMNS } from "./economy-v3-care-columns";
import {
  computeV3EffectivePresetSeconds,
  normalizeV3StorageToEffectiveCapacity,
  v3SharedPoolRootCap,
} from "./economy-v3-effective-capacity";
import { isEconomyV3RootsEnabled } from "./economy-v3-feature";
import { computeV3CapitalBackedExcessGate } from "./economy-v3-excess-gate";
import {
  farmCapitalForRootKind,
  farmCapitalTotal,
  farmRootCapitals,
  loadFarmCapitalForUser,
} from "./economy-v3-farm-capital";
import {
  energyOriginCountsFromSeconds,
  hydrateEnergyOriginLedger,
  mintEnergyOrigin,
  normalizeEnergySourceK,
  summarizeEnergyOriginEntries,
  type EnergyOriginKind,
  type EnergyOriginPublic,
} from "./economy-v3-energy-origin";
import {
  applyDebugSecondsAdd,
  type DebugV3AddFieldReport,
} from "./economy-v3-roots-debug";
import {
  buildEconomyV3RootsPublicState,
  normalizeDailyCap,
  type EconomyV3RootsPublicState,
  type EconomyV3RootsRow,
  type RootKind,
} from "./economy-v3-roots";
import { attachV3StateRevision } from "./economy-v3-state-revision";
import type { EconomyV3DbClient } from "./economy-v3-roots-settle";

/** Default debug click: +1 whole game-second. */
export const DEBUG_ENERGY_ORIGIN_STEP_SECONDS = 1;

const ROOT_KINDS: RootKind[] = ["water", "sun", "fertilizer"];

const KIND_CAPITAL_LABEL: Record<RootKind, string> = {
  water: "K_juice",
  sun: "K_tree",
  fertilizer: "K_storage",
};

const V3_ORIGIN_DEBUG_SELECT = `
  tutorial_done,
  streak_days,
  v3_root_water_seconds,
  v3_root_sun_seconds,
  v3_root_fertilizer_seconds,
  v3_reserve_water_seconds,
  v3_reserve_sun_seconds,
  v3_reserve_fertilizer_seconds,
  v3_daily_cap_seconds,
  v3_day_key,
  v3_generation_anchor_at,
  v3_generation_frozen_at,
  v3_insurance_deadline_at,
  v3_generation_progress,
  v3_generation_rr_cursor,
  v3_first_transferred_root,
  v3_transferred_roots,
  v2_excess_seconds,
  v2_excess_elapsed_ms,
  v2_excess_base_income,
  ${V3_CARE_SESSION_AND_CYCLE_SELECT_COLUMNS.trim()}
`;

export class EconomyV3EnergyOriginDebugError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = "EconomyV3EnergyOriginDebugError";
    this.status = status;
    this.code = code;
  }
}

export type DebugV3EnergyOriginAction = "addFreeEnergy" | "addBackedEnergy";

export type DebugV3EnergyOriginBody = {
  action: DebugV3EnergyOriginAction;
  kind: RootKind;
  /** Whole seconds to add. Default: DEBUG_ENERGY_ORIGIN_STEP_SECONDS. */
  seconds?: number;
};

export type DebugV3EnergyOriginMutateResult = {
  v3Roots: EconomyV3RootsPublicState;
  kind: RootKind;
  action: DebugV3EnergyOriginAction;
  sourceK: number;
  requestedSeconds: number;
  appliedSeconds: number;
  origin: EnergyOriginPublic;
  farmK: { water: number; sun: number; fertilizer: number };
  clamp: DebugV3AddFieldReport;
};

export function parseDebugV3EnergyOriginBody(
  body: unknown,
): DebugV3EnergyOriginBody | { error: string } {
  if (body == null || typeof body !== "object") {
    return { error: "Expected JSON body" };
  }
  const o = body as {
    action?: unknown;
    kind?: unknown;
    seconds?: unknown;
  };
  if (o.action !== "addFreeEnergy" && o.action !== "addBackedEnergy") {
    return {
      error: 'action must be "addFreeEnergy" or "addBackedEnergy"',
    };
  }
  if (
    o.kind !== "water" &&
    o.kind !== "sun" &&
    o.kind !== "fertilizer"
  ) {
    return { error: 'kind must be "water", "sun", or "fertilizer"' };
  }
  let seconds = DEBUG_ENERGY_ORIGIN_STEP_SECONDS;
  if (o.seconds !== undefined && o.seconds !== null) {
    if (typeof o.seconds === "number") {
      if (!Number.isInteger(o.seconds) || o.seconds < 1) {
        return { error: "seconds must be a whole integer >= 1" };
      }
      seconds = o.seconds;
    } else if (typeof o.seconds === "string") {
      const t = o.seconds.trim();
      if (!/^\d+$/.test(t)) {
        return { error: "seconds must be a whole integer >= 1" };
      }
      const n = Number(t);
      if (!Number.isInteger(n) || n < 1) {
        return { error: "seconds must be a whole integer >= 1" };
      }
      seconds = n;
    } else {
      return { error: "seconds must be a whole integer >= 1" };
    }
  }
  return { action: o.action, kind: o.kind, seconds };
}

export async function debugMutateEconomyV3EnergyOrigin(
  userId: string | number,
  body: DebugV3EnergyOriginBody,
  nowMs: number = Date.now(),
): Promise<DebugV3EnergyOriginMutateResult> {
  if (!isEconomyV3RootsEnabled()) {
    throw new EconomyV3EnergyOriginDebugError(
      403,
      "feature_disabled",
      "Economy v3 roots are disabled",
    );
  }

  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const gameRow = await client.query(
      `SELECT ${V3_ORIGIN_DEBUG_SELECT}
       FROM game_state
       WHERE user_id = $1
       FOR UPDATE`,
      [String(userId)],
    );

    if (gameRow.rows.length === 0) {
      await client.query("ROLLBACK");
      throw new EconomyV3EnergyOriginDebugError(
        404,
        "not_found",
        "Game state not found",
      );
    }

    const locked = gameRow.rows[0] as EconomyV3RootsRow;
    const farm = await loadFarmCapitalForUser(
      client as EconomyV3DbClient,
      userId,
    );
    const farmK = farmRootCapitals(farm.capital);
    const dailyCap = normalizeDailyCap(locked.v3_daily_cap_seconds);
    const effectiveCap = computeV3EffectivePresetSeconds({
      basePresetSeconds: dailyCap,
      streakDays: locked.streak_days,
    });

    const normalized = normalizeV3StorageToEffectiveCapacity({
      rootWaterSeconds: locked.v3_root_water_seconds,
      rootSunSeconds: locked.v3_root_sun_seconds,
      rootFertilizerSeconds: locked.v3_root_fertilizer_seconds,
      reserveWaterSeconds: locked.v3_reserve_water_seconds,
      reserveSunSeconds: locked.v3_reserve_sun_seconds,
      reserveFertilizerSeconds: locked.v3_reserve_fertilizer_seconds,
      effectivePresetSeconds: effectiveCap,
    });

    const roots = {
      water: normalized.rootWaterSeconds,
      sun: normalized.rootSunSeconds,
      fertilizer: normalized.rootFertilizerSeconds,
    };
    const reserves = {
      water: normalized.reserveWaterSeconds,
      sun: normalized.reserveSunSeconds,
      fertilizer: normalized.reserveFertilizerSeconds,
    };

    const kind = body.kind;
    const requestedSeconds =
      body.seconds ?? DEBUG_ENERGY_ORIGIN_STEP_SECONDS;

    let sourceK = 0;
    if (body.action === "addBackedEnergy") {
      sourceK = normalizeEnergySourceK(farmCapitalForRootKind(farm.capital, kind));
      if (sourceK <= 0) {
        await client.query("ROLLBACK");
        throw new EconomyV3EnergyOriginDebugError(
          409,
          "zero_capital",
          `Cannot add capital-backed energy: ${KIND_CAPITAL_LABEL[kind]} is 0`,
        );
      }
    }

    const poolCap = v3SharedPoolRootCap({
      reserveSeconds: reserves[kind],
      capacitySeconds: effectiveCap,
    });
    const addReport = applyDebugSecondsAdd(
      roots[kind],
      requestedSeconds,
      poolCap,
    );
    if (addReport.appliedAddition <= 0) {
      await client.query("ROLLBACK");
      throw new EconomyV3EnergyOriginDebugError(
        409,
        "capacity_full",
        `No remaining energy capacity for ${kind} (room=0, cap=${poolCap})`,
      );
    }

    const counts = energyOriginCountsFromSeconds({
      rootWaterSeconds: roots.water,
      rootSunSeconds: roots.sun,
      rootFertilizerSeconds: roots.fertilizer,
      reserveWaterSeconds: reserves.water,
      reserveSunSeconds: reserves.sun,
      reserveFertilizerSeconds: reserves.fertilizer,
    });
    let ledger = hydrateEnergyOriginLedger(locked.v3_energy_ledger, counts);
    ledger = mintEnergyOrigin(
      ledger,
      kind as EnergyOriginKind,
      "root",
      addReport.appliedAddition,
      sourceK,
    );
    roots[kind] = addReport.afterSeconds;

    // Same as production settle: capital-backed excess starts a fresh gold
    // T(K) (progress 0 → 12:00 / 11:59 hold), not leftover mid-cycle remaining.
    const excessReady = computeV3CapitalBackedExcessGate({
      capital: farm.capital.tree,
      excessCapital: farmCapitalTotal(farm.capital),
      rootCapitals: farmK,
      rootWaterSeconds: roots.water,
      rootSunSeconds: roots.sun,
      rootFertilizerSeconds: roots.fertilizer,
      reserveWaterSeconds: reserves.water,
      reserveSunSeconds: reserves.sun,
      reserveFertilizerSeconds: reserves.fertilizer,
      effectivePresetSeconds: effectiveCap,
    }).ready;
    const resetGenerationProgress = excessReady === true;
    if (resetGenerationProgress) {
      locked.v3_generation_progress = 0;
    }

    await client.query(
      resetGenerationProgress
        ? `UPDATE game_state
           SET v3_root_water_seconds = $2,
               v3_root_sun_seconds = $3,
               v3_root_fertilizer_seconds = $4,
               v3_energy_ledger = $5::jsonb,
               v3_generation_progress = 0,
               updated_at = NOW()
           WHERE user_id = $1`
        : `UPDATE game_state
           SET v3_root_water_seconds = $2,
               v3_root_sun_seconds = $3,
               v3_root_fertilizer_seconds = $4,
               v3_energy_ledger = $5::jsonb,
               updated_at = NOW()
           WHERE user_id = $1`,
      [
        String(userId),
        roots.water,
        roots.sun,
        roots.fertilizer,
        ledger,
      ],
    );

    locked.v3_root_water_seconds = roots.water;
    locked.v3_root_sun_seconds = roots.sun;
    locked.v3_root_fertilizer_seconds = roots.fertilizer;
    locked.v3_reserve_water_seconds = reserves.water;
    locked.v3_reserve_sun_seconds = reserves.sun;
    locked.v3_reserve_fertilizer_seconds = reserves.fertilizer;
    locked.v3_energy_ledger = ledger;

    await attachV3StateRevision(client, userId, locked);
    await client.query("COMMIT");

    const v3Roots = buildEconomyV3RootsPublicState(locked, {
      capital: farm.capital.tree,
      rootCapitals: farmK,
      nowMs,
    });
    return {
      v3Roots,
      kind,
      action: body.action,
      sourceK,
      requestedSeconds,
      appliedSeconds: addReport.appliedAddition,
      origin: summarizeEnergyOriginEntries(ledger[kind].root),
      farmK,
      clamp: {
        ...addReport,
        capacitySeconds: effectiveCap,
      },
    };
  } catch (err) {
    if (err instanceof EconomyV3EnergyOriginDebugError) throw err;
    try {
      await client.query("ROLLBACK");
    } catch {
      // ignore
    }
    throw err;
  } finally {
    client.release();
  }
}

export function isDebugEnergyOriginKind(raw: unknown): raw is RootKind {
  return typeof raw === "string" && ROOT_KINDS.includes(raw as RootKind);
}
