/**
 * Factory juice production v0.4.
 *
 *   juice% = (consumedCharge / 3) × B(S) × (25 / 23) × M(L) × 100 × shortBonus
 *   shortBonus = 1 + 0.25 × (1 − T / 25)
 *
 * Charge lives in factory_loaded_apples (one NUMERIC stock, three visual cells).
 * Apples leave the warehouse when the factory is filled, and leave the charge
 * when water starts. Finish reads the start snapshot and does not spend again.
 * B(S) is a Skill band, not raw Skill. Skill does not change apple consumption.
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
/** juice% multiplies by 25/23 before the short-game bonus. */
export const V3_FACTORY_JUICE_TIME_FACTOR = 25 / 23;
export const V3_FACTORY_CELL_COUNT = 3;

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
  /** Total apple charge, including a fractional remainder. */
  loadedApples: number;
  maxLoad: number;
  /** Apples one square cell can hold. Equals the stage (I → 1 … V → 5). */
  cellCapacity: number;
  /** Three cells filled from the single charge, left to right. */
  cells: [number, number, number];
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

/** Apple charge. Keeps a fractional remainder; never truncates to an integer. */
export function parseFactoryCharge(raw: unknown): number {
  const n = typeof raw === "number" ? raw : Number(raw);
  if (!Number.isFinite(n) || n <= 0) return 0;
  return Math.round(n * 10000) / 10000;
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

/** One cell holds `stage` apples. Three cells hold factoryMaxLoad. */
export function factoryCellCapacity(stage: V3FactoryStage): number {
  return stage;
}

export function factoryCellFills(
  chargeRaw: unknown,
  stageRaw: unknown,
): [number, number, number] {
  const stage = clampFactoryStage(stageRaw);
  const cap = factoryCellCapacity(stage);
  let rest = parseFactoryCharge(chargeRaw);
  const cells: [number, number, number] = [0, 0, 0];
  for (let i = 0; i < V3_FACTORY_CELL_COUNT; i += 1) {
    const filled = Math.min(cap, Math.max(0, rest));
    cells[i] = Math.round(filled * 10000) / 10000;
    rest = Math.max(0, rest - cap);
  }
  return cells;
}

/** Apples consumed per second when the factory runs at full capacity. */
export function factoryConsumptionPerSecond(stageRaw: unknown): number {
  return factoryMaxLoad(clampFactoryStage(stageRaw)) / V3_FACTORY_T_REF;
}

/**
 * Whole seconds the current charge can feed.
 * floor(charge × 25 / capacity), so a full factory covers exactly 25 seconds.
 */
export function factoryCoveredSeconds(
  chargeRaw: unknown,
  stageRaw: unknown,
): number {
  const capacity = factoryMaxLoad(clampFactoryStage(stageRaw));
  const charge = parseFactoryCharge(chargeRaw);
  if (!(charge > 0) || !(capacity > 0)) return 0;
  return Math.floor((charge * V3_FACTORY_T_REF) / capacity + 1e-9);
}

export function factoryChargeForSeconds(
  seconds: number,
  stageRaw: unknown,
): number {
  const t = Math.floor(seconds);
  if (!Number.isFinite(t) || t <= 0) return 0;
  return (t * factoryMaxLoad(clampFactoryStage(stageRaw))) / V3_FACTORY_T_REF;
}

export function factoryShortGameBonus(T: number): number {
  const seconds = clampFactoryPresetSeconds(T);
  return 1 + 0.25 * (1 - seconds / V3_FACTORY_T_REF);
}

export type FactoryWaterStartPlan =
  | {
      ok: true;
      T: number;
      consumed: number;
      nextCharge: number;
      stage: V3FactoryStage;
    }
  | {
      ok: false;
      code: "factory_charge_short";
      message: string;
    };

/**
 * Actual water duration is the shortest of the request, the water reserve,
 * and the seconds the apple charge can feed. Below 5 seconds nothing is spent.
 */
export function planFactoryWaterStart(input: {
  charge: unknown;
  stage: unknown;
  reserveSeconds: number;
  requestedSeconds: number;
}): FactoryWaterStartPlan {
  const stage = clampFactoryStage(input.stage);
  const charge = parseFactoryCharge(input.charge);
  const covered = factoryCoveredSeconds(charge, stage);
  const reserve = Math.max(0, Math.floor(Number(input.reserveSeconds) || 0));
  const requested = Math.max(
    0,
    Math.floor(Number(input.requestedSeconds) || 0),
  );
  if (covered < V3_FACTORY_T_MIN) {
    return {
      ok: false,
      code: "factory_charge_short",
      message: "Factory charge covers fewer than 5 seconds",
    };
  }
  const T = Math.min(requested, reserve, covered);
  if (T < V3_FACTORY_T_MIN) {
    return {
      ok: false,
      code: "factory_charge_short",
      message: "Factory charge covers fewer than 5 seconds",
    };
  }
  const consumed = factoryChargeForSeconds(T, stage);
  const nextCharge = parseFactoryCharge(Math.max(0, charge - consumed));
  return { ok: true, T, consumed, nextCharge, stage };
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
  /** Apple charge spent at the start of this water activity. */
  consumedCharge: number;
  T: number;
  skill: number;
  stage: number;
};

export type JuiceProgressBreakdown = {
  consumedCharge: number;
  T: number;
  skill: number;
  skillPercent: number;
  /** B(S) as 25 / 50 / 75 / 100. */
  bandProgress: number;
  stage: V3FactoryStage;
  multiplier: number;
  shortGameBonus: number;
  /** Juice progress percent this session (100 = 1 whole juice). */
  awardedPercent: number;
};

/**
 * juice% = (consumedCharge / 3) × B(S) × (25 / 23) × M × 100 × shortBonus
 * B(S) is the skill band as a fraction (0.25 … 1). Skill does not change charge.
 */
export function computeJuiceProgress(
  input: ComputeJuiceProgressInput,
): JuiceProgressBreakdown {
  const consumedCharge = parseFactoryCharge(input.consumedCharge);
  const T = clampFactoryPresetSeconds(input.T);
  const skill = Number.isFinite(input.skill) ? Math.max(0, input.skill) : 0;
  const skillPercent = Math.min(100, Math.max(0, Math.round(skill * 100)));
  const bandProgress = juiceSkillBandProgress(skill);
  const stage = clampFactoryStage(input.stage);
  const multiplier = factoryStageMultiplier(stage);
  const shortGameBonus = factoryShortGameBonus(T);
  const awardedPercent =
    consumedCharge > 0
      ? (consumedCharge / V3_FACTORY_APPLES_PER_CYCLE) *
        (bandProgress / 100) *
        V3_FACTORY_JUICE_TIME_FACTOR *
        multiplier *
        100 *
        shortGameBonus
      : 0;
  return {
    consumedCharge,
    T,
    skill,
    skillPercent,
    bandProgress,
    stage,
    multiplier,
    shortGameBonus,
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
  consumedCharge: number;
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
  gearCount?: number;
}): StoreWarehouseJuiceResult {
  const apples = parseWarehouseInt(input.apples);
  const juice = parseWarehouseInt(input.juice);
  const gears = parseWarehouseInt(input.gearCount);
  const add = Math.max(0, parseWarehouseInt(input.addJuice));
  const free = freeWarehouseCapacity({
    capacity: input.capacity,
    apples,
    juice,
    gearCount: gears,
  });
  const stored = Math.min(add, free);
  const nextJuice = juice + stored;
  return {
    apples,
    juice: nextJuice,
    stored,
    discarded: add - stored,
    used: usedWarehouseCapacity(apples, nextJuice, gears),
  };
}

/**
 * Tutorial drop-catch always pays 1 ruble and 1 whole juice.
 * Used when the activity already finished before that reward existed.
 * Returns null when the ruble is still unclaimed, juice is already stored,
 * or the warehouse has no free slot.
 */
export function missedTutorialFactoryJuiceReward(input: {
  waterCompleted: boolean;
  pendingBase: unknown;
  pendingBonus: unknown;
  pendingObject?: unknown;
  apples: unknown;
  juice: unknown;
  gearCount: unknown;
  capacity: unknown;
  lifetimeJuice: unknown;
}): {
  apples: number;
  juice: number;
  pendingBase: number;
  lifetimeJuice: number;
} | null {
  if (!input.waterCompleted) return null;
  if (parseWarehouseInt(input.juice) > 0) return null;
  const pendingBase = Number(input.pendingBase) || 0;
  const pendingBonus = Number(input.pendingBonus) || 0;
  const factoryRubleWaiting =
    input.pendingObject === "juice" && pendingBase > 0 && pendingBonus === 0;
  if ((pendingBase !== 0 || pendingBonus !== 0) && !factoryRubleWaiting) {
    return null;
  }
  const applesNow = parseWarehouseInt(input.apples);
  const usedApples = Math.min(3, applesNow);
  const nextApples = applesNow - usedApples;
  const stored = storeWarehouseJuice({
    capacity: parseWarehouseCapacity(input.capacity),
    apples: nextApples,
    juice: 0,
    gearCount: parseWarehouseInt(input.gearCount),
    addJuice: 1,
  });
  if (stored.stored <= 0) return null;
  return {
    apples: nextApples,
    juice: stored.juice,
    pendingBase: factoryRubleWaiting ? pendingBase : 1,
    lifetimeJuice: parseFactoryInt(input.lifetimeJuice) + stored.stored,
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
        | "stage_load_limit"
        | "insufficient_apples"
        | "factory_full"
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
  const loaded = parseFactoryCharge(input.loadedApples);
  const stage = resolveFactoryStageFromLifetime(input.lifetimeJuice);
  const maxLoad = factoryMaxLoad(stage);
  const room = Math.max(0, Math.floor(maxLoad - loaded + 1e-9));
  if (count > room) {
    return {
      ok: false,
      code: room < 1 ? "factory_full" : "stage_load_limit",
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
    loadedApples: parseFactoryCharge(loaded + count),
    warehouseApples: warehouseApples - count,
    warehouseJuice: parseWarehouseInt(input.warehouseJuice),
    moved: count,
  };
}

/** Fill every free whole-apple slot from the warehouse. The server picks the count. */
export function planFactoryFill(input: {
  loadedApples: unknown;
  lifetimeJuice: unknown;
  warehouseApples: unknown;
  warehouseJuice: unknown;
  sessionLocked?: boolean;
}): FactoryAppleMoveResult {
  if (input.sessionLocked === true) {
    return {
      ok: false,
      code: "activity_in_progress",
      message: "Cannot load apples during a factory water session",
    };
  }
  const loaded = parseFactoryCharge(input.loadedApples);
  const stage = resolveFactoryStageFromLifetime(input.lifetimeJuice);
  const room = Math.max(
    0,
    Math.floor(factoryMaxLoad(stage) - loaded + 1e-9),
  );
  const warehouseApples = parseWarehouseInt(input.warehouseApples);
  const add = Math.min(warehouseApples, room);
  if (add < 1) {
    return {
      ok: false,
      code: warehouseApples < 1 ? "insufficient_apples" : "factory_full",
      message:
        warehouseApples < 1
          ? "Not enough warehouse apples"
          : "Factory has no free whole-apple slot",
    };
  }
  return planFactoryAppleLoad({
    ...input,
    count: add,
    warehouseCapacity: 0,
    sessionLocked: false,
  });
}

export function planFactoryAppleUnload(input: {
  count?: unknown;
  loadedApples: unknown;
  warehouseApples: unknown;
  warehouseJuice: unknown;
  warehouseCapacity: unknown;
  warehouseGearCount?: unknown;
  sessionLocked?: boolean;
}): FactoryAppleMoveResult {
  if (input.sessionLocked === true) {
    return {
      ok: false,
      code: "activity_in_progress",
      message: "Cannot unload apples during a factory water session",
    };
  }
  const loaded = parseFactoryCharge(input.loadedApples);
  const wholeLoaded = Math.floor(loaded + 1e-9);
  if (wholeLoaded < 1) {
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
  if (count > wholeLoaded) {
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
    gearCount: parseWarehouseInt(input.warehouseGearCount),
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
    loadedApples: parseFactoryCharge(loaded - count),
    warehouseApples: preview.apples,
    warehouseJuice,
    moved: count,
  };
}

export function canStartFactoryWater(input: {
  tutorialActive: boolean;
  loadedApples?: unknown;
  lifetimeJuice?: unknown;
  stage?: unknown;
}): boolean {
  const stage =
    input.stage != null
      ? clampFactoryStage(input.stage)
      : resolveFactoryStageFromLifetime(input.lifetimeJuice);
  return factoryCoveredSeconds(input.loadedApples, stage) >= V3_FACTORY_T_MIN;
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
  const loadedApples = parseFactoryCharge(input.loadedApples);
  return {
    loadedApples,
    maxLoad: factoryMaxLoad(stage),
    cellCapacity: factoryCellCapacity(stage),
    cells: factoryCellFills(loadedApples, stage),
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
