/**
 * Economy v3 apple production + persisted tree stage.
 *
 *   P% = 100 × (min(T, 25) / 25) × (Skill / 0.9) × M(stage)
 *
 * M(stage) matches the warehouse: I ×1, II ×1.25, III ×1.5, IV ×1.75, V ×2.
 * There is no per-activity cap. Skill 0 → 0. Every 100% → 1 apple;
 * the leftover 0–99 carries as apple_progress.
 *
 * tree_growth_mm is the live SoT for development. tree_stage is the cached
 * I–V band from mm thresholds (written on each sun claim).
 */

import { coerceV3CareSkill } from "./economy-v3-tree-growth";

export const V3_TREE_STAGE_MIN = 1;
export const V3_TREE_STAGE_MAX = 5;
export const V3_APPLE_T_MIN = 5;
export const V3_APPLE_T_MAX = 25;
export const V3_APPLE_SKILL_REF = 0.9;
export const V3_APPLE_T_REF = 25;
export const V3_APPLE_PROGRESS_UNIT = 100;
/** Same scale as warehouse gear production. */
export const V3_APPLE_STAGE_MULTIPLIER = [1, 1.25, 1.5, 1.75, 2] as const;

/** Old mm → visual 0–4 thresholds, shifted to persisted Stage 1–5. */
export const V3_LEGACY_MM_STAGE_THRESHOLDS = [50, 200, 500, 850] as const;

export type V3TreeStage = 1 | 2 | 3 | 4 | 5;

export type ComputeAppleProgressInput = {
  T: number;
  skill: number;
  stage: number;
};

export type AppleProgressBreakdown = {
  T: number;
  skill: number;
  stage: V3TreeStage;
  multiplier: number;
  /** Awarded percent this session. Not capped at 100 × stage. */
  awardedPercent: number;
};

export type AppliedAppleProgress = {
  wholeApples: number;
  nextProgress: number;
  totalPercent: number;
};

export function clampTreeStage(raw: unknown): V3TreeStage {
  const n =
    typeof raw === "number" ? raw : Number.parseInt(String(raw ?? ""), 10);
  if (!Number.isFinite(n)) return V3_TREE_STAGE_MIN;
  const t = Math.trunc(n);
  if (t < V3_TREE_STAGE_MIN) return V3_TREE_STAGE_MIN;
  if (t > V3_TREE_STAGE_MAX) return V3_TREE_STAGE_MAX;
  return t as V3TreeStage;
}

/**
 * Explicit stage-up hook. Rules of when to call this are out of scope.
 * Caps at Stage V.
 */
export function advanceTreeStage(current: unknown): V3TreeStage {
  const stage = clampTreeStage(current);
  if (stage >= V3_TREE_STAGE_MAX) return V3_TREE_STAGE_MAX;
  return (stage + 1) as V3TreeStage;
}

/**
 * Live stage from accumulated mm.
 * 0–49 → I, 50–199 → II, 200–499 → III, 500–849 → IV, ≥850 → V.
 */
export function resolveTreeStageFromGrowthMm(mm: unknown): V3TreeStage {
  const n = typeof mm === "number" ? mm : Number(mm);
  const growth = Number.isFinite(n) && n > 0 ? n : 0;
  if (growth < V3_LEGACY_MM_STAGE_THRESHOLDS[0]) return 1;
  if (growth < V3_LEGACY_MM_STAGE_THRESHOLDS[1]) return 2;
  if (growth < V3_LEGACY_MM_STAGE_THRESHOLDS[2]) return 3;
  if (growth < V3_LEGACY_MM_STAGE_THRESHOLDS[3]) return 4;
  return 5;
}

/** @deprecated alias — use {@link resolveTreeStageFromGrowthMm}. */
export const resolveTreeStageFromLegacyMm = resolveTreeStageFromGrowthMm;

/**
 * Stage follows mm when mm is present. Otherwise the cached tree_stage.
 */
