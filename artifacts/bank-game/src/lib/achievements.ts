/**
 * Farm achievements catalog (v0.4).
 * Server claim in api-server economy-v3-achievements is SoT.
 */

export type AchievementRewardKind = "none" | "gear" | "juice";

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
  label: string;
  icon: string;
  family: "tutorial" | "days" | "water" | "sun" | "gear" | "tree" | "warehouse" | "factory";
  tier: 1 | 2 | 3;
  threshold: number;
  reward: 1;
  rewardKind: AchievementRewardKind;
  countKey: AchievementCountKey;
  prevId: string | null;
};

export type AchievementCounts = Record<AchievementCountKey, number>;

export const ACHIEVEMENT_TIER_LABELS: Record<1 | 2 | 3, string> = {
  1: "Простые",
  2: "Средние",
  3: "Сложные",
};

/** Resource text for a reward kind. Empty when the achievement grants no resource. */
export function achievementRewardLabel(kind: AchievementRewardKind): string {
  if (kind === "gear") return "1 шестерёнка";
  if (kind === "juice") return "1 сок";
  return "";
}

function row(
  partial: Omit<AchievementDef, "reward">,
): AchievementDef {
  return { ...partial, reward: 1 };
}

export const ACHIEVEMENTS: AchievementDef[] = [
  row({
    id: "tutorial_1",
    label: "Пройти обучение",
    icon: "🌳",
    family: "tutorial",
    tier: 1,
    threshold: 1,
    rewardKind: "none",
    countKey: "tutorial_done",
    prevId: null,
  }),
  row({
    id: "days_3",
    label: "Зашёл в игру 3 дня",
    icon: "🎯",
    family: "days",
    tier: 1,
    threshold: 3,
    rewardKind: "none",
    countKey: "total_login_days",
    prevId: null,
  }),
  row({
    id: "days_10",
    label: "Зашёл в игру 10 дней",
    icon: "🎯",
    family: "days",
    tier: 2,
    threshold: 10,
    rewardKind: "gear",
    countKey: "total_login_days",
    prevId: "days_3",
  }),
  row({
    id: "days_100",
    label: "Зашёл в игру 100 дней",
    icon: "🎯",
    family: "days",
    tier: 3,
    threshold: 100,
    rewardKind: "juice",
    countKey: "total_login_days",
    prevId: "days_10",
  }),
  row({
    id: "water_100",
    label: "Поймал 100 капель",
    icon: "💧",
    family: "water",
    tier: 1,
    threshold: 100,
    rewardKind: "none",
    countKey: "total_water_drops",
    prevId: null,
  }),
  row({
    id: "water_1000",
    label: "Поймал 1 000 капель",
    icon: "💧",
    family: "water",
    tier: 2,
    threshold: 1000,
    rewardKind: "gear",
    countKey: "total_water_drops",
    prevId: "water_100",
  }),
  row({
    id: "water_10000",
    label: "Поймал 10 000 капель",
    icon: "💧",
    family: "water",
    tier: 3,
    threshold: 10000,
    rewardKind: "juice",
    countKey: "total_water_drops",
    prevId: "water_1000",
  }),
  row({
    id: "sun_100",
    label: "Поймал 100 солнышек",
    icon: "☀️",
    family: "sun",
    tier: 1,
    threshold: 100,
    rewardKind: "none",
    countKey: "total_sun_catches",
    prevId: null,
  }),
  row({
    id: "sun_1000",
    label: "Поймал 1 000 солнышек",
    icon: "☀️",
    family: "sun",
    tier: 2,
    threshold: 1000,
    rewardKind: "gear",
    countKey: "total_sun_catches",
    prevId: "sun_100",
  }),
  row({
    id: "sun_10000",
    label: "Поймал 10 000 солнышек",
    icon: "☀️",
    family: "sun",
    tier: 3,
    threshold: 10000,
    rewardKind: "juice",
    countKey: "total_sun_catches",
    prevId: "sun_1000",
  }),
  row({
    id: "gear_100",
    label: "Соединил 100 шестерёнок",
    icon: "⚙️",
    family: "gear",
    tier: 1,
    threshold: 100,
    rewardKind: "none",
    countKey: "total_leaf_picks",
    prevId: null,
  }),
  row({
    id: "gear_1000",
    label: "Соединил 1 000 шестерёнок",
    icon: "⚙️",
    family: "gear",
    tier: 2,
    threshold: 1000,
    rewardKind: "gear",
    countKey: "total_leaf_picks",
    prevId: "gear_100",
  }),
  row({
    id: "gear_10000",
    label: "Соединил 10 000 шестерёнок",
    icon: "⚙️",
    family: "gear",
    tier: 3,
    threshold: 10000,
    rewardKind: "juice",
    countKey: "total_leaf_picks",
    prevId: "gear_1000",
  }),
  row({
    id: "tree_2",
    label: "Яблоня — стадия II",
    icon: "🌳",
    family: "tree",
    tier: 1,
    threshold: 2,
    rewardKind: "none",
    countKey: "tree_stage",
    prevId: null,
  }),
  row({
    id: "tree_3",
    label: "Яблоня — стадия III",
    icon: "🌳",
    family: "tree",
    tier: 2,
    threshold: 3,
    rewardKind: "gear",
    countKey: "tree_stage",
    prevId: "tree_2",
  }),
  row({
    id: "tree_4",
    label: "Яблоня — стадия IV",
    icon: "🌳",
    family: "tree",
    tier: 2,
    threshold: 4,
    rewardKind: "gear",
    countKey: "tree_stage",
    prevId: "tree_3",
  }),
  row({
    id: "tree_5",
    label: "Яблоня — стадия V",
    icon: "🌳",
    family: "tree",
    tier: 3,
    threshold: 5,
    rewardKind: "juice",
    countKey: "tree_stage",
    prevId: "tree_4",
  }),
  row({
    id: "warehouse_2",
    label: "Склад — стадия II",
    icon: "📦",
    family: "warehouse",
    tier: 1,
    threshold: 2,
    rewardKind: "none",
    countKey: "warehouse_stage",
    prevId: null,
  }),
  row({
    id: "warehouse_3",
    label: "Склад — стадия III",
    icon: "📦",
    family: "warehouse",
    tier: 2,
    threshold: 3,
    rewardKind: "gear",
    countKey: "warehouse_stage",
    prevId: "warehouse_2",
  }),
  row({
    id: "warehouse_4",
    label: "Склад — стадия IV",
    icon: "📦",
    family: "warehouse",
    tier: 2,
    threshold: 4,
    rewardKind: "gear",
    countKey: "warehouse_stage",
    prevId: "warehouse_3",
  }),
  row({
    id: "warehouse_5",
    label: "Склад — стадия V",
    icon: "📦",
    family: "warehouse",
    tier: 3,
    threshold: 5,
    rewardKind: "juice",
    countKey: "warehouse_stage",
    prevId: "warehouse_4",
  }),
  row({
    id: "factory_2",
    label: "Завод — стадия II",
    icon: "🏭",
    family: "factory",
    tier: 1,
    threshold: 2,
    rewardKind: "none",
    countKey: "factory_stage",
    prevId: null,
  }),
  row({
    id: "factory_3",
    label: "Завод — стадия III",
    icon: "🏭",
    family: "factory",
    tier: 2,
    threshold: 3,
    rewardKind: "gear",
    countKey: "factory_stage",
    prevId: "factory_2",
  }),
  row({
    id: "factory_4",
    label: "Завод — стадия IV",
    icon: "🏭",
    family: "factory",
    tier: 2,
    threshold: 4,
    rewardKind: "gear",
    countKey: "factory_stage",
    prevId: "factory_3",
  }),
  row({
    id: "factory_5",
    label: "Завод — стадия V",
    icon: "🏭",
    family: "factory",
    tier: 3,
    threshold: 5,
    rewardKind: "juice",
    countKey: "factory_stage",
    prevId: "factory_4",
  }),
];

export const ACHIEVEMENT_IDS = new Set(ACHIEVEMENTS.map((a) => a.id));

export function findAchievement(id: string): AchievementDef | undefined {
  return ACHIEVEMENTS.find((a) => a.id === id);
}

export function achievementNeedsWarehouseSlot(
  kind: AchievementRewardKind,
): boolean {
  return kind === "juice";
}

export function isAchievementClaimable(
  a: AchievementDef,
  counts: Partial<AchievementCounts>,
  claimed: string[],
): boolean {
  if (claimed.includes(a.id)) return false;
  if (a.prevId != null && !claimed.includes(a.prevId)) return false;
  return (Number(counts[a.countKey]) || 0) >= a.threshold;
}
