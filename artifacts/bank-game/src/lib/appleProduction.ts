/**
 * Client mirror of api-server economy-v3-apple-production.
 * Display / recovery only — server claim is SoT for total_apples.
 */

import {
  loadPersistedAppleProgress,
  persistAppleProgress,
} from "@/lib/appleProgressStorage";
import { coerceV3CareSkill } from "@/lib/v3TreeGrowth";

export const V3_TREE_STAGE_MIN = 1;
export const V3_TREE_STAGE_MAX = 5;
export const V3_APPLE_T_MIN = 5;
export const V3_APPLE_T_MAX = 25;
export const V3_APPLE_SKILL_REF = 0.9;
export const V3_APPLE_T_REF = 25;
export const V3_APPLE_PROGRESS_UNIT = 100;
/** Same scale as warehouse gear production. */
export const V3_APPLE_STAGE_MULTIPLIER = [1, 1.25, 1.5, 1.75, 2] as const;

export type V3TreeStage = 1 | 2 | 3 | 4 | 5;

/** TreeSVG still uses 0–4 indices. Stage I → visual 0, Stage V → visual 4. */
export function treeStageToVisualIndex(stage: number): 0 | 1 | 2 | 3 | 4 {
  const s = clampTreeStage(stage);
  return (s - 1) as 0 | 1 | 2 | 3 | 4;
}

export function clampTreeStage(raw: unknown): V3TreeStage {
  const n =
    typeof raw === "number" ? raw : Number.parseInt(String(raw ?? ""), 10);
  if (!Number.isFinite(n)) return V3_TREE_STAGE_MIN;
  const t = Math.trunc(n);
  if (t < V3_TREE_STAGE_MIN) return V3_TREE_STAGE_MIN;
  if (t > V3_TREE_STAGE_MAX) return V3_TREE_STAGE_MAX;
  return t as V3TreeStage;
}

export function advanceTreeStage(current: unknown): V3TreeStage {
  const stage = clampTreeStage(current);
  if (stage >= V3_TREE_STAGE_MAX) return V3_TREE_STAGE_MAX;
  return (stage + 1) as V3TreeStage;
}

export function resolveTreeStageFromGrowthMm(mm: unknown): V3TreeStage {
  const n = typeof mm === "number" ? mm : Number(mm);
  const growth = Number.isFinite(n) && n > 0 ? n : 0;
  if (growth < 50) return 1;
  if (growth < 200) return 2;
  if (growth < 500) return 3;
  if (growth < 850) return 4;
  return 5;
}

/** @deprecated alias — use {@link resolveTreeStageFromGrowthMm}. */
export const resolveTreeStageFromLegacyMm = resolveTreeStageFromGrowthMm;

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

function appleFormulaSeconds(raw: number): number {
  if (!Number.isFinite(raw) || raw <= 0) return 0;
  return Math.min(V3_APPLE_T_MAX, Math.floor(raw));
}

function appleStageMultiplier(stage: V3TreeStage): number {
  return V3_APPLE_STAGE_MULTIPLIER[stage - 1];
}

export function clampAppleProgressRemainder(raw: unknown): number {
  const n = typeof raw === "number" ? raw : Number(raw);
  if (!Number.isFinite(n) || n <= 0) return 0;
  if (n >= V3_APPLE_PROGRESS_UNIT) return n % V3_APPLE_PROGRESS_UNIT;
  return n;
}

export function computeAppleProgress(input: {
  T: number;
  skill: number;
  stage: number;
}): { awardedPercent: number; stage: V3TreeStage; multiplier: number } {
  const T = appleFormulaSeconds(input.T);
  const skill = coerceV3CareSkill(input.skill);
  const stage = clampTreeStage(input.stage);
  const multiplier = appleStageMultiplier(stage);
  if (skill <= 0 || T <= 0) return { awardedPercent: 0, stage, multiplier };
  const awardedPercent =
    V3_APPLE_PROGRESS_UNIT *
    (T / V3_APPLE_T_REF) *
    (skill / V3_APPLE_SKILL_REF) *
    multiplier;
  return { awardedPercent, stage, multiplier };
}

export function applyAppleProgress(args: {
  currentProgress: number;
  rewardPercent: number;
}): { wholeApples: number; nextProgress: number } {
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
  };
}

export function computeSessionAppleAward(input: {
  T: number;
  skill: number;
  stage: number;
  currentProgress?: number;
}): { wholeApples: number; nextProgress: number; awardedPercent: number } {
  const breakdown = computeAppleProgress(input);
  const applied = applyAppleProgress({
    currentProgress: input.currentProgress ?? 0,
    rewardPercent: breakdown.awardedPercent,
  });
  return { ...breakdown, ...applied };
}

export function displayAppleProgressPercent(remainder: unknown): number {
  const n = clampAppleProgressRemainder(remainder);
  if (n <= 0) return 0;
  return Math.min(99, Math.floor(n + 1e-9));
}

/**
 * Leftover after a sun claim. Prefer the server field; if it is missing
 * or 0 while the formula awarded leftover, use the client mirror so the
 * cloud bar still moves when an older API omits appleProgress.
 */
export function resolveClaimAppleProgress(input: {
  claimedProgress?: unknown;
  T: number;
  skill: number;
  stage: number;
  currentProgress?: number;
}): number {
  const computed = computeSessionAppleAward({
    T: input.T,
    skill: input.skill,
    stage: input.stage,
    currentProgress: input.currentProgress,
  }).nextProgress;
  if (input.claimedProgress != null && input.claimedProgress !== "") {
    const n = Number(input.claimedProgress);
    if (Number.isFinite(n) && (n > 0 || computed <= 0)) {
      return clampAppleProgressRemainder(n);
    }
  }
  return clampAppleProgressRemainder(computed);
}

/** Poll must not wipe a just-claimed leftover with a stale 0 from GET. */
export function reconcilePolledAppleProgress(input: {
  serverProgress?: unknown;
  localProgress?: unknown;
  holdProgress?: unknown;
  holdUntilMs?: number;
  nowMs?: number;
}): number {
  const local = clampAppleProgressRemainder(input.localProgress);
  const hold = clampAppleProgressRemainder(input.holdProgress);
  const now = input.nowMs ?? Date.now();
  const holdLive =
    hold > 0 &&
    input.holdUntilMs != null &&
    Number.isFinite(input.holdUntilMs) &&
    now < input.holdUntilMs;
  const serverMissing =
    input.serverProgress == null || input.serverProgress === "";
  if (!serverMissing) {
    const server = Number(input.serverProgress);
    if (Number.isFinite(server) && server > 0) {
      persistAppleProgress(server);
      return clampAppleProgressRemainder(server);
    }
    if (holdLive) return hold;
    if (Number.isFinite(server)) {
      persistAppleProgress(server);
      return clampAppleProgressRemainder(server);
    }
  }
  if (holdLive) return hold;
  if (serverMissing) {
    const stored = loadPersistedAppleProgress();
    if (stored > 0) return stored;
  }
  return local;
}
