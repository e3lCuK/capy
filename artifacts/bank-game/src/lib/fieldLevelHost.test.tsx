import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const root = resolve(__dirname, "..");
const pageSrc = readFileSync(resolve(root, "pages/GamePage.tsx"), "utf8");
const cssSrc = readFileSync(resolve(root, "bank.css"), "utf8");

describe("field level host (buttons top-left, level top-center)", () => {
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
    expect(levelIdx).toBeGreaterThan(fieldIdx);
  });

  it("XP popup sits under the level HUD, before the vault", () => {
    expect(pageSrc).toContain("data-field-level-xp-popup");
    expect(pageSrc).toContain("field-level-xp-popup");
    expect(pageSrc).toContain("data-field-level-badge-stack");
    const hostIdx = pageSrc.indexOf('data-field-level-host="true"');
    const stackIdx = pageSrc.indexOf("data-field-level-badge-stack");
    const xpIdx = pageSrc.indexOf("data-field-level-xp-popup");
    const vaultIdx = pageSrc.indexOf("<VaultWidget");
    expect(stackIdx).toBeGreaterThan(hostIdx);
    expect(xpIdx).toBeGreaterThan(stackIdx);
    expect(vaultIdx).toBeGreaterThan(xpIdx);
    expect(pageSrc).toContain('data-vault-field-host="true"');
    expect(cssSrc).toContain(".field-level-badge-stack");
    expect(cssSrc).toMatch(
      /\.field-level-badge-stack\s*\{[^}]*left:\s*50%/s,
    );
    expect(cssSrc).toMatch(
      /\.field-level-badge-stack\s*\{[^}]*transform:\s*translateX\(-50%\)/s,
    );
    expect(cssSrc).toMatch(
      /\.field-level-xp-popup\s*\{[^}]*top:\s*calc\(100%\s*\+\s*1px\)/s,
    );
    // Cream pill like apple / income; exit goes up (y: -4), not down.
    expect(cssSrc).toMatch(
      /\.field-level-xp-popup\s*\{[^}]*background:\s*rgba\(255,\s*248,\s*236/s,
    );
    expect(pageSrc).toContain("exit={{ opacity: 0, y: -4");
    expect(pageSrc).not.toContain("y: 18");
    // Star icon stays in the XP flash (same family as apple / income icons).
    expect(pageSrc).toContain('data-xp-popup-star="true"');
    expect(pageSrc).toContain("<Star");
  });

  it("CSS pins buttons top-left and the level HUD top-center with HUD inset/scale", () => {
    expect(cssSrc).toContain(".field-level-host");
    expect(cssSrc).toContain("--hud-inset");
    expect(cssSrc).toContain("--hud-gear-size");
    expect(cssSrc).toContain("--hud-scale");
    expect(cssSrc).toMatch(
      /\.field-level-host\s*\{[^}]*top:\s*max\(var\(--hud-inset/s,
    );
    expect(cssSrc).toMatch(
      /\.field-level-host\s*\{[^}]*left:\s*max\(var\(--hud-inset/s,
    );
    expect(cssSrc).toMatch(
      /\.field-level-badge-stack\s*\{[^}]*top:\s*max\(var\(--hud-inset/s,
    );
    expect(cssSrc).toMatch(/\.field-level-badge-stack\s*\{[^}]*left:\s*50%/s);
    expect(cssSrc).toMatch(
      /\.field-level-badge-stack\s*\{[^}]*z-index:\s*90/,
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
  });

  it("settings gear floats on the field (no topbar)", () => {
    expect(pageSrc).toContain('data-field-settings="true"');
    expect(pageSrc).not.toContain("data-topbar-settings");
  });

  it("tree stages, rating, vault, income history, and achievements sit top-left", () => {
    expect(pageSrc).toContain('data-tree-stages-btn="true"');
    expect(pageSrc).toContain("field-level-stages-btn");
    expect(pageSrc).toContain('data-field-rating-btn="true"');
    expect(pageSrc).toContain("field-level-rating-btn");
    expect(pageSrc).not.toContain('data-field-shop-btn="true"');
    expect(pageSrc).not.toContain("field-level-shop-btn");
    expect(pageSrc).toContain('data-field-vault-btn="true"');
    expect(pageSrc).toContain("field-level-vault-btn");
    expect(pageSrc).toContain('data-field-history-btn="true"');
    expect(pageSrc).toContain("field-level-history-btn");
    expect(pageSrc).toContain('aria-label="История начислений"');
    expect(pageSrc).toContain("setShowDepositInfo(true)");
    expect(pageSrc).toContain("<ScrollText");
    expect(pageSrc).toContain('data-field-achievements-btn="true"');
    expect(pageSrc).toContain("field-level-achievements-btn");
    expect(pageSrc).toContain('aria-label="Достижения"');
    expect(pageSrc).toContain("<Medal");
    const hostIdx = pageSrc.indexOf('data-field-level-host="true"');
    const stagesIdx = pageSrc.indexOf('data-tree-stages-btn="true"');
    const ratingIdx = pageSrc.indexOf('data-field-rating-btn="true"');
    const vaultHelpIdx = pageSrc.indexOf('data-field-vault-btn="true"');
    const historyIdx = pageSrc.indexOf('data-field-history-btn="true"');
    const achBtnIdx = pageSrc.indexOf('data-field-achievements-btn="true"');
    const vaultIdx = pageSrc.indexOf('data-vault-field-host="true"');
    expect(stagesIdx).toBeGreaterThan(hostIdx);
    expect(ratingIdx).toBeGreaterThan(stagesIdx);
    expect(vaultHelpIdx).toBeGreaterThan(ratingIdx);
    expect(historyIdx).toBeGreaterThan(vaultHelpIdx);
    expect(achBtnIdx).toBeGreaterThan(historyIdx);
    expect(vaultIdx).toBeGreaterThan(achBtnIdx);
    expect(cssSrc).toContain(".field-level-achievements-btn");
    expect(cssSrc).toMatch(
      /\.field-level-host \.field-level-history-btn[\s\S]*?pointer-events:\s*auto/,
    );
    expect(cssSrc).toMatch(
      /\.field-level-host \.field-level-achievements-btn[\s\S]*?pointer-events:\s*auto/,
    );
    expect(cssSrc).toContain(".field-level-history-notif");
    expect(cssSrc).toMatch(/\.game-gear-btn\s*\{[\s\S]*?border:\s*none/);
  });
});
