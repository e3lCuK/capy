/**
 * Factory juice production v0.4.
 *
 *   ΔJ = (A / 3) × B(S) × (T / 25) × M(L)
 *
 * A = warehouse apples spent (largest multiple of 3 within the stage cap).
 * B(S) is a Skill band, not raw Skill.
 * Stage is derived from lifetime produced juice (including overflow losses).
 * Does not touch T(K), Energy Origin, Excess, or capital distribution.
 */

import {
  freeWarehouseCapacity,
  parseWarehouseCapacity,
  parseWarehouseInt,
  storeWarehouseApples,
  usedWarehouseCapacity,
  type StoreWarehouseApplesResult,
} from "./economy-v3-warehouse";

export const V3_FACTORY_STAGE_MIN = 1;
export const V3_FACTORY_STAGE_MAX = 5;
export const V3_FACTORY_T_MIN = 5;
export const V3_FACTORY_T_MAX = 25;
export const V3_FACTORY_T_REF = 25;
export const V3_FACTORY_PROGRESS_UNIT = 100;
export const V3_FACTORY_APPLES_PER_CYCLE = 3;
export const V3_FACTORY_LOAD_BATCH = 3;

/** Inclusive lifetime-juice floors for stages I–V. Stage V has no upper cap. */
export const V3_FACTORY_STAGE_LIFETIME = [0, 25, 75, 150, 300] as const;

/** M(L) juice-production multipliers for stages I–V. */
export const V3_FACTORY_STAGE_MULTIPLIER = [
  1, 1.25, 1.5, 1.75, 2,
] as const;

export const V3_FACTORY_STAGE_NAMES = ["I", "II", "III", "IV", "V"] as const;

export const V3_FACTORY_SKILL_BANDS = [
  { minPercent: 0, maxPercent: 49, progress: 25 },
  { minPercent: 50, maxPercent: 69, progress: 50 },
  { minPercent: 70, maxPercent: 89, progress: 75 },
  { minPercent: 90, maxPercent: 100, progress: 100 },
] as const;

export type V3FactoryStage = 1 | 2 | 3 | 4 | 5;

export type FactoryPublicState = {
  loadedApples: number;
  maxLoad: number;
  juiceProgress: number;
  lifetimeJuice: number;
  stage: V3FactoryStage;
  stageName: (typeof V3_FACTORY_STAGE_NAMES)[number];
};

export type FactoryStageInfo = {
  stage: V3FactoryStage;
  minLifetime: number;
  maxLoad: number;
  multiplier: number;
  name: (typeof V3_FACTORY_STAGE_NAMES)[number];
};

export const V3_FACTORY_STAGE_TABLE: readonly FactoryStageInfo[] =
  V3_FACTORY_STAGE_LIFETIME.map((minLifetime, i) => ({
    stage: (i + 1) as V3FactoryStage,
    minLifetime,
    maxLoad: (i + 1) * V3_FACTORY_APPLES_PER_CYCLE,
    multiplier: V3_FACTORY_STAGE_MULTIPLIER[i],
    name: V3_FACTORY_STAGE_NAMES[i],
  }));

export class EconomyV3FactoryError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = "EconomyV3FactoryError";
    this.status = status;
    this.code = code;
  }
}

export function clampFactoryStage(raw: unknown): V3FactoryStage {
  const n =
    typeof raw === "number" ? raw : Number.parseInt(String(raw ?? ""), 10);
  if (!Number.isFinite(n)) return V3_FACTORY_STAGE_MIN;
  const t = Math.trunc(n);
  if (t < V3_FACTORY_STAGE_MIN) return V3_FACTORY_STAGE_MIN;
  if (t > V3_FACTORY_STAGE_MAX) return V3_FACTORY_STAGE_MAX;
  return t as V3FactoryStage;
}

export function parseFactoryInt(raw: unknown, fallback = 0): number {
  const n =
    typeof raw === "number" ? raw : Number.parseInt(String(raw ?? ""), 10);
  if (!Number.isFinite(n) || n < 0) return fallback;
  return Math.trunc(n);
}

export function clampFactoryPresetSeconds(raw: number): number {
  if (!Number.isFinite(raw)) return V3_FACTORY_T_MIN;
  const n = Math.trunc(raw);
  if (n < V3_FACTORY_T_MIN) return V3_FACTORY_T_MIN;
  if (n > V3_FACTORY_T_MAX) return V3_FACTORY_T_MAX;
  return n;
}

