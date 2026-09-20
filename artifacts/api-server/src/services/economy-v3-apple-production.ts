/**
 * Economy v3 apple production + persisted tree stage.
 *
 *   P% = min(100 × Stage, (T / 25) × (Skill / 0.9) × Stage × 100)
 *
 * - T ∈ [5, 25], Skill ∈ [0, 1], Stage ∈ {1, 2, 3, 4, 5}
 * - Skill 0 → 0 progress (no pity apple)
 * - 25s + Skill ≥ 90% → exactly Stage whole apples (cap at stage max)
 * - Every 100% → 1 apple; leftover 0–99 carries as apple_progress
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
  /** Raw uncapped percent before stage-max cap. */
  rawPercent: number;
  /** Awarded percent this session, capped at 100 × Stage. */
  awardedPercent: number;
  stageMaxPercent: number;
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

/**
 * Session Apple Progress percent. Skill 0 → 0. Capped at 100 × Stage so
 * 25s + Skill ≥ 90% is exactly the stage maximum.
 */
export function computeAppleProgress(
  input: ComputeAppleProgressInput,
): AppleProgressBreakdown {
  const T = clampApplePresetSeconds(input.T);
  const skill = coerceV3CareSkill(input.skill);
  const stage = clampTreeStage(input.stage);
  const stageMaxPercent = V3_APPLE_PROGRESS_UNIT * stage;
  if (skill <= 0) {
    return {
      T,
      skill: 0,
      stage,
      rawPercent: 0,
      awardedPercent: 0,
      stageMaxPercent,
    };
  }
  const rawPercent =
    (T / V3_APPLE_T_REF) * (skill / V3_APPLE_SKILL_REF) * stage * V3_APPLE_PROGRESS_UNIT;
  const awardedPercent = Math.min(stageMaxPercent, rawPercent);
  return { T, skill, stage, rawPercent, awardedPercent, stageMaxPercent };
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
