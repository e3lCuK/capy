import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import AppleTreeWindow from "@/components/v2/AppleTreeWindow";

const pageSrc = readFileSync(resolve(__dirname, "../../pages/GamePage.tsx"), "utf8");
const cssSrc = readFileSync(resolve(__dirname, "../../bank.css"), "utf8");

function render(overrides: Record<string, unknown> = {}) {
  return renderToStaticMarkup(
    createElement(AppleTreeWindow, {
      title: "Яблоня II",
      investedLabel: "100 029 ₽",
      onClose: () => {},
      rootSeconds: 11,
      reserveSeconds: 5,
      appleProgress: 16,
      onActivate: () => {},
      onCollectCell: () => {},
      ...overrides,
    }),
  );
}

describe("AppleTreeWindow", () => {
  it("uses the warehouse frame as an apple window without warehouse tabs", () => {
    const html = render();
    expect(html).toContain('data-apple-tree-window="true"');
    expect(html).toContain("warehouse-window");
    expect(html).toContain("Яблоня II");
    expect(html).toContain("apple-tree-stage1-bare.webp");
    expect(html).toContain("Вложено");
    expect(html).toContain("100 029 ₽");
    expect(html).toContain("Накопление энергии");
    expect(html).toContain('data-warehouse-energy-cell="4"');
    expect(html).not.toContain('data-warehouse-energy-cell="5"');
    expect(html).toContain("Накоплено");
    expect(html).toContain("5 / 25 с");
    expect(html).toContain("Прогресс до следующего яблока");
    expect(html).toContain("16 / 100");
    expect(html).toContain("warehouse-apple.webp");
    expect(html).toContain("apple-activate-icon.webp");
    expect(html).toContain("Ухаживать");
    expect(html).not.toContain("Энергия");
    expect(html).not.toContain("Ресурсы");
    expect(html).not.toContain("Склад");
    expect(html).not.toContain("шестер");
    expect(html).not.toContain("warehouse-activate-gear.webp");
  });

  it("keeps an empty cell in place and pulses only cells that hold energy", () => {
    const html = render();
    expect(html).toContain('data-warehouse-energy-cell="0"');
    expect(html).toContain('data-warehouse-energy-stage="5"');
    expect(html).toContain('data-warehouse-energy-stage="1"');
    expect(html).toContain("warehouse-energy-cell--pulse");
    expect(html).toContain('data-warehouse-activate-ready="true"');
  });

  it("is wired to the tree capital and sun energy, not the chest", () => {
    expect(pageSrc).toContain("<AppleTreeWindow");
    expect(pageSrc).toContain("farmCapital.tree");
    expect(pageSrc).toContain('transferV3RootSegment("sun"');
    expect(pageSrc).toContain('handleStartV3CareActivity("sun")');
    expect(pageSrc).toContain("tutorialBoost={tutorialAppleAccel");
    expect(pageSrc).toContain("boostTutorialApple");
    expect(pageSrc).toContain("appleProgress={appleProgress}");
    expect(pageSrc).not.toContain("onCapitalClick");
    expect(cssSrc).toContain('data-apple-window="true"');
    expect(cssSrc).toContain("width: min(420px, 90vw)");
    expect(cssSrc).toContain("max(12px, env(safe-area-inset-left, 0px))");
    expect(cssSrc).toMatch(
      /\.warehouse-window,\s*\.farm-capital-board \{\s*width: 100%;\s*max-width: none;/,
    );
    expect(cssSrc).toContain("overflow-y: auto");
    expect(cssSrc).toMatch(/\.warehouse-window-close::before[\s\S]*?width:\s*55px/);
    expect(cssSrc).toMatch(
      /\.game-gear-btn\[data-settings-gear="true"\]::before[\s\S]*?width:\s*44px/,
    );
    expect(render()).not.toContain("data-apple-tutorial-rocket");
  });

  it("warns above the button when the warehouse is full and still allows the activity", () => {
    const full = render({ warehouseFull: true, activateDisabled: false });
    expect(full).toContain('data-warehouse-full-warning="true"');
    expect(full).toContain("Склад заполнен! Ресурсы могут быть потеряны");
    expect(full).toContain('data-warehouse-activate-ready="true"');
    expect(full).not.toContain("disabled");
    expect(render()).not.toContain("data-warehouse-full-warning");
  });

  it("shows the tutorial rocket only while the accelerator is offered", () => {
    const html = render({ tutorialBoost: "ready", rootSeconds: 0 });
    expect(html).toContain('data-apple-tutorial-rocket="true"');
    expect(html).toContain('data-apple-tutorial-rocket-state="ready"');
    expect(html).toContain("warehouse-tutorial-rocket--pulse");
    expect(html).toContain("tutorial-rocket.webp");
    const hidden = render({ rootSeconds: 0 });
    expect(hidden).not.toContain("data-apple-tutorial-rocket");
  });
});
