/**
 * Accrual history dates stored as text. Care/Metelka use ru-RU `DD.MM.YYYY`.
 * Tutorial used to write SQL CURRENT_DATE (`YYYY-MM-DD`).
 */

const ISO_DAY = /^(\d{4})-(\d{2})-(\d{2})/;

export function formatIncomeHistoryDate(raw: unknown, nowMs: number = Date.now()): string {
  if (raw instanceof Date && Number.isFinite(raw.getTime())) {
    return raw.toLocaleDateString("ru-RU");
  }
  const s = String(raw ?? "").trim();
  if (!s) return new Date(nowMs).toLocaleDateString("ru-RU");
  const iso = ISO_DAY.exec(s);
  if (iso) return `${iso[3]}.${iso[2]}.${iso[1]}`;
  return s;
}

export function incomeHistoryDateNow(nowMs: number = Date.now()): string {
  return new Date(nowMs).toLocaleDateString("ru-RU");
}
