/**
 * Already-credited tutorial rewards for the debug reset.
 * Pending coins and an unclaimed Metelka are not inputs: those reach
 * the balance only after the player confirms them.
 */
export function confirmedTutorialResetAward(input: {
  activeEarned: unknown;
  playerXp: unknown;
  /** Rows already in income history. Used only to drop the old debug +1 ₽. */
  history?: { amount: unknown; type: unknown; kind?: unknown }[] | null;
}): { money: number; xp: number } {
  const moneyRaw =
    typeof input.activeEarned === "number"
      ? input.activeEarned
      : parseFloat(String(input.activeEarned ?? "0"));
  let money =
    Number.isFinite(moneyRaw) && moneyRaw > 0
      ? Math.round(moneyRaw * 100) / 100
      : 0;
  const xpRaw = Math.floor(Number(input.playerXp));
  const xp = Number.isFinite(xpRaw) && xpRaw > 0 ? xpRaw : 0;
  if (isLegacyDebugRuble(money, xp, input.history)) money = 0;
  return { money, xp };
}

/**
 * The previous debug skip always inserted 1 ₽ with no XP and a single
 * history row of type tutorial. A claimed minigame is type base, bonus,
 * or metelka, so that row is left alone.
 */
function isLegacyDebugRuble(
  money: number,
  xp: number,
  history: { amount: unknown; type: unknown; kind?: unknown }[] | null | undefined,
): boolean {
  if (money !== 1 || xp !== 0 || history == null || history.length === 0) {
    return false;
  }
  return history.every((row) => {
    const type = String(row.type ?? "");
    const kind = row.kind == null ? "" : String(row.kind);
    return type === "tutorial" && kind === "";
  });
}
