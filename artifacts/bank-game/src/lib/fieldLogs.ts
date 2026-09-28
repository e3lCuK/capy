/**
 * Seeded decorative log piles on free grass.
 * Does not change farm seats, stubs, paths, or lanterns.
 */

import { FIELD_ACTIVE_LOG_SEATS } from "@/lib/fieldActiveZoneNature";
import { FIELD_LANTERN_SEATS, isLanternHiddenByFarmObjects } from "@/lib/fieldLanterns";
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

export const FIELD_LOGS_ENABLED = true;
/** Frozen after the debug-label culls. Generator must not refill. */
export const FIELD_LOGS_COUNT = 5;
export const FIELD_LOGS_SEED = 20260926;
export const FIELD_LOG_MIN_DISTANCE = 5;
export const FIELD_LOG_OBJECT_MIN_DISTANCE = 3;
export const FIELD_LOG_LANTERN_MIN_DISTANCE = 3;
export const FIELD_LOG_SCALE = 1;
export const FIELD_LOG_SORT_Z_BASE = 80;

/** Post-pick cell shifts from debug labels. */
export const FIELD_LOG_SHIFTED_SEATS: readonly {
  from: { cellX: number; cellY: number };
  dx: number;
  dy: number;
}[] = [
  { from: { cellX: -26, cellY: -13 }, dx: 1, dy: 0 },
  { from: { cellX: -29, cellY: -26 }, dx: 0, dy: 1 },
];

/** Dropped from the default field by debug label. Do not refill. */
export const FIELD_LOG_REMOVED_SEATS: readonly {
  cellX: number;
  cellY: number;
}[] = [
  { cellX: -29, cellY: -31 },
  { cellX: -30, cellY: -21 },
  { cellX: -35, cellY: -13 },
  { cellX: -22, cellY: -18 },
  { cellX: -22, cellY: -3 },
  { cellX: -9, cellY: -8 },
  { cellX: -15, cellY: -34 },
  { cellX: -13, cellY: -20 },
  { cellX: -15, cellY: -14 },
  { cellX: -3, cellY: -25 },
  { cellX: -17, cellY: -9 },
  { cellX: -4, cellY: -20 },
];

/** Extra clockwise turn from debug label. */
export const FIELD_LOG_ROTATED_SEATS: readonly {
  cellX: number;
  cellY: number;
  rotateDeg: number;
}[] = [];

/**
 * Default field on grass outside the active island.
 * Not regenerated when stubs or other obstacles move.
 */
export const FIELD_LOG_SEATS: readonly FieldLogSeat[] = sortLogsForPaint([
  { cellX: -29, cellY: -36, flip: false, rotateDeg: 0 },
  { cellX: -41, cellY: -4, flip: true, rotateDeg: 0 },
  { cellX: -1, cellY: -17, flip: false, rotateDeg: 0 },
  { cellX: -11, cellY: 0, flip: true, rotateDeg: 0 },
  { cellX: 0, cellY: -6, flip: true, rotateDeg: 0 },
]);

export type FieldLogSeat = {
  cellX: number;
  cellY: number;
  flip: boolean;
  rotateDeg: number;
};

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

export function fieldLogSortZ(cellX: number, cellY: number): number {
  return FIELD_LOG_SORT_Z_BASE + cellX + cellY;
}

export function sortLogsForPaint(seats: FieldLogSeat[]): FieldLogSeat[] {
  return seats.slice().sort((a, b) => {
    const far = cellCenter(b.cellX, b.cellY).bottom;
    const near = cellCenter(a.cellX, a.cellY).bottom;
    if (far !== near) return far - near;
    return a.cellX - b.cellX || a.cellY - b.cellY;
  });
}

export function generateFieldLogSeats(overrides: {
  enabled?: boolean;
  count?: number;
  seed?: number;
} = {}): FieldLogSeat[] {
  const enabled = overrides.enabled ?? FIELD_LOGS_ENABLED;
  const count = overrides.count ?? FIELD_LOGS_COUNT;
  const seed = overrides.seed ?? FIELD_LOGS_SEED;
  if (!enabled || count <= 0) return [];
  if (Object.keys(overrides).length === 0) {
    return sortLogsForPaint([...FIELD_LOG_SEATS, ...FIELD_ACTIVE_LOG_SEATS]);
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
  const candidates: { cellX: number; cellY: number }[] = [];

  forEachWorldCell((cellX, cellY) => {
    const seat = { cellX, cellY };
    if (!isOuterGrassCell(cellX, cellY)) return;
    if (occupied.has(cellKey(cellX, cellY))) return;
    if (isLanternHiddenByFarmObjects(seat)) return;
    const objectDist = Math.min(
      ...pads.map((pad) => chebyshev(seat, pad)),
    );
    if (objectDist < FIELD_LOG_OBJECT_MIN_DISTANCE) return;
    const lanternDist = Math.min(
      ...lanterns.map((lamp) => chebyshev(seat, lamp)),
    );
    if (lanternDist < FIELD_LOG_LANTERN_MIN_DISTANCE) return;
    candidates.push(seat);
  });

  const rand = createSeededRng(seed);
  const picked: FieldLogSeat[] = [];
  for (const seat of shuffle(candidates, rand)) {
    if (picked.length >= count) break;
    if (picked.some((other) => chebyshev(seat, other) < FIELD_LOG_MIN_DISTANCE)) {
      continue;
    }
    picked.push({ ...seat, flip: rand() < 0.5, rotateDeg: 0 });
  }

  const shifted = picked.map((seat) => {
    const move = FIELD_LOG_SHIFTED_SEATS.find(
      (item) =>
        item.from.cellX === seat.cellX && item.from.cellY === seat.cellY,
    );
    if (!move) return seat;
    return {
      ...seat,
      cellX: seat.cellX + move.dx,
      cellY: seat.cellY + move.dy,
    };
  });

  const kept = shifted.filter(
    (seat) =>
      !FIELD_LOG_REMOVED_SEATS.some(
        (gone) => gone.cellX === seat.cellX && gone.cellY === seat.cellY,
      ),
  );

  const turned = kept.map((seat) => {
    const extra = FIELD_LOG_ROTATED_SEATS.find(
      (item) => item.cellX === seat.cellX && item.cellY === seat.cellY,
    );
    if (!extra) return seat;
    return { ...seat, rotateDeg: extra.rotateDeg };
  });

  return sortLogsForPaint(turned);
}
