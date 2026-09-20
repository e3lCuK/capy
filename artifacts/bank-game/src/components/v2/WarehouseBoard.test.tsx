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
    expect(html).toContain('data-warehouse-item="apples"');
    expect(html).toContain("#ffc107");
    expect(html).toContain('data-warehouse-item="juice"');
    expect(html).toContain("#ef4444");
    expect(html).toContain('data-warehouse-item="gears"');
    expect(html).toContain('data-warehouse-item-count="apples">20<');
    expect(html).toContain('data-warehouse-item-count="juice">17<');
    expect(html).toContain('data-warehouse-item-count="gears">3<');
    expect(html).not.toContain("×");
    expect(html).not.toContain("Склад");
    expect(html).not.toContain("37 / 45");
    expect(html).not.toContain("Увеличить вместимость</");
    expect(html).toContain("Шестерёнки 3. Увеличить вместимость");
    expect(html).toContain('data-warehouse-spend="true"');
    expect(html).toContain('data-warehouse-item="gears"');
    expect(html).toContain('data-warehouse-board="true"');
    expect(cssSrc).toMatch(
      /\.warehouse-board-item\s*\{[\s\S]*?width:\s*var\(--action-btn-size/,
    );
    expect(cssSrc).toMatch(
      /\.warehouse-board-item\s*\{[\s\S]*?height:\s*var\(--action-btn-size/,
    );
    const pageSrc = readFileSync(resolve(__dirname, "../../pages/GamePage.tsx"), "utf8");
    expect(pageSrc).toContain("flashWarehouseCapacityGain");
    expect(pageSrc).toContain("warehouseCapacityAwarded");
    expect(cssSrc).toContain(".v3-sky-warehouse-capacity-gain-slot");
    expect(pageSrc).toContain("apple-basket-popup v3-sky-warehouse-capacity-gain");
  });

  it("disables spend when there are no gears", () => {
    const html = renderToStaticMarkup(
      createElement(WarehouseBoard, {
        warehouse: parseWarehousePublic({
          capacity: 10,
          gearCount: 0,
          gearProgress: 20,
        }),
        onUseGear: () => {},
      }),
    );
    expect(html).toContain("disabled");
    expect(html).toContain('data-warehouse-item-count="gears">0<');
  });
});
