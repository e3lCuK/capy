/**
 * Farm achievements catalog + claim helpers.
 * Keep IDs / thresholds in sync with bank-game/src/lib/achievements.ts.
 */

import { resolveFactoryStageFromLifetime } from "./economy-v3-juice-production";
import {
  freeWarehouseCapacity,
  parseWarehouseCapacity,
  parseWarehouseInt,
  resolveWarehouseStageFromCapacity,
  usedWarehouseCapacity,
} from "./economy-v3-warehouse";

export type AchievementRewardKind = "apple" | "gear" | "juice";

export type AchievementCountKey =
  | "tutorial_done"
  | "total_login_days"
  | "total_water_drops"
  | "total_sun_catches"
  | "total_leaf_picks"
  | "tree_stage"
  | "warehouse_stage"
  | "factory_stage";

export type AchievementDef = {
  id: string;
  family: "tutorial" | "days" | "water" | "sun" | "gear" | "tree" | "warehouse" | "factory";
  tier: 1 | 2 | 3;
  threshold: number;
  rewardKind: AchievementRewardKind;
  countKey: AchievementCountKey;
  prevId: string | null;
};

function row(def: AchievementDef): AchievementDef {
  return def;
}

export const ACHIEVEMENTS: AchievementDef[] = [
  row({
    id: "tutorial_1",
    family: "tutorial",
    tier: 1,
    threshold: 1,
    rewardKind: "apple",
    countKey: "tutorial_done",
    prevId: null,
  }),
  row({
    id: "days_3",
    family: "days",
    tier: 1,
    threshold: 3,
    rewardKind: "apple",
    countKey: "total_login_days",
    prevId: null,
  }),
  row({
    id: "days_10",
    family: "days",
    tier: 2,
    threshold: 10,
    rewardKind: "gear",
    countKey: "total_login_days",
    prevId: "days_3",
  }),
  row({
    id: "days_100",
    family: "days",
    tier: 3,
    threshold: 100,
    rewardKind: "juice",
    countKey: "total_login_days",
    prevId: "days_10",
  }),
  row({
    id: "water_100",
    family: "water",
    tier: 1,
    threshold: 100,
    rewardKind: "apple",
    countKey: "total_water_drops",
    prevId: null,
  }),
  row({
    id: "water_1000",
    family: "water",
    tier: 2,
    threshold: 1000,
    rewardKind: "gear",
    countKey: "total_water_drops",
    prevId: "water_100",
  }),
  row({
    id: "water_10000",
    family: "water",
    tier: 3,
    threshold: 10000,
    rewardKind: "juice",
    countKey: "total_water_drops",
    prevId: "water_1000",
  }),
  row({
    id: "sun_100",
    family: "sun",
    tier: 1,
    threshold: 100,
    rewardKind: "apple",
    countKey: "total_sun_catches",
    prevId: null,
  }),
  row({
    id: "sun_1000",
    family: "sun",
    tier: 2,
    threshold: 1000,
    rewardKind: "gear",
    countKey: "total_sun_catches",
    prevId: "sun_100",
  }),
  row({
    id: "sun_10000",
    family: "sun",
    tier: 3,
    threshold: 10000,
    rewardKind: "juice",
    countKey: "total_sun_catches",
    prevId: "sun_1000",
  }),
  row({
    id: "gear_100",
    family: "gear",
    tier: 1,
    threshold: 100,
    rewardKind: "apple",
    countKey: "total_leaf_picks",
    prevId: null,
  }),
  row({
    id: "gear_1000",
    family: "gear",
    tier: 2,
    threshold: 1000,
    rewardKind: "gear",
    countKey: "total_leaf_picks",
    prevId: "gear_100",
  }),
  row({
    id: "gear_10000",
    family: "gear",
    tier: 3,
    threshold: 10000,
    rewardKind: "juice",
    countKey: "total_leaf_picks",
    prevId: "gear_1000",
  }),
  row({
    id: "tree_2",
    family: "tree",
    tier: 1,
    threshold: 2,
    rewardKind: "apple",
    countKey: "tree_stage",
    prevId: null,
  }),
  row({
    id: "tree_3",
    family: "tree",
    tier: 2,
    threshold: 3,
    rewardKind: "gear",
    countKey: "tree_stage",
    prevId: "tree_2",
  }),
  row({
    id: "tree_4",
    family: "tree",
    tier: 2,
    threshold: 4,
    rewardKind: "gear",
    countKey: "tree_stage",
    prevId: "tree_3",
  }),
  row({
    id: "tree_5",
    family: "tree",
    tier: 3,
    threshold: 5,
    rewardKind: "juice",
    countKey: "tree_stage",
    prevId: "tree_4",
  }),
  row({
    id: "warehouse_2",
    family: "warehouse",
    tier: 1,
    threshold: 2,
    rewardKind: "apple",
    countKey: "warehouse_stage",
    prevId: null,
  }),
  row({
    id: "warehouse_3",
    family: "warehouse",
    tier: 2,
    threshold: 3,
    rewardKind: "gear",
    countKey: "warehouse_stage",
    prevId: "warehouse_2",
  }),
  row({
    id: "warehouse_4",
    family: "warehouse",
    tier: 2,
    threshold: 4,
    rewardKind: "gear",
    countKey: "warehouse_stage",
    prevId: "warehouse_3",
  }),
  row({
    id: "warehouse_5",
    family: "warehouse",
    tier: 3,
    threshold: 5,
    rewardKind: "juice",
    countKey: "warehouse_stage",
    prevId: "warehouse_4",
  }),
  row({
    id: "factory_2",
    family: "factory",
    tier: 1,
    threshold: 2,
    rewardKind: "apple",
    countKey: "factory_stage",
    prevId: null,
  }),
  row({
    id: "factory_3",
    family: "factory",
    tier: 2,
    threshold: 3,
    rewardKind: "gear",
    countKey: "factory_stage",
    prevId: "factory_2",
  }),
  row({
    id: "factory_4",
    family: "factory",
    tier: 2,
    threshold: 4,
    rewardKind: "gear",
    countKey: "factory_stage",
    prevId: "factory_3",
  }),
  row({
    id: "factory_5",
    family: "factory",
    tier: 3,
    threshold: 5,
    rewardKind: "juice",
    countKey: "factory_stage",
    prevId: "factory_4",
  }),
];

