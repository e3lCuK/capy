import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import WarehouseWindow from "@/components/v2/WarehouseWindow";
import { parseWarehousePublic } from "@/lib/warehouse";

const pageSrc = readFileSync(resolve(__dirname, "../../pages/GamePage.tsx"), "utf8");

const warehouse = parseWarehousePublic({
  capacity: 10,
  apples: 2,
  juice: 1,
  used: 3,
  stage: 1,
  gearCount: 0,
  gearProgress: 30,
});

function render(stockOpen: boolean) {
  return renderToStaticMarkup(
    createElement(WarehouseWindow, {
      title: "Склад I",
      investedLabel: "100 029 ₽",
      stockOpen,
      onShowEnergy: () => {},
      onShowResources: () => {},
      onClose: () => {},
      warehouse,
      onUseGear: () => {},
      reserveSeconds: 21,
      gearProgressPercent: 30,
      onActivate: () => {},
    }),
  );
}

describe("WarehouseWindow", () => {
  it("renders the energy page from the warehouse reference", () => {
    const html = render(false);
    expect(html).toContain('data-warehouse-window="true"');
    expect(html).toContain("Склад I");
    expect(html).toContain("Энергия");
    expect(html).toContain("Ресурсы");
    expect(html).toContain("Вложено");
    expect(html).toContain("100 029 ₽");
    expect(html).toContain("Накопление энергии");
    expect(html).toContain('data-warehouse-hourglass="true"');
    expect(html).toContain('data-warehouse-energy-cell="4"');
    expect(html).not.toContain('data-warehouse-energy-cell="5"');
    expect(html).toContain("Накоплено");
    expect(html).toContain("21 / 25 с");
    expect(html).toContain("warehouse-energy-cell--pulse");
    expect(html).not.toContain("warehouse-accumulated-cell");
    expect(html).toContain('data-warehouse-activate-ready="true"');
    expect(html).toContain("Создать");
    expect(html).not.toContain("data-warehouse-tutorial-rocket");
    expect(html).toContain("Прогресс до следующей шестерёнки");
    expect(html).toContain("30 / 100");
    expect(html).toContain('data-warehouse-gear="true"');
  });

  it("creates tutorial gears only after 25 collected seconds", () => {
    const props = {
      title: "Склад I",
      investedLabel: "100 000 ₽",
      stockOpen: false,
      onShowEnergy: () => {},
      onShowResources: () => {},
      onClose: () => {},
      warehouse,
      onUseGear: () => {},
      gearProgressPercent: 0,
      tutorialStock: true,
      onActivate: () => {},
    };
    const partial = renderToStaticMarkup(
      createElement(WarehouseWindow, { ...props, reserveSeconds: 20 }),
    );
    const full = renderToStaticMarkup(
      createElement(WarehouseWindow, { ...props, reserveSeconds: 25 }),
    );
    expect(partial).toContain('data-warehouse-activate-ready="false"');
    expect(full).toContain('data-warehouse-activate-ready="true"');
  });

  it("keeps the energy tab icon gold while cells follow capital", () => {
    const red = renderToStaticMarkup(
      createElement(WarehouseWindow, {
        title: "Склад I",
        investedLabel: "0 ₽",
        investedAmount: 0,
        stockOpen: false,
        onShowEnergy: () => {},
        onShowResources: () => {},
        onClose: () => {},
        warehouse,
        onUseGear: () => {},
        reserveSeconds: 0,
        gearProgressPercent: 0,
        onActivate: () => {},
      }),
    );
    const energyTab =
      red.match(/data-warehouse-tab="energy"[\s\S]*?<\/button>/)?.[0] ?? "";
    expect(energyTab).toContain("warehouse-lightning.webp");
    expect(energyTab).not.toContain("energy-lightning-red.webp");
    expect(red).toContain('data-energy-tone="red"');
    expect(red).toContain("energy-lightning-red.webp");
    expect(red).toContain("warehouse-hourglass-red.webp");
    expect(red).not.toContain("warehouse-hourglass.png");
    const gold = renderToStaticMarkup(
      createElement(WarehouseWindow, {
        title: "Склад I",
        investedLabel: "10 ₽",
        investedAmount: 10,
        stockOpen: false,
        onShowEnergy: () => {},
        onShowResources: () => {},
        onClose: () => {},
        warehouse,
        onUseGear: () => {},
        reserveSeconds: 0,
        gearProgressPercent: 0,
        onActivate: () => {},
      }),
    );
    expect(gold).toContain('data-energy-tone="gold"');
    expect(gold).toContain('data-hourglass-tone="gold"');
    expect(gold).not.toContain("energy-lightning-red.webp");
    expect(gold).toContain("warehouse-hourglass-gold.webp");
    expect(gold).not.toContain("warehouse-hourglass-red.webp");
  });

  it("pulses an energy cell once it holds at least one second", () => {
    const html = renderToStaticMarkup(
      createElement(WarehouseWindow, {
        title: "Склад I",
        investedLabel: "0",
        stockOpen: false,
        onShowEnergy: () => {},
        onShowResources: () => {},
        onClose: () => {},
        warehouse,
        onUseGear: () => {},
        rootSeconds: 1,
        reserveSeconds: 0,
        gearProgressPercent: 0,
        onActivate: () => {},
      }),
    );
    expect(html).toContain(
      'class="warehouse-energy-cell warehouse-energy-cell--partial warehouse-energy-cell--pulse" data-warehouse-energy-cell="0" data-warehouse-energy-fill="0.20" data-warehouse-energy-stage="1"',
    );
    expect(html).toContain('data-warehouse-energy-stage-fill="1"');
    expect(html).toContain(
      'class="warehouse-energy-cell warehouse-energy-cell--empty" data-warehouse-energy-cell="1" data-warehouse-energy-fill="0.00"',
    );
    expect(html).not.toContain("warehouse-energy-cell--empty warehouse-energy-cell--pulse");
  });

  it("makes every charged energy cell pressable, including a partial one", () => {
    const html = renderToStaticMarkup(
      createElement(WarehouseWindow, {
        title: "Склад I",
        investedLabel: "0",
        stockOpen: false,
        onShowEnergy: () => {},
        onShowResources: () => {},
        onClose: () => {},
        warehouse,
        onUseGear: () => {},
        rootSeconds: 11,
        reserveSeconds: 0,
        gearProgressPercent: 0,
        onActivate: () => {},
        onCollectCell: () => {},
      }),
    );
    expect(html).toContain('<button type="button" class="warehouse-energy-cell warehouse-energy-cell--full warehouse-energy-cell--pulse" data-warehouse-energy-cell="0"');
    expect(html).toContain('data-warehouse-energy-cell="0" data-warehouse-energy-fill="1.00" data-warehouse-energy-stage="5"');
    expect(html).toContain('<button type="button" class="warehouse-energy-cell warehouse-energy-cell--full warehouse-energy-cell--pulse" data-warehouse-energy-cell="1"');
    expect(html).toContain('<button type="button" class="warehouse-energy-cell warehouse-energy-cell--partial warehouse-energy-cell--pulse" data-warehouse-energy-cell="2"');
    expect(html).toContain('data-warehouse-energy-cell="2" data-warehouse-energy-fill="0.20" data-warehouse-energy-stage="1"');
    expect(html).toContain('<span class="warehouse-energy-cell warehouse-energy-cell--empty" data-warehouse-energy-cell="3"');
  });

  it("renders resource cards on the resources tab", () => {
    const html = render(true);
    expect(html).toContain('data-warehouse-page="resources"');
    expect(html).toContain('data-warehouse-item="apples"');
    expect(html).toContain('data-warehouse-item="juice"');
    expect(html).toContain('data-warehouse-item="gears"');
    expect(html).toContain("warehouse-apple.webp");
    expect(html).toContain('data-warehouse-panel="energy"');
    expect(html).toContain("warehouse-window-panel--inactive");
    expect(html).toContain("Накопление энергии");
  });

  it("keeps warehouse open, stock toggle, and gear spend on GamePage", () => {
    expect(pageSrc).toContain('enterFieldMode("warehouse")');
    expect(pageSrc).toContain("WarehouseWindow");
    expect(pageSrc).toContain("setWarehouseStockOpen(true)");
    expect(pageSrc).toContain("handleUseWarehouseGear");
    expect(pageSrc).toContain('handleStartV3CareActivity("fertilizer")');
    expect(pageSrc).toContain("setSkyHudClosed(true)");
  });

  it("counts the empty-capital warehouse cycle from 60:00 during tutorial", () => {
    const html = renderToStaticMarkup(
      createElement(WarehouseWindow, {
        title: "Склад I",
        investedLabel: "0 ₽",
        investedAmount: 0,
        stockOpen: false,
        tutorialStock: true,
        onShowEnergy: () => {},
        onShowResources: () => {},
        onClose: () => {},
        warehouse,
        onUseGear: () => {},
        reserveSeconds: 0,
        gearProgressPercent: 0,
        onActivate: () => {},
      }),
    );
    expect(html).toContain('data-warehouse-hourglass-time="true"');
    expect(html).toContain(">60:00<");
  });

  it("counts the tutorial warehouse cycle from the capital moved onto it", () => {
    const html = renderToStaticMarkup(
      createElement(WarehouseWindow, {
        title: "Склад I",
        investedLabel: "100 000 ₽",
        investedAmount: 100_000,
        stockOpen: false,
        tutorialStock: true,
        onShowEnergy: () => {},
        onShowResources: () => {},
        onClose: () => {},
        warehouse,
        onUseGear: () => {},
        reserveSeconds: 0,
        gearProgressPercent: 0,
        onActivate: () => {},
      }),
    );
    expect(html).toContain(">9:01<");
  });

  it("puts capacity increase on the plus beside the capacity label", () => {
    const empty = render(true);
    expect(empty).toContain("Вместимость 3/10");
    expect(empty).toContain('data-warehouse-capacity-plus="true"');
    expect(empty).toContain("farm-capital-plus.webp");
    expect(empty).toContain("Увеличить вместимость нельзя");
    expect(empty).toMatch(
      /data-warehouse-capacity-plus="true"[^>]*disabled/,
    );
    const stocked = renderToStaticMarkup(
      createElement(WarehouseWindow, {
        title: "Склад I",
        investedLabel: "0 ₽",
        stockOpen: true,
        onShowEnergy: () => {},
        onShowResources: () => {},
        onClose: () => {},
        warehouse: parseWarehousePublic({
          capacity: 10,
          used: 1,
          gearCount: 2,
        }),
        onUseGear: () => {},
        reserveSeconds: 0,
        gearProgressPercent: 0,
        onActivate: () => {},
      }),
    );
    expect(stocked).toContain("Вместимость 2/10");
    expect(stocked).toContain("Увеличить вместимость");
    expect(stocked).not.toMatch(
      /data-warehouse-capacity-plus="true"[^>]*disabled/,
    );
    const cssSrc = readFileSync(resolve(__dirname, "../../bank.css"), "utf8");
    expect(cssSrc).toMatch(
      /\.warehouse-window-capacity-plus:disabled\s*\{[^}]*opacity:\s*0\.4/,
    );
  });

  it("shows the tutorial rocket only while the accelerator is offered", () => {
    const ready = renderToStaticMarkup(
      createElement(WarehouseWindow, {
        title: "Склад I",
        investedLabel: "0 ₽",
        stockOpen: false,
        onShowEnergy: () => {},
        onShowResources: () => {},
        onClose: () => {},
        warehouse,
        onUseGear: () => {},
        reserveSeconds: 0,
        rootSeconds: 0,
        gearProgressPercent: 0,
        onActivate: () => {},
        tutorialBoost: "ready",
      }),
    );
    expect(ready).toContain('data-warehouse-tutorial-rocket="true"');
    expect(ready).toContain('data-warehouse-tutorial-rocket-state="ready"');
    expect(ready).toContain("warehouse-tutorial-rocket--pulse");
    expect(ready).toContain("tutorial-rocket.webp");
    expect(ready).toContain('aria-label="Ускоритель"');

    const used = renderToStaticMarkup(
      createElement(WarehouseWindow, {
        title: "Склад I",
        investedLabel: "0 ₽",
        stockOpen: false,
        onShowEnergy: () => {},
        onShowResources: () => {},
        onClose: () => {},
        warehouse,
        onUseGear: () => {},
        reserveSeconds: 0,
        rootSeconds: 25,
        gearProgressPercent: 0,
        onActivate: () => {},
        tutorialBoost: "used",
      }),
    );
    expect(used).not.toContain("data-warehouse-tutorial-rocket");
    expect(used).not.toContain("warehouse-tutorial-rocket--pulse");
    expect(pageSrc).toContain("boostTutorialWarehouse");
    expect(pageSrc).toContain("tutorialBoost=");
  });

  it("keeps a silent slot for the activate hint after it is cleared", () => {
    const props = {
      title: "Склад I",
      investedLabel: "0 ₽",
      stockOpen: false,
      onShowEnergy: () => {},
      onShowResources: () => {},
      onClose: () => {},
      warehouse,
      onUseGear: () => {},
      gearProgressPercent: 0,
      onActivate: () => {},
    };
    const hint = "Нужно не меньше 5 секунд накопленной энергии.";
    const blocked = renderToStaticMarkup(
      createElement(WarehouseWindow, {
        ...props,
        reserveSeconds: 0,
        activateHint: hint,
        activateDisabled: true,
      }),
    );
    const ready = renderToStaticMarkup(
      createElement(WarehouseWindow, {
        ...props,
        reserveSeconds: 5,
        activateHint: null,
        activateDisabled: false,
      }),
    );
    expect(blocked).toContain('data-warehouse-activate-hint-hidden="false"');
    expect(blocked).toContain('role="status"');
    expect(blocked).toContain(hint);
    expect(ready).toContain('data-warehouse-activate-hint="true"');
    expect(ready).toContain('data-warehouse-activate-hint-hidden="true"');
    expect(ready).toContain('aria-hidden="true"');
    expect(ready).not.toContain('role="status"');
    expect(ready).toContain(hint);
    expect(ready).toContain('data-warehouse-activate-ready="true"');
    const css = readFileSync(resolve(__dirname, "../../bank.css"), "utf8");
    expect(css).toMatch(
      /\.warehouse-window-activate-hint\s*\{[^}]*display:\s*grid;/,
    );
    expect(css).toMatch(
      /\.warehouse-window-activate-hint-sizer\s*\{[^}]*visibility:\s*hidden;/,
    );
    expect(css).toMatch(
      /\.warehouse-window-cell-gain-slot\s*\{[^}]*position:\s*absolute;/,
    );
  });
});
