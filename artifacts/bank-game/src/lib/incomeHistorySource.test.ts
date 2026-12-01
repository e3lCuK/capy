import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import {
  incomeHistorySourceFromRow,
  mergeIncomeHistorySources,
} from "./incomeHistorySource";

describe("income history source", () => {
  it("uses a stored object and does not guess base or excess", () => {
    expect(incomeHistorySourceFromRow({ type: "base", source: "storage" })).toBe(
      "storage",
    );
    expect(incomeHistorySourceFromRow({ type: "bonus", source: "tree" })).toBe(
      "tree",
    );
    expect(incomeHistorySourceFromRow({ type: "base", source: "juice" })).toBe(
      "juice",
    );
    expect(incomeHistorySourceFromRow({ type: "base" })).toBeNull();
    expect(incomeHistorySourceFromRow({ type: "bonus" })).toBeNull();
    expect(incomeHistorySourceFromRow({ type: "excess" })).toBeNull();
    expect(incomeHistorySourceFromRow({ type: "excess_base" })).toBeNull();
    expect(incomeHistorySourceFromRow({ source: "vault" })).toBeNull();
  });

  it("maps tutorial and Metelka even when older rows have no source", () => {
    expect(incomeHistorySourceFromRow({ type: "tutorial" })).toBe("tutorial");
    expect(incomeHistorySourceFromRow({ type: "metelka" })).toBe("yard");
    expect(
      incomeHistorySourceFromRow({ type: "tutorial", source: "storage" }),
    ).toBe("storage");
  });

  it("keeps one icon for a pair and drops a conflict", () => {
    expect(mergeIncomeHistorySources("tree", "tree")).toBe("tree");
    expect(mergeIncomeHistorySources("juice", null)).toBe("juice");
    expect(mergeIncomeHistorySources(null, null)).toBeNull();
    expect(mergeIncomeHistorySources("tree", "storage")).toBeNull();
  });

  it("draws the icon on the date row from the object assets", () => {
    const page = readFileSync(
      resolve(__dirname, "../pages/GamePage.tsx"),
      "utf8",
    );
    const css = readFileSync(resolve(__dirname, "../bank.css"), "utf8");
    expect(page).toContain(
      '<span className="inc-modal-balance-num">{formatRub(farmCapital.total)}</span>',
    );
    expect(page).toContain("inc-txn-tag-remainder");
    expect(page).toContain("Остаток {formatRub(s.total)}");
    expect(css).toMatch(/\.inc-txn-tag-remainder\s*\{[^}]*background:\s*#eceef1/);
    expect(page).not.toContain(">Метелка</span>");
    expect(page).toContain('s.kind === "metelka"');
    expect(page).toContain('className="inc-txn-source"');
    expect(page).toContain("incomeHistorySourceFromRow");
    expect(page).toContain("apple-tree-stage1-bare.webp");
    expect(page).toContain("warehouse-field.webp");
    expect(page).toContain("factory-field.webp");
    expect(page).toContain("dvorishche-field.webp");
    expect(page).toContain("field-guide-book.webp");
    expect(css).toMatch(/\.inc-txn-source\s*\{[^}]*width:\s*20px/);
    expect(css).toMatch(/\.inc-txn-leading\s*\{[^}]*gap:\s*7px/);
    expect(css).toContain(".inc-txn-dot");
    expect(css).toContain(".inc-txn-amount");
  });
});
