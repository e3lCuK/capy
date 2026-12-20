/**
 * Capybara pen in place of the locked lot at (−18, −27).
 *
 * The lot's pad is 96×48. Twice that, 192×96, would cover the rock on the
 * lot's +X edge and the path tile at (−18, −25). This diamond is the largest
 * 2:1 pen around that lot which keeps the lock cell inside and leaves those
 * neighbours, the nearby pines, grass, and the factory pad outside.
 * Movement stays on the client. Nothing here is saved or requested.
 */

import { ISO_TILE_HEIGHT, ISO_TILE_WIDTH } from "@/lib/isoGrid";

export const CAPY_REPLACED_STUB = { cellX: -18, cellY: -27 } as const;

/**
 * One cell toward −X from the lock. The rock at (−17, −27) stays outside,
 * and the lock cell stays inside the diamond.
 */
export const CAPY_ENCLOSURE_CELL = { cellX: -19, cellY: -27 } as const;

/** Outer stone width in field pixels. The locked pad is 96 wide. */
export const CAPY_FACE_WIDTH = 136;

export const CAPY_FACE_HEIGHT = CAPY_FACE_WIDTH / 2;

/** Same paint base as the other wooden fences. Kept for the clearance tests. */
export const CAPY_SORT_Z_BASE = 80;

/**
 * Ground and the far fence sit above paths and rocks (layer z-index 4)
 * and under the farm buildings (factory and yard are z-index 8).
 * The pet is between the two fence halves.
 */
export const CAPY_LAYER_Z = { ground: 5, pet: 6, near: 7 } as const;

export function capyStubIsReplaced(seat: {
  cellX: number;
  cellY: number;
}): boolean {
  return (
    seat.cellX === CAPY_REPLACED_STUB.cellX &&
    seat.cellY === CAPY_REPLACED_STUB.cellY
  );
}

/** Diamond radius in the field metric |sx| + 2|sy|. Equals the half-width. */
export function capyEnclosureRadius(): number {
  return CAPY_FACE_WIDTH / 2;
}

/**
 * Separation of two cell centers in that same metric.
 * A 2:1 diamond of half-width W covers a point when the metric is ≤ W.
 */
export function capyCellMetric(
  from: { cellX: number; cellY: number },
  to: { cellX: number; cellY: number },
): number {
  const dx = to.cellX - from.cellX;
  const dy = to.cellY - from.cellY;
  const sx = (dx - dy) * (ISO_TILE_WIDTH / 2);
  const sy = (dx + dy) * (ISO_TILE_HEIGHT / 2);
  return Math.abs(sx) + 2 * Math.abs(sy);
}

export function capyLayerZ(which: keyof typeof CAPY_LAYER_Z): number {
  return CAPY_LAYER_Z[which];
}
