import { describe, expect, it } from "vitest";
import {
  V3_ACTIVITY_REWARD_MATRIX,
  computeV3ActivityApples,
  computeV3ActivityGears,
  computeV3ActivityIncomeFromOrigin,
  computeV3ActivityTreeGrowthMm,
  computeV3ActivityXp,
} from "./economy-v3-activity-rewards";
import { computeEconomyV3TreeGrowth } from "./economy-v3-tree-growth";

describe("V3 per-activity reward matrix", () => {
  it("sun grants XP, money, mm, apples; water/fertilizer grant XP+money; fertilizer also grants gears", () => {
    expect(V3_ACTIVITY_REWARD_MATRIX.sun).toEqual({
      xp: true,
      money: true,
      treeGrowth: true,
      apples: true,
      gears: false,
    });
    expect(V3_ACTIVITY_REWARD_MATRIX.water.treeGrowth).toBe(false);
    expect(V3_ACTIVITY_REWARD_MATRIX.water.apples).toBe(false);
    expect(V3_ACTIVITY_REWARD_MATRIX.water.gears).toBe(false);
    expect(V3_ACTIVITY_REWARD_MATRIX.fertilizer.treeGrowth).toBe(false);
    expect(V3_ACTIVITY_REWARD_MATRIX.fertilizer.apples).toBe(false);
    expect(V3_ACTIVITY_REWARD_MATRIX.fertilizer.gears).toBe(true);
  });

  it("XP is per activity (T=10 skill 100 → 40), not a trio average", () => {
    expect(computeV3ActivityXp(10, 1)).toBe(40);
    expect(computeV3ActivityXp(10, 0.5)).toBe(20);
    expect(computeV3ActivityXp(5, 1)).toBe(20);
  });

  it("free energy (sourceK=0) pays 0 ₽ even with a large tree", () => {
    const paid = computeV3ActivityIncomeFromOrigin({
      snapshot: {
        totalSeconds: 8,
        freeSeconds: 8,
        backedSeconds: 0,
        portions: [{ seconds: 8, sourceK: 0 }],
      },
      skill01: 1,
      freshness: 1,
    });
    expect(paid.total).toBe(0);
    expect(paid.freeSeconds).toBe(8);
    expect(paid.backedSeconds).toBe(0);
  });

  it("mm and apples ignore water/fertilizer skill", () => {
    const sunOnly = computeV3ActivityTreeGrowthMm({
      sunPresetSeconds: 10,
      sunSkill01: 1,
      longCareCycles: 0,
    });
    const withWeakSiblings = computeEconomyV3TreeGrowth({
      water: { presetSeconds: 25, skill: 0 },
      sun: { presetSeconds: 10, skill: 1 },
      fertilizer: { presetSeconds: 25, skill: 0 },
      longCareCycles: 0,
    }).awardedMm;
    expect(withWeakSiblings).toBe(sunOnly);
    expect(
      computeV3ActivityApples("sun", {
        skill01: 0.9,
        presetSeconds: 25,
        stage: 3,
      }),
    ).toBe(3);
    expect(
      computeV3ActivityApples("sun", {
        skill01: 0,
        presetSeconds: 25,
        stage: 3,
      }),
    ).toBe(0);
    expect(
      computeV3ActivityApples("water", {
        skill01: 0.95,
        presetSeconds: 25,
        stage: 3,
      }),
    ).toBe(0);
    expect(
      computeV3ActivityApples("fertilizer", {
        skill01: 0.95,
        presetSeconds: 25,
        stage: 3,
      }),
    ).toBe(0);
  });

  it("fertilizer awards Gear Progress from warehouse stage; sun/water do not", () => {
    const gears = computeV3ActivityGears("fertilizer", {
      skill01: 0.9,
      presetSeconds: 25,
      stage: 1,
    });
    expect(gears.awardedPercent).toBe(100);
    expect(gears.wholeGears).toBe(1);
    expect(
      computeV3ActivityGears("sun", {
        skill01: 0.9,
        presetSeconds: 25,
        stage: 5,
      }).wholeGears,
    ).toBe(0);
    expect(
      computeV3ActivityGears("water", {
        skill01: 0.9,
        presetSeconds: 25,
        stage: 5,
      }).wholeGears,
    ).toBe(0);
  });
});
