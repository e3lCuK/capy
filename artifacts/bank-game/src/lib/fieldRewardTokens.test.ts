import { afterEach, describe, expect, it } from "vitest";
import {
  clearFieldRewardCollected,
  collectedFieldAppleIndices,
  fieldRewardSessionKey,
  fieldRewardTokenStillDue,
  loadFieldRewardCollected,
  rememberFieldRewardToken,
  saveFieldRewardCollected,
} from "./fieldRewardTokens";

const SESSION = "fertilizer:2026-11-25T14:16:00.257Z";

afterEach(() => {
  clearFieldRewardCollected();
});

describe("field reward tokens across acknowledge and F5", () => {
  it("keeps uncollected tokens due and hides only the ones already taken", () => {
    const marked = rememberFieldRewardToken(null, SESSION, { apple: 0, gear: true });
    expect(collectedFieldAppleIndices(2, marked, SESSION)).toEqual([0]);
    expect(fieldRewardTokenStillDue(marked, SESSION, "gear")).toBe(false);
    expect(fieldRewardTokenStillDue(marked, SESSION, "juice")).toBe(true);
    expect(collectedFieldAppleIndices(2, marked, "sun:other")).toEqual([]);
  });

  it("does not restore collected tokens for the same session after reload", () => {
    const key = fieldRewardSessionKey("sun", "2026-11-25T14:16:00.257Z");
    expect(key).not.toBeNull();
    saveFieldRewardCollected(
      rememberFieldRewardToken(null, key!, { apple: 1, juice: true }),
    );
    const loaded = loadFieldRewardCollected();
    expect(collectedFieldAppleIndices(2, loaded, key)).toEqual([1]);
    expect(fieldRewardTokenStillDue(loaded, key, "juice")).toBe(false);
    expect(fieldRewardTokenStillDue(loaded, key, "gear")).toBe(true);
    const nextSession = fieldRewardSessionKey("sun", "2026-11-25T15:00:00.000Z");
    expect(collectedFieldAppleIndices(2, loaded, nextSession)).toEqual([]);
    expect(fieldRewardTokenStillDue(loaded, nextSession, "juice")).toBe(true);
  });
});