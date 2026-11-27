/**
 * Seeded decorative wooden fences on free grass inside the active island.
 * Own seed — does not move grove, rocks, logs, stumps, lanterns,
 * stubs, paths, or farm seats.
 */

import {
  FIELD_ACTIVE_GROVE_SEATS,
  FIELD_ACTIVE_LOG_SEATS,
  FIELD_ACTIVE_ROCK_SEATS,
  FIELD_ACTIVE_STUMP_SEATS,
  isActiveInteriorCell,
} from "@/lib/fieldActiveZoneNature";
import {
  fenceFacingFlip,
  fenceSeatFitsWorld,
  fenceClearanceWorldBox,
  type FieldFenceFacing,
} from "@/lib/fieldFenceArt";
import { FIELD_GROVE_SEATS } from "@/lib/fieldGroveTrees";
import { FIELD_LANTERN_SEATS } from "@/lib/fieldLanterns";
import { FIELD_LOG_SEATS } from "@/lib/fieldLogs";
import { natureBoxHitsCells } from "@/lib/fieldNatureDensity";
import {
  blockedCellsForSeat,
  cellKey,
  collectBlockedCells,
  createSeededRng,
  fieldPathObstacles,
  generateFieldPathNetwork,
} from "@/lib/fieldPathNetwork";
import { FIELD_ROCK_SEATS } from "@/lib/fieldRocks";
import { FIELD_STUB_SEATS } from "@/lib/fieldStubs";
import { FIELD_STUMP_SEATS } from "@/lib/fieldStumps";
import { forEachWorldCell, isCellActive } from "@/lib/isoActiveZone";
import { cellCenter } from "@/lib/isoGrid";

export const FIELD_FENCES_ENABLED = true;
/** Sparse first pass. Keep this a ceiling, not a fill target. */
export const FIELD_FENCES_COUNT = 4;
export const FIELD_FENCES_SEED = 20261002;
/** Chebyshev gap between fence anchors so they never form a run. */
export const FIELD_FENCE_MIN_DISTANCE = 10;
export const FIELD_FENCE_OBJECT_MIN_DISTANCE = 3;
export const FIELD_FENCE_PATH_MIN_DISTANCE = 1;
export const FIELD_FENCE_LANTERN_MIN_DISTANCE = 3;
export const FIELD_FENCE_STUB_MIN_DISTANCE = 3;
export const FIELD_FENCE_NATURE_MIN_DISTANCE = 2;
export const FIELD_FENCE_SCALE = 1;
export const FIELD_FENCE_SORT_Z_BASE = 80;

export type { FieldFenceFacing };

export type FieldFenceSeat = {
  cellX: number;
  cellY: number;
  facing: FieldFenceFacing;
  flip: boolean;
};

/**
 * Three-post footprint in cell space.
 * `along` follows +cellX (screen down-right). `across` follows +cellY.
 */
export const FIELD_FENCE_FOOTPRINT: Record<
  FieldFenceFacing,
  readonly { dx: number; dy: number }[]
> = {
  along: [
    { dx: -1, dy: 0 },
    { dx: 0, dy: 0 },
    { dx: 1, dy: 0 },
  ],
  across: [
    { dx: 0, dy: -1 },
    { dx: 0, dy: 0 },
    { dx: 0, dy: 1 },
  ],
};

/**
 * Default field. Frozen so regenerating nature or changing the
 * fence seed later does not move this set until it is edited here.
 */
