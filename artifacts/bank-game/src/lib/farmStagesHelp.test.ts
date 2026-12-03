import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import FarmStagesHelpModal from "@/components/v2/FarmStagesHelpModal";
import FieldGuideModal from "@/components/v2/FieldGuideModal";

const root = resolve(__dirname, "..");
const pageSrc = readFileSync(resolve(root, "pages/GamePage.tsx"), "utf8");
const modalSrc = readFileSync(
  resolve(root, "components/v2/FarmStagesHelpModal.tsx"),
  "utf8",
);
const cssSrc = readFileSync(resolve(root, "bank.css"), "utf8");

describe("farm stages help (tree + warehouse + factory)", () => {
  it("the field guide opens growth stages inside a three-tab chapter", () => {
    const guideSrc = readFileSync(
      resolve(root, "components/v2/FieldGuideModal.tsx"),
      "utf8",
    );
    expect(pageSrc).toContain("FieldGuideModal");
    expect(pageSrc).toContain('data-field-guide-btn="true"');
    expect(pageSrc).toContain('aria-label="Справочник"');
    expect(pageSrc).toMatch(
      /artUrl=\{hudBookArtUrl\}[\s\S]{0,200}data-field-guide-btn="true"/,
    );
    expect(guideSrc).toContain("FarmStagesHelpModal");
    expect(guideSrc).toContain('label: "Строительство"');
    expect(pageSrc).not.toContain('data-tree-stages-btn="true"');
    expect(pageSrc).toContain("warehouseCapacity={warehouse.capacity}");
    expect(pageSrc).toContain("factoryLifetimeJuice={factory.lifetimeJuice}");
    expect(pageSrc).toContain("farmStagesHelpInitialTab(viewMode)");
    expect(modalSrc).toContain('label: "Яблоня"');
    expect(modalSrc).toContain('label: "Склад"');
    expect(modalSrc).toContain('label: "Завод"');
    expect(modalSrc).toContain("describeCurrentWarehouseStage");
    expect(modalSrc).toContain("describeCurrentFactoryStage");
    expect(modalSrc).toContain("apple-tree-stage1-bare.webp");
    expect(modalSrc).toContain("warehouse-field.webp");
    expect(modalSrc).toContain("factory-field.webp");
    expect(modalSrc).toContain("field-guide-stage-icon");
    expect(modalSrc).toContain("STAGE_ICON_PX");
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

  it("handbook shows flasks, vault, and growth as chapters", () => {
    const html = renderToStaticMarkup(
      createElement(FieldGuideModal, {
        treeGrowthMm: 40,
        warehouseCapacity: 45,
        factoryLifetimeJuice: 80,
        flaskTab: "gold",
        growthTab: "factory",
        onClose: () => {},
      }),
    );
    expect(html).toContain("Справочник");
    expect(html).toContain("Экономика");
    expect(html).toContain("Строительство");
    expect(html).not.toContain('id="field-guide-tab-vault"');
    expect(html).toContain("Производство");
    expect(html).toContain("С капиталом");
    expect(html).toContain("Избыток");
    expect(html).toContain("Яблоня");
    expect(html).toContain("Завод");
    expect(html).not.toContain("Хранение");
    expect(html).toContain('data-field-guide-section="flasks"');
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
    expect(html).toContain("места: 45 — 69");
    expect(html).toContain("места: от 100");
    expect(html).toContain("шестерёнки ×1,5");
    expect(html).toContain("шестерёнки ×2");
    expect(html).toContain("Одна шестерёнка добавляет одно");
    expect(html).toContain('data-warehouse-stage-now="true"');
    expect(html).toContain('data-warehouse-stage="3"');
    expect(html).toContain("warehouse-field.webp");
    expect(html).toContain("width:28px");
    expect(html).toContain("width:40px");
  });

  it("factory tab lists lifetime juice bands and a stage icon on each row", () => {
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
    expect(html).toContain("сок: 75 — 149");
    expect(html).toContain("сок: от 300");
    expect(html).toContain("загрузка 3 яблока");
    expect(html).toContain("загрузка 15 яблок");
    expect(html).toContain("урожай ×1");
    expect(html).toContain("factory-field.webp");
    expect(html).toContain("apple-tree-stage1-bare.webp");
    expect(html).toContain('data-factory-stage-now="true"');
    expect(html).toContain('data-factory-stage="3"');
    expect(html).toContain('data-factory-stage="1"');
    expect(html).toContain('data-factory-stage="5"');
  });
});
