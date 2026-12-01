import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const root = resolve(__dirname, "..");
const pageSrc = readFileSync(resolve(root, "pages/GamePage.tsx"), "utf8");
const cssSrc = readFileSync(resolve(root, "bank.css"), "utf8");

describe("growth on play field", () => {
  it("topbar no longer has growth progress row / ?", () => {
    expect(pageSrc).not.toContain("progress-widget");
    expect(pageSrc).not.toContain('onClick={() => setShowTreeInfo(true)}>?</button>');
    expect(pageSrc).not.toContain("growth-label-wrap");
  });

  it("no permanent mm counter; rating lives under the level diamond", () => {
    expect(pageSrc).not.toContain("TreeGrowthBadge");
    expect(pageSrc).not.toContain("tree-growth-badge");
    expect(cssSrc).not.toContain(".tree-growth-badge-host");
    expect(pageSrc).toContain('data-field-guide-btn="true"');
    expect(pageSrc).toContain('data-field-rating-btn="true"');
    expect(pageSrc).not.toContain('data-field-vault-btn="true"');
    expect(pageSrc).toContain("setShowXpHistory(true)");
    expect(pageSrc).toContain("hud-trophy.webp");
    expect(pageSrc).toContain("rating-trophy.webp");
    expect(pageSrc).toContain("lb-modal-brand-name\">Рейтинг</span>");
    expect(pageSrc).not.toContain("🏆 Рейтинг");
    const historyIdx = pageSrc.indexOf('data-field-history-btn="true"');
    const ratingIdx = pageSrc.indexOf('data-field-rating-btn="true"');
    expect(ratingIdx).toBeGreaterThan(historyIdx);
    expect(pageSrc).toContain("setShowFieldGuide(true)");
    expect(pageSrc).toContain("showFieldGuide");
    expect(pageSrc).toContain("FieldGuideModal");
    expect(pageSrc).toContain("Справочник");
    expect(pageSrc).not.toContain("TREE_STAGE_GROWTH_HINT");
    expect(pageSrc).not.toContain("tree-stage-emoji");
    expect(cssSrc).toContain(".tree-stage-art");
    expect(cssSrc).not.toContain(".tree-stage-emoji");
    expect(pageSrc).toContain('"days" | "xp"');
    expect(pageSrc).not.toContain('"days" | "xp" | "growth"');
    expect(pageSrc).not.toContain("formatLbGrowth");
    expect(pageSrc).not.toContain('tab === "xp" ? "Опыта" : "Роста"');
    expect(pageSrc).toContain('tab === "days" ? "Дней"');
    expect(pageSrc).toContain("formatLbLoginDays(p.loginDays)");
    expect(pageSrc).not.toContain("Сессий");
    expect(pageSrc).not.toContain("formatLbSessions");
  });

  it("+мм shares one above-canopy host", () => {
    expect(cssSrc).not.toMatch(
      /\.game-tree-wrap\.tree-growing\s*\{\s*animation:\s*tree-growth-pulse/,
    );
    expect(cssSrc).toContain(
      ".game-tree-wrap.tree-growing .tree-wrapper",
    );
    expect(cssSrc).toContain(
      ".game-tree-wrap.tree-growing .growth-side-host",
    );
    expect(cssSrc).toContain(".tree-wrapper--hit");
    expect(cssSrc).toMatch(/\.growth-side-host\s*\{[^}]*left:\s*50%/s);
    expect(cssSrc).toMatch(
      /\.growth-side-host\s*\{[^}]*bottom:\s*var\(--growth-above-bottom/s,
    );
    expect(cssSrc).toMatch(
      /\.growth-side-host\s*\{[^}]*transform:\s*translateX\(-50%\)/s,
    );
    expect(pageSrc).toContain("growthAboveHostBottomPx");
    expect(cssSrc).toMatch(/\.growth-timer-row\s*\{[^}]*padding:\s*3px 7px/s);
    expect(cssSrc).toContain(".growth-mm-accrual");
    expect(pageSrc).toContain('data-growth-side-host="true"');
    expect(pageSrc).not.toContain('data-growth-timer="true"');
    expect(pageSrc).toContain('data-tree-growth-mm-popup="true"');
    expect(pageSrc).toContain("growth-mm-accrual-label");
    expect(pageSrc).toContain("growth-timer-leaf");
    expect(pageSrc).toContain("credit-growth-icon.webp");
    expect(pageSrc).toMatch(/growth-timer-leaf[\s\S]{0,220}growth-mm-art/);
    expect(pageSrc).toContain('className="growth-timer-row growth-mm-accrual"');
    expect(pageSrc).not.toContain("tree-growth-badge-popup");
    expect(cssSrc).toMatch(
      /:root\s*\{[\s\S]*?--v3-flask-font-size:\s*9px/,
    );
    expect(cssSrc).toMatch(
      /\.game-area\s*\{[\s\S]*?--v3-flask-font-size:\s*clamp\(7\.5px,\s*2\.2cqi,\s*9px\)/,
    );
    expect(cssSrc).toMatch(
      /\.field-caption-value,\s*\.field-caption-unit\s*\{[\s\S]*?font-size:\s*var\(--v3-flask-font-size/,
    );
    expect(cssSrc).toMatch(
      /\.growth-timer-time\s*\{[\s\S]*?font-size:\s*var\(--v3-flask-font-size/,
    );
    expect(cssSrc).toMatch(
      /\.growth-mm-accrual-label\s*\{[\s\S]*?font-size:\s*var\(--v3-flask-font-size/,
    );
    expect(cssSrc).toMatch(
      /\.field-caption-badge\s*\{[\s\S]*?align-items:\s*center/,
    );
    expect(cssSrc).toMatch(
      /\.field-caption-badge\s*\{[\s\S]*?justify-content:\s*center/,
    );
    expect(cssSrc).toMatch(
      /\.field-caption-badge\s*\{[\s\S]*?-webkit-appearance:\s*none/,
    );
  });
});
