import { describe, expect, it } from "vitest";
import {
  advanceTreeStage,
  applyAppleProgress,
  clampTreeStage,
  computeAppleProgress,
  computeSessionAppleAward,
  displayAppleProgressPercent,
  resolvePersistedTreeStage,
  resolveTreeStageFromLegacyMm,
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

describe("computeAppleProgress — variant C + stage cap", () => {
  it("Skill 0 → 0% regardless of T and stage", () => {
    expect(computeAppleProgress({ T: 25, skill: 0, stage: 5 }).awardedPercent).toBe(
      0,
    );
    expect(computeAppleProgress({ T: 5, skill: 0, stage: 1 }).awardedPercent).toBe(
      0,
    );
  });

  it("5s + 90% is not the same as 25s + 90%", () => {
    const short = computeAppleProgress({ T: 5, skill: 0.9, stage: 1 });
    const full = computeAppleProgress({ T: 25, skill: 0.9, stage: 1 });
    expect(short.awardedPercent).toBeCloseTo(20, 8);
    expect(full.awardedPercent).toBe(100);
    expect(short.awardedPercent).toBeLessThan(full.awardedPercent);
  });

  it("25s + 90% equals the stage maximum (I–V)", () => {
    expect(computeAppleProgress({ T: 25, skill: 0.9, stage: 1 }).awardedPercent).toBe(
      100,
    );
    expect(computeAppleProgress({ T: 25, skill: 0.9, stage: 2 }).awardedPercent).toBe(
      200,
    );
    expect(computeAppleProgress({ T: 25, skill: 0.9, stage: 3 }).awardedPercent).toBe(
      300,
    );
    expect(computeAppleProgress({ T: 25, skill: 0.9, stage: 4 }).awardedPercent).toBe(
      400,
    );
    expect(computeAppleProgress({ T: 25, skill: 0.9, stage: 5 }).awardedPercent).toBe(
      500,
    );
  });

  it("25s + 100% caps at the stage maximum (90% is the peak)", () => {
    const stage3 = computeAppleProgress({ T: 25, skill: 1, stage: 3 });
    expect(stage3.rawPercent).toBeGreaterThan(300);
    expect(stage3.awardedPercent).toBe(300);
    expect(computeAppleProgress({ T: 25, skill: 1, stage: 1 }).awardedPercent).toBe(
      100,
    );
  });

  it("same skill at different T yields different progress", () => {
    const a = computeAppleProgress({ T: 10, skill: 0.8, stage: 1 }).awardedPercent;
    const b = computeAppleProgress({ T: 20, skill: 0.8, stage: 1 }).awardedPercent;
    expect(b).toBeCloseTo(a * 2, 8);
  });

  it("accepts skill as 0–100 percent", () => {
    expect(computeAppleProgress({ T: 25, skill: 90, stage: 2 }).awardedPercent).toBe(
      200,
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
  it("25s + 90% on Stage III from 0 leftover → 3 whole apples", () => {
    const award = computeSessionAppleAward({
      T: 25,
      skill: 0.9,
      stage: 3,
      currentProgress: 0,
    });
    expect(award.wholeApples).toBe(3);
    expect(award.nextProgress).toBe(0);
  });

  it("uses the frozen session stage, not a later stage", () => {
    const onII = computeSessionAppleAward({
      T: 25,
      skill: 0.9,
      stage: 2,
      currentProgress: 0,
    });
    expect(onII.wholeApples).toBe(2);
    expect(onII.stage).toBe(2);
  });
});
