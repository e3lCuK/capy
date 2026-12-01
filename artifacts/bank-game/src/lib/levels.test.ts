import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { calcLevel, getLevelProgress, LEVEL_NAMES, LEVEL_THRESHOLDS, MAX_LEVEL } from "./levels";
import { computeV3ActivityXp } from "./v3CareClient";

const root = resolve(__dirname, "..");

describe("player levels 1–10", () => {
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
    expect(calcLevel(xp)).toBe(level);
  });

  it("keeps the approved names and a single threshold table", () => {
    expect(MAX_LEVEL).toBe(10);
    expect(LEVEL_THRESHOLDS).toEqual([
      0, 500, 1000, 2500, 5000, 8000, 12000, 17000, 23000, 30000,
    ]);
    expect(LEVEL_NAMES).toEqual([
      "Новичок",
      "Садовник",
      "Умелец",
      "Мастер",
      "Хранитель",
      "Созидатель",
      "Наставник",
      "Мудрец",
      "Легенда",
      "Великий хранитель",
    ]);
  });

  it("levels 1–9 show in-range progress; level 10 is full and keeps surplus XP", () => {
    const start = getLevelProgress(499);
    expect(start.level).toBe(1);
    expect(start.isMax).toBe(false);
    expect(start.xpInLevel).toBe(499);
    expect(start.xpNeeded).toBe(500);

    const gardener = getLevelProgress(500);
    expect(gardener.name).toBe("Садовник");
    expect(gardener.xpInLevel).toBe(0);
    expect(gardener.xpNeeded).toBe(500);

    const top = getLevelProgress(50000);
    expect(top.level).toBe(10);
    expect(top.name).toBe("Великий хранитель");
    expect(top.isMax).toBe(true);
    expect(top.xpNeeded).toBeNull();
    expect(top.xpInLevel).toBe(20000);
  });

  it("a jump across several thresholds resolves to the final level once", () => {
    expect(calcLevel(0)).toBe(1);
    expect(calcLevel(8000)).toBe(6);
    expect(getLevelProgress(8000).name).toBe("Созидатель");
  });

  it("does not change the activity XP formula", () => {
    expect(computeV3ActivityXp(25, 1)).toBe(100);
    expect(computeV3ActivityXp(25, 0.5)).toBe(50);
    expect(computeV3ActivityXp(21, 1)).toBe(85);
    expect(computeV3ActivityXp(15, 1)).toBe(62);
    expect(computeV3ActivityXp(5, 1)).toBe(24);
    expect(computeV3ActivityXp(25, 0)).toBe(0);
  });

  it("maps all ten island images and does not replay a level-up when XP is unchanged", () => {
    const page = readFileSync(resolve(root, "pages/GamePage.tsx"), "utf8");
    const animation = readFileSync(resolve(root, "components/LevelUpAnimation.tsx"), "utf8");
    for (let level = 1; level <= 10; level += 1) {
      const file = resolve(root, "assets", `level-island-${level}.webp`);
      expect(existsSync(file), file).toBe(true);
      const header = readFileSync(file).subarray(0, 12);
      expect(Array.from(header.subarray(0, 4))).toEqual([0x52, 0x49, 0x46, 0x46]);
      expect(Array.from(header.subarray(8, 12))).toEqual([0x57, 0x45, 0x42, 0x50]);
      expect(page).toContain(`level-island-${level}.webp`);
      expect(animation).toContain(`level-island-${level}.webp`);
      expect(page).toContain(`${level}: levelIsland${level}Url`);
      expect(animation).toContain(`${level}: levelIsland${level}Url`);
    }
    expect(page).toContain("useRef(calcLevel(state.game.playerXP ?? 0))");
    expect(page).toContain("if (fromXp > prevLevelRef.current)");
    expect(page).toContain("if (syncedPlayerXp === (Number(local.game.playerXP) || 0))");
    expect(page).toContain("setLevelUpData({ level: playerLevel })");
    expect(animation).toContain("1600");
  });
});
