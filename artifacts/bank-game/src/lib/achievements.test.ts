import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import {
  ACHIEVEMENTS,
  ACHIEVEMENT_IDS,
  achievementNeedsWarehouseSlot,
  isAchievementClaimable,
} from "./achievements";

const serverSrc = readFileSync(
  resolve(__dirname, "../../../api-server/src/services/economy-v3-achievements.ts"),
  "utf8",
);

describe("farm achievements catalog", () => {
  it("has tutorial, days, minigame catches, and farm stages II–V", () => {
    expect(ACHIEVEMENTS).toHaveLength(25);
    expect(ACHIEVEMENTS.map((a) => a.id)).toEqual([
      "tutorial_1",
      "days_3",
      "days_10",
      "days_100",
      "water_100",
      "water_1000",
      "water_10000",
      "sun_100",
      "sun_1000",
      "sun_10000",
      "gear_100",
      "gear_1000",
      "gear_10000",
      "tree_2",
      "tree_3",
      "tree_4",
      "tree_5",
      "warehouse_2",
      "warehouse_3",
      "warehouse_4",
      "warehouse_5",
      "factory_2",
      "factory_3",
      "factory_4",
      "factory_5",
    ]);
  });

  it("counts minigame catches: drops, suns, gears", () => {
    expect(ACHIEVEMENTS.filter((a) => a.family === "water").map((a) => a.threshold))
      .toEqual([100, 1000, 10000]);
    expect(ACHIEVEMENTS.filter((a) => a.family === "sun").map((a) => a.threshold))
      .toEqual([100, 1000, 10000]);
    expect(ACHIEVEMENTS.filter((a) => a.family === "gear").map((a) => a.countKey))
      .toEqual(["total_leaf_picks", "total_leaf_picks", "total_leaf_picks"]);
    expect(ACHIEVEMENTS.some((a) => a.id.startsWith("leaf_"))).toBe(false);
  });

  it("maps simple / medium / hard to no stock / gear / juice", () => {
    for (const a of ACHIEVEMENTS) {
      if (a.tier === 1) expect(a.rewardKind).toBe("none");
      if (a.tier === 2) expect(a.rewardKind).toBe("gear");
      if (a.tier === 3) expect(a.rewardKind).toBe("juice");
    }
  });

  it("names the tree object Яблоня and keeps warehouse and factory names", () => {
    for (const a of ACHIEVEMENTS.filter((item) => item.family === "tree")) {
      expect(a.label).toContain("Яблоня");
      expect(a.label).not.toContain("Дерево");
    }
    expect(ACHIEVEMENTS.filter((a) => a.family === "warehouse").map((a) => a.label)).toEqual([
      "Склад — стадия II",
      "Склад — стадия III",
      "Склад — стадия IV",
      "Склад — стадия V",
    ]);
    expect(ACHIEVEMENTS.filter((a) => a.family === "factory").map((a) => a.label)).toEqual([
      "Завод — стадия II",
      "Завод — стадия III",
      "Завод — стадия IV",
      "Завод — стадия V",
    ]);
  });

  it("skips stage I on farm objects", () => {
    expect(ACHIEVEMENT_IDS.has("tree_1")).toBe(false);
    expect(ACHIEVEMENT_IDS.has("warehouse_1")).toBe(false);
    expect(ACHIEVEMENT_IDS.has("factory_1")).toBe(false);
  });

  it("chains days and object stages", () => {
    expect(isAchievementClaimable(
      ACHIEVEMENTS.find((a) => a.id === "days_10")!,
      { total_login_days: 10 },
      [],
    )).toBe(false);
    expect(isAchievementClaimable(
      ACHIEVEMENTS.find((a) => a.id === "days_10")!,
      { total_login_days: 10 },
      ["days_3"],
    )).toBe(true);
    expect(achievementNeedsWarehouseSlot("juice")).toBe(true);
    expect(achievementNeedsWarehouseSlot("gear")).toBe(false);
    expect(achievementNeedsWarehouseSlot("none")).toBe(false);
  });

  it("stays in sync with the server catalog ids", () => {
    for (const id of ACHIEVEMENT_IDS) {
      expect(serverSrc).toContain(`id: "${id}"`);
    }
    expect(serverSrc).toContain('id: "water_100"');
    expect(serverSrc).toContain('id: "gear_100"');
    expect(serverSrc).not.toContain("days_1:");
  });
});
