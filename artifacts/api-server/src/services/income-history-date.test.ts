import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import {
  formatIncomeHistoryDate,
  incomeHistoryDateNow,
} from "./income-history-date";

const here = resolve(__dirname);

describe("income history date", () => {
  it("formats ISO tutorial CURRENT_DATE as DD.MM.YYYY", () => {
    expect(formatIncomeHistoryDate("2026-09-10")).toBe("10.09.2026");
    expect(formatIncomeHistoryDate("10.09.2026")).toBe("10.09.2026");
  });

  it("tutorial complete and GET state use ru-RU dates", () => {
    const gameSrc = readFileSync(resolve(here, "../routes/game.ts"), "utf8");
    expect(gameSrc).toContain("incomeHistoryDateNow");
    expect(gameSrc).toContain("formatIncomeHistoryDate");
    expect(gameSrc).not.toMatch(
      /VALUES \(\$1, \$2, 'tutorial', CURRENT_DATE\)/,
    );
  });

  it("now helper matches Care income locale", () => {
    expect(incomeHistoryDateNow(Date.parse("2026-09-10T12:00:00+03:00"))).toMatch(
      /^\d{2}\.\d{2}\.\d{4}$/,
    );
  });
});
