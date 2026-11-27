import { describe, expect, it } from "vitest";
import { V3_WAREHOUSE_STAGE_MULTIPLIER } from "./economy-v3-warehouse";
import {
  advanceTreeStage,
  appleStageMultiplier,
  applyAppleProgress,
  clampTreeStage,
  computeAppleProgress,
  computeSessionAppleAward,
  displayAppleProgressPercent,
  resolvePersistedTreeStage,
  resolveTreeStageFromLegacyMm,
  V3_APPLE_STAGE_MULTIPLIER,
} from "./economy-v3-apple-production";

describe("clampTreeStage / advanceTreeStage", () => {
  it("clamps to 1–5 and starts new objects at I", () => {
    expect(clampTreeStage(undefined)).toBe(1);
    expect(clampTreeStage(0)).toBe(1);
    expect(clampTreeStage(6)).toBe(5);
    expect(clampTreeStage(3)).toBe(3);
  });

  it("advanceTreeStage is an explicit hook and does not wrap past V", () => {
    expect(advanceTreeStage(1)).toBe(2);
    expect(advanceTreeStage(5)).toBe(5);
  });
});

describe("resolveTreeStageFromGrowthMm", () => {
  it("maps accumulated mm onto Stage I–V", () => {
    expect(resolveTreeStageFromLegacyMm(0)).toBe(1);
    expect(resolveTreeStageFromLegacyMm(49)).toBe(1);
    expect(resolveTreeStageFromLegacyMm(50)).toBe(2);
    expect(resolveTreeStageFromLegacyMm(199)).toBe(2);
    expect(resolveTreeStageFromLegacyMm(200)).toBe(3);
    expect(resolveTreeStageFromLegacyMm(499)).toBe(3);
    expect(resolveTreeStageFromLegacyMm(500)).toBe(4);
    expect(resolveTreeStageFromLegacyMm(849)).toBe(4);
    expect(resolveTreeStageFromLegacyMm(850)).toBe(5);
  });

  it("live stage follows mm even if the cached column lags", () => {
    expect(
      resolvePersistedTreeStage({ treeStage: 2, treeGrowthMm: 850 }),
    ).toBe(5);
    expect(
      resolvePersistedTreeStage({ treeStage: null, treeGrowthMm: 200 }),
    ).toBe(3);
    expect(resolvePersistedTreeStage({ treeStage: 4, treeGrowthMm: 0 })).toBe(
      1,
    );
    expect(resolvePersistedTreeStage({ treeStage: 3 })).toBe(3);
  });
});

describe("computeAppleProgress — warehouse stage scale, no cap", () => {
  it("uses the same multipliers as the warehouse", () => {
    expect([...V3_APPLE_STAGE_MULTIPLIER]).toEqual([
      ...V3_WAREHOUSE_STAGE_MULTIPLIER,
    ]);
    expect(appleStageMultiplier(1)).toBe(1);
    expect(appleStageMultiplier(2)).toBe(1.25);
    expect(appleStageMultiplier(3)).toBe(1.5);
    expect(appleStageMultiplier(4)).toBe(1.75);
    expect(appleStageMultiplier(5)).toBe(2);
  });

  it("Skill 0 → 0% regardless of T and stage", () => {
    expect(computeAppleProgress({ T: 25, skill: 0, stage: 5 }).awardedPercent).toBe(
      0,
    );
    expect(computeAppleProgress({ T: 5, skill: 0, stage: 1 }).awardedPercent).toBe(
      0,
    );
  });

  it("Skill 100% at 23s and 25s matches the stage table", () => {
    const rounded = [
      [102.2, 111.1],
      [127.8, 138.9],
      [153.3, 166.7],
      [178.9, 194.4],
      [204.4, 222.2],
    ];
    for (let stage = 1; stage <= 5; stage += 1) {
      const at23 = computeAppleProgress({ T: 23, skill: 1, stage });
      const at25 = computeAppleProgress({ T: 25, skill: 1, stage });
      const multiplier = V3_APPLE_STAGE_MULTIPLIER[stage - 1];
      expect(at23.awardedPercent).toBeCloseTo(
        100 * (23 / 25) * (1 / 0.9) * multiplier,
        8,
      );
      expect(at25.awardedPercent).toBeCloseTo(
        100 * (1 / 0.9) * multiplier,
        8,
      );
      expect(Math.round(at23.awardedPercent * 10) / 10).toBe(rounded[stage - 1][0]);
      expect(Math.round(at25.awardedPercent * 10) / 10).toBe(rounded[stage - 1][1]);
      expect(at25.awardedPercent).toBeGreaterThan(100);
    }
  });

  it("25s + 90% follows M(stage), not 100 × stage", () => {
    expect(computeAppleProgress({ T: 25, skill: 0.9, stage: 1 }).awardedPercent).toBe(
      100,
    );
    expect(computeAppleProgress({ T: 25, skill: 0.9, stage: 2 }).awardedPercent).toBe(
      125,
    );
    expect(computeAppleProgress({ T: 25, skill: 0.9, stage: 3 }).awardedPercent).toBe(
      150,
    );
    expect(computeAppleProgress({ T: 25, skill: 0.9, stage: 4 }).awardedPercent).toBe(
      175,
    );
    expect(computeAppleProgress({ T: 25, skill: 0.9, stage: 5 }).awardedPercent).toBe(
      200,
    );
  });

  it("one activity can award more than one apple", () => {
    const award = computeSessionAppleAward({
      T: 25,
      skill: 1,
      stage: 5,
      currentProgress: 0,
    });
    expect(award.wholeApples).toBe(2);
    expect(award.nextProgress).toBeCloseTo(award.awardedPercent - 200, 8);
  });

  it("same skill at different T yields different progress", () => {
    const a = computeAppleProgress({ T: 10, skill: 0.8, stage: 1 }).awardedPercent;
    const b = computeAppleProgress({ T: 20, skill: 0.8, stage: 1 }).awardedPercent;
    expect(b).toBeCloseTo(a * 2, 8);
  });

  it("accepts skill as 0–100 percent", () => {
    expect(computeAppleProgress({ T: 25, skill: 90, stage: 2 }).awardedPercent).toBe(
      125,
    );
  });
});

