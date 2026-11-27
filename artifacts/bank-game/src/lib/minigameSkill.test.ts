import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { WATER_PRESETS } from "./gamePresets/waterPresets";
import { SUN_PRESETS } from "./gamePresets/sunPresets";
import { FERTILIZER_PRESETS } from "./gamePresets/fertilizerPresets";
import {
  computeV3ActivityXp,
  minigameScoreToV3Skill,
} from "./v3CareClient";
import { resolveV3CareMinigameDurationSec } from "./tutorialFlow";
import {
  CARE_MINIGAME_PRESET_SECONDS,
  fertilizerMaxMatchesForDuration,
  minigameResultLabel,
  minigameSkillPercent,
  targetGearGroupsForDuration,
  targetSunsForDuration,
  waterCatchableDropsForPreset,
  waterDropFallToBarMs,
} from "./minigameSkill";

const here = dirname(fileURLToPath(import.meta.url));

describe("minigameSkillPercent", () => {
  it("is 100 when every opportunity is caught", () => {
    expect(minigameSkillPercent(8, 8)).toBe(100);
    expect(minigameSkillPercent(14, 14)).toBe(100);
  });

  it("is 50 at half of opportunities", () => {
    expect(minigameSkillPercent(7, 14)).toBe(50);
    expect(minigameSkillPercent(3, 6)).toBe(50);
  });

  it("caps at 100 if catches exceed opportunities", () => {
    expect(minigameSkillPercent(12, 7)).toBe(100);
  });
});

describe("all Care presets 5…25 s", () => {
  it("catalogs share 5…25 inclusive", () => {
    expect(CARE_MINIGAME_PRESET_SECONDS).toEqual(
      Array.from({ length: 21 }, (_, i) => 5 + i),
    );
    expect(WATER_PRESETS.map((p) => p.durationSec)).toEqual([
      ...CARE_MINIGAME_PRESET_SECONDS,
    ]);
    expect(SUN_PRESETS.map((p) => p.durationSec)).toEqual([
      ...CARE_MINIGAME_PRESET_SECONDS,
    ]);
    expect(FERTILIZER_PRESETS.map((p) => p.durationSec)).toEqual([
      ...CARE_MINIGAME_PRESET_SECONDS,
    ]);
  });

  it("water: catching every catchable drop is 100% at every T", () => {
    expect(waterDropFallToBarMs()).toBeGreaterThan(2500);
    for (const p of WATER_PRESETS) {
      const catchable = waterCatchableDropsForPreset(p);
      expect(catchable, `T=${p.durationSec}`).toBeGreaterThan(0);
      expect(catchable).toBeLessThanOrEqual(p.totalDrops);
      expect(minigameSkillPercent(catchable, catchable)).toBe(100);
      expect(minigameSkillPercent(0, catchable)).toBe(0);
      if (catchable >= 2) {
        const half = Math.floor(catchable / 2);
        expect(minigameSkillPercent(half, catchable)).toBe(
          Math.round((half / catchable) * 100),
        );
      }
    }
  });

  it("sun and warehouse 100% bars follow the approved 5…25 table", () => {
    const gears = [3, 3, 4, 4, 5, 6, 6, 7, 7, 8, 8, 9, 10, 10, 11, 11, 12, 12, 13, 13, 14];
    const suns = [3, 4, 4, 5, 6, 6, 7, 8, 8, 9, 10, 10, 11, 12, 12, 13, 13, 14, 15, 15, 16];
    expect(gears).toHaveLength(21);
    expect(suns).toHaveLength(21);
    CARE_MINIGAME_PRESET_SECONDS.forEach((t, index) => {
      expect(targetGearGroupsForDuration(t), `gears T=${t}`).toBe(gears[index]);
      expect(targetSunsForDuration(t), `suns T=${t}`).toBe(suns[index]);
      expect(fertilizerMaxMatchesForDuration(t)).toBe(gears[index]);
    });
    for (const p of FERTILIZER_PRESETS) {
      expect(p.maxRows).toBe(targetGearGroupsForDuration(p.durationSec));
      expect(p.totalDrops).toBe(p.durationSec * 2);
    }
  });

  it("warehouse groups cap Skill at 100 and scale by the server duration", () => {
    expect(minigameSkillPercent(14, targetGearGroupsForDuration(25))).toBe(100);
    expect(minigameSkillPercent(15, targetGearGroupsForDuration(25))).toBe(100);
    expect(minigameSkillPercent(7, targetGearGroupsForDuration(25))).toBe(50);
    expect(targetGearGroupsForDuration(21)).toBe(12);
    expect(targetGearGroupsForDuration(5)).toBe(3);
    const full = minigameScoreToV3Skill(minigameSkillPercent(15, 14));
    const half = minigameScoreToV3Skill(minigameSkillPercent(7, 14));
    expect(computeV3ActivityXp(25, full)).toBe(100);
    expect(computeV3ActivityXp(25, half)).toBe(50);
  });

  it("caught suns use the duration bar, not the number that appeared", () => {
    expect(minigameSkillPercent(16, targetSunsForDuration(25))).toBe(100);
    expect(minigameSkillPercent(17, targetSunsForDuration(25))).toBe(100);
    expect(minigameSkillPercent(8, targetSunsForDuration(25))).toBe(50);
    expect(targetSunsForDuration(21)).toBe(13);
    expect(minigameSkillPercent(13, targetSunsForDuration(21))).toBe(100);
    expect(targetSunsForDuration(5)).toBe(3);
    expect(minigameSkillPercent(3, targetSunsForDuration(5))).toBe(100);
    expect(minigameSkillPercent(16, 40)).toBe(40);
    const full = minigameScoreToV3Skill(100);
    expect(computeV3ActivityXp(25, full)).toBe(100);
    expect(computeV3ActivityXp(21, full)).toBe(85);
    expect(computeV3ActivityXp(15, full)).toBe(62);
    expect(computeV3ActivityXp(5, full)).toBe(24);
    expect(computeV3ActivityXp(25, minigameScoreToV3Skill(50))).toBe(50);
  });

  it("factory catchable drops stay 44 at 25 s and 36 at 21 s", () => {
    const water25 = WATER_PRESETS.find((p) => p.durationSec === 25);
    const water21 = WATER_PRESETS.find((p) => p.durationSec === 21);
    expect(water25?.totalDrops).toBe(50);
    expect(waterCatchableDropsForPreset(water25!)).toBe(44);
    expect(waterCatchableDropsForPreset(water21!)).toBe(36);
    expect(minigameSkillPercent(44, 44)).toBe(100);
  });

  it("tutorial and F5 use the saved duration for the same bars", () => {
    expect(resolveV3CareMinigameDurationSec(25, false)).toBe(25);
    expect(resolveV3CareMinigameDurationSec(21, false)).toBe(21);
    expect(targetSunsForDuration(resolveV3CareMinigameDurationSec(25, false))).toBe(16);
    expect(targetGearGroupsForDuration(resolveV3CareMinigameDurationSec(21, false))).toBe(12);
    const sun = readFileSync(join(here, "../components/ClickGameSun.tsx"), "utf8");
    const fert = readFileSync(join(here, "../components/FertilizerMatchGame.tsx"), "utf8");
    expect(sun).not.toContain("tutorialDone");
    expect(fert).not.toContain("tutorialDone");
  });
});

