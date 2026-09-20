import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { formatIncomeHistoryDate } from "./incomeHistoryDate";

const root = resolve(__dirname, "..");

describe("formatIncomeHistoryDate", () => {
  it("turns ISO tutorial dates into the same DD.MM.YYYY as Care rows", () => {
    expect(formatIncomeHistoryDate("2026-09-10")).toBe("10.09.2026");
    expect(formatIncomeHistoryDate("10.09.2026")).toBe("10.09.2026");
  });

  it("history modal formats every operation date", () => {
    const pageSrc = readFileSync(resolve(root, "pages/GamePage.tsx"), "utf8");
    expect(pageSrc).toContain("formatIncomeHistoryDate");
    expect(pageSrc).toContain("formatIncomeHistoryDate(item.date)");
  });
});
