import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const root = resolve(__dirname, "..");
const pageSrc = readFileSync(resolve(root, "pages/GamePage.tsx"), "utf8");
const cssSrc = readFileSync(resolve(root, "bank.css"), "utf8");
const achSrc = readFileSync(resolve(root, "components/AchievementsModal.tsx"), "utf8");
const catalogSrc = readFileSync(resolve(root, "lib/achievements.ts"), "utf8");
const lvlSrc = readFileSync(resolve(root, "components/LevelWidget.tsx"), "utf8");

describe("achievements live on a field button, not in the level modal", () => {
  it("removes bottom nav chrome from GamePage", () => {
    expect(pageSrc).not.toContain("game-bottom-nav");
    expect(pageSrc).not.toContain("game-nav-h-divider");
  });

  it("level modal is progress only; achievements open from their own button", () => {
    expect(pageSrc).toContain("showLevelModal");
    expect(pageSrc).toContain("<AchievementsModal");
    expect(pageSrc).toContain("setShowAchievements");
    expect(pageSrc).toContain('data-field-achievements-btn="true"');
    expect(pageSrc).toContain("<Medal");
    expect(pageSrc).not.toContain("xp-level-achievements");
    expect(pageSrc).not.toContain("xp-level-achievements-title");
    expect(achSrc).toContain("export function AchievementsPanel");
    expect(achSrc).toContain('data-achievements-panel="true"');
    const historyIdx = pageSrc.indexOf('data-field-history-btn="true"');
    const achBtnIdx = pageSrc.indexOf('data-field-achievements-btn="true"');
    expect(historyIdx).toBeGreaterThan(-1);
    expect(achBtnIdx).toBeGreaterThan(historyIdx);
  });

  it("pending achievements surface on the achievements button", () => {
    expect(pageSrc).toContain("hasPendingAchievements");
    expect(pageSrc).not.toContain("pendingAchievements={hasPendingAchievements}");
    expect(lvlSrc).not.toContain("pendingAchievements");
    expect(lvlSrc).not.toContain("lvl-badge-ach-dot");
    expect(cssSrc).toContain(".field-level-achievements-btn .ach-fire-dot");
    expect(cssSrc).toMatch(
      /\.ach-fire-dot\s*\{[\s\S]*?border:\s*1\.05px\s+solid\s+#2f5c0e/,
    );
    expect(cssSrc).toMatch(
      /\.ach-fire-dot\s*\{[\s\S]*?rgba\(134,\s*239,\s*172/,
    );
    expect(cssSrc).not.toMatch(
      /\.ach-fire-dot\s*\{[\s\S]*?background:\s*#92B34D/,
    );
  });

  it("level HUD is a horizontal number + XP bar, not a diamond", () => {
    expect(lvlSrc).toContain("getLevelProgress");
    expect(lvlSrc).toContain("lvl-xp-track");
    expect(lvlSrc).toContain("lvl-xp-fill");
    expect(lvlSrc).toContain("data-level-xp-bar");
    expect(lvlSrc).not.toContain("const SW = 1.05");
    expect(lvlSrc).not.toContain("<svg");
    expect(lvlSrc).not.toContain("УРОВЕНЬ");
    expect(cssSrc).toContain('rgba(255, 248, 236, 0.92)');
    expect(cssSrc).toMatch(/\.lvl-badge-num\s*\{[\s\S]*?#2f5c0e/);
    expect(cssSrc).not.toContain("drop-shadow(0 0 10px");
  });

  it("tutorial achievement «Пройти обучение» + blink after dismiss", () => {
    expect(catalogSrc).toContain('id: "tutorial_1"');
    expect(catalogSrc).toContain("Пройти обучение");
    expect(catalogSrc).toContain('countKey: "tutorial_done"');
    expect(catalogSrc).toMatch(/tutorial_1[\s\S]*?rewardKind:\s*"apple"/);
    expect(achSrc).toContain('export { ACHIEVEMENTS } from "@/lib/achievements"');
    expect(pageSrc).toContain("checkPendingAchievements()");
    expect(pageSrc).toMatch(
      /handleTutorialDismiss[\s\S]*?checkPendingAchievements\(\)/,
    );
    expect(pageSrc).toMatch(
      /useEffect\(\(\) => \{\s*if \(!tutorialDone\) return;\s*checkPendingAchievements\(\);/,
    );
  });
});
