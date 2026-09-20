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
    expect(html).toContain('data-farm-capital-object="safe"');
    expect(html).toContain('data-vault-safe-icon="true"');
    expect(html).toContain('data-farm-tree-icon="true"');
    expect(html).toContain("<circle");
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
    expect(html).toContain('data-farm-capital-slider="idle"');
    expect(html).not.toContain("Выберите объект и ползунком задайте сумму");
  });
});