export function resolvePersistedTreeStage(input: {
  treeStage?: unknown;
  treeGrowthMm?: unknown;
}): V3TreeStage {
  if (input.treeGrowthMm != null && input.treeGrowthMm !== "") {
    const n =
      typeof input.treeGrowthMm === "number"
        ? input.treeGrowthMm
        : Number(input.treeGrowthMm);
    if (Number.isFinite(n)) return resolveTreeStageFromGrowthMm(n);
  }
  return clampTreeStage(input.treeStage);
}

export function appleStageMultiplier(stage: V3TreeStage): number {
  return V3_APPLE_STAGE_MULTIPLIER[stage - 1];
}

export function clampApplePresetSeconds(raw: number): number {
  if (!Number.isFinite(raw)) return V3_APPLE_T_MIN;
  const n = Math.trunc(raw);
  if (n < V3_APPLE_T_MIN) return V3_APPLE_T_MIN;
  if (n > V3_APPLE_T_MAX) return V3_APPLE_T_MAX;
  return n;
}

export function clampAppleProgressRemainder(raw: unknown): number {
  const n = typeof raw === "number" ? raw : Number(raw);
  if (!Number.isFinite(n) || n <= 0) return 0;
  if (n >= V3_APPLE_PROGRESS_UNIT) {
    return n % V3_APPLE_PROGRESS_UNIT;
  }
  return n;
}

/** Duration used by the apple formula: min(T, 25), never below 0. */
export function appleFormulaSeconds(raw: number): number {
  if (!Number.isFinite(raw) || raw <= 0) return 0;
  return Math.min(V3_APPLE_T_MAX, Math.floor(raw));
}

/**
 * Session Apple Progress percent.
 * Skill 0 → 0. No stage cap: 100% is one apple, 200% is two.
 */
export function computeAppleProgress(
  input: ComputeAppleProgressInput,
): AppleProgressBreakdown {
  const T = appleFormulaSeconds(input.T);
  const skill = coerceV3CareSkill(input.skill);
  const stage = clampTreeStage(input.stage);
  const multiplier = appleStageMultiplier(stage);
  if (skill <= 0 || T <= 0) {
    return {
      T,
      skill: 0,
      stage,
      multiplier,
      awardedPercent: 0,
    };
  }
  const awardedPercent =
    V3_APPLE_PROGRESS_UNIT *
    (T / V3_APPLE_T_REF) *
    (skill / V3_APPLE_SKILL_REF) *
    multiplier;
  return { T, skill, stage, multiplier, awardedPercent };
}

export function applyAppleProgress(args: {
  currentProgress: number;
  rewardPercent: number;
}): AppliedAppleProgress {
  const current = clampAppleProgressRemainder(args.currentProgress);
  const reward =
    Number.isFinite(args.rewardPercent) && args.rewardPercent > 0
      ? args.rewardPercent
      : 0;
  const totalPercent = current + reward;
  const wholeApples =
    Number.isFinite(totalPercent) && totalPercent >= V3_APPLE_PROGRESS_UNIT
      ? Math.floor(totalPercent / V3_APPLE_PROGRESS_UNIT)
      : 0;
  const nextProgress = totalPercent - wholeApples * V3_APPLE_PROGRESS_UNIT;
  return {
    wholeApples,
    nextProgress: nextProgress < 1e-9 ? 0 : nextProgress,
    totalPercent,
  };
}

/** Whole apples this session would add onto the given leftover (preview / claim). */
export function computeSessionAppleAward(input: {
  T: number;
  skill: number;
  stage: number;
  currentProgress?: number;
}): AppliedAppleProgress & AppleProgressBreakdown {
  const breakdown = computeAppleProgress(input);
  const applied = applyAppleProgress({
    currentProgress: input.currentProgress ?? 0,
    rewardPercent: breakdown.awardedPercent,
  });
  return { ...breakdown, ...applied };
}

/** Integer 0–99 for UI. Never shows a full apple as leftover. */
export function displayAppleProgressPercent(remainder: unknown): number {
  const n = clampAppleProgressRemainder(remainder);
  if (n <= 0) return 0;
  return Math.min(99, Math.floor(n + 1e-9));
}
