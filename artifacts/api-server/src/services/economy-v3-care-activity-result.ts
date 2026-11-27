/**
 * Persisted reward snapshot for one completed Care activity.
 * Copied from values the finish transaction already awarded. It is not a
 * second income, XP, or resource calculation.
 */

export type V3CareActivityKind = "water" | "sun" | "fertilizer";

export type V3CareActivityResourceCounts = {
  apples: number;
  juice: number;
  gears: number;
};

export type V3CareActivityResult = {
  version: 1;
  activity: V3CareActivityKind;
  presetSeconds: number;
  skill: number;
  xp: number;
  income: { base: number; bonus: number; total: number };
  produced: V3CareActivityResourceCounts;
  stored: V3CareActivityResourceCounts;
  discarded: V3CareActivityResourceCounts;
  progress: { apple: number; gear: number; juice: number };
  treeGrowthAwarded: number;
  treeGrowthRemainder: number;
  playerXp: number;
  playerLevel: number;
};

export function buildV3CareActivityResult(input: {
  activity: V3CareActivityKind;
  presetSeconds: number;
  skill: number;
  xp: number;
  income: { base: number; bonus: number; total: number };
  applesAwarded: number;
  applesDiscarded: number;
  juiceAwarded: number;
  juiceDiscarded: number;
  gearsAwarded: number;
  appleProgress: number;
  gearProgressAwarded: number;
  juiceProgressAwarded: number;
  treeGrowthAwarded: number;
  treeGrowthRemainder: number;
  playerXp: number;
  playerLevel: number;
}): V3CareActivityResult {
  const applesStored = whole(input.applesAwarded);
  const applesLost = whole(input.applesDiscarded);
  const juiceStored = whole(input.juiceAwarded);
  const juiceLost = whole(input.juiceDiscarded);
  const gearsStored = whole(input.gearsAwarded);
  return {
    version: 1,
    activity: input.activity,
    presetSeconds: whole(input.presetSeconds),
    skill: input.skill,
    xp: whole(input.xp),
    income: {
      base: nonNeg(input.income.base),
      bonus: nonNeg(input.income.bonus),
      total: nonNeg(input.income.total),
    },
    produced: {
      apples: applesStored + applesLost,
      juice: juiceStored + juiceLost,
      gears: gearsStored,
    },
    stored: {
      apples: applesStored,
      juice: juiceStored,
      gears: gearsStored,
    },
    discarded: {
      apples: applesLost,
      juice: juiceLost,
      gears: 0,
    },
    progress: {
      apple: nonNeg(input.appleProgress),
      gear: nonNeg(input.gearProgressAwarded),
      juice: nonNeg(input.juiceProgressAwarded),
    },
    treeGrowthAwarded: whole(input.treeGrowthAwarded),
    treeGrowthRemainder: nonNeg(input.treeGrowthRemainder),
    playerXp: whole(input.playerXp),
    playerLevel: Math.max(1, whole(input.playerLevel)),
  };
}

/** Null for missing, malformed, or unknown snapshot versions. Never throws. */
export function parseV3CareActivityResult(
  raw: unknown,
): V3CareActivityResult | null {
  let value = raw;
  if (typeof raw === "string") {
    if (raw.trim() === "") return null;
    try {
      value = JSON.parse(raw);
    } catch {
      return null;
    }
  }
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const row = value as Record<string, unknown>;
  if (row.version !== 1) return null;
  if (!isActivity(row.activity)) return null;
  const presetSeconds = finiteWhole(row.presetSeconds);
  const skill = finiteSkill(row.skill);
  const xp = finiteWhole(row.xp);
  if (presetSeconds == null || skill == null || xp == null) return null;
  const income = parseIncome(row.income);
  const produced = parseCounts(row.produced);
  const stored = parseCounts(row.stored);
  const discarded = parseCounts(row.discarded);
  const progress = parseProgress(row.progress);
  if (!income || !produced || !stored || !discarded || !progress) return null;
  const treeGrowthAwarded = finiteWhole(row.treeGrowthAwarded) ?? 0;
  const treeGrowthRemainder = finiteNonNeg(row.treeGrowthRemainder) ?? 0;
  const playerXp = finiteWhole(row.playerXp) ?? 0;
  const playerLevel = Math.max(1, finiteWhole(row.playerLevel) ?? 1);
  return {
    version: 1,
    activity: row.activity,
    presetSeconds,
    skill,
    xp,
    income,
    produced,
    stored,
    discarded,
    progress,
    treeGrowthAwarded,
    treeGrowthRemainder,
    playerXp,
    playerLevel,
  };
}

function isActivity(raw: unknown): raw is V3CareActivityKind {
  return raw === "water" || raw === "sun" || raw === "fertilizer";
}

function finiteSkill(raw: unknown): number | null {
  const n = typeof raw === "number" ? raw : Number(raw);
  if (!Number.isFinite(n) || n < 0 || n > 1) return null;
  return n;
}

function finiteWhole(raw: unknown): number | null {
  const n = typeof raw === "number" ? raw : Number(raw);
  if (!Number.isFinite(n) || n < 0) return null;
  return Math.floor(n);
}

function finiteNonNeg(raw: unknown): number | null {
  const n = typeof raw === "number" ? raw : Number(raw);
  if (!Number.isFinite(n) || n < 0) return null;
  return n;
}

function whole(raw: number): number {
  if (!Number.isFinite(raw) || raw < 0) return 0;
  return Math.floor(raw);
}

function nonNeg(raw: number): number {
  if (!Number.isFinite(raw) || raw < 0) return 0;
  return raw;
}

function parseIncome(
  raw: unknown,
): V3CareActivityResult["income"] | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const row = raw as Record<string, unknown>;
  const base = finiteNonNeg(row.base);
  const bonus = finiteNonNeg(row.bonus);
  const total = finiteNonNeg(row.total);
  if (base == null || bonus == null || total == null) return null;
  return { base, bonus, total };
}

function parseCounts(raw: unknown): V3CareActivityResourceCounts | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const row = raw as Record<string, unknown>;
  const apples = finiteWhole(row.apples);
  const juice = finiteWhole(row.juice);
  const gears = finiteWhole(row.gears);
  if (apples == null || juice == null || gears == null) return null;
  return { apples, juice, gears };
}

function parseProgress(
  raw: unknown,
): V3CareActivityResult["progress"] | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const row = raw as Record<string, unknown>;
  const apple = finiteNonNeg(row.apple);
  const gear = finiteNonNeg(row.gear);
  const juice = finiteNonNeg(row.juice);
  if (apple == null || gear == null || juice == null) return null;
  return { apple, gear, juice };
}
