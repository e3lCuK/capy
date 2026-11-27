/**
 * Presentation layout for the achievements map.
 * Spokes from the hub are visual only. Unlock rules stay on prevId.
 */

import {
  ACHIEVEMENTS,
  achievementNeedsWarehouseSlot,
  findAchievement,
  type AchievementCounts,
  type AchievementDef,
} from "@/lib/achievements";

export const ACHIEVEMENT_MAP_CANVAS = 1040;
export const ACHIEVEMENT_MAP_CENTER = 520;
export const ACHIEVEMENT_NODE_SIZE = 56;
export const ACHIEVEMENT_HUB_SIZE = 100;

const FIRST_RADIUS = 156;
const STEP = 100;

/** Screen degrees: 0 is right, clockwise. */
const BRANCH_ANGLE: Record<AchievementDef["family"], number> = {
  tree: -90,
  warehouse: -45,
  factory: 0,
  sun: 45,
  gear: 90,
  water: 135,
  days: 180,
  tutorial: 225,
};

const ROMAN = ["", "I", "II", "III", "IV", "V"];

export type AchievementMapNode = {
  id: string;
  x: number;
  y: number;
  family: AchievementDef["family"];
};

export type AchievementMapEdge = {
  from: string;
  to: string;
  kind: "branch" | "dependency";
};

export type AchievementMapStatus =
  | "done"
  | "claimable"
  | "warehouse_full"
  | "locked"
  | "progress";

export type AchievementRewardView =
  | { kind: "none" }
  | { kind: "gear" | "juice"; amount: number; text: string };

function ruWord(n: number, one: string, few: string, many: string): string {
  const value = Math.abs(Math.trunc(n));
  const mod10 = value % 10;
  const mod100 = value % 100;
  if (mod10 === 1 && mod100 !== 11) return one;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return few;
  return many;
}

function formatCount(n: number): string {
  return n.toLocaleString("ru-RU");
}

function orderedFamily(family: AchievementDef["family"]): AchievementDef[] {
  const list = ACHIEVEMENTS.filter((item) => item.family === family);
  const ids = new Set(list.map((item) => item.id));
  const nextOf = new Map<string, AchievementDef>();
  for (const item of list) {
    if (item.prevId != null && ids.has(item.prevId)) nextOf.set(item.prevId, item);
  }
  const ordered: AchievementDef[] = [];
  const seen = new Set<string>();
  const roots = list.filter((item) => item.prevId == null || !ids.has(item.prevId));
  for (const root of roots) {
    let current: AchievementDef | undefined = root;
    while (current && !seen.has(current.id)) {
      seen.add(current.id);
      ordered.push(current);
      current = nextOf.get(current.id);
    }
  }
  for (const item of list) {
    if (!seen.has(item.id)) ordered.push(item);
  }
  return ordered;
}

export function achievementMapNodes(): AchievementMapNode[] {
  const nodes: AchievementMapNode[] = [];
  const families = Object.keys(BRANCH_ANGLE) as AchievementDef["family"][];
  for (const family of families) {
    const angle = (BRANCH_ANGLE[family] * Math.PI) / 180;
    orderedFamily(family).forEach((item, index) => {
      const radius = FIRST_RADIUS + index * STEP;
      nodes.push({
        id: item.id,
        family,
        x: ACHIEVEMENT_MAP_CENTER + Math.cos(angle) * radius,
        y: ACHIEVEMENT_MAP_CENTER + Math.sin(angle) * radius,
      });
    });
  }
  return nodes;
}

export function achievementMapEdges(): AchievementMapEdge[] {
  return ACHIEVEMENTS.map((item) =>
    item.prevId
      ? { from: item.prevId, to: item.id, kind: "dependency" as const }
      : { from: "hub", to: item.id, kind: "branch" as const },
  );
}

export function achievementDisplayName(item: AchievementDef): string {
  switch (item.family) {
    case "tutorial":
      return "Обучение";
    case "days":
      return `${item.threshold} ${ruWord(item.threshold, "день", "дня", "дней")} в игре`;
    case "water":
      return `${formatCount(item.threshold)} ${ruWord(item.threshold, "капля", "капли", "капель")}`;
    case "sun":
      return `${formatCount(item.threshold)} ${ruWord(item.threshold, "солнышко", "солнышка", "солнышек")}`;
    case "gear":
      return `${formatCount(item.threshold)} ${ruWord(item.threshold, "шестерёнка", "шестерёнки", "шестерёнок")}`;
    case "tree":
      return `Яблоня ${ROMAN[item.threshold] ?? item.threshold}`;
    case "warehouse":
      return `Склад ${ROMAN[item.threshold] ?? item.threshold}`;
    case "factory":
      return `Завод ${ROMAN[item.threshold] ?? item.threshold}`;
    default:
      return item.label;
  }
}

