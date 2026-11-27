/**
 * Which farm object an income-history row came from.
 * Stored on new rows. Older rows only resolve when the type itself is the source.
 */

export const INCOME_HISTORY_SOURCES = [
  "tree",
  "storage",
  "juice",
  "yard",
  "tutorial",
] as const;

export type IncomeHistorySource = (typeof INCOME_HISTORY_SOURCES)[number];

export function isIncomeHistorySource(
  raw: unknown,
): raw is IncomeHistorySource {
  return (
    typeof raw === "string" &&
    (INCOME_HISTORY_SOURCES as readonly string[]).includes(raw)
  );
}

/**
 * Prefer the stored source. Type is used only when it names one object:
 * tutorial → book, metelka → yard. Base, bonus and excess stay blank.
 */
export function incomeHistorySourceFromRow(row: {
  type?: unknown;
  source?: unknown;
}): IncomeHistorySource | null {
  if (isIncomeHistorySource(row.source)) return row.source;
  const type = String(row.type ?? "");
  if (type === "tutorial") return "tutorial";
  if (type === "metelka") return "yard";
  return null;
}

/** A base/bonus pair shares one icon. Disagreeing sources stay blank. */
export function mergeIncomeHistorySources(
  a: IncomeHistorySource | null,
  b: IncomeHistorySource | null,
): IncomeHistorySource | null {
  if (a != null && b != null && a !== b) return null;
  return a ?? b;
}
