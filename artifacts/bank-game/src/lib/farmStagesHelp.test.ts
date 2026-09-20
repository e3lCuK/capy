import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import FarmStagesHelpModal from "@/components/v2/FarmStagesHelpModal";

const root = resolve(__dirname, "..");
const pageSrc = readFileSync(resolve(root, "pages/GamePage.tsx"), "utf8");
const modalSrc = readFileSync(
  resolve(root, "components/v2/FarmStagesHelpModal.tsx"),
  "utf8",
);
const cssSrc = readFileSync(resolve(root, "bank.css"), "utf8");

describe("farm stages help (tree + warehouse + factory)", () => {
  it("the field stages button opens a three-tab modal", () => {
    expect(pageSrc).toContain("FarmStagesHelpModal");
    expect(pageSrc).toContain('data-tree-stages-btn="true"');
    expect(pageSrc).toContain('aria-label="Стадии развития"');
    expect(pageSrc).toMatch(
      /data-tree-stages-btn="true"[\s\S]{0,280}<Layers3 size=\{14\}/,
    );
    expect(pageSrc).not.toMatch(
      /data-tree-stages-btn="true"[\s\S]{0,280}<TreePine/,
    );
    expect(pageSrc).toContain("warehouseCapacity={warehouse.capacity}");
    expect(pageSrc).toContain("factoryLifetimeJuice={factory.lifetimeJuice}");
    expect(pageSrc).toContain("farmStagesHelpInitialTab(viewMode)");
    expect(modalSrc).toContain('label: "Дерево"');
    expect(modalSrc).toContain('label: "Склад"');
    expect(modalSrc).toContain('label: "Завод"');
    expect(modalSrc).toContain("describeCurrentWarehouseStage");
    expect(modalSrc).toContain("describeCurrentFactoryStage");
    expect(modalSrc).toContain("WarehouseStageArt");
    expect(modalSrc).toContain("FactoryStageArt");
    expect(modalSrc).toContain("<TreeSVG stage={i}");
    expect(modalSrc).toContain("data-warehouse-stage-now");
    expect(modalSrc).toContain("data-factory-stage-now");
    expect(modalSrc).toContain("farm-stages-help-panel--inactive");
    expect(modalSrc).toContain("aria-hidden=");
    expect(modalSrc).not.toMatch(/^\s*hidden=\{/m);
    expect(cssSrc).toMatch(
      /\.farm-stages-help-tabs\s*\{[^}]*grid-template-columns:\s*1fr 1fr 1fr/s,
    );
    expect(cssSrc).toMatch(
      /\.farm-stages-help-panels\s*\{[^}]*display:\s*grid/s,
    );
    expect(cssSrc).toMatch(
      /\.farm-stages-help-panel\s*\{[^}]*grid-area:\s*1\s*\/\s*1/s,
    );
    expect(cssSrc).toMatch(
      /\.farm-stages-help-panel--inactive\s*\{[^}]*visibility:\s*hidden/s,
    );
  });

  it("warehouse tab lists capacity bands", () => {
    const html = renderToStaticMarkup(
      createElement(FarmStagesHelpModal, {
        treeGrowthMm: 40,
        warehouseCapacity: 45,
        factoryLifetimeJuice: 0,
        initialTab: "warehouse",
        onClose: () => {},
      }),
    );
    expect(html).toContain("Стадии развития");
    expect(html).toContain("Склад");
    expect(html).toContain("ёмкость 45");
    expect(html).toContain("Стадия III");
    expect(html).toContain("45 — 69");
    expect(html).toContain("от 100");
    expect(html).not.toContain("×1.5");
    expect(html).not.toContain("×2");
    expect(html).toContain('data-warehouse-stage-now="true"');
    expect(html).toContain('data-warehouse-stage="3"');
  });

  it("factory tab lists lifetime juice bands and the five stage SVGs", () => {
    const html = renderToStaticMarkup(
      createElement(FarmStagesHelpModal, {
        treeGrowthMm: 40,
        warehouseCapacity: 10,
        factoryLifetimeJuice: 80,
        initialTab: "factory",
        onClose: () => {},
      }),
    );
    expect(html).toContain("Завод");
    expect(html).toContain("произведено 80");
    expect(html).toContain("Стадия III");
    expect(html).toContain("75 — 149");
    expect(html).toContain("от 300");
    expect(html).not.toContain("×1.5");
    expect(html).not.toContain("×2");
    expect(html).toContain('data-factory-stage-now="true"');
    expect(html).toContain('data-factory-stage="3"');
    expect(html).toContain('data-factory-stage="1"');
    expect(html).toContain('data-factory-stage="5"');
  });
});
