import { afterEach, describe, expect, it } from "vitest";
import {
  APPLE_PROGRESS_STORAGE_KEY,
  clearPersistedAppleProgress,
  hydrateAppleProgress,
  loadPersistedAppleProgress,
  persistAppleProgress,
} from "./appleProgressStorage";
import { reconcilePolledAppleProgress } from "./appleProduction";
import { clearPersistedEconomyClocks } from "./persistedEconomyClocks";

afterEach(() => {
  clearPersistedAppleProgress();
});

describe("apple leftover F5 cache", () => {
  it("round-trips leftover and drops 0", () => {
    persistAppleProgress(25.333);
    expect(loadPersistedAppleProgress()).toBeCloseTo(25.333, 8);
    persistAppleProgress(0);
    expect(loadPersistedAppleProgress()).toBe(0);
  });

  it("hydrate prefers an explicit server leftover including 0", () => {
    persistAppleProgress(40);
    expect(hydrateAppleProgress(12)).toBe(12);
    expect(hydrateAppleProgress(0)).toBe(0);
  });

  it("hydrate keeps the cache when GET omits appleProgress", () => {
    persistAppleProgress(40);
    expect(hydrateAppleProgress(undefined)).toBe(40);
    expect(hydrateAppleProgress("")).toBe(40);
  });

  it("poll keeps cached leftover when GET omits the field", () => {
    persistAppleProgress(40);
    expect(
      reconcilePolledAppleProgress({
        serverProgress: undefined,
        localProgress: 0,
      }),
    ).toBe(40);
  });

  it("poll still accepts an explicit server 0 after hold expires", () => {
    persistAppleProgress(40);
    expect(
      reconcilePolledAppleProgress({
        serverProgress: 0,
        localProgress: 40,
        holdProgress: 40,
        holdUntilMs: 1,
        nowMs: 2,
      }),
    ).toBe(0);
  });

  it("account wipe drops the leftover cache", () => {
    persistAppleProgress(40);
    clearPersistedEconomyClocks();
    expect(loadPersistedAppleProgress()).toBe(0);
    expect(APPLE_PROGRESS_STORAGE_KEY).toBe("rostok.v3.appleProgress");
  });
});
