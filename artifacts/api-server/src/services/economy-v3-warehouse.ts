/**
 * Warehouse v0.4 — shared product capacity + gear production.
 *
 * Stage follows capacity (not a separate growth column):
 *   10–24 → I, 25–44 → II, 45–69 → III, 70–99 → IV, 100+ → V
 * New warehouse: capacity = 10 (Stage I). No hard cap at Stage V.
 *
 *   ΔG = 100 × (T / 25) × (S / 0.9) × M(L)
 *
 * M(L): I ×1, II ×1.25, III ×1.5, IV ×1.75, V ×2
 * Every 100% Gear Progress → 1 whole gear; remainder stays in gear_progress.
 * 1 used gear → +1 capacity. Stage is derived from the new capacity.
 *
 * Does not touch T(K), Energy Origin, Excess, or capital distribution.
 */

import { coerceV3CareSkill } from "./economy-v3-tree-growth";

export const V3_WAREHOUSE_CAPACITY_INITIAL = 10;
export const V3_WAREHOUSE_STAGE_MIN = 1;
export const V3_WAREHOUSE_STAGE_MAX = 5;
export const V3_WAREHOUSE_T_MIN = 5;
export const V3_WAREHOUSE_T_MAX = 25;
export const V3_WAREHOUSE_SKILL_REF = 0.9;
export const V3_WAREHOUSE_T_REF = 25;
export const V3_WAREHOUSE_PROGRESS_UNIT = 100;

/** Inclusive capacity floors for stages I–V. Stage V has no upper cap. */
export const V3_WAREHOUSE_STAGE_CAPACITY = [10, 25, 45, 70, 100] as const;

/** M(L) gear-production multipliers for stages I–V. */
export const V3_WAREHOUSE_STAGE_MULTIPLIER = [
  1, 1.25, 1.5, 1.75, 2,
] as const;

export const V3_WAREHOUSE_STAGE_NAMES = ["I", "II", "III", "IV", "V"] as const;

export type V3WarehouseStage = 1 | 2 | 3 | 4 | 5;

export type WarehousePublicState = {
  capacity: number;
  apples: number;
  juice: number;
  used: number;
  stage: V3WarehouseStage;
  gearCount: number;
  gearProgress: number;
};

export type WarehouseStageInfo = {
  stage: V3WarehouseStage;
  minCapacity: number;
  multiplier: number;
  name: (typeof V3_WAREHOUSE_STAGE_NAMES)[number];
};

/** Catalog for the future stage-info UI (task №6). */
export const V3_WAREHOUSE_STAGE_TABLE: readonly WarehouseStageInfo[] =
  V3_WAREHOUSE_STAGE_CAPACITY.map((minCapacity, i) => ({
    stage: (i + 1) as V3WarehouseStage,
    minCapacity,
    multiplier: V3_WAREHOUSE_STAGE_MULTIPLIER[i],
    name: V3_WAREHOUSE_STAGE_NAMES[i],
  }));

export function clampWarehouseStage(raw: unknown): V3WarehouseStage {
  const n =
    typeof raw === "number" ? raw : Number.parseInt(String(raw ?? ""), 10);
  if (!Number.isFinite(n)) return V3_WAREHOUSE_STAGE_MIN;
  const t = Math.trunc(n);
  if (t < V3_WAREHOUSE_STAGE_MIN) return V3_WAREHOUSE_STAGE_MIN;
  if (t > V3_WAREHOUSE_STAGE_MAX) return V3_WAREHOUSE_STAGE_MAX;
  return t as V3WarehouseStage;
}

export function parseWarehouseInt(raw: unknown, fallback = 0): number {
  const n =
    typeof raw === "number" ? raw : Number.parseInt(String(raw ?? ""), 10);
  if (!Number.isFinite(n) || n < 0) return fallback;
  return Math.trunc(n);
}

export function parseWarehouseCapacity(raw: unknown): number {
  const n = parseWarehouseInt(raw, Number.NaN);
  if (!Number.isFinite(n) || n < V3_WAREHOUSE_CAPACITY_INITIAL) {
    return V3_WAREHOUSE_CAPACITY_INITIAL;
  }
  return n;
}

/** One-shot migration: keep existing apples, never start below 10. */
export function migrateWarehouseCapacity(input: {
  apples?: unknown;
  juice?: unknown;
}): number {
  const apples = parseWarehouseInt(input.apples);
  const juice = parseWarehouseInt(input.juice);
  return Math.max(V3_WAREHOUSE_CAPACITY_INITIAL, apples + juice);
}

/**
 * Stage is derived from capacity. Values below the Stage I floor still
 * resolve to I so a corrupt row cannot invent stage 0.
 */
