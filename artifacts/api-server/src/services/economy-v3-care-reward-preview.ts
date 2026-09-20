/**
 * Economy v3 Care reward preview — XP, money, mm and apples from sun only.
 * Water / fertilizer pay on finish-activity, not here.
 */

import { computeEconomyV2CycleXp } from "./economy-v2-care-xp";
import type {
  V3CareCycleActivityResult,
  V3CareCycleState,
  V3CareCycleStatus,
} from "./economy-v3-roots";
import {
  computeV3ActivityIncomeFromOrigin,
  v3CareSkillToV2Score,
} from "./economy-v3-activity-rewards";
import type { EnergySpendSnapshot } from "./economy-v3-energy-origin";
import { computeSessionAppleAward } from "./economy-v3-apple-production";
import { computeEconomyV3TreeGrowth } from "./economy-v3-tree-growth";

export type EconomyV3CareRewardEconomyContext = {
  capital: number;
  /** Epoch ms of last income settle; null → no back-accrual (v2 first-run). */
  incomeAnchorAt: number | null;
  nowMs: number;
  /** Persisted freshness before Care (0.50–1.00). */
  freshness: number;
  /**
   * @deprecated Ordinary wall-clock split is no longer used for v3 Care money.
   * Kept for call-site compatibility.
   */
  ordinaryIncomeElapsedMs?: number | null;
  /**
   * Lifetime successful Care claims before this cycle (LongCare N).
   * Defaults to 0 when omitted.
   */
  longCareCycles?: number;
  /** Origin of sun energy spent this cycle; when set, money uses formation K. */
  sunEnergySnapshot?: EnergySpendSnapshot | null;
  /**
   * Stage frozen at sun session start (1–5). Mid-cycle stage changes
   * must not affect this preview.
   */
  treeStage?: number;
  /** Leftover Apple Progress 0–99 before this cycle's award. */
  appleProgress?: number;
};

export type EconomyV3CareRewardPreviewIncome = {
  base: number;
  bonus: number;
  total: number;
};

export type EconomyV3CareRewardPreview = {
  available: boolean;
  xp: number;
  /** Whole apples this claim will add to total_apples (leftover included). */
  apples: number;
  /** Leftover Apple Progress 0–99 after this claim. */
  appleProgressAfter: number;
  /** Session stage used for the apple formula. */
  treeStage: number;
  /** Integer mm from Growth_mm = T×Skill×Care×LongCare (floor). */
  treeGrowth: number;
  income: EconomyV3CareRewardPreviewIncome;
};

const UNAVAILABLE: EconomyV3CareRewardPreview = {
  available: false,
  xp: 0,
  apples: 0,
  appleProgressAfter: 0,
  treeStage: 1,
  treeGrowth: 0,
  income: { base: 0, bonus: 0, total: 0 },
};

/** v3 skill ∈ [0, 1] → v2 skillScore ∈ [0, 100] (rounded like normalizeSkillScore). */
export { v3CareSkillToV2Score } from "./economy-v3-activity-rewards";

function activityDataValid(a: V3CareCycleActivityResult): boolean {
  return (
    a.completed === true &&
    a.presetSeconds != null &&
    Number.isInteger(a.presetSeconds) &&
    a.presetSeconds >= 0 &&
    a.skill != null &&
    Number.isFinite(a.skill) &&
    a.skill >= 0 &&
    a.skill <= 1
  );
}

function statusAllowsPreview(status: V3CareCycleStatus | null): boolean {
  return status === "ready" || status === "finished";
}

function roundKopecks(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

/**
 * Pure Care reward preview from a completed cycle journal + economy context.
 * XP / money / mm / apples = sun only (water/fertilizer pay on finish-activity).
 */
export function buildEconomyV3CareRewardPreview(
  careCycle: Pick<
    V3CareCycleState,
    "status" | "allCompleted" | "activities"
  >,
  economyContext: EconomyV3CareRewardEconomyContext,
): EconomyV3CareRewardPreview {
  const { sun } = careCycle.activities;

  if (
    !statusAllowsPreview(careCycle.status) ||
    !activityDataValid(sun)
  ) {
    return { ...UNAVAILABLE, income: { ...UNAVAILABLE.income } };
  }

  const sunScore = v3CareSkillToV2Score(sun.skill!);
  const rawXp = computeEconomyV2CycleXp(
    {
      waterSeconds: 0,
      sunSeconds: sun.presetSeconds!,
      fertilizerSeconds: 0,
    },
    { water: 0, sun: sunScore, fertilizer: 0 },
    { water: false, sun: true, fertilizer: false },
  );
  const xp = rawXp > 0 ? rawXp : 1;

  const sunIncome = computeV3ActivityIncomeFromOrigin({
    snapshot: economyContext.sunEnergySnapshot,
    skill01: sun.skill!,
    freshness: economyContext.freshness,
  });
  const base = roundKopecks(sunIncome.base);
  const bonus = roundKopecks(sunIncome.bonus);
  const total = roundKopecks(sunIncome.total);

  const growth = computeEconomyV3TreeGrowth({
    water: { presetSeconds: 5, skill: 0 },
    sun: {
      presetSeconds: sun.presetSeconds!,
      skill: sun.skill!,
    },
    fertilizer: { presetSeconds: 5, skill: 0 },
    longCareCycles: economyContext.longCareCycles ?? 0,
  });

  const appleAward = computeSessionAppleAward({
    T: sun.presetSeconds!,
    skill: sun.skill!,
    stage: economyContext.treeStage ?? 1,
    currentProgress: economyContext.appleProgress ?? 0,
  });

  return {
    available: true,
    xp,
    apples: appleAward.wholeApples,
    appleProgressAfter: appleAward.nextProgress,
    treeStage: appleAward.stage,
    treeGrowth: growth.awardedMm,
    income: { base, bonus, total },
  };
}
