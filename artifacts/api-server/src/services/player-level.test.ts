import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { computeV3ActivityXp } from "./economy-v3-activity-rewards";
import {
  calcPlayerLevel,
  PLAYER_LEVEL_MAX,
  PLAYER_LEVEL_THRESHOLDS,
} from "./economy-v2-care-xp";

describe("calcPlayerLevel 1–10", () => {
  const cases: Array<[number, number]> = [
    [0, 1],
    [499, 1],
    [500, 2],
    [999, 2],
    [1000, 3],
    [2499, 3],
    [2500, 4],
    [4999, 4],
    [5000, 5],
    [7999, 5],
    [8000, 6],
    [11999, 6],
    [12000, 7],
    [16999, 7],
    [17000, 8],
    [22999, 8],
    [23000, 9],
    [29999, 9],
    [30000, 10],
    [50000, 10],
  ];

  it.each(cases)("%s XP → level %s", (xp, level) => {
    expect(calcPlayerLevel(xp)).toBe(level);
  });

  it("matches the client threshold table and route callers", () => {
    const client = readFileSync(
      resolve(__dirname, "../../../bank-game/src/lib/levels.ts"),
      "utf8",
    );
    expect(PLAYER_LEVEL_MAX).toBe(10);
    expect([...PLAYER_LEVEL_THRESHOLDS]).toEqual([
      0, 500, 1000, 2500, 5000, 8000, 12000, 17000, 23000, 30000,
    ]);
    expect(client.replace(/\s+/g, "")).toContain(
      "[0,500,1000,2500,5000,8000,12000,17000,23000,30000,",
    );
    expect(client).toContain("export const MAX_LEVEL = 10");
    for (const name of ["Созидатель", "Наставник", "Мудрец", "Легенда", "Великий хранитель"]) {
      expect(client).toContain(name);
    }

    const routes = resolve(__dirname, "../routes");
    for (const file of ["game.ts", "debug-reset.ts", "debug-resources.ts"]) {
      const src = readFileSync(resolve(routes, file), "utf8");
      expect(src).toContain("calcPlayerLevel");
      expect(src).not.toMatch(/function calcLevel\s*\(/);
    }
    const game = readFileSync(resolve(routes, "game.ts"), "utf8");
    expect(game).toContain("playerLevel: calcPlayerLevel(parseInt(game.player_xp) || 0)");
    expect(game).toContain("const prevLevel = calcPlayerLevel(prevXp)");
    expect(game).not.toMatch(/UPDATE[\s\S]{0,80}player_level[\s\S]{0,40}calcPlayerLevel\(parseInt\(game\.player_xp\)/);
  });

  it("does not change the activity XP formula", () => {
    expect(computeV3ActivityXp(25, 1)).toBe(100);
    expect(computeV3ActivityXp(25, 0.5)).toBe(50);
    expect(computeV3ActivityXp(21, 1)).toBe(85);
    expect(computeV3ActivityXp(15, 1)).toBe(62);
    expect(computeV3ActivityXp(5, 1)).toBe(24);
    expect(computeV3ActivityXp(25, 0)).toBe(0);
  });
});
