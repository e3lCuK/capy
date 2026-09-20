/**
 * Per-activity Care rewards. The shovel waits for sun; water / fertilizer
 * pay on finish-activity. Each number is from that activity alone.
 *
 *   sun         → XP + ₽ + mm + apples
 *   water       → XP + ₽
 *   fertilizer  → XP + ₽ + Gear Progress
 *
 * XP  = round(100 × T / 25 × Skill)     (computeEconomyV2ActivityXp)
 * ₽   = computeIncomeForOneGame(T, skill, capital, freshness)
 * mm  = T_sun × Skill_sun × C(T_sun) × LongCare
 * apples = min(100×Stage, T/25 × Skill/0.9 × Stage × 100) leftovers carry
 */

import { computeIncomeForOneGame } from "./economy-v2-care-income";
import { computeEconomyV2ActivityXp } from "./economy-v2-care-xp";
import type { EnergySpendSnapshot } from "./economy-v3-energy-origin";
import { isBackedEnergySourceK } from "./economy-v3-energy-origin";
import { computeSessionAppleAward } from "./economy-v3-apple-production";
import { computeEconomyV3TreeGrowth } from "./economy-v3-tree-growth";
import { computeSessionGearAward } from "./economy-v3-warehouse";

export type V3ActivityRewardKind = "water" | "sun" | "fertilizer";

export const V3_ACTIVITY_REWARD_MATRIX = {
  sun: { xp: true, money: true, treeGrowth: true, apples: true, gears: false },
  water: { xp: true, money: true, treeGrowth: false, apples: false, gears: false },
  fertilizer: { xp: true, money: true, treeGrowth: false, apples: false, gears: true },
} as const;

export function v3CareSkillToV2Score(skill: number): number {
  if (!Number.isFinite(skill)) return 0;
  return Math.min(100, Math.max(0, Math.round(skill * 100)));
}

export function computeV3ActivityXp(
  presetSeconds: number,
  skill01: number,
): number {
  return computeEconomyV2ActivityXp(
    presetSeconds,
    v3CareSkillToV2Score(skill01),
  );
}

export function computeV3ActivityIncome(input: {
  capital: number;
  presetSeconds: number;
  skill01: number;
  freshness: number;
}): { base: number; bonus: number; total: number } {
  return computeIncomeForOneGame({
    capital: input.capital,
    presetSeconds: input.presetSeconds,
    skill: input.skill01,
    freshness: input.freshness,
  });
}

function roundKopecks(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

/**
 * Money for a Care activity from the start-time origin snapshot.
 * XP / skill still use the full preset; only backed portions at their
 * formation K are paid. Missing snapshot → 0 (unknown origin is free).
 */
export function computeV3ActivityIncomeFromOrigin(input: {
  snapshot: EnergySpendSnapshot | null | undefined;
  skill01: number;
  freshness: number;
}): {
  base: number;
  bonus: number;
  total: number;
  freeSeconds: number;
  backedSeconds: number;
} {
  const snapshot = input.snapshot;
  if (snapshot == null || snapshot.totalSeconds <= 0) {
    return {
      base: 0,
      bonus: 0,
      total: 0,
      freeSeconds: snapshot?.freeSeconds ?? 0,
      backedSeconds: 0,
    };
  }
  let base = 0;
  let bonus = 0;
  for (const portion of snapshot.portions) {
    if (!isBackedEnergySourceK(portion.sourceK) || portion.seconds <= 0) {
      continue;
    }
    const part = computeIncomeForOneGame({
      capital: portion.sourceK,
      presetSeconds: portion.seconds,
      skill: input.skill01,
      freshness: input.freshness,
    });
    base += part.base;
    bonus += part.bonus;
  }
  base = roundKopecks(base);
  bonus = roundKopecks(bonus);
  return {
    base,
    bonus,
    total: roundKopecks(base + bonus),
    freeSeconds: snapshot.freeSeconds,
    backedSeconds: snapshot.backedSeconds,
  };
}

export function computeV3ActivityTreeGrowthMm(input: {
  sunPresetSeconds: number;
  sunSkill01: number;
  longCareCycles: number;
}): number {
  return computeEconomyV3TreeGrowth({
    water: { presetSeconds: 5, skill: 0 },
    sun: {
      presetSeconds: input.sunPresetSeconds,
      skill: input.sunSkill01,
    },
    fertilizer: { presetSeconds: 5, skill: 0 },
    longCareCycles: input.longCareCycles,
  }).awardedMm;
}

export function computeV3ActivityApples(
  kind: V3ActivityRewardKind,
  input: {
    skill01: number;
    presetSeconds: number;
    stage: number;
    currentProgress?: number;
  },
): number {
  if (!V3_ACTIVITY_REWARD_MATRIX[kind].apples) return 0;
  return computeSessionAppleAward({
    T: input.presetSeconds,
    skill: input.skill01,
    stage: input.stage,
    currentProgress: input.currentProgress ?? 0,
  }).wholeApples;
}

export function computeV3ActivityGears(
  kind: V3ActivityRewardKind,
  input: {
    skill01: number;
    presetSeconds: number;
    stage: number;
    currentProgress?: number;
  },
): { wholeGears: number; nextProgress: number; awardedPercent: number } {
  if (!V3_ACTIVITY_REWARD_MATRIX[kind].gears) {
    return { wholeGears: 0, nextProgress: 0, awardedPercent: 0 };
  }
  return computeSessionGearAward({
    T: input.presetSeconds,
    skill: input.skill01,
    stage: input.stage,
    currentProgress: input.currentProgress ?? 0,
  });
}
