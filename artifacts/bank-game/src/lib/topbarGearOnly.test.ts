import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const here = dirname(fileURLToPath(import.meta.url));
const page = readFileSync(join(here, "../pages/GamePage.tsx"), "utf8");
const settings = readFileSync(join(here, "../components/SettingsWidget.tsx"), "utf8");
const css = readFileSync(join(here, "../bank.css"), "utf8");
const bg = readFileSync(join(here, "../components/GameAreaBg.tsx"), "utf8");

describe("Stage 1 — no top nav; floating gear only", () => {
  it("1. no legacy status labels", () => {
    expect(page).not.toContain('"Готова"');
    expect(page).not.toContain("Мало энергии");
    expect(page).not.toContain("Можно начать");
    expect(page).not.toContain('"В процессе"');
    expect(page).not.toContain("Перезарядка");
    expect(page).not.toContain("Заберите награду");
    expect(page).not.toContain("Осталось:");
  });

  it("2. battery is not rendered", () => {
    expect(page).not.toContain("battery-svg");
    expect(css).not.toContain(".battery-svg");
  });

  it("3. SettingsWidget still renders", () => {
    expect(page).toContain("<SettingsWidget");
    expect(page).toContain('from "@/components/SettingsWidget"');
  });

  it("4. account buttons stay on the play field", () => {
    expect(page).toContain('className="field-account-host"');
    expect(page).toContain('data-field-settings="true"');
    expect(page).not.toContain('data-settings-gear="true"');
    expect(page).not.toContain("data-settings-dropdown");
    expect(settings).toContain('aria-label="Уведомления"');
    expect(settings).toContain('aria-label="Почта"');
    expect(settings).toContain('aria-label="Безопасность"');
    expect(settings).toContain('aria-label="Выход из аккаунта"');
    expect(page).toContain("<HudIconButton");
    expect(settings).toContain("<HudIconButton");
    expect(css).toMatch(/\.hud-icon-btn\s*\{[\s\S]*?width:\s*var\(--hud-gear-size/);
    expect(css).toMatch(/\.hud-icon-btn\s*\{[\s\S]*?height:\s*var\(--hud-gear-size/);
    // Cream shell, no rim (same language as the eye control).
    expect(css).toMatch(/\.game-gear-btn\s*\{[\s\S]*?border:\s*none/);
    expect(css).toMatch(/\.settings-action-btn\s*\{[\s\S]*?border:\s*none/);
    expect(css).toMatch(
      /\.settings-action-btn\s*\{[\s\S]*?width:\s*var\(--hud-gear-size/,
    );
    expect(css).toMatch(
      /\.settings-action-btn\s*\{[\s\S]*?height:\s*var\(--hud-gear-size/,
    );
    expect(css).toMatch(
      /\.settings-save-sm\s*\{[\s\S]*?width:\s*var\(--hud-gear-size/,
    );
    expect(css).toMatch(
      /\.settings-input\s*\{[\s\S]*?height:\s*var\(--hud-gear-size/,
    );
    expect(page).toContain("strokeWidth={2.25}");
  });

  it("5. Care v2 start/claim paths remain in GamePage", () => {
    expect(page).toContain("ENABLE_ECONOMY_V2_CARE");
    expect(page).toContain("startV2Care");
    expect(page).toContain("claimAll");
    expect(page).toContain("handleGoToRewards");
  });

  it("6. Tutorial flow remains", () => {
    expect(page).toContain("tutorialDone");
    expect(page).toContain("tutorialStep");
    expect(page).toContain("tutorial-farmer");
    expect(page).toContain('data-tutorial-farmer="true"');
  });

  it("7. top nav bar is removed; sky extends under floating gear", () => {
    expect(page).not.toContain('className="game-top-bar"');
    expect(page).not.toContain("data-topbar-settings");
    expect(page).not.toContain("game-topbar-col-settings");
    expect(page).not.toContain("game-session-status");
    expect(css).not.toContain(".game-session-status");
    expect(css).not.toContain(".session-status-badge");
    expect(css).toContain(".game-top-controls");
    expect(bg).not.toContain("game-area-bg-bush");
    expect(bg).not.toContain("BgBush");
    expect(css).toMatch(/\.game-area\s*\{[^}]*background:\s*#a0c250/s);
    expect(bg).not.toContain("BgSun");
    expect(bg).not.toContain("BgCloud");
    expect(bg).not.toContain("bg-sky-wash");
    expect(css).not.toContain("bg-cloud-drift-left");
    expect(css).not.toContain("bg-sun-pulse");
  });

  it("8. play field is solid grass — no sun, clouds, or sky wash", () => {
    expect(bg).toContain('className="game-area-bg-sky"');
    expect(bg).not.toContain("game-area-bg-ground");
    expect(css).toMatch(/\.game-area-bg-sky\s*\{[\s\S]*?background:\s*#a0c250/);
    expect(bg).not.toContain("BgSun");
    expect(bg).not.toContain("BgCloud");
    expect(bg).not.toContain("bg-sky-wash");
    expect(css).toContain("background: #a0c250");
  });
});

