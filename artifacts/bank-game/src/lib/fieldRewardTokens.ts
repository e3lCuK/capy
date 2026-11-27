/**
 * Field reward tokens already picked up for one completed Care session.
 * Acknowledge does not use this store. F5 reads it so a collected token
 * does not reappear, while an uncollected one still can.
 */

export const FIELD_REWARD_TOKENS_STORAGE_KEY = "rostok.v3.fieldRewardTokens";

export type FieldRewardCollected = {
  sessionKey: string;
  apples: number[];
  gear: boolean;
  juice: boolean;
};

export function fieldRewardSessionKey(
  activity: string | null | undefined,
  finishedAt: string | null | undefined,
): string | null {
  if (!activity || !finishedAt) return null;
  return `${activity}:${finishedAt}`;
}

export function blankFieldRewardCollected(sessionKey: string): FieldRewardCollected {
  return { sessionKey, apples: [], gear: false, juice: false };
}

export function rememberFieldRewardToken(
  current: FieldRewardCollected | null,
  sessionKey: string,
  token: { apple?: number; gear?: boolean; juice?: boolean },
): FieldRewardCollected {
  const base =
    current && current.sessionKey === sessionKey
      ? current
      : blankFieldRewardCollected(sessionKey);
  const apple = token.apple;
  const apples =
    apple == null || !Number.isInteger(apple) || apple < 0 || base.apples.includes(apple)
      ? base.apples
      : [...base.apples, apple].sort((a, b) => a - b);
  return {
    sessionKey,
    apples,
    gear: base.gear || token.gear === true,
    juice: base.juice || token.juice === true,
  };
}

/** Indices already taken for this session. A different session starts empty. */
export function collectedFieldAppleIndices(
  count: number,
  collected: FieldRewardCollected | null,
  sessionKey: string | null,
): number[] {
  if (!sessionKey || !collected || collected.sessionKey !== sessionKey) return [];
  const total = Math.max(0, Math.floor(count));
  return collected.apples.filter((index) => index >= 0 && index < total);
}

/** True when this kind has not been picked up for the session yet. */
export function fieldRewardTokenStillDue(
  collected: FieldRewardCollected | null,
  sessionKey: string | null,
  kind: "gear" | "juice",
): boolean {
  if (!sessionKey || !collected || collected.sessionKey !== sessionKey) return true;
  return collected[kind] !== true;
}

let memoryCollected: FieldRewardCollected | null = null;

function readStorage(): string | null {
  if (typeof localStorage === "undefined") return null;
  try {
    return localStorage.getItem(FIELD_REWARD_TOKENS_STORAGE_KEY);
  } catch {
    return null;
  }
}

function writeStorage(raw: string): void {
  if (typeof localStorage === "undefined") return;
  try {
    localStorage.setItem(FIELD_REWARD_TOKENS_STORAGE_KEY, raw);
  } catch {
    /* private mode / quota */
  }
}

export function loadFieldRewardCollected(): FieldRewardCollected | null {
  const raw = readStorage();
  if (!raw) return memoryCollected;
  try {
    const parsed = JSON.parse(raw) as Partial<FieldRewardCollected>;
    if (!parsed || typeof parsed.sessionKey !== "string" || !parsed.sessionKey) {
      return memoryCollected;
    }
    const apples = Array.isArray(parsed.apples)
      ? parsed.apples.filter((n) => Number.isInteger(n) && n >= 0)
      : [];
    memoryCollected = {
      sessionKey: parsed.sessionKey,
      apples,
      gear: parsed.gear === true,
      juice: parsed.juice === true,
    };
    return memoryCollected;
  } catch {
    return memoryCollected;
  }
}

export function saveFieldRewardCollected(collected: FieldRewardCollected): void {
  memoryCollected = collected;
  writeStorage(JSON.stringify(collected));
}

export function clearFieldRewardCollected(): void {
  memoryCollected = null;
  if (typeof localStorage === "undefined") return;
  try {
    localStorage.removeItem(FIELD_REWARD_TOKENS_STORAGE_KEY);
  } catch {
    /* ignore */
  }
}
