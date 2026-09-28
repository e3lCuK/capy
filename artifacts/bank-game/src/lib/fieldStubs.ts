/**
 * Decorative locked lots. Seats are frozen so farm jitter does not move them.
 */

import { cellCenter } from "@/lib/isoGrid";

export type FieldStubSeat = {
  cellX: number;
  cellY: number;
};

/** Historical lattice step used to pick these seats. */
export const STUB_LATTICE_STEP = 5;

/** Historical cull that left this frozen set. */
export const STUB_REMOVE_RATIO = 0.66;

function sortStubPaintOrder(seats: FieldStubSeat[]): FieldStubSeat[] {
  return seats.slice().sort((a, b) => {
    const far = cellCenter(b.cellX, b.cellY).bottom;
    const near = cellCenter(a.cellX, a.cellY).bottom;
    if (far !== near) return far - near;
    return a.cellX - b.cellX || a.cellY - b.cellY;
  });
}

/**
 * Locked-lot seats after the 66% cull.
 * Frozen so farm jitter does not move them.
 */
export const FIELD_STUB_SEATS: FieldStubSeat[] = sortStubPaintOrder([
  { cellX: -33, cellY: -27 },
  { cellX: -23, cellY: -32 },
  { cellX: -33, cellY: -17 },
  { cellX: -29, cellY: -17 },
  { cellX: -18, cellY: -27 },
  { cellX: -11, cellY: -32 },
  { cellX: -28, cellY: -7 },
  { cellX: -24, cellY: -7 },
  { cellX: -8, cellY: -17 },
  { cellX: -13, cellY: -7 },
]);

export function buildFieldStubSeats(): FieldStubSeat[] {
  return FIELD_STUB_SEATS;
}
