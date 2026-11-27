import {
  V3_SEGMENT_COUNT,
  V3_SEGMENT_SECONDS,
} from "@/components/v2/EconomyV3RootSystem";

export function emptyWarehouseEnergyCells(): number[] {
  return Array.from({ length: V3_SEGMENT_COUNT }, () => 0);
}

export function sumWarehouseEnergyCells(slots: readonly number[]): number {
  return slots.reduce((sum, seconds) => sum + Math.max(0, seconds), 0);
}

/** Left-packed cells. Used only for the first paint, before any cell is collected. */
export function packWarehouseEnergyCells(rootSeconds: number): number[] {
  const slots = emptyWarehouseEnergyCells();
  let remaining = Math.max(
    0,
    Math.min(V3_SEGMENT_COUNT * V3_SEGMENT_SECONDS, Math.floor(rootSeconds)),
  );
  for (let i = 0; i < slots.length && remaining > 0; i++) {
    const take = Math.min(V3_SEGMENT_SECONDS, remaining);
    slots[i] = take;
    remaining -= take;
  }
  return slots;
}

/**
 * Drop new seconds into the first cell that still has room.
 * Collected holes stay empty so the row does not slide left.
 */
export function addWarehouseEnergySeconds(
  slots: readonly number[],
  delta: number,
  holes: readonly boolean[],
): number[] {
  const next = slots.slice();
  let left = Math.max(0, Math.floor(delta));
  const place = (allowHoles: boolean) => {
    for (let i = 0; i < next.length && left > 0; i++) {
      if (!allowHoles && holes[i]) continue;
      const room = V3_SEGMENT_SECONDS - next[i];
      if (room <= 0) continue;
      const take = Math.min(room, left);
      next[i] += take;
      left -= take;
    }
  };
  place(false);
  if (left > 0) place(true);
  return next;
}

/** Remove unexpected seconds from the right so a hole on the left stays put. */
export function trimWarehouseEnergyCells(
  slots: readonly number[],
  delta: number,
): number[] {
  const next = slots.slice();
  let left = Math.max(0, Math.floor(delta));
  for (let i = next.length - 1; i >= 0 && left > 0; i--) {
    const take = Math.min(next[i], left);
    next[i] -= take;
    left -= take;
  }
  return next;
}

/** Make the row total match the server without moving a cell the player already took. */
export function reconcileWarehouseEnergyCells(
  slots: readonly number[],
  serverSeconds: number,
  holes: readonly boolean[],
): number[] {
  const server = Math.max(0, Math.floor(serverSeconds));
  const local = sumWarehouseEnergyCells(slots);
  // After a click, the row belongs to those clicks. A short or empty server
  // total must not clear a cell the player has not pressed.
  if (holes.some(Boolean)) return slots.slice();
  if (server === 0) return emptyWarehouseEnergyCells();
  if (local === server) return slots.slice();
  if (local > server) return trimWarehouseEnergyCells(slots, local - server);
  return addWarehouseEnergySeconds(slots, server - local, holes);
}