describe("applyAppleProgress", () => {
  it("carries leftover and converts every 100% into a whole apple", () => {
    const first = applyAppleProgress({ currentProgress: 0, rewardPercent: 160 });
    expect(first.wholeApples).toBe(1);
    expect(first.nextProgress).toBeCloseTo(60, 8);

    const second = applyAppleProgress({
      currentProgress: first.nextProgress,
      rewardPercent: 50,
    });
    expect(second.wholeApples).toBe(1);
    expect(second.nextProgress).toBeCloseTo(10, 8);
  });

  it("150% and 250% from a clean leftover", () => {
    expect(applyAppleProgress({ currentProgress: 0, rewardPercent: 150 })).toEqual(
      expect.objectContaining({ wholeApples: 1, nextProgress: 50 }),
    );
    expect(applyAppleProgress({ currentProgress: 0, rewardPercent: 250 })).toEqual(
      expect.objectContaining({ wholeApples: 2, nextProgress: 50 }),
    );
  });

  it("display leftover is 0–99, never 1.6 apples", () => {
    expect(displayAppleProgressPercent(60)).toBe(60);
    expect(displayAppleProgressPercent(99.9)).toBe(99);
    expect(displayAppleProgressPercent(0)).toBe(0);
  });
});

describe("computeSessionAppleAward", () => {
  it("25s + 90% on Stage III from 0 leftover → 1 apple and 50%", () => {
    const award = computeSessionAppleAward({
      T: 25,
      skill: 0.9,
      stage: 3,
      currentProgress: 0,
    });
    expect(award.wholeApples).toBe(1);
    expect(award.nextProgress).toBeCloseTo(50, 8);
  });

  it("carries a fractional leftover into the next game", () => {
    const first = computeSessionAppleAward({
      T: 25,
      skill: 0.9,
      stage: 1,
      currentProgress: 40,
    });
    expect(first.wholeApples).toBe(1);
    expect(first.nextProgress).toBeCloseTo(40, 8);
    const second = computeSessionAppleAward({
      T: 10,
      skill: 0.9,
      stage: 1,
      currentProgress: first.nextProgress,
    });
    expect(second.wholeApples).toBe(0);
    expect(second.nextProgress).toBeCloseTo(80, 8);
  });

  it("uses the frozen session stage, not a later stage", () => {
    const onII = computeSessionAppleAward({
      T: 25,
      skill: 0.9,
      stage: 2,
      currentProgress: 0,
    });
    expect(onII.multiplier).toBe(1.25);
    expect(onII.wholeApples).toBe(1);
    expect(onII.nextProgress).toBeCloseTo(25, 8);
    expect(onII.stage).toBe(2);
  });
});
