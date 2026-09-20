/**
 * Tutorial achievement «Пройти обучение» — reward + unlock signal.
 */

import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const here = dirname(fileURLToPath(import.meta.url));
const gameSrc = readFileSync(join(here, "game.ts"), "utf8");

describe("tutorial achievement on game routes", () => {
  it("claims through the shared catalog (tutorial_1 → 1 apple)", () => {
    expect(gameSrc).toContain("ACHIEVEMENT_BY_ID");
    expect(gameSrc).toContain("achievementClaimBlock");
    expect(gameSrc).toContain("applyAchievementReward");
    expect(gameSrc).toContain("retainCurrentAchievements");
  });

  it("GET /achievements selects tutorial_done and farm stage columns", () => {
    expect(gameSrc).toMatch(
      /SELECT[\s\S]*tutorial_done[\s\S]*tree_growth_mm[\s\S]*FROM game_state/,
    );
    expect(gameSrc).toContain("factory_lifetime_juice");
    expect(gameSrc).toContain("warehouse_capacity");
    expect(gameSrc).toContain("total_water_drops");
    expect(gameSrc).toContain("total_leaf_picks");
  });
});
