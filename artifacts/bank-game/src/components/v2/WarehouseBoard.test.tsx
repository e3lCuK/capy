import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import WarehouseBoard from "@/components/v2/WarehouseBoard";
import { parseWarehousePublic } from "@/lib/warehouse";

const cssSrc = readFileSync(resolve(__dirname, "../../bank.css"), "utf8");

describe("WarehouseBoard", () => {
  it("lists apples, juice, and gears as button-sized tiles", () => {
    const html = renderToStaticMarkup(
      createElement(WarehouseBoard, {
        warehouse: parseWarehousePublic({
          capacity: 45,
          apples: 20,
          juice: 17,
          used: 37,
          stage: 3,
          gearCount: 3,
          gearProgress: 65,
        }),
        onUseGear: () => {},
      }),
    );
    expect(html).toContain("Яблоки");
    expect(html).toContain("Сок");
    expect(html).toContain("Шестерёнки");
    expect(html).toContain("warehouse-apple.webp");
    expect(html).toContain("warehouse-juice.webp");
    expect(html).toContain("warehouse-gear.webp");
    expect(html).toContain('data-warehouse-item="apples"');
    expect(html).toContain('data-warehouse-item="juice"');
    expect(html).toContain('data-warehouse-item="gears"');
    expect(html).toContain('data-warehouse-item-count="apples">20<');
    expect(html).toContain('data-warehouse-item-count="juice">17<');
    expect(html).toContain('data-warehouse-item-count="gears">3<');
    expect(html).not.toContain("warehouse-board-item--empty");
    expect(html).not.toContain("×");
    expect(html).not.toContain("Склад");
    expect(html).not.toContain("37 / 45");
    expect(html).not.toContain("Увеличить вместимость");
    expect(html).not.toContain('data-warehouse-spend="true"');
    expect(html).toContain('data-warehouse-item="gears"');
    expect(html).toContain('data-warehouse-board="true"');
    expect(cssSrc).toMatch(
      /\.warehouse-board-item\s*\{[\s\S]*?border-radius:\s*16px/,
    );
    expect(cssSrc).toMatch(
      /\.warehouse-board-item-icon\s*\{[\s\S]*?height:\s*72px/,
    );
    expect(cssSrc).toContain(".warehouse-window");
    expect(cssSrc).toContain('data-field-mode="warehouse"');
    const pageSrc = readFileSync(resolve(__dirname, "../../pages/GamePage.tsx"), "utf8");
    expect(pageSrc).toContain("flashWarehouseCapacityGain");
    expect(pageSrc).toContain("warehouseCapacityAwarded");
    expect(cssSrc).toContain(".v3-sky-warehouse-capacity-gain-slot");
    expect(pageSrc).toContain("apple-basket-popup v3-sky-warehouse-capacity-gain");
  });

  it("shows gears as a plain card even when the count is zero", () => {
    const html = renderToStaticMarkup(
      createElement(WarehouseBoard, {
        warehouse: parseWarehousePublic({
          capacity: 10,
          gearCount: 0,
          gearProgress: 20,
        }),
      }),
    );
    expect(html).toContain('data-warehouse-item-count="gears">0<');
    expect(html).toContain('class="warehouse-board-item warehouse-board-item--empty" data-warehouse-item="apples"');
    expect(html).toContain('class="warehouse-board-item warehouse-board-item--empty" data-warehouse-item="juice"');
    expect(html).toContain('class="warehouse-board-item warehouse-board-item--empty" data-warehouse-item="gears"');
    expect(html).not.toContain("<button");
    expect(html).not.toContain("disabled");
    expect(cssSrc).toMatch(
      /\.warehouse-board-item--empty\s*\{[^}]*opacity:\s*0\.55/,
    );
  });

  it("puts the largest stock first", () => {
    const html = renderToStaticMarkup(
      createElement(WarehouseBoard, {
        warehouse: parseWarehousePublic({
          apples: 1,
          juice: 4,
          gearCount: 9,
        }),
      }),
    );
    const order = [...html.matchAll(/data-warehouse-item="(apples|juice|gears)"/g)].map(
      (match) => match[1],
    );
    expect(order).toEqual(["gears", "juice", "apples"]);
  });

  it("shows question marks for apple and juice and leads with gears during tutorial", () => {
    const html = renderToStaticMarkup(
      createElement(WarehouseBoard, {
        tutorialStock: true,
        warehouse: parseWarehousePublic({
          apples: 8,
          juice: 3,
          gearCount: 1,
        }),
      }),
    );
    const order = [...html.matchAll(/data-warehouse-item="(apples|juice|gears)"/g)].map(
      (match) => match[1],
    );
    expect(order).toEqual(["gears", "apples", "juice"]);
    expect(html).toContain("warehouse-gear.webp");
    expect(html).toContain("warehouse-question.webp");
    expect(html).not.toContain("warehouse-apple.webp");
    expect(html).not.toContain("warehouse-juice.webp");
    expect(html).not.toContain("Яблоки");
    expect(html).not.toContain("Сок");
    expect(html).toContain("Шестерёнки");
    expect(html).not.toContain('data-warehouse-item-count="apples"');
    expect(html).not.toContain('data-warehouse-item-count="juice"');
    expect(html).toContain('data-warehouse-item-count="gears">1<');
  });

  it("shows the apple once the apple tree is built and keeps juice unknown", () => {
    const html = renderToStaticMarkup(
      createElement(WarehouseBoard, {
        tutorialStock: true,
        revealApples: true,
        warehouse: parseWarehousePublic({
          apples: 1,
          juice: 0,
          gearCount: 1,
        }),
      }),
    );
    expect(html).toContain("warehouse-apple.webp");
    expect(html).toContain("Яблоки");
    expect(html).toContain('data-warehouse-item-count="apples">1<');
    expect(html).toContain("warehouse-question.webp");
    expect(html).not.toContain("warehouse-juice.webp");
    expect(html).not.toContain("Сок");
  });

  it("shows juice once the factory is built and keeps the count", () => {
    const html = renderToStaticMarkup(
      createElement(WarehouseBoard, {
        tutorialStock: true,
        revealApples: true,
        revealJuice: true,
        warehouse: parseWarehousePublic({
          apples: 0,
          juice: 1,
          gearCount: 1,
        }),
      }),
    );
    expect(html).toContain("warehouse-juice.webp");
    expect(html).toContain("Сок");
    expect(html).toContain('data-warehouse-item-count="juice">1<');
    expect(html).not.toContain("warehouse-question.webp");
  });
});