describe("minigameResultLabel", () => {
  it("scales thresholds to the preset max, not the 15s constants", () => {
    expect(minigameResultLabel(8, 8)).toBe("Отлично!");
    expect(minigameResultLabel(4, 8)).toBe("Хорошо");
    expect(minigameResultLabel(2, 8)).toBe("Попробуйте ещё");
    expect(minigameResultLabel(3, 6)).toBe("Хорошо");
    expect(minigameResultLabel(6, 6)).toBe("Отлично!");
  });
});

describe("minigames wire skill to opportunities", () => {
  it("water / sun / fertilizer use minigameSkillPercent", () => {
    const water = readFileSync(join(here, "../components/FallingGameWater.tsx"), "utf8");
    const sun = readFileSync(join(here, "../components/ClickGameSun.tsx"), "utf8");
    const fert = readFileSync(
      join(here, "../components/FertilizerMatchGame.tsx"),
      "utf8",
    );
    expect(water).toContain("waterCanSpawnAt");
    expect(water).toContain("minigameSkillPercent(catches, spawned)");
    expect(water).toContain('dropColor:   "#ef4444"');
    expect(water).not.toContain("dropColor:   V3_ACTIVITY_ACCENT_COLORS.water");
    expect(sun).toContain("targetSunsForDuration(resolvedSec)");
    expect(sun).toContain("minigameSkillPercent(catches, skillTarget)");
    expect(sun).not.toContain("SKILL_DENOM");
    expect(sun).not.toContain("if (catches >= skillTarget)");
    expect(fert).toContain("minigameSkillPercent(m, maxMatches)");
    expect(fert).toContain("fertilizerMaxMatchesForDuration");
    expect(fert).toContain("data-match-gear");
    expect(fert).toContain("m3-tile--gear");
    expect(fert).toContain("data-gear-activity");
    expect(fert).toContain("data-gear-move-hint");
    expect(fert).toContain("showMoveHints");
    expect(fert).not.toContain("FertilizerGranuleIcon");
    expect(fert).not.toContain("MAX_MATCHES_AT_15_SEC");
    expect(fert).not.toContain("if (newCount >= maxMatches)");
    expect(fert).not.toContain("ROWS_AT_15");
  });
});
