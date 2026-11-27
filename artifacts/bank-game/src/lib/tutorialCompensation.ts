/**
 * Poll/sync of earned money. A stale client once floored tutorial earned at
 * 1₽ while the server kept kopecks. Snap down only that exact mismatch.
 */

function asNonNegMoney(raw: unknown): number {
  const n = Number(raw);
  return Number.isFinite(n) && n > 0 ? n : 0;
}

export function reconcileMoneyAgainstTutorialRubleFloor(
  server: number,
  local: number,
): number {
  const s = asNonNegMoney(server);
  const l = asNonNegMoney(local);
  if (l === 1 && s > 0 && s < 1) return s;
  return Math.max(s, l);
}
