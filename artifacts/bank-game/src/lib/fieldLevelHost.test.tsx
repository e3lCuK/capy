import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const root = resolve(__dirname, "..");
const pageSrc = readFileSync(resolve(root, "pages/GamePage.tsx"), "utf8");
const cssSrc = readFileSync(resolve(root, "bank.css"), "utf8");
const widgetSrc = readFileSync(resolve(root, "components/LevelWidget.tsx"), "utf8");

describe("field level host (capital top-left, buttons left and vertically centered)", () => {
  it("LevelWidget is mounted on the play field", () => {
    expect(pageSrc).toContain('data-field-level-host="true"');
    expect(pageSrc).toContain("<LevelWidget");
    expect(pageSrc).not.toContain("game-topbar-col-mid");
    expect(pageSrc).not.toContain("game-left-widgets");
    expect(pageSrc).not.toContain('className="game-top-bar"');

    const fieldIdx = pageSrc.indexOf('data-field-level-host="true"');
    const levelIdx = pageSrc.indexOf("<LevelWidget");
    const gameAreaIdx = pageSrc.indexOf("PLAY FIELD");
    expect(fieldIdx).toBeGreaterThan(gameAreaIdx);
    expect(levelIdx).toBeGreaterThan(gameAreaIdx);
    expect(fieldIdx).toBeGreaterThan(levelIdx);
  });

  it("XP popup sits under the level HUD, before the vault", () => {
    expect(pageSrc).toContain("data-field-level-xp-popup");
    expect(pageSrc).toContain("field-level-xp-popup");
    expect(pageSrc).toContain("data-field-level-badge-stack");
    const hostIdx = pageSrc.indexOf('data-field-level-host="true"');
    const stackIdx = pageSrc.indexOf("data-field-level-badge-stack");
    const xpIdx = pageSrc.indexOf("data-field-level-xp-popup");
    const vaultIdx = pageSrc.indexOf("<VaultWidget");
    const worldIdx = pageSrc.indexOf('data-field-world="true"');
    const hudIdx = pageSrc.indexOf('data-field-hud="true"');
    expect(xpIdx).toBeGreaterThan(stackIdx);
    expect(hostIdx).toBeGreaterThan(xpIdx);
    expect(vaultIdx).toBeGreaterThan(worldIdx);
    expect(vaultIdx).toBeLessThan(hudIdx);
    expect(hostIdx).toBeGreaterThan(hudIdx);
    expect(pageSrc).toContain('data-vault-field-host="true"');
    expect(cssSrc).toContain(".field-level-badge-stack");
    expect(cssSrc).toMatch(
      /\.field-level-badge-stack\s*\{[^}]*left:\s*50%/s,
    );
    expect(cssSrc).toMatch(
      /\.field-level-badge-stack\s*\{[^}]*transform:\s*translateX\(-50%\)/s,
    );
    expect(cssSrc).toMatch(
      /\.lvl-xp-popup-slot\s*\{[^}]*top:\s*calc\(100%\s*\+\s*1px\)/s,
    );
    expect(cssSrc).toMatch(
      /\.lvl-xp-popup-slot\s*\{[^}]*left:\s*0/s,
    );
    expect(cssSrc).toMatch(
      /\.lvl-xp-popup-slot\s*\{[^}]*transform:\s*translateX\(-50%\)/s,
    );
    expect(cssSrc).not.toMatch(
      /\.field-level-xp-popup\s*\{[^}]*clamp\(28px,\s*8\.2cqi,\s*36px\)/s,
    );
    expect(widgetSrc).toContain("data-xp-popup-slot");
    expect(widgetSrc).toContain("getBoundingClientRect");
    expect(widgetSrc).toContain('querySelector("[data-field-level-xp-popup]")');
    const xpMotion = pageSrc.slice(
      pageSrc.indexOf("data-field-level-xp-popup"),
      pageSrc.indexOf("data-xp-popup-star"),
    );
    expect(xpMotion).toContain("{...REWARD_CREDIT_FLOAT}");
    expect(xpMotion).not.toContain('x: "-50%"');
    // Cream pill like apple / income; the float rises, it does not drop.
    expect(cssSrc).toMatch(
      /\.field-level-xp-popup\s*\{[^}]*background:\s*rgba\(255,\s*248,\s*236/s,
    );
    expect(cssSrc).toMatch(
      /\.field-level-xp-popup\s*\{[^}]*min-height:\s*20px/s,
    );
    expect(pageSrc).toContain("exit={{ opacity: 0, y: -4");
    expect(pageSrc).not.toContain("y: 18");
    expect(pageSrc).toContain('data-xp-popup-star="true"');
    expect(pageSrc).toContain("credit-xp-icon.webp");
    expect(pageSrc).toContain("REWARD_CREDIT_FLOAT");
  });

  it("CSS pins the capital chip top-left and the buttons on the left middle", () => {
    expect(cssSrc).toContain(".field-level-host");
    expect(cssSrc).toContain("--hud-inset");
    expect(cssSrc).toContain("--hud-gear-size");
    expect(cssSrc).toContain("--hud-scale");
    expect(cssSrc).toContain("--hud-row-h");
    expect(cssSrc).toContain("translateY(calc((var(--hud-row-h) - 100%) / 2))");
    expect(pageSrc).not.toContain('data-field-hud-center="true"');
    expect(pageSrc).toContain('data-field-capital-total="true"');
    expect(pageSrc).toContain("formatFarmCapitalAmount(farmCapital.total)");
    expect(pageSrc).toContain("capital-total-banner.webp");
    expect(pageSrc).not.toContain("field-capital-total-icon");
    expect(pageSrc).toContain("credit-coin-icon.webp");
    expect(cssSrc).toMatch(
      /\.field-capital-total\s*\{[^}]*top:\s*max\(var\(--hud-inset/s,
    );
    expect(cssSrc).toMatch(
      /\.field-capital-total\s*\{[^}]*left:\s*max\(var\(--hud-inset/s,
    );
    expect(cssSrc).toMatch(
      /\.field-level-badge-stack\s*\{[^}]*left:\s*50%/s,
    );
    expect(cssSrc).toMatch(
      /\.field-level-host,\s*\.field-account-host\s*\{[^}]*flex-direction:\s*column/s,
    );
    expect(cssSrc).toMatch(
      /\.field-level-host\s*\{[^}]*align-items:\s*flex-start/s,
    );
    expect(cssSrc).toMatch(
      /\.field-level-host,\s*\.field-account-host\s*\{[^}]*width:\s*var\(--hud-gear-size/s,
    );
    expect(cssSrc).toMatch(
      /\.field-level-host,\s*\.field-account-host\s*\{[^}]*top:\s*50%/s,
    );
    expect(cssSrc).toMatch(
      /\.field-level-host\s*\{[^}]*left:\s*max\(var\(--hud-inset/s,
    );
    expect(cssSrc).toMatch(
      /\.field-level-host,\s*\.field-account-host\s*\{[^}]*transform:\s*translateY\(-50%\)/s,
    );
    expect(cssSrc).toMatch(
      /\.field-capital-total\s*\{[^}]*z-index:\s*90/,
    );
    expect(cssSrc).not.toMatch(/@media \(max-width: 880px\)/);
    const narrowAt = cssSrc.indexOf("@media (max-width: 900px)");
    const centeredAt = cssSrc.indexOf(".field-level-badge-stack {\n  position: absolute;");
    expect(narrowAt).toBeGreaterThan(centeredAt);
    expect(cssSrc).toMatch(
      /@media \(max-width: 900px\)[\s\S]*?\.field-hud\s*\{[^}]*display:\s*flex/s,
    );
    expect(cssSrc).toMatch(
      /@media \(max-width: 900px\)[\s\S]*?\.field-level-badge-stack\s*\{[^}]*left:\s*clamp\(/s,
    );
    expect(cssSrc).toMatch(
      /@media \(max-width: 900px\)[\s\S]*?\.field-level-badge-stack\s*\{[^}]*transform:\s*none/s,
    );
    expect(cssSrc).toMatch(
      /@media \(max-width: 900px\)[\s\S]*?\.lvl-xp-track\s*\{[^}]*width:\s*var\(--level-bar-w\)/s,
    );
    expect(cssSrc).toMatch(
      /@media \(max-width: 900px\)[\s\S]*?\.lvl-xp-track\s*\{[^}]*height:\s*var\(--hud-xp-h\)/s,
    );
    expect(cssSrc).toMatch(
      /@media \(max-width: 900px\)[\s\S]*?--level-bar-w:\s*min\(var\(--level-bar-target\), max\(0px, var\(--level-bar-room\)\)\)/,
    );
    expect(cssSrc).toMatch(
      /\.game-gear-btn\s*\{[\s\S]*?width:\s*var\(--hud-gear-size/,
    );
    expect(cssSrc).toMatch(
      /\.game-gear-btn\s*\{[\s\S]*?height:\s*var\(--hud-gear-size/,
    );
    expect(cssSrc).toContain(".lvl-xp-track");
    expect(cssSrc).toContain(".lvl-xp-fill");
    expect(cssSrc).toContain(".lvl-badge-num");
    expect(cssSrc).toMatch(
      /\.lvl-badge-hex\s*\{[\s\S]*?width:\s*calc\(var\(--hud-row-h\) \* 167 \/ 192\)/,
    );
    expect(cssSrc).toMatch(
      /@media \(max-width: 900px\) and \(max-height: 500px\) \{\s*\.game-area \{\s*--hud-gear-size:\s*calc\(clamp\(32px, 9\.2cqi, 44px\) \* 0\.82\);/,
    );
    expect(cssSrc).toMatch(
      /@media \(max-width: 900px\) and \(max-height: 500px\)[\s\S]*?--level-bar-cap:\s*400px/,
    );
    expect(cssSrc).toMatch(
      /@media \(max-width: 900px\) and \(max-height: 500px\)[\s\S]*?\[data-debug-panel-toggle="true"\]::before\s*\{[^}]*width:\s*44px;/,
    );
    const widgetSrc = readFileSync(resolve(root, "components/LevelWidget.tsx"), "utf8");
    expect(widgetSrc).toContain("lvl-badge-hex");
    expect(widgetSrc).toContain("level-badge-hex.webp");
    expect(widgetSrc).not.toContain("strokeLinejoin=\"round\"");
  });

  it("account column floats on the field (no topbar)", () => {
    expect(pageSrc).toContain('data-field-settings="true"');
    expect(pageSrc).toContain('className="field-account-host"');
    expect(pageSrc).not.toContain("data-topbar-settings");
    expect(pageSrc).not.toContain('data-settings-gear="true"');
    expect(cssSrc).toMatch(
      /\.field-level-host,\s*\.field-account-host\s*\{[^}]*top:\s*50%/,
    );
    expect(cssSrc).toMatch(
      /\.field-level-host,\s*\.field-account-host\s*\{[^}]*transform:\s*translateY\(-50%\)/,
    );
    expect(cssSrc).toMatch(
      /\.field-level-host,\s*\.field-account-host\s*\{[^}]*width:\s*var\(--hud-gear-size/,
    );
    expect(cssSrc).toMatch(
      /\.field-level-host,\s*\.field-account-host\s*\{[^}]*gap:\s*max\(var\(--hud-gear-gap/,
    );
  });

  it("history, rating, achievements, and the guide sit in the left column", () => {
    expect(pageSrc).toContain('data-field-guide-btn="true"');
    expect(pageSrc).toContain("field-level-guide-btn");
    expect(pageSrc).toContain('aria-label="Справочник"');
    expect(pageSrc).toContain("hud-book.webp");
    expect(pageSrc).not.toContain('data-tree-stages-btn="true"');
    expect(pageSrc).not.toContain('data-field-vault-btn="true"');
    expect(pageSrc).not.toContain('data-field-flask-help-btn="true"');
    expect(pageSrc).toContain('data-field-rating-btn="true"');
    expect(pageSrc).toContain("field-level-rating-btn");
    expect(pageSrc).not.toContain('data-field-shop-btn="true"');
    expect(pageSrc).not.toContain("field-level-shop-btn");
    expect(pageSrc).toContain('data-field-history-btn="true"');
    expect(pageSrc).toContain("field-level-history-btn");
    expect(pageSrc).toContain('aria-label="История начислений"');
    expect(pageSrc).toContain("setShowDepositInfo(true)");
    expect(pageSrc).toContain("hud-scroll.webp");
    expect(pageSrc).toContain('data-field-achievements-btn="true"');
    expect(pageSrc).toContain("field-level-achievements-btn");
    expect(pageSrc).toContain('aria-label="Достижения"');
    expect(pageSrc).toContain("hud-medal.webp");
    const hostIdx = pageSrc.indexOf('data-field-level-host="true"');
    const guideIdx = pageSrc.indexOf('data-field-guide-btn="true"');
    const ratingIdx = pageSrc.indexOf('data-field-rating-btn="true"');
    const historyIdx = pageSrc.indexOf('data-field-history-btn="true"');
    const achBtnIdx = pageSrc.indexOf('data-field-achievements-btn="true"');
    const vaultIdx = pageSrc.indexOf('data-vault-field-host="true"');
    const worldIdx = pageSrc.indexOf('data-field-world="true"');
    const hudIdx = pageSrc.indexOf('data-field-hud="true"');
    expect(guideIdx).toBeGreaterThan(-1);
    expect(historyIdx).toBeGreaterThan(hostIdx);
    expect(ratingIdx).toBeGreaterThan(historyIdx);
    expect(achBtnIdx).toBeGreaterThan(ratingIdx);
    expect(guideIdx).toBeGreaterThan(achBtnIdx);
    expect(vaultIdx).toBeGreaterThan(worldIdx);
    expect(vaultIdx).toBeLessThan(hudIdx);
    expect(achBtnIdx).toBeGreaterThan(hudIdx);
    expect(cssSrc).toMatch(
      /\.field-level-host,\s*\.field-account-host\s*\{[^}]*top:\s*50%/,
    );
    expect(cssSrc).toMatch(
      /\.field-level-host,\s*\.field-account-host\s*\{[^}]*transform:\s*translateY\(-50%\)/,
    );
    expect(cssSrc).toMatch(
      /\.field-level-host \.field-level-guide-btn[\s\S]*?pointer-events:\s*auto/,
    );
    expect(cssSrc).not.toMatch(
      /\.field-level-guide-btn\s*\{[^}]*bottom:\s*max\(var\(--hud-inset/s,
    );
    expect(cssSrc).toContain(".field-level-achievements-btn");
    expect(cssSrc).toMatch(
      /\.field-level-host \.field-level-history-btn[\s\S]*?pointer-events:\s*auto/,
    );
    expect(cssSrc).toMatch(
      /\.field-level-host \.field-level-achievements-btn[\s\S]*?pointer-events:\s*auto/,
    );
    expect(pageSrc).toContain("notice={historyNotif}");
    expect(cssSrc).toContain(".hud-notice-outline");
    expect(cssSrc).not.toContain(".field-level-history-notif");
    const ratingBtn = pageSrc.slice(
      pageSrc.indexOf('data-field-rating-btn="true"'),
      pageSrc.indexOf('data-field-achievements-btn="true"'),
    );
    expect(ratingBtn).not.toContain("HudNoticeOutline");
    const guideBtn = pageSrc.slice(guideIdx, guideIdx + 700);
    expect(guideBtn).not.toContain("HudNoticeOutline");
    expect(cssSrc).toMatch(/\.game-gear-btn\s*\{[\s\S]*?border:\s*none/);
  });
});