export function resolveWarehouseStageFromCapacity(
  capacityRaw: unknown,
): V3WarehouseStage {
  const capacity = parseWarehouseInt(capacityRaw, V3_WAREHOUSE_CAPACITY_INITIAL);
  if (capacity < V3_WAREHOUSE_STAGE_CAPACITY[1]) return 1;
  if (capacity < V3_WAREHOUSE_STAGE_CAPACITY[2]) return 2;
  if (capacity < V3_WAREHOUSE_STAGE_CAPACITY[3]) return 3;
  if (capacity < V3_WAREHOUSE_STAGE_CAPACITY[4]) return 4;
  return 5;
}

export function warehouseStageMultiplier(stage: V3WarehouseStage): number {
  return V3_WAREHOUSE_STAGE_MULTIPLIER[stage - 1];
}

export function warehouseStageName(stage: V3WarehouseStage): string {
  return V3_WAREHOUSE_STAGE_NAMES[stage - 1];
}

export function clampWarehousePresetSeconds(raw: number): number {
  if (!Number.isFinite(raw)) return V3_WAREHOUSE_T_MIN;
  const n = Math.trunc(raw);
  if (n < V3_WAREHOUSE_T_MIN) return V3_WAREHOUSE_T_MIN;
  if (n > V3_WAREHOUSE_T_MAX) return V3_WAREHOUSE_T_MAX;
  return n;
}

export function clampGearProgressRemainder(raw: unknown): number {
  const n = typeof raw === "number" ? raw : Number(raw);
  if (!Number.isFinite(n) || n <= 0) return 0;
  if (n >= V3_WAREHOUSE_PROGRESS_UNIT) {
    return n % V3_WAREHOUSE_PROGRESS_UNIT;
  }
  return n;
}

/** Apples, juice, and gears share one warehouse. */
export function usedWarehouseCapacity(
  apples: number,
  juice: number,
  gears: number = 0,
): number {
  return Math.max(
    0,
    parseWarehouseInt(apples) +
      parseWarehouseInt(juice) +
      parseWarehouseInt(gears),
  );
}

export function freeWarehouseCapacity(input: {
  capacity: number;
  apples: number;
  juice: number;
  gearCount?: number;
}): number {
  const used = usedWarehouseCapacity(
    input.apples,
    input.juice,
    input.gearCount ?? 0,
  );
  return Math.max(0, parseWarehouseCapacity(input.capacity) - used);
}

export type StoreWarehouseApplesResult = {
  apples: number;
  juice: number;
  stored: number;
  discarded: number;
  used: number;
};

/**
 * Put whole apples into the shared warehouse. Overflow is destroyed —
 * leftover apple_progress is not a warehouse buffer.
 */
export function storeWarehouseApples(input: {
  capacity: number;
  apples: number;
  juice: number;
  addApples: number;
  gearCount?: number;
}): StoreWarehouseApplesResult {
  const apples = parseWarehouseInt(input.apples);
  const juice = parseWarehouseInt(input.juice);
  const gears = parseWarehouseInt(input.gearCount);
  const add = Math.max(0, parseWarehouseInt(input.addApples));
  const free = freeWarehouseCapacity({
    capacity: input.capacity,
    apples,
    juice,
    gearCount: gears,
  });
  const stored = Math.min(add, free);
  const nextApples = apples + stored;
  return {
    apples: nextApples,
    juice,
    stored,
    discarded: add - stored,
    used: usedWarehouseCapacity(nextApples, juice, gears),
  };
}

export type ComputeGearProgressInput = {
  T: number;
  skill: number;
  stage: number;
};

export type GearProgressBreakdown = {
  T: number;
  skill: number;
  stage: V3WarehouseStage;
  multiplier: number;
  /** ΔG percent this session. No extra cap — Skill > 0.9 may exceed 100×M. */
  awardedPercent: number;
};

export type AppliedGearProgress = {
  wholeGears: number;
  nextProgress: number;
  totalPercent: number;
};

/**
 * Session Gear Progress percent. Skill 0 → 0. No pity gear, no extra cap.
 */
export function computeGearProgress(
  input: ComputeGearProgressInput,
): GearProgressBreakdown {
  const T = clampWarehousePresetSeconds(input.T);
  const skill = coerceV3CareSkill(input.skill);
  const stage = clampWarehouseStage(input.stage);
  const multiplier = warehouseStageMultiplier(stage);
  if (skill <= 0) {
    return { T, skill: 0, stage, multiplier, awardedPercent: 0 };
  }
  const awardedPercent =
    V3_WAREHOUSE_PROGRESS_UNIT *
    (T / V3_WAREHOUSE_T_REF) *
    (skill / V3_WAREHOUSE_SKILL_REF) *
    multiplier;
  return { T, skill, stage, multiplier, awardedPercent };
}

