/**
 * Accrual history dates: DD.MM.YYYY like `toLocaleDateString("ru-RU")`.
 * Tutorial rows used to store ISO `YYYY-MM-DD` from SQL CURRENT_DATE.
 */

const ISO_DAY = /^(\d{4})-(\d{2})-(\d{2})/;

export function formatIncomeHistoryDate(raw: unknown): string {
  if (raw instanceof Date && Number.isFinite(raw.getTime())) {
    return raw.toLocaleDateString("ru-RU");
  }
  const s = String(raw ?? "").trim();
  if (!s) return "";
  const iso = ISO_DAY.exec(s);
  if (iso) return `${iso[3]}.${iso[2]}.${iso[1]}`;
  return s;
}
