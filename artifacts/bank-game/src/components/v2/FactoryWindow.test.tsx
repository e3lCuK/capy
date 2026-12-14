import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import FactoryWindow from "@/components/v2/FactoryWindow";

const pageSrc = readFileSync(resolve(__dirname, "../../pages/GamePage.tsx"), "utf8");
const cssSrc = readFileSync(resolve(__dirname, "../../bank.css"), "utf8");

function render() {
  return renderToStaticMarkup(
    createElement(FactoryWindow, {
      title: "Завод II",
      investedLabel: "100 029 ₽",
      onClose: () => {},
      rootSeconds: 11,
      reserveSeconds: 5,
      juiceProgress: 16,
      juiceGain: 1,
      warehouseApples: 3,
      loadedApples: 2.4,
      maxLoad: 6,
      cellCapacity: 2,
      cells: [2, 0.4, 0],
      onFill: () => {},
      onActivate: () => {},
      onCollectCell: () => {},
    }),
  );
}

describe("FactoryWindow", () => {
  it("uses the warehouse frame for the factory object", () => {
    const html = render();
    expect(html).toContain('data-factory-object-window="true"');
    expect(html).toContain("warehouse-window");
    expect(html).toContain("Завод II");
    expect(html).toContain("factory-field.webp");
    expect(html).toContain("Вложено");
    expect(html).toContain("100 029 ₽");
    expect(html).toContain("Накопление энергии");
    expect(html).toContain('data-warehouse-energy-cell="4"');
    expect(html).not.toContain('data-warehouse-energy-cell="5"');
    expect(html).toContain("Накоплено");
    expect(html).toContain("5 / 25 с");
    expect(html).toContain("Прогресс до следующего сока");
    expect(html.indexOf("Сырьё")).toBeLessThan(
      html.indexOf("Прогресс до следующего сока"),
    );
    expect(html).toContain("16 / 100");
    expect(html).not.toContain('data-production-progress-gain="true"');
    const withGain = renderToStaticMarkup(
      createElement(FactoryWindow, {
        title: "Завод II",
        investedLabel: "100 029 ₽",
        onClose: () => {},
        reserveSeconds: 5,
        juiceProgress: 16,
        progressGain: 1.5,
        warehouseApples: 3,
        loadedApples: 2.4,
        maxLoad: 6,
        cellCapacity: 2,
        cells: [2, 0.4, 0],
        onFill: () => {},
        onActivate: () => {},
      }),
    );
    expect(withGain).toContain("16 / 100");
    expect(withGain).toContain('data-production-progress-gain="true"');
    expect(withGain).toContain("+150%");
    expect(withGain.indexOf("16 / 100")).toBeLessThan(
      withGain.indexOf("+150%"),
    );
    expect(withGain.split('data-production-progress-gain="true"').length).toBe(2);
    expect(html).toContain("factory-juice-icon.webp");
    expect(html).toContain("+1");
    expect(html).toContain("reward-credit-plain--juice");
    expect(html).toContain("reward-credit-juice-icon");
    expect(html).not.toContain("+1 сок");
    expect(html).toContain(">Сырьё<");
    expect(html).not.toContain("Сырьё завода");
    expect(html).not.toContain("2.4 / 6");
    expect(html).not.toContain("На складе");
    expect(html).toContain("Заполнить");
    expect(html).not.toContain("Заполнить все");
    expect(html).toContain("factory-charge-apple.webp");
    expect(html).toContain('data-factory-charge-cell="2"');
    expect(html).toContain('data-factory-charge-state="full"');
    expect(html).toContain('data-factory-charge-state="partial"');
    expect(html).toContain('data-factory-charge-state="empty"');
    expect(html).toContain('data-factory-charge-fill="20.00"');
    expect(html).toContain(">20%<");
    expect(html).toContain("factory-charge-cell-icon");
    expect(html).toContain("factory-fill-all-apple");
    expect(cssSrc).toMatch(
      /\.factory-charge-cells\s*\{[^}]*grid-template-columns:\s*repeat\(3,\s*minmax\(0,\s*1fr\)\)/,
    );
    expect(cssSrc).toMatch(
      /\.factory-fill-all::before\s*\{[^}]*farm-capital-confirm\.webp/,
    );
    expect(html).toContain("warehouse-apple.webp");
    expect(html).toContain("factory-activate-juice.webp");
    expect(html).toContain("Произвести");
    expect(html).not.toContain('data-tutorial-factory-charge="true"');
    expect(cssSrc).toContain("transition: height 420ms ease");
    expect(cssSrc).toContain(".factory-fill-all:disabled");
    expect(cssSrc).toContain(".warehouse-window-activate:disabled");
    expect(html).not.toContain("Энергия");
    expect(html).not.toContain("Ресурсы");
    expect(html).not.toContain("Склад I");
  });

  it("keeps the tutorial rocket clickable when the row is already full", () => {
    const html = renderToStaticMarkup(
      createElement(FactoryWindow, {
        title: "Завод I",
        investedLabel: "1 000 ₽",
        onClose: () => {},
        rootSeconds: 25,
        reserveSeconds: 0,
        juiceProgress: 0,
        warehouseApples: 3,
        loadedApples: 0,
        maxLoad: 3,
        cellCapacity: 1,
        cells: [0, 0, 0],
        onFill: () => {},
        tutorialBoost: "ready",
        onTutorialBoost: () => {},
        onActivate: () => {},
        onCollectCell: () => {},
      }),
    );
    expect(html).toContain('data-factory-tutorial-rocket="true"');
    expect(html).toContain('data-factory-tutorial-rocket-state="ready"');
  });

  it("is wired to juice capital, the water root, and the existing water activity", () => {
    expect(pageSrc).toContain("<FactoryWindow");
    expect(pageSrc).toContain("farmCapital.juice");
    expect(pageSrc).toContain('transferV3RootSegment("water"');
    expect(pageSrc).toContain('handleStartV3CareActivity("water")');
    expect(pageSrc).toContain("juiceProgress={displayedJuiceProgress}");
    expect(pageSrc).toContain("warehouseApples={warehouse.apples}");
    expect(pageSrc).toContain("maxLoad={factory.maxLoad}");
    expect(pageSrc).toContain("formatFactoryCharge(factory.loadedApples)");
    expect(pageSrc).toContain("api.fillFactory()");
    expect(cssSrc).toContain('data-factory-window="true"');
    expect(cssSrc).toContain("width: min(420px, 90vw)");
  });

  it("stretches object windows only on a portrait phone", () => {
    const portrait = cssSrc.indexOf("@media (max-width: 520px)");
    const landscape = cssSrc.indexOf(
      "@media (max-width: 900px) and (max-height: 500px)",
    );
    expect(portrait).toBeGreaterThan(-1);
    expect(landscape).toBeGreaterThan(portrait);
    const portraitBlock = cssSrc.slice(portrait, landscape);
    expect(portraitBlock).toMatch(
      /\.warehouse-window,\s*\.farm-capital-board \{\s*width: 100%;\s*max-width: none;/,
    );
    expect(portraitBlock).toContain('data-factory-window="true"');
    expect(portraitBlock).toMatch(
      /\[data-factory-window="true"\] \.v3-sky-row \{\s*align-items:\s*flex-start;/,
    );
    expect(cssSrc.slice(landscape)).not.toMatch(
      /\.warehouse-window,\s*\.farm-capital-board \{\s*width: 100%;\s*max-width: none;/,
    );
    expect(cssSrc).toMatch(
      /@media \(min-width: 720px\) and \(min-height: 501px\)[\s\S]*?\.warehouse-window,\s*\.farm-capital-board \{\s*zoom: 0\.624;[\s\S]*?\/ 0\.624/,
    );
    expect(cssSrc).toMatch(
      /@media \(max-width: 900px\) and \(max-height: 500px\)[\s\S]*?\.warehouse-window,\s*\.farm-capital-board \{\s*zoom: 0\.612;[\s\S]*?\/ 0\.612/,
    );
    expect(cssSrc).toMatch(
      /\.warehouse-window,\s*\.farm-capital-board \{[\s\S]*?max-height:\s*calc\(/,
    );
  });

  it("paints an open object window above the HUD chrome", () => {
    expect(cssSrc).toMatch(
      /\.game-area--v3-roots:is\(\s*\[data-apple-window="true"\],\s*\[data-field-mode="warehouse"\],\s*\[data-factory-window="true"\],\s*\[data-dvorishche-window="true"\]\s*\) \.v3-sky-row,\s*\.game-area--v3-roots \.v3-sky-row\[data-v3-sky-vault="true"\]\s*\{[\s\S]*?z-index:\s*400;/,
    );
    expect(cssSrc).toMatch(
      /\.field-level-host,\s*\.field-account-host\s*\{[^}]*z-index:\s*90;/,
    );
    expect(cssSrc).toMatch(
      /\.game-area \[data-dev-panel="true"\]\s*\{[\s\S]*?z-index:\s*270/,
    );
    expect(cssSrc).toMatch(
      /\.field-world,\s*\.field-hud\s*\{[^}]*position:\s*absolute;/,
    );
    expect(cssSrc).not.toMatch(
      /\.field-world,\s*\.field-hud\s*\{[^}]*(?:z-index|isolation|transform|opacity|filter)\s*:/,
    );
  });

  it("warns above Produce when the warehouse is full without disabling the button", () => {
    const html = renderToStaticMarkup(
      createElement(FactoryWindow, {
        title: "Завод II",
        investedLabel: "100 029 ₽",
        onClose: () => {},
        rootSeconds: 11,
        reserveSeconds: 5,
        juiceProgress: 16,
        warehouseApples: 0,
        loadedApples: 3,
        maxLoad: 3,
        cellCapacity: 1,
        cells: [1, 1, 1],
        warehouseFull: true,
        onFill: () => {},
        onActivate: () => {},
      }),
    );
    expect(html).toContain('data-warehouse-full-warning="true"');
    expect(html).toContain("Склад заполнен! Ресурсы могут быть потеряны");
    expect(html).toContain("Произвести");
    expect(html).toContain('data-warehouse-activate-ready="true"');
    expect(render()).not.toContain("data-warehouse-full-warning");
  });

  it("frames the raw cells and the fill button with the tutorial stroke", () => {
    const html = renderToStaticMarkup(
      createElement(FactoryWindow, {
        title: "Завод I",
        investedLabel: "1 000 ₽",
        onClose: () => {},
        rootSeconds: 0,
        reserveSeconds: 10,
        juiceProgress: 0,
        warehouseApples: 3,
        loadedApples: 0,
        maxLoad: 3,
        cellCapacity: 1,
        cells: [0, 0, 0],
        highlightCharge: true,
        activateDisabled: true,
        onFill: () => {},
        onActivate: () => {},
      }),
    );
    const frame = html.indexOf('data-tutorial-factory-charge="true"');
    const cells = html.indexOf('data-factory-charge-cells="true"');
    const fill = html.indexOf('data-factory-fill-all="true"');
    expect(frame).toBeGreaterThan(cells);
    expect(frame).toBeGreaterThan(fill);
    expect(html).toContain("tutorial-energy-card-frame");
    expect(html).toContain('disabled=""');
  });
});