export function achievementConditionText(item: AchievementDef): string {
  switch (item.family) {
    case "tutorial":
      return "Пройти обучение";
    case "days":
      return `Зайти в игру ${item.threshold} ${ruWord(item.threshold, "день", "дня", "дней")}`;
    case "water":
      return `Поймать ${formatCount(item.threshold)} ${ruWord(item.threshold, "капля", "капли", "капель")}`;
    case "sun":
      return `Поймать ${formatCount(item.threshold)} ${ruWord(item.threshold, "солнышко", "солнышка", "солнышек")}`;
    case "gear":
      return `Соединить ${formatCount(item.threshold)} ${ruWord(item.threshold, "шестерёнка", "шестерёнки", "шестерёнок")}`;
    case "tree":
      return `Довести яблоню до стадии ${ROMAN[item.threshold] ?? item.threshold}`;
    case "warehouse":
      return `Довести склад до стадии ${ROMAN[item.threshold] ?? item.threshold}`;
    case "factory":
      return `Довести завод до стадии ${ROMAN[item.threshold] ?? item.threshold}`;
    default:
      return item.label;
  }
}

export function achievementNodeBadge(item: AchievementDef): string {
  if (item.family === "tree" || item.family === "warehouse" || item.family === "factory") {
    return ROMAN[item.threshold] ?? String(item.threshold);
  }
  if (item.threshold >= 1000) {
    return `${formatCount(item.threshold / 1000)}к`;
  }
  return formatCount(item.threshold);
}

export function achievementRewardView(item: AchievementDef): AchievementRewardView {
  if (item.rewardKind === "gear") {
    return {
      kind: "gear",
      amount: item.reward,
      text: `${item.reward} ${ruWord(item.reward, "шестерёнка", "шестерёнки", "шестерёнок")}`,
    };
  }
  if (item.rewardKind === "juice") {
    return {
      kind: "juice",
      amount: item.reward,
      text: `${item.reward} ${ruWord(item.reward, "сок", "сока", "соков")}`,
    };
  }
  return { kind: "none" };
}

export function achievementProgressParts(
  item: AchievementDef,
  counts: Partial<AchievementCounts> | null,
): { value: number; threshold: number; ratio: number } {
  const threshold = item.threshold;
  const value = counts ? Number(counts[item.countKey]) || 0 : 0;
  const ratio = threshold > 0 ? Math.min(1, Math.max(0, value / threshold)) : 0;
  return { value, threshold, ratio };
}

export function achievementMapStatus(
  item: AchievementDef,
  counts: Partial<AchievementCounts> | null,
  claimed: string[],
  warehouseFull: boolean,
): AchievementMapStatus {
  if (claimed.includes(item.id)) return "done";
  if (item.prevId != null && !claimed.includes(item.prevId)) return "locked";
  const { ratio } = achievementProgressParts(item, counts);
  if (ratio < 1) return "progress";
  if (achievementNeedsWarehouseSlot(item.rewardKind) && warehouseFull) return "warehouse_full";
  return "claimable";
}

export function preferredAchievementId(
  counts: Partial<AchievementCounts> | null,
  claimed: string[],
  warehouseFull: boolean,
): string {
  const ranked = ACHIEVEMENTS.map((item) =>
    achievementMapStatus(item, counts, claimed, warehouseFull),
  );
  const claimable = ranked.indexOf("claimable");
  if (claimable >= 0) return ACHIEVEMENTS[claimable].id;
  const blocked = ranked.indexOf("warehouse_full");
  if (blocked >= 0) return ACHIEVEMENTS[blocked].id;
  const progress = ranked.indexOf("progress");
  if (progress >= 0) return ACHIEVEMENTS[progress].id;
  return ACHIEVEMENTS[0].id;
}

export function achievementPredecessorName(item: AchievementDef): string | null {
  if (item.prevId == null) return null;
  const previous = findAchievement(item.prevId);
  return previous ? achievementDisplayName(previous) : null;
}
