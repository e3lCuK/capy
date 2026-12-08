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

/**
 * Collects the row has removed locally and the server has not confirmed yet.
 * Freshness of the server total is decided before this runs: a snapshot with
 * an earlier generation anchor never reaches the row.
 */
export type WarehouseEnergyCollectGuard = {
  pendingCollects: number[];
};

export type WarehouseEnergyReconcile = {
  slots: number[];
  acknowledgedServer: number;
  guard: WarehouseEnergyCollectGuard;
};

export function idleWarehouseEnergyCollectGuard(): WarehouseEnergyCollectGuard {
  return { pendingCollects: [] };
}

function wholeSeconds(value: number | null | undefined): number | null {
  if (value == null || !Number.isFinite(value)) return null;
  return Math.max(0, Math.floor(value));
}

/** Remember another local collect the server may not have subtracted yet. */
export function armWarehouseEnergyCollectGuard(
  current: WarehouseEnergyCollectGuard | null | undefined,
  _acknowledgedServer: number | null,
  collectedSeconds: number,
): WarehouseEnergyCollectGuard {
  const held = copyGuard(current);
  const collected = wholeSeconds(collectedSeconds) ?? 0;
  if (collected < 1) return held;
  return { pendingCollects: [...held.pendingCollects, collected] };
}

function copyGuard(
  guard: WarehouseEnergyCollectGuard | null | undefined,
): WarehouseEnergyCollectGuard {
  if (guard == null) return idleWarehouseEnergyCollectGuard();
  return { pendingCollects: uniquePending(guard.pendingCollects) };
}

function uniquePending(values: readonly number[] | null | undefined): number[] {
  if (values == null) return [];
  const next: number[] = [];
  for (const value of values) {
    const seconds = wholeSeconds(value) ?? 0;
    if (seconds < 1) continue;
    next.push(seconds);
  }
  return next;
}

/**
 * Make the row total follow the server without moving a cell the player already took.
 *
 * `acknowledgedServer` is the last server total folded into the row, still
 * including collects the server may not have subtracted yet. New energy is
 * only the movement past that baseline. Callers pass a total only after the
 * snapshot's generation anchor has been accepted.
 */
export function reconcileWarehouseEnergyCells(
  slots: readonly number[],
  serverSeconds: number,
  holes: readonly boolean[],
  acknowledgedServer?: number | null,
  guard?: WarehouseEnergyCollectGuard | null,
): WarehouseEnergyReconcile {
  const server = Math.max(0, Math.floor(Number(serverSeconds) || 0));
  const local = sumWarehouseEnergyCells(slots);
  const hasHoles = holes.some(Boolean);
  const acknowledged =
    acknowledgedServer == null || !Number.isFinite(acknowledgedServer)
      ? local
      : Math.max(0, Math.floor(acknowledgedServer));
  const held = copyGuard(guard);

  if (!hasHoles) {
    if (server === 0 && local === 0) {
      return {
        slots: slots.slice(),
        acknowledgedServer: 0,
        guard: idleWarehouseEnergyCollectGuard(),
      };
    }
    if (server === 0) {
      return {
        slots: emptyWarehouseEnergyCells(),
        acknowledgedServer: 0,
        guard: idleWarehouseEnergyCollectGuard(),
      };
    }
    if (local === server) {
      return { slots: slots.slice(), acknowledgedServer: server, guard: held };
    }
    if (local > server) {
      return {
        slots: trimWarehouseEnergyCells(slots, local - server),
        acknowledgedServer: server,
        guard: idleWarehouseEnergyCollectGuard(),
      };
    }
    return {
      slots: addWarehouseEnergySeconds(slots, server - local, holes),
      acknowledgedServer: server,
      guard: idleWarehouseEnergyCollectGuard(),
    };
  }

  // Same total already folded in. While the collect is still only painted,
  // this is the pre-click snapshot still sitting in state.
  if (server === acknowledged) {
    return {
      slots: slots.slice(),
      acknowledgedServer: acknowledged,
      guard: held,
    };
  }

  if (server > acknowledged) {
    return {
      slots: addWarehouseEnergySeconds(slots, server - acknowledged, holes),
      acknowledgedServer: server,
      guard: held,
    };
  }

  // The server total fell. Whole pending collects peel off that drop.
  // A remainder smaller than the next collect is new energy that was saved
  // in the same reply as that collect.
  const queue = held.pendingCollects.slice();
  let drop = acknowledged - server;
  while (queue.length > 0 && drop >= queue[0]) {
    drop -= queue[0];
    queue.shift();
  }
  const nextGuard = { ...held, pendingCollects: queue };
  if (drop === 0) {
    return {
      slots: slots.slice(),
      acknowledgedServer: server,
      guard: nextGuard,
    };
  }
  if (queue.length > 0 && drop < queue[0]) {
    const growth = queue[0] - drop;
    queue.shift();
    return {
      slots: addWarehouseEnergySeconds(slots, growth, holes),
      acknowledgedServer: server,
      guard: { ...held, pendingCollects: queue },
    };
  }

  // Short or empty server total: keep every uncollected cell where it is.
  return {
    slots: slots.slice(),
    acknowledgedServer: server <= local ? local : acknowledged,
    guard: nextGuard,
  };
}
