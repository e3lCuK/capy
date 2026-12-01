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
    expect(pageSrc).toContain("hud-medal.webp");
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
    expect(pageSrc).not.toContain("ach-fire-dot");
    const achBtn = pageSrc.slice(
      pageSrc.indexOf('data-field-achievements-btn="true"'),
      pageSrc.indexOf('data-field-achievements-btn="true"') + 700,
    );
    expect(achBtn).toContain("hasPendingAchievements ? <HudNoticeOutline />");
    expect(cssSrc).toContain(".hud-notice-outline");
    expect(cssSrc).not.toContain(".ach-fire-dot");
    expect(cssSrc).toMatch(
      /\.settings-action-btn \.hud-notice-outline svg,\s*\.game-gear-btn \.hud-notice-outline svg\s*\{[^}]*width:\s*116%/s,
    );
    expect(cssSrc).toMatch(
      /\.hud-notice-outline svg\s*\{[^}]*animation:\s*tut-warehouse-line-pulse var\(--tutorial-line-duration\) ease-in-out infinite/,
    );
    expect(cssSrc).toMatch(
      /\.hud-notice-outline svg\s*\{[^}]*transform:\s*none/,
    );
    expect(cssSrc).toMatch(
      /\.hud-notice-outline polygon\s*\{[^}]*stroke:\s*#ef2020/,
    );
    expect(cssSrc).toMatch(
      /\.hud-notice-outline polygon\s*\{[^}]*stroke-width:\s*var\(--tutorial-line-width\)/,
    );
    expect(cssSrc).toContain(
      ".game-gear-btn:has(.tutorial-zoom-frame, .tutorial-vault-line, .tutorial-inset-frame) .hud-notice-outline",
    );
    expect(cssSrc).not.toContain(".settings-bell-dot");
    const settingsSrc = readFileSync(resolve(root, "components/SettingsWidget.tsx"), "utf8");
    expect(settingsSrc).toContain("dailyAvailable ? <HudNoticeOutline />");
    expect(settingsSrc).not.toContain("settings-bell-dot");
    expect(cssSrc).toContain(".settings-action-btn > svg");
    expect(cssSrc).toMatch(
      /\.settings-action-btn \.hud-notice-outline svg,\s*\.game-gear-btn \.hud-notice-outline svg\s*\{[^}]*width:\s*116%/s,
    );
    expect(cssSrc).toContain(".nav-notif-dot");
    expect(cssSrc).toContain(".history-notif-dot");
  });

  it("level modal uses the shared phone window width", () => {
    expect(cssSrc).toMatch(
      /\.ach-map-modal,\s*\.lvl-modal \{\s*flex: 1 1 auto;\s*width: auto;\s*max-width: none;\s*margin-left: max\(12px, env\(safe-area-inset-left, 0px\)\);/,
    );
    expect(cssSrc).toMatch(/--game-card-w:\s*min\(336px, 72vw\)/);
    expect(cssSrc).toMatch(/\.lvl-modal \{[\s\S]*?width: var\(--game-card-w\)/);
    expect(cssSrc).toMatch(/\.lvl-modal-bar \{\s*width: 100%;/);
  });

  it("keeps landscape phone windows at their own width and caps the height", () => {
    expect(cssSrc).not.toMatch(
      /@media \(max-width: 520px\), \(max-width: 900px\) and \(max-height: 500px\)/,
    );
    const portrait = cssSrc.indexOf("@media (max-width: 520px)");
    const landscape = cssSrc.indexOf(
      "@media (max-width: 900px) and (max-height: 500px)",
    );
    expect(portrait).toBeGreaterThan(-1);
    expect(landscape).toBeGreaterThan(portrait);
    const portraitBlock = cssSrc.slice(portrait, landscape);
    expect(portraitBlock).toContain(".lb-modal");
    expect(portraitBlock).toContain(".streak-widget-modal");
    expect(portraitBlock).toContain("max-width: none");
    const landscapeBlock = cssSrc.slice(landscape);
    expect(landscapeBlock).toContain(".field-guide-modal");
    expect(landscapeBlock).toContain(".inc-modal");
    expect(landscapeBlock).toContain(".lb-modal");
    expect(landscapeBlock).toContain(".ach-map-modal");
    expect(landscapeBlock).toContain(".lvl-modal");
    expect(landscapeBlock).toContain(".streak-widget-modal");
    expect(landscapeBlock).toContain("max-height: calc(");
    expect(landscapeBlock).toContain("100dvh");
    expect(landscapeBlock).not.toContain("max-width: none");
    expect(landscapeBlock).not.toContain("width: auto");
    expect(landscapeBlock).toContain("--game-card-w: 257px");
    expect(landscapeBlock).toContain("zoom: 0.612");
    expect(landscapeBlock.replace("zoom: 0.612", "")).not.toContain("zoom:");
    expect(landscapeBlock).not.toContain("transform: scale");
  });

  it("level HUD is a horizontal number + XP bar, not a diamond", () => {
    expect(lvlSrc).toContain("getLevelProgress");
    expect(lvlSrc).toContain("lvl-xp-track");
    expect(lvlSrc).toContain("lvl-xp-fill");
    expect(lvlSrc).toContain("data-level-xp-bar");
    expect(lvlSrc).not.toContain("const SW = 1.05");
    expect(lvlSrc).toContain("lvl-badge-hex");
    expect(lvlSrc).not.toContain("УРОВЕНЬ");
    expect(cssSrc).toContain('rgba(255, 248, 236, 0.92)');
    expect(cssSrc).toMatch(/\.lvl-badge-num\s*\{[\s\S]*?#2f5c0e/);
    expect(cssSrc).not.toContain("drop-shadow(0 0 10px");
  });

  it("tutorial achievement «Пройти обучение» + blink after dismiss", () => {
    expect(catalogSrc).toContain('id: "tutorial_1"');
    expect(catalogSrc).toContain("Пройти обучение");
    expect(catalogSrc).toContain('countKey: "tutorial_done"');
    expect(catalogSrc).toMatch(/tutorial_1[\s\S]*?rewardKind:\s*"none"/);
    expect(achSrc).toContain('export { ACHIEVEMENTS } from "@/lib/achievements"');
    expect(pageSrc).toContain("checkPendingAchievements()");
    expect(pageSrc).toMatch(
      /finishV3FarmTutorial[\s\S]*?checkPendingAchievements\(\)/,
    );
    expect(pageSrc).toMatch(
      /useEffect\(\(\) => \{\s*if \(!tutorialDone\) return;\s*checkPendingAchievements\(\);/,
    );
  });
});
