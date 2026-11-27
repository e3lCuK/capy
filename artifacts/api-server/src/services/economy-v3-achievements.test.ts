import { describe, expect, it } from "vitest";
import {
  ACHIEVEMENT_BY_ID,
  achievementClaimBlock,
  achievementCountsFromRow,
  applyAchievementReward,
  retainCurrentAchievements,
  treeVisualStageFromMm,
} from "./economy-v3-achievements";

describe("economy-v3-achievements", () => {
  it("maps tree mm to visual stages I–V", () => {
    expect(treeVisualStageFromMm(0)).toBe(1);
    expect(treeVisualStageFromMm(49)).toBe(1);
    expect(treeVisualStageFromMm(50)).toBe(2);
    expect(treeVisualStageFromMm(200)).toBe(3);
    expect(treeVisualStageFromMm(500)).toBe(4);
    expect(treeVisualStageFromMm(850)).toBe(5);
  });

  it("derives counts from a game_state row", () => {
    expect(
      achievementCountsFromRow({
        tutorial_done: true,
        total_login_days: 12,
        total_water_drops: 40,
        total_sun_catches: 8,
        total_leaf_picks: 3,
        tree_growth_mm: 60,
        warehouse_capacity: 45,
        factory_lifetime_juice: 25,
      }),
    ).toEqual({
      tutorial_done: 1,
      total_login_days: 12,
      total_water_drops: 40,
      total_sun_catches: 8,
      total_leaf_picks: 3,
      tree_stage: 2,
      warehouse_stage: 3,
      factory_stage: 2,
    });
  });

  it("strips legacy minigame claims", () => {
    expect(
      retainCurrentAchievements(["leaf_100", "tutorial_1", "days_1"]).claimed,
    ).toEqual(["tutorial_1"]);
  });

  it("blocks juice when the warehouse is full", () => {
    const def = ACHIEVEMENT_BY_ID.get("days_100");
    expect(
      achievementClaimBlock(
        def,
        {
          tutorial_done: 1,
          total_login_days: 100,
          total_water_drops: 0,
          total_sun_catches: 0,
          total_leaf_picks: 0,
          tree_stage: 1,
          warehouse_stage: 1,
          factory_stage: 1,
        },
        ["days_3", "days_10"],
        { capacity: 10, apples: 10, juice: 0 },
      ),
    ).toBe("warehouse_full");
  });

  it("grants gear or juice and never apples", () => {
    const stock = { apples: 2, juice: 1, gearCount: 0 };
    expect(applyAchievementReward("none", stock)).toEqual(stock);
    expect(applyAchievementReward("gear", stock))
      .toEqual({ apples: 2, juice: 1, gearCount: 1 });
    expect(applyAchievementReward("juice", stock))
      .toEqual({ apples: 2, juice: 2, gearCount: 0 });
    expect(ACHIEVEMENT_BY_ID.get("tutorial_1")?.rewardKind).toBe("none");
    expect(
      achievementClaimBlock(
        ACHIEVEMENT_BY_ID.get("tutorial_1"),
        {
          tutorial_done: 1,
          total_login_days: 0,
          total_water_drops: 0,
          total_sun_catches: 0,
          total_leaf_picks: 0,
          tree_stage: 1,
          warehouse_stage: 1,
          factory_stage: 1,
        },
        [],
        { capacity: 10, apples: 10, juice: 0 },
      ),
    ).toBe(null);
  });
});