export function clampJuiceProgressRemainder(raw: unknown): number {
  const n = typeof raw === "number" ? raw : Number(raw);
  if (!Number.isFinite(n) || n <= 0) return 0;
  if (n >= V3_FACTORY_PROGRESS_UNIT) {
    return n % V3_FACTORY_PROGRESS_UNIT;
  }
  return n;
}

/** Integer 0–99 for UI. Never shows a full juice as leftover. */
export function displayJuiceProgressPercent(remainder: unknown): number {
  const n = clampJuiceProgressRemainder(remainder);
  if (n <= 0) return 0;
  return Math.min(99, Math.floor(n + 1e-9));
}

export function resolveFactoryStageFromLifetime(
  lifetimeRaw: unknown,
): V3FactoryStage {
  const n = parseFactoryInt(lifetimeRaw);
  if (n < V3_FACTORY_STAGE_LIFETIME[1]) return 1;
  if (n < V3_FACTORY_STAGE_LIFETIME[2]) return 2;
  if (n < V3_FACTORY_STAGE_LIFETIME[3]) return 3;
  if (n < V3_FACTORY_STAGE_LIFETIME[4]) return 4;
  return 5;
}

export function factoryStageMultiplier(stage: V3FactoryStage): number {
  return V3_FACTORY_STAGE_MULTIPLIER[stage - 1];
}

export function factoryStageName(
  stage: V3FactoryStage,
): (typeof V3_FACTORY_STAGE_NAMES)[number] {
  return V3_FACTORY_STAGE_NAMES[stage - 1];
}

export function factoryMaxLoad(stage: V3FactoryStage): number {
  return stage * V3_FACTORY_APPLES_PER_CYCLE;
}

export function juicePresetFactor(T: number): number {
  return clampFactoryPresetSeconds(T) / V3_FACTORY_T_REF;
}

/**
 * Skill 0–1 → Skill % → B(S) percent.
 * 0–49 → 25; 50–69 → 50; 70–89 → 75; 90–100 → 100.
 */
export function juiceSkillBandProgress(skill01: number): number {
  if (!Number.isFinite(skill01) || skill01 <= 0) {
    return V3_FACTORY_SKILL_BANDS[0].progress;
  }
  const skillPercent = Math.min(100, Math.max(0, Math.round(skill01 * 100)));
  if (skillPercent < 50) return 25;
  if (skillPercent < 70) return 50;
  if (skillPercent < 90) return 75;
  return 100;
}

export function isFactoryAppleCount(raw: unknown): raw is number {
  const n = parseFactoryInt(raw, Number.NaN);
  return Number.isFinite(n) && n > 0 && n % V3_FACTORY_APPLES_PER_CYCLE === 0;
}

export function factoryCycleCount(apples: number): number {
  const n = parseFactoryInt(apples);
  return Math.floor(n / V3_FACTORY_APPLES_PER_CYCLE);
}

export type ComputeJuiceProgressInput = {
  apples: number;
  T: number;
  skill: number;
  stage: number;
};

export type JuiceProgressBreakdown = {
  apples: number;
  cycles: number;
  T: number;
  skill: number;
  skillPercent: number;
  bandProgress: number;
  stage: V3FactoryStage;
  multiplier: number;
  presetFactor: number;
  /** ΔJ percent this session. */
  awardedPercent: number;
};

/**
 * ΔJ = (A / 3) × B(S) × (T / 25) × M(L)
 * Returned as percent (100 = 1 whole juice).
 */
export function computeJuiceProgress(
  input: ComputeJuiceProgressInput,
): JuiceProgressBreakdown {
  const apples = parseFactoryInt(input.apples);
  const cycles = factoryCycleCount(apples);
  const T = clampFactoryPresetSeconds(input.T);
  const skill = Number.isFinite(input.skill) ? Math.max(0, input.skill) : 0;
  const skillPercent = Math.min(100, Math.max(0, Math.round(skill * 100)));
  const bandProgress = juiceSkillBandProgress(skill);
  const stage = clampFactoryStage(input.stage);
  const multiplier = factoryStageMultiplier(stage);
  const presetFactor = juicePresetFactor(T);
  const awardedPercent =
    cycles > 0
      ? cycles * bandProgress * presetFactor * multiplier
      : 0;
  return {
    apples,
    cycles,
    T,
    skill,
    skillPercent,
    bandProgress,
    stage,
    multiplier,
    presetFactor,
    awardedPercent,
  };
}

export type AppliedJuiceProgress = {
  wholeJuices: number;
  nextProgress: number;
  totalPercent: number;
};

