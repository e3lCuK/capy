/**
 * Warehouse overflow copy. Stored and discarded counts come from the server.
 * Fractional production progress is not a lost resource.
 */

export const WAREHOUSE_FULL_WARNING =
  "Склад заполнен! Ресурсы могут быть потеряны";

export function warehouseIsFull(used: number, capacity: number): boolean {
  const slots = Math.max(0, Math.floor(Number(capacity) || 0));
  const filled = Math.max(0, Math.floor(Number(used) || 0));
  return slots > 0 && filled >= slots;
}

function ruForm(count: number, one: string, few: string, many: string): string {
  const n = Math.abs(Math.floor(count));
  const mod10 = n % 10;
  const mod100 = n % 100;
  if (mod10 === 1 && mod100 !== 11) return one;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return few;
  return many;
}

function ruNoun(count: number, kind: "apple" | "juice"): string {
  if (kind === "apple") return ruForm(count, "яблоко", "яблока", "яблок");
  return ruForm(count, "сок", "сока", "соков");
}

function lossVerb(count: number, kind: "apple" | "juice"): string {
  const n = Math.abs(Math.floor(count));
  const mod10 = n % 10;
  const mod100 = n % 100;
  const singular = mod10 === 1 && mod100 !== 11;
  if (kind === "apple") return singular ? "не поместилось" : "не поместились";
  return singular ? "не поместился" : "не поместились";
}

export type StoredResourceReward = {
  /** Saved line, such as `+2`. Null when nothing was stored. */
  storedLine: string | null;
  /** Lost line. Null when nothing was destroyed. */
  lostLine: string | null;
  /** `Нет места!` when every whole resource was destroyed. */
  noRoom: boolean;
  lines: string[];
};

/**
 * Lines for the reward credit. Zero stored and zero discarded means the
 * session only moved fractional progress, so there is no resource line.
 */
export function describeStoredResourceReward(input: {
  stored: number;
  discarded: number;
  kind: "apple" | "juice";
}): StoredResourceReward {
  const stored = Math.max(0, Math.floor(Number(input.stored) || 0));
  const discarded = Math.max(0, Math.floor(Number(input.discarded) || 0));
  const storedLine = stored > 0 ? `+${stored}` : null;
  const lostLine =
    discarded > 0
      ? `${discarded} ${ruNoun(discarded, input.kind)} ${lossVerb(discarded, input.kind)} на склад`
      : null;
  const noRoom = stored === 0 && discarded > 0;
  const lines = [
    ...(noRoom ? ["Нет места!"] : []),
    ...(storedLine ? [storedLine] : []),
    ...(lostLine ? [lostLine] : []),
  ];
  return { storedLine, lostLine, noRoom, lines };
}
