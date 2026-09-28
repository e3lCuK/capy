/**
 * Seeded decorative stumps on free grass.
 * Does not change farm seats, stubs, paths, lanterns, or logs.
 */

import { FIELD_ACTIVE_STUMP_SEATS } from "@/lib/fieldActiveZoneNature";
import { FIELD_LANTERN_SEATS, isLanternHiddenByFarmObjects } from "@/lib/fieldLanterns";
import { FIELD_LOG_SEATS } from "@/lib/fieldLogs";
import {
  blockedCellsForSeat,
  cellKey,
  collectBlockedCells,
  createSeededRng,
  fieldPathObstacles,
  generateFieldPathNetwork,
} from "@/lib/fieldPathNetwork";
import { forEachWorldCell, isOuterGrassCell } from "@/lib/isoActiveZone";
import { cellCenter } from "@/lib/isoGrid";

export const FIELD_STUMPS_ENABLED = true;
/** Frozen after the 66% random cull. Generator must not refill. */
export const FIELD_STUMPS_COUNT = 5;
export const FIELD_STUMPS_SEED = 20260928;
export const FIELD_STUMP_MIN_DISTANCE = 5;
export const FIELD_STUMP_OBJECT_MIN_DISTANCE = 3;
export const FIELD_STUMP_LANTERN_MIN_DISTANCE = 3;
export const FIELD_STUMP_LOG_MIN_DISTANCE = 3;
export const FIELD_STUMP_SCALE = 1;
export const FIELD_STUMP_SORT_Z_BASE = 80;
/** Historical cull that left the frozen set. */
export const FIELD_STUMP_REMOVE_RATIO = 0.66;

export type FieldStumpSeat = {
  cellX: number;
  cellY: number;
  flip: boolean;
};

/** Dropped by the 66% random cull. Do not refill. */
export const FIELD_STUMP_REMOVED_SEATS: readonly {
  cellX: number;
  cellY: number;
}[] = [
  { cellX: -28, cellY: -31 },
  { cellX: -30, cellY: -21 },
  { cellX: -11, cellY: -20 },
  { cellX: -13, cellY: -15 },
  { cellX: -24, cellY: -3 },
  { cellX: -4, cellY: -22 },
  { cellX: -18, cellY: -3 },
  { cellX: -4, cellY: -17 },
  { cellX: -7, cellY: -11 },
];

/**
 * Default field on grass outside the active island after the 66% cull.
 */
export const FIELD_STUMP_SEATS: readonly FieldStumpSeat[] = sortStumpsForPaint([
  { cellX: -28, cellY: -40, flip: false },
  { cellX: -11, cellY: -37, flip: true },
  { cellX: -38, cellY: -8, flip: true },
  { cellX: -1, cellY: -38, flip: true },
  { cellX: -2, cellY: -31, flip: true },
]);

function chebyshev(
  a: { cellX: number; cellY: number },
  b: { cellX: number; cellY: number },
): number {
  return Math.max(Math.abs(a.cellX - b.cellX), Math.abs(a.cellY - b.cellY));
}

function shuffle<T>(items: T[], rand: () => number): T[] {
  const out = items.slice();
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rand() * (i + 1));
    const tmp = out[i];
    out[i] = out[j]!;
    out[j] = tmp!;
  }
  return out;
}

export function fieldStumpSortZ(cellX: number, cellY: number): number {
  return FIELD_STUMP_SORT_Z_BASE + cellX + cellY;
}

export function sortStumpsForPaint(seats: FieldStumpSeat[]): FieldStumpSeat[] {
  return seats.slice().sort((a, b) => {
    const far = cellCenter(b.cellX, b.cellY).bottom;
    const near = cellCenter(a.cellX, a.cellY).bottom;
    if (far !== near) return far - near;
    return a.cellX - b.cellX || a.cellY - b.cellY;
  });
}

export function generateFieldStumpSeats(overrides: {
  enabled?: boolean;
  count?: number;
  seed?: number;
} = {}): FieldStumpSeat[] {
  const enabled = overrides.enabled ?? FIELD_STUMPS_ENABLED;
  const count = overrides.count ?? FIELD_STUMPS_COUNT;
  const seed = overrides.seed ?? FIELD_STUMPS_SEED;
  if (!enabled || count <= 0) return [];
  if (Object.keys(overrides).length === 0) {
    return sortStumpsForPaint([
      ...FIELD_STUMP_SEATS,
      ...FIELD_ACTIVE_STUMP_SEATS,
    ]);
  }

  const occupied = collectBlockedCells(fieldPathObstacles(), 0);
  const path = generateFieldPathNetwork().cells;
  for (const cell of path) {
    occupied.add(cellKey(cell.cellX, cell.cellY));
  }

  const pads = fieldPathObstacles().flatMap((object) =>
    blockedCellsForSeat(object, 0),
  );
  const lanterns = FIELD_LANTERN_SEATS;
  const logs = FIELD_LOG_SEATS;
  const candidates: { cellX: number; cellY: number }[] = [];

  forEachWorldCell((cellX, cellY) => {
    const seat = { cellX, cellY };
    if (!isOuterGrassCell(cellX, cellY)) return;
    if (occupied.has(cellKey(cellX, cellY))) return;
    if (isLanternHiddenByFarmObjects(seat)) return;
    const objectDist = Math.min(
      ...pads.map((pad) => chebyshev(seat, pad)),
    );
    if (objectDist < FIELD_STUMP_OBJECT_MIN_DISTANCE) return;
    const lanternDist = Math.min(
      ...lanterns.map((lamp) => chebyshev(seat, lamp)),
    );
    if (lanternDist < FIELD_STUMP_LANTERN_MIN_DISTANCE) return;
    const logDist = Math.min(
      ...logs.map((pile) => chebyshev(seat, pile)),
    );
    if (logDist < FIELD_STUMP_LOG_MIN_DISTANCE) return;
    candidates.push(seat);
  });

  const rand = createSeededRng(seed);
  const picked: FieldStumpSeat[] = [];
  for (const seat of shuffle(candidates, rand)) {
    if (picked.length >= count) break;
    if (
      picked.some((other) => chebyshev(seat, other) < FIELD_STUMP_MIN_DISTANCE)
    ) {
      continue;
    }
    picked.push({ ...seat, flip: rand() < 0.5 });
  }

  return sortStumpsForPaint(picked);
}