export function applyGearProgress(args: {
  currentProgress: number;
  rewardPercent: number;
}): AppliedGearProgress {
  const current = clampGearProgressRemainder(args.currentProgress);
  const reward =
    Number.isFinite(args.rewardPercent) && args.rewardPercent > 0
      ? args.rewardPercent
      : 0;
  const totalPercent = current + reward;
  const wholeGears =
    Number.isFinite(totalPercent) && totalPercent >= V3_WAREHOUSE_PROGRESS_UNIT
      ? Math.floor(totalPercent / V3_WAREHOUSE_PROGRESS_UNIT)
      : 0;
  const nextProgress = totalPercent - wholeGears * V3_WAREHOUSE_PROGRESS_UNIT;
  return {
    wholeGears,
    nextProgress: nextProgress < 1e-9 ? 0 : nextProgress,
    totalPercent,
  };
}

export function computeSessionGearAward(input: {
  T: number;
  skill: number;
  stage: number;
  currentProgress?: number;
}): AppliedGearProgress & GearProgressBreakdown {
  const breakdown = computeGearProgress(input);
  const applied = applyGearProgress({
    currentProgress: input.currentProgress ?? 0,
    rewardPercent: breakdown.awardedPercent,
  });
  return { ...breakdown, ...applied };
}

/** Integer 0–99 for UI. Never shows a full gear as leftover. */
export function displayGearProgressPercent(remainder: unknown): number {
  const n = clampGearProgressRemainder(remainder);
  if (n <= 0) return 0;
  return Math.min(99, Math.floor(n + 1e-9));
}

export class EconomyV3WarehouseError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = "EconomyV3WarehouseError";
    this.status = status;
    this.code = code;
  }
}

export type SpendWarehouseGearsResult =
  | {
      ok: true;
      spent: number;
      capacity: number;
      gearCount: number;
      stage: V3WarehouseStage;
      previousStage: V3WarehouseStage;
    }
  | { ok: false; code: "insufficient_gear" | "invalid_count"; message: string };

export function spendWarehouseGears(input: {
  capacity: number;
  gearCount: number;
  spend?: number;
}): SpendWarehouseGearsResult {
  const spend = parseWarehouseInt(input.spend ?? 1);
  if (spend < 1) {
    return {
      ok: false,
      code: "invalid_count",
      message: "Must use at least 1 gear",
    };
  }
  const gearCount = parseWarehouseInt(input.gearCount);
  if (spend > gearCount) {
    return {
      ok: false,
      code: "insufficient_gear",
      message: "Not enough gears",
    };
  }
  const capacity = parseWarehouseCapacity(input.capacity);
  const previousStage = resolveWarehouseStageFromCapacity(capacity);
  const nextCapacity = capacity + spend;
  return {
    ok: true,
    spent: spend,
    capacity: nextCapacity,
    gearCount: gearCount - spend,
    stage: resolveWarehouseStageFromCapacity(nextCapacity),
    previousStage,
  };
}

export function buildWarehousePublicState(input: {
  capacity?: unknown;
  apples?: unknown;
  juice?: unknown;
  gearCount?: unknown;
  gearProgress?: unknown;
}): WarehousePublicState {
  const apples = parseWarehouseInt(input.apples);
  const juice = parseWarehouseInt(input.juice);
  const gearCount = parseWarehouseInt(input.gearCount);
  const capacity = parseWarehouseCapacity(input.capacity);
  return {
    capacity,
    apples,
    juice,
    used: usedWarehouseCapacity(apples, juice, gearCount),
    stage: resolveWarehouseStageFromCapacity(capacity),
    gearCount,
    gearProgress: clampGearProgressRemainder(input.gearProgress),
  };
}

export function emptyWarehousePublicState(): WarehousePublicState {
  return buildWarehousePublicState({
    capacity: V3_WAREHOUSE_CAPACITY_INITIAL,
    apples: 0,
    juice: 0,
    gearCount: 0,
    gearProgress: 0,
  });
}

export function warehousePublicFromRow(
  row: Record<string, unknown> | null | undefined,
): WarehousePublicState {
  if (row == null) return emptyWarehousePublicState();
  return buildWarehousePublicState({
    capacity: row.warehouse_capacity,
    apples: row.total_apples,
    juice: row.warehouse_juice,
    gearCount: row.warehouse_gear_count,
    gearProgress: row.warehouse_gear_progress,
  });
}