export const ACHIEVEMENT_BY_ID = new Map(ACHIEVEMENTS.map((a) => [a.id, a]));
export const ACHIEVEMENT_IDS = new Set(ACHIEVEMENTS.map((a) => a.id));

export function parseClaimedAchievements(raw: unknown): string[] {
  const list: unknown[] = Array.isArray(raw)
    ? raw
    : raw
      ? JSON.parse(String(raw))
      : [];
  return list.filter((id): id is string => typeof id === "string");
}

/** Drop leftover ids (shop, days_1, leaf_* fertilizer labels). */
export function retainCurrentAchievements(claimed: string[]): {
  claimed: string[];
  changed: boolean;
} {
  const next = claimed.filter((id) => ACHIEVEMENT_IDS.has(id));
  return { claimed: next, changed: next.length !== claimed.length };
}

export function tutorialDoneCount(raw: unknown): number {
  if (raw === true || raw === 1 || raw === "1" || raw === "t" || raw === "true") {
    return 1;
  }
  return 0;
}

/** Visual tree stage I–V from accumulated mm (same bands as client getTreeStage). */
export function treeVisualStageFromMm(mmRaw: unknown): number {
  const mm = Math.max(0, Math.trunc(Number(mmRaw) || 0));
  if (mm < 50) return 1;
  if (mm < 200) return 2;
  if (mm < 500) return 3;
  if (mm < 850) return 4;
  return 5;
}

export type AchievementCounts = Record<AchievementCountKey, number>;

export function achievementCountsFromRow(row: {
  tutorial_done?: unknown;
  total_login_days?: unknown;
  total_water_drops?: unknown;
  total_sun_catches?: unknown;
  total_leaf_picks?: unknown;
  tree_growth_mm?: unknown;
  warehouse_capacity?: unknown;
  factory_lifetime_juice?: unknown;
}): AchievementCounts {
  return {
    tutorial_done: tutorialDoneCount(row.tutorial_done),
    total_login_days: parseWarehouseInt(row.total_login_days),
    total_water_drops: parseWarehouseInt(row.total_water_drops),
    total_sun_catches: parseWarehouseInt(row.total_sun_catches),
    total_leaf_picks: parseWarehouseInt(row.total_leaf_picks),
    tree_stage: treeVisualStageFromMm(row.tree_growth_mm),
    warehouse_stage: resolveWarehouseStageFromCapacity(row.warehouse_capacity),
    factory_stage: resolveFactoryStageFromLifetime(row.factory_lifetime_juice),
  };
}

export function achievementNeedsWarehouseSlot(
  kind: AchievementRewardKind,
): boolean {
  return kind === "apple" || kind === "juice";
}

export function isAchievementReached(
  def: AchievementDef,
  counts: AchievementCounts,
  claimed: string[],
): boolean {
  if (claimed.includes(def.id)) return false;
  if (def.prevId != null && !claimed.includes(def.prevId)) return false;
  return (counts[def.countKey] ?? 0) >= def.threshold;
}

export type AchievementClaimBlock =
  | "unknown"
  | "already"
  | "locked"
  | "not_reached"
  | "warehouse_full";

export function achievementClaimBlock(
  def: AchievementDef | undefined,
  counts: AchievementCounts,
  claimed: string[],
  warehouse: { capacity: number; apples: number; juice: number },
): AchievementClaimBlock | null {
  if (!def) return "unknown";
  if (claimed.includes(def.id)) return "already";
  if (def.prevId != null && !claimed.includes(def.prevId)) return "locked";
  if ((counts[def.countKey] ?? 0) < def.threshold) return "not_reached";
  if (
    achievementNeedsWarehouseSlot(def.rewardKind) &&
    freeWarehouseCapacity(warehouse) < 1
  ) {
    return "warehouse_full";
  }
  return null;
}

export function applyAchievementReward(
  kind: AchievementRewardKind,
  warehouse: { apples: number; juice: number; gearCount: number },
): { apples: number; juice: number; gearCount: number } {
  if (kind === "apple") {
    return { ...warehouse, apples: warehouse.apples + 1 };
  }
  if (kind === "gear") {
    return { ...warehouse, gearCount: warehouse.gearCount + 1 };
  }
  return { ...warehouse, juice: warehouse.juice + 1 };
}

export function warehouseSnapshotFromRow(row: {
  total_apples?: unknown;
  warehouse_juice?: unknown;
  warehouse_gear_count?: unknown;
  warehouse_capacity?: unknown;
}): {
  apples: number;
  juice: number;
  gearCount: number;
  capacity: number;
  used: number;
} {
  const apples = parseWarehouseInt(row.total_apples);
  const juice = parseWarehouseInt(row.warehouse_juice);
  const gearCount = parseWarehouseInt(row.warehouse_gear_count);
  const capacity = parseWarehouseCapacity(row.warehouse_capacity);
  return {
    apples,
    juice,
    gearCount,
    capacity,
    used: usedWarehouseCapacity(apples, juice),
  };
}