export function applyJuiceProgress(args: {
  currentProgress: number;
  rewardPercent: number;
}): AppliedJuiceProgress {
  const current = clampJuiceProgressRemainder(args.currentProgress);
  const reward =
    Number.isFinite(args.rewardPercent) && args.rewardPercent > 0
      ? args.rewardPercent
      : 0;
  const totalPercent = current + reward;
  const wholeJuices =
    Number.isFinite(totalPercent) && totalPercent >= V3_FACTORY_PROGRESS_UNIT
      ? Math.floor(totalPercent / V3_FACTORY_PROGRESS_UNIT)
      : 0;
  const nextProgress = totalPercent - wholeJuices * V3_FACTORY_PROGRESS_UNIT;
  return {
    wholeJuices,
    nextProgress: nextProgress < 1e-9 ? 0 : nextProgress,
    totalPercent,
  };
}

export function computeSessionJuiceAward(input: {
  apples: number;
  T: number;
  skill: number;
  stage: number;
  currentProgress?: number;
}): AppliedJuiceProgress & JuiceProgressBreakdown {
  const breakdown = computeJuiceProgress(input);
  const applied = applyJuiceProgress({
    currentProgress: input.currentProgress ?? 0,
    rewardPercent: breakdown.awardedPercent,
  });
  return { ...breakdown, ...applied };
}

export type StoreWarehouseJuiceResult = StoreWarehouseApplesResult & {
  juice: number;
};

/**
 * Put whole juices into the shared warehouse. Overflow is destroyed —
 * leftover juice_progress is not a warehouse buffer.
 */
export function storeWarehouseJuice(input: {
  capacity: number;
  apples: number;
  juice: number;
  addJuice: number;
}): StoreWarehouseJuiceResult {
  const apples = parseWarehouseInt(input.apples);
  const juice = parseWarehouseInt(input.juice);
  const add = Math.max(0, parseWarehouseInt(input.addJuice));
  const free = freeWarehouseCapacity({
    capacity: input.capacity,
    apples,
    juice,
  });
  const stored = Math.min(add, free);
  const nextJuice = juice + stored;
  return {
    apples,
    juice: nextJuice,
    stored,
    discarded: add - stored,
    used: usedWarehouseCapacity(apples, nextJuice),
  };
}

export type FactoryAppleMoveResult =
  | {
      ok: true;
      loadedApples: number;
      warehouseApples: number;
      warehouseJuice: number;
      moved: number;
    }
  | {
      ok: false;
      code:
        | "invalid_count"
        | "not_multiple_of_three"
        | "stage_load_limit"
        | "insufficient_apples"
        | "warehouse_full"
        | "nothing_loaded"
        | "activity_in_progress";
      message: string;
    };

export function planFactoryAppleLoad(input: {
  count?: unknown;
  loadedApples: unknown;
  lifetimeJuice: unknown;
  warehouseApples: unknown;
  warehouseJuice: unknown;
  warehouseCapacity: unknown;
  sessionLocked?: boolean;
}): FactoryAppleMoveResult {
  if (input.sessionLocked === true) {
    return {
      ok: false,
      code: "activity_in_progress",
      message: "Cannot load apples during a factory water session",
    };
  }
  const count = parseFactoryInt(input.count ?? V3_FACTORY_LOAD_BATCH, Number.NaN);
  if (!Number.isFinite(count) || count < 1) {
    return {
      ok: false,
      code: "invalid_count",
      message: "Must load a positive apple count",
    };
  }
  if (count % V3_FACTORY_APPLES_PER_CYCLE !== 0) {
    return {
      ok: false,
      code: "not_multiple_of_three",
      message: "Loaded apples must be a multiple of 3",
    };
  }
  const loaded = parseFactoryInt(input.loadedApples);
  const stage = resolveFactoryStageFromLifetime(input.lifetimeJuice);
  const maxLoad = factoryMaxLoad(stage);
  if (loaded + count > maxLoad) {
    return {
      ok: false,
      code: "stage_load_limit",
      message: "Factory load exceeds stage limit",
    };
  }
  const warehouseApples = parseWarehouseInt(input.warehouseApples);
  if (warehouseApples < count) {
    return {
      ok: false,
      code: "insufficient_apples",
      message: "Not enough warehouse apples",
    };
  }
  return {
    ok: true,
    loadedApples: loaded + count,
    warehouseApples: warehouseApples - count,
    warehouseJuice: parseWarehouseInt(input.warehouseJuice),
    moved: count,
  };
}

