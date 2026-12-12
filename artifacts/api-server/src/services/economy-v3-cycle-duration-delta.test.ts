import { describe, expect, it, vi } from "vitest";
import { secondsPerGameSecondForCapital } from "./economy-v2";
import {
  cycleDurationDeltaSeconds,
  persistEnergyCycleDurationDeltas,
  readCycleDurationDeltas,
} from "./economy-v3-cycle-duration-delta";

const zero = { tree: 0, storage: 0, juice: 0 };

describe("cycle duration delta", () => {
  it("10 000 ₽ onto an empty object is −48:00 of full cycle, not the remainder", () => {
    expect(secondsPerGameSecondForCapital(0)).toBe(3600);
    expect(secondsPerGameSecondForCapital(10_000)).toBe(720);
    expect(cycleDurationDeltaSeconds(0, 10_000)).toBe(-2880);
    expect(cycleDurationDeltaSeconds(10_000, 0)).toBe(2880);
  });

  it("ignores how far the open cycle has already run", () => {
    const full = cycleDurationDeltaSeconds(0, 10_000);
    expect(full).toBe(-2880);
    expect(full).toBe(Math.round(720 - 3600));
  });

  it("a later change replaces the previous delta instead of adding to it", () => {
    const first = cycleDurationDeltaSeconds(0, 10_000);
    const second = cycleDurationDeltaSeconds(10_000, 4_000);
    expect(first).toBe(-2880);
    expect(second).not.toBe(first);
    expect(second).toBe(
      Math.round(
        secondsPerGameSecondForCapital(4_000) -
          secondsPerGameSecondForCapital(10_000),
      ),
    );
  });

  it("hides a change that rounds to 0 seconds", () => {
    const high = 100_000;
    const nearby = high + 0.01;
    expect(Math.abs(cycleDurationDeltaSeconds(high, nearby))).toBe(0);
  });

  it("writes only the objects whose capital changed and returns the stored row", async () => {
    const query = vi.fn().mockResolvedValue({
      rows: [
        {
          v3_state_revision: "8",
          v3_cycle_delta_tree_seconds: -2880,
          v3_cycle_delta_storage_seconds: 2880,
          v3_cycle_delta_juice_seconds: null,
        },
      ],
    });
    const saved = await persistEnergyCycleDurationDeltas(
      { query },
      "34",
      { ...zero, tree: 0, storage: 10_000 },
      { ...zero, tree: 10_000, storage: 0 },
    );
    expect(saved?.stateRevision).toBe(8);
    expect(saved?.cycleDurationDeltas).toEqual({
      tree: -2880,
      storage: 2880,
      juice: null,
    });
    const [sql, params] = query.mock.calls[0];
    expect(String(sql)).toContain("v3_cycle_delta_tree_seconds = $2");
    expect(String(sql)).toContain("v3_cycle_delta_storage_seconds = $3");
    expect(String(sql)).not.toContain("v3_cycle_delta_juice_seconds =");
    expect(params).toEqual(["34", -2880, 2880]);
  });

  it("does not write when no energy capital changed", async () => {
    const query = vi.fn();
    const saved = await persistEnergyCycleDurationDeltas(
      { query },
      "34",
      { ...zero, tree: 10_000 },
      { ...zero, tree: 10_000 },
    );
    expect(saved).toBeNull();
    expect(query).not.toHaveBeenCalled();
  });

  it("reads a missing row as no captions yet", () => {
    expect(readCycleDurationDeltas(undefined)).toEqual({
      tree: null,
      storage: null,
      juice: null,
    });
  });
});
