import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import FarmCapitalBoard from "./FarmCapitalBoard";

describe("FarmCapitalBoard", () => {
  it("renders the four allocatable objects and the total", () => {
    const html = renderToStaticMarkup(
      createElement(FarmCapitalBoard, {
        capital: {
          safe: 10_000,
          tree: 50_000,
          storage: 20_000,
          juice: 20_000,
          cleaner: 0,
          total: 100_000,
        },
        onAssign: () => {},
      }),
    );
    expect(html).toContain("data-farm-capital-board");
    expect(html).toContain("Общий капитал");
    expect(html).toContain("Выберите объект, куда перевести капитал");
    expect(html).toContain("Сумма перевода");
    expect(html).toContain("Перевести");
    expect(html).toContain("Яблоня");
    expect(html).toContain('data-farm-capital-object="safe"');
    expect(html).toContain("vault-field.webp");
    expect(html).toContain("apple-tree-stage1-bare.webp");
    expect(html).toContain("warehouse-field.webp");
    expect(html).toContain("factory-field.webp");
    expect(html).toContain("farm-capital-coins.webp");
    expect(html).toMatch(/data-farm-capital-object="safe"(?![^>]*disabled)/);
    expect(html).toContain('data-farm-capital-object="tree"');
    expect(html).toContain('data-farm-capital-object="storage"');
    expect(html).toContain('data-farm-capital-object="juice"');
    expect(html).not.toContain('data-farm-capital-object="cleaner"');
    expect(html).not.toContain("farm-capital-cell--idle");
    expect(html).not.toContain("Дворище");
    expect(html).not.toContain("data-farm-capital-dvorishche");
    expect(html).toContain("Завод");
    expect(html).toContain("Сейф");
    expect(html).toMatch(/data-farm-capital-object="safe"[\s\S]*?10.000 ₽/);
    expect(html).not.toContain("Дворник");
    expect(html).not.toContain("Производство");
    expect(html).toContain('data-farm-capital-slider="true"');
    expect(html).toMatch(
      /farm-capital-cell--active[^>]*data-farm-capital-object="safe"/,
    );
    expect(html).not.toContain("Выберите объект и ползунком задайте сумму");
  });

  it("shows plus slots for unbuilt objects during the early tutorial", () => {
    const html = renderToStaticMarkup(
      createElement(FarmCapitalBoard, {
        capital: {
          safe: 100_000,
          tree: 0,
          storage: 0,
          juice: 0,
          cleaner: 0,
          total: 100_000,
        },
        unbuiltSlots: true,
        onAssign: () => {},
      }),
    );
    expect(html).toContain('data-farm-capital-object="safe"');
    expect(html).toContain("vault-field.webp");
    expect(html).toContain("Сейф");
    expect(html).toContain("farm-capital-coins.webp");
    expect(html).toMatch(/data-farm-capital-object="safe"[\s\S]*?100.000 ₽/);
    for (const id of ["tree", "storage", "juice"]) {
      expect(html).toContain(`data-farm-capital-object="${id}"`);
      expect(html).toContain(`data-farm-capital-unbuilt="true"`);
    }
    expect(html.match(/data-farm-capital-plus="true"/g)).toHaveLength(3);
    expect(html).toContain("farm-capital-plus.webp");
    expect(html).toMatch(/data-farm-capital-object="safe"(?![^>]*disabled)/);
    for (const id of ["tree", "storage", "juice"]) {
      expect(html).toMatch(
        new RegExp(`data-farm-capital-object="${id}"[^>]*disabled`),
      );
    }
    expect(html).toMatch(/type="range"[^>]*min="100000"/);
    expect(html).not.toContain("Яблоня");
    expect(html).not.toContain("apple-tree-stage1-bare.webp");
    expect(html).not.toContain("warehouse-field.webp");
    expect(html).not.toContain("factory-field.webp");
  });

  it("keeps a built warehouse card while the other tutorial slots stay pluses", () => {
    const html = renderToStaticMarkup(
      createElement(FarmCapitalBoard, {
        capital: {
          safe: 100_000,
          tree: 0,
          storage: 0,
          juice: 0,
          cleaner: 0,
          total: 100_000,
        },
        unbuiltSlots: true,
        builtSlots: ["storage"],
        onAssign: () => {},
      }),
    );
    expect(html).toContain("warehouse-field.webp");
    expect(html).toContain("Склад");
    expect(html).toMatch(/type="range"[^>]*min="0"/);
    expect(html).toMatch(
      /data-farm-capital-object="storage"(?![^>]*disabled)/,
    );
    expect(html).not.toMatch(
      /data-farm-capital-object="storage"[^>]*data-farm-capital-unbuilt="true"/,
    );
    for (const id of ["tree", "juice"]) {
      expect(html).toMatch(
        new RegExp(`data-farm-capital-object="${id}"[^>]*disabled`),
      );
    }
    expect(html.match(/data-farm-capital-plus="true"/g)).toHaveLength(2);
  });

  it("selects the safe first and does not show the apple-tree drag hint", () => {
    const html = renderToStaticMarkup(
      createElement(FarmCapitalBoard, {
        capital: {
          safe: 40_000,
          tree: 0,
          storage: 60_000,
          juice: 0,
          cleaner: 0,
          total: 100_000,
        },
        unbuiltSlots: true,
        builtSlots: ["storage", "tree"],
        onAssign: () => {},
      }),
    );
    expect(html).toMatch(
      /farm-capital-cell--active[^>]*data-farm-capital-object="safe"/,
    );
    expect(html).not.toContain("Перетащите капитал");
    expect(html).not.toContain("data-farm-capital-drag-hint");
    expect(html).toContain("apple-tree-stage1-bare.webp");
    expect(html).not.toContain("data-farm-capital-slider-hint");
  });

  it("shows the slider arrow while capital moves onto the apple tree", () => {
    const html = renderToStaticMarkup(
      createElement(FarmCapitalBoard, {
        capital: {
          safe: 40_000,
          tree: 0,
          storage: 60_000,
          juice: 0,
          cleaner: 0,
          total: 100_000,
        },
        unbuiltSlots: true,
        builtSlots: ["storage", "tree"],
        showSliderHint: true,
        treeTransfer: true,
        initialSelected: "tree",
        onAssign: () => {},
      }),
    );
    expect(html).toMatch(
      /farm-capital-cell--active[^>]*data-farm-capital-object="tree"/,
    );
    expect(html).toContain('data-farm-capital-slider-hint="right"');
    expect(html).toContain("hint-arrow.webp");
    expect(html).not.toContain("Перетащите капитал");
    expect(html).not.toContain("data-farm-capital-drag-hint");
  });

  it("opens the first warehouse transfer with the warehouse selected", () => {
    const html = renderToStaticMarkup(
      createElement(FarmCapitalBoard, {
        capital: {
          safe: 100_000,
          tree: 0,
          storage: 0,
          juice: 0,
          cleaner: 0,
          total: 100_000,
        },
        unbuiltSlots: true,
        builtSlots: ["storage"],
        showSliderHint: true,
        initialSelected: "storage",
        onAssign: () => {},
      }),
    );
    expect(html).toMatch(
      /farm-capital-cell--active[^>]*data-farm-capital-object="storage"/,
    );
    expect(html).toContain('data-farm-capital-slider-hint="right"');
  });

  it("shows only the slider arrow while capital moves onto the factory", () => {
    const html = renderToStaticMarkup(
      createElement(FarmCapitalBoard, {
        capital: {
          safe: 40_000,
          tree: 20_000,
          storage: 40_000,
          juice: 0,
          cleaner: 0,
          total: 100_000,
        },
        unbuiltSlots: true,
        builtSlots: ["storage", "tree", "juice"],
        showSliderHint: true,
        juiceTransfer: true,
        initialSelected: "juice",
        onAssign: () => {},
      }),
    );
    expect(html).toMatch(
      /farm-capital-cell--active[^>]*data-farm-capital-object="juice"/,
    );
    expect(html).not.toContain("Перетащите капитал");
    expect(html).not.toContain("data-farm-capital-drag-hint");
    expect(html).toContain('data-farm-capital-slider-hint="right"');
    expect(html).toContain("factory-field.webp");
  });
});