export function planFactoryAppleUnload(input: {
  count?: unknown;
  loadedApples: unknown;
  warehouseApples: unknown;
  warehouseJuice: unknown;
  warehouseCapacity: unknown;
  sessionLocked?: boolean;
}): FactoryAppleMoveResult {
  if (input.sessionLocked === true) {
    return {
      ok: false,
      code: "activity_in_progress",
      message: "Cannot unload apples during a factory water session",
    };
  }
  const loaded = parseFactoryInt(input.loadedApples);
  if (loaded < V3_FACTORY_LOAD_BATCH) {
    return {
      ok: false,
      code: "nothing_loaded",
      message: "No loaded apples to return",
    };
  }
  const count = parseFactoryInt(input.count ?? V3_FACTORY_LOAD_BATCH, Number.NaN);
  if (!Number.isFinite(count) || count < 1) {
    return {
      ok: false,
      code: "invalid_count",
      message: "Must unload a positive apple count",
    };
  }
  if (count % V3_FACTORY_APPLES_PER_CYCLE !== 0) {
    return {
      ok: false,
      code: "not_multiple_of_three",
      message: "Unloaded apples must be a multiple of 3",
    };
  }
  if (count > loaded) {
    return {
      ok: false,
      code: "nothing_loaded",
      message: "Not enough loaded apples to return",
    };
  }
  const warehouseApples = parseWarehouseInt(input.warehouseApples);
  const warehouseJuice = parseWarehouseInt(input.warehouseJuice);
  const capacity = parseWarehouseCapacity(input.warehouseCapacity);
  const preview = storeWarehouseApples({
    capacity,
    apples: warehouseApples,
    juice: warehouseJuice,
    addApples: count,
  });
  if (preview.stored < count) {
    return {
      ok: false,
      code: "warehouse_full",
      message: "Warehouse has no room for returned apples",
    };
  }
  return {
    ok: true,
    loadedApples: loaded - count,
    warehouseApples: preview.apples,
    warehouseJuice,
    moved: count,
  };
}

/**
 * Apples spent in one factory water game:
 * largest multiple of 3 that fits both warehouse stock and the stage cap.
 */
export function resolveFactoryProductionApples(input: {
  warehouseApples: unknown;
  lifetimeJuice?: unknown;
  stage?: unknown;
}): number {
  const apples = parseFactoryInt(input.warehouseApples);
  const stage =
    input.stage != null
      ? clampFactoryStage(input.stage)
      : resolveFactoryStageFromLifetime(input.lifetimeJuice);
  const capped = Math.min(apples, factoryMaxLoad(stage));
  return factoryCycleCount(capped) * V3_FACTORY_APPLES_PER_CYCLE;
}

export function canStartFactoryWater(input: {
  tutorialActive: boolean;
  warehouseApples: unknown;
  lifetimeJuice?: unknown;
}): boolean {
  if (input.tutorialActive) return true;
  return resolveFactoryProductionApples(input) >= V3_FACTORY_LOAD_BATCH;
}

export function isFactoryWaterSessionLocked(input: {
  activityKind: unknown;
  activityStatus: unknown;
}): boolean {
  const kind = String(input.activityKind ?? "");
  const status = String(input.activityStatus ?? "");
  return kind === "water" && (status === "active" || status === "completed");
}

export function buildFactoryPublicState(input: {
  loadedApples?: unknown;
  juiceProgress?: unknown;
  lifetimeJuice?: unknown;
}): FactoryPublicState {
  const lifetimeJuice = parseFactoryInt(input.lifetimeJuice);
  const stage = resolveFactoryStageFromLifetime(lifetimeJuice);
  return {
    loadedApples: parseFactoryInt(input.loadedApples),
    maxLoad: factoryMaxLoad(stage),
    juiceProgress: clampJuiceProgressRemainder(input.juiceProgress),
    lifetimeJuice,
    stage,
    stageName: factoryStageName(stage),
  };
}

export function emptyFactoryPublicState(): FactoryPublicState {
  return buildFactoryPublicState({
    loadedApples: 0,
    juiceProgress: 0,
    lifetimeJuice: 0,
  });
}

export function factoryPublicFromRow(
  row: Record<string, unknown> | null | undefined,
): FactoryPublicState {
  if (row == null) return emptyFactoryPublicState();
  return buildFactoryPublicState({
    loadedApples: row.factory_loaded_apples,
    juiceProgress: row.factory_juice_progress,
    lifetimeJuice: row.factory_lifetime_juice,
  });
}