export const FIELD_FENCE_SEATS: readonly FieldFenceSeat[] = sortFencesForPaint([
  { cellX: -27, cellY: -25, facing: "along", flip: false },
  { cellX: -25, cellY: -13, facing: "across", flip: true },
  { cellX: -8, cellY: -26, facing: "across", flip: true },
  { cellX: -14, cellY: -15, facing: "along", flip: false },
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

export function fieldFenceSortZ(cellX: number, cellY: number): number {
  return FIELD_FENCE_SORT_Z_BASE + cellX + cellY;
}

export function sortFencesForPaint(seats: FieldFenceSeat[]): FieldFenceSeat[] {
  return seats.slice().sort((a, b) => {
    const far = cellCenter(b.cellX, b.cellY).bottom;
    const near = cellCenter(a.cellX, a.cellY).bottom;
    if (far !== near) return far - near;
    return a.cellX - b.cellX || a.cellY - b.cellY;
  });
}

export function fenceFootprintCells(
  cellX: number,
  cellY: number,
  facing: FieldFenceFacing,
): { cellX: number; cellY: number }[] {
  return FIELD_FENCE_FOOTPRINT[facing].map((step) => ({
    cellX: cellX + step.dx,
    cellY: cellY + step.dy,
  }));
}

function natureSeats(): readonly { cellX: number; cellY: number }[] {
  return [
    ...FIELD_GROVE_SEATS,
    ...FIELD_ROCK_SEATS,
    ...FIELD_LOG_SEATS,
    ...FIELD_STUMP_SEATS,
    ...FIELD_ACTIVE_GROVE_SEATS,
    ...FIELD_ACTIVE_ROCK_SEATS,
    ...FIELD_ACTIVE_LOG_SEATS,
    ...FIELD_ACTIVE_STUMP_SEATS,
  ];
}

function minChebyshevTo(
  cells: readonly { cellX: number; cellY: number }[],
  others: readonly { cellX: number; cellY: number }[],
): number {
  let best = Infinity;
  for (const cell of cells) {
    for (const other of others) {
      const dist = chebyshev(cell, other);
      if (dist < best) best = dist;
    }
  }
  return best;
}

function footprintClear(
  cells: readonly { cellX: number; cellY: number }[],
  occupied: Set<string>,
  path: Set<string>,
): boolean {
  for (const cell of cells) {
    if (!isCellActive(cell.cellX, cell.cellY)) return false;
    const key = cellKey(cell.cellX, cell.cellY);
    if (occupied.has(key) || path.has(key)) return false;
  }
  return true;
}

function facingFits(
  cellX: number,
  cellY: number,
  facing: FieldFenceFacing,
  flip: boolean,
  occupied: Set<string>,
  pathKeys: Set<string>,
  pads: readonly { cellX: number; cellY: number }[],
): boolean {
  const cells = fenceFootprintCells(cellX, cellY, facing);
  if (!isActiveInteriorCell(cellX, cellY)) return false;
  if (!footprintClear(cells, occupied, pathKeys)) return false;
  if (!fenceSeatFitsWorld(facing, cellX, cellY, flip, FIELD_FENCE_SCALE)) {
    return false;
  }
  const box = fenceClearanceWorldBox(
    facing,
    cellX,
    cellY,
    flip,
    FIELD_FENCE_SCALE,
  );
  if (natureBoxHitsCells(box, pads)) return false;
  if (minChebyshevTo(cells, pads) < FIELD_FENCE_OBJECT_MIN_DISTANCE) {
    return false;
  }
  if (minChebyshevTo(cells, FIELD_LANTERN_SEATS) < FIELD_FENCE_LANTERN_MIN_DISTANCE) {
    return false;
  }
  if (minChebyshevTo(cells, FIELD_STUB_SEATS) < FIELD_FENCE_STUB_MIN_DISTANCE) {
    return false;
  }
  if (minChebyshevTo(cells, natureSeats()) < FIELD_FENCE_NATURE_MIN_DISTANCE) {
    return false;
  }
  return true;
}

function pickFacing(
  cellX: number,
  cellY: number,
  rand: () => number,
  occupied: Set<string>,
  pathKeys: Set<string>,
  pads: readonly { cellX: number; cellY: number }[],
): FieldFenceFacing | null {
  const order: FieldFenceFacing[] =
    rand() < 0.5 ? ["along", "across"] : ["across", "along"];
  for (const facing of order) {
    if (
      facingFits(
        cellX,
        cellY,
        facing,
        fenceFacingFlip(facing),
        occupied,
        pathKeys,
        pads,
      )
    ) {
      return facing;
    }
  }
  return null;
}

export function generateFieldFenceSeats(overrides: {
  enabled?: boolean;
  count?: number;
  seed?: number;
} = {}): FieldFenceSeat[] {
  const enabled = overrides.enabled ?? FIELD_FENCES_ENABLED;
  const count = overrides.count ?? FIELD_FENCES_COUNT;
  const seed = overrides.seed ?? FIELD_FENCES_SEED;
  if (!enabled || count <= 0) return [];
  if (Object.keys(overrides).length === 0) {
    return sortFencesForPaint([...FIELD_FENCE_SEATS]);
  }

  const occupied = collectBlockedCells(fieldPathObstacles(), 0);
  const pathCells = generateFieldPathNetwork().cells;
  const pathKeys = new Set(
    pathCells.map((cell) => cellKey(cell.cellX, cell.cellY)),
  );
  const pads = fieldPathObstacles().flatMap((object) =>
    blockedCellsForSeat(object, 0),
  );
  const rand = createSeededRng(seed);
  const candidates: { cellX: number; cellY: number }[] = [];

  forEachWorldCell((cellX, cellY) => {
    if (!isCellActive(cellX, cellY)) return;
    if (!isActiveInteriorCell(cellX, cellY)) return;
    if (occupied.has(cellKey(cellX, cellY))) return;
    if (pathKeys.has(cellKey(cellX, cellY))) return;
    candidates.push({ cellX, cellY });
  });

  const picked: FieldFenceSeat[] = [];
  for (const seat of shuffle(candidates, rand)) {
    if (picked.length >= count) break;
    if (
      picked.some(
        (other) => chebyshev(seat, other) < FIELD_FENCE_MIN_DISTANCE,
      )
    ) {
      continue;
    }
    const facing = pickFacing(
      seat.cellX,
      seat.cellY,
      rand,
      occupied,
      pathKeys,
      pads,
    );
    if (!facing) continue;
    const next = { ...seat, facing, flip: fenceFacingFlip(facing) };
    const nextCells = fenceFootprintCells(seat.cellX, seat.cellY, facing);
    const overlapsPicked = picked.some((other) => {
      const otherCells = fenceFootprintCells(
        other.cellX,
        other.cellY,
        other.facing,
      );
      return minChebyshevTo(nextCells, otherCells) < FIELD_FENCE_MIN_DISTANCE;
    });
    if (overlapsPicked) continue;
    picked.push(next);
  }

  return sortFencesForPaint(picked);
}
