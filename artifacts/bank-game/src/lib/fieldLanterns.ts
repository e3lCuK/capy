/**
 * Seeded decorative lanterns on the Kapitsa iso grid.
 * Reuses the path-network seed helper and obstacle pads.
 * Does not change farm seats, stubs, or path generation.
 */

import {
  ORTHO_NEIGHBORS,
  blockedCellsForSeat,
  cellKey,
  collectBlockedCells,
  createSeededRng,
  fieldPathObstacles,
  generateFieldPathNetwork,
  manhattanCells,
  type FieldPathCell,
} from "@/lib/fieldPathNetwork";
import {
  FARM_CLUSTER_OBJECT_IDS,
  FIELD_ISO_OBJECTS,
} from "@/lib/fieldIsoObjects";
import {
  ACTIVE_ZONE_CENTER,
  ACTIVE_ZONE_RADIUS,
  forEachWorldCell,
  isCellActive,
} from "@/lib/isoActiveZone";
import { cellCenter } from "@/lib/isoGrid";

export const FIELD_LANTERNS_ENABLED = true;
/** Frozen after the debug-label culls. Generator must not refill. */
export const FIELD_LANTERNS_COUNT = 7;
export const FIELD_LANTERNS_SEED = 20260926;

/**
 * Default field after the numbered culls. Not regenerated when
 * stubs or other obstacles move.
 */
export const FIELD_LANTERN_SEATS: readonly FieldLanternSeat[] = sortLanternsForPaint([
  { cellX: -34, cellY: -21 },
  { cellX: -26, cellY: -28 },
  { cellX: -19, cellY: -33 },
  { cellX: -29, cellY: -11 },
  { cellX: -8, cellY: -22 },
  { cellX: -10, cellY: -13 },
  { cellX: -15, cellY: -3 },
]);

/** Dropped from the default field by debug label. */
export const FIELD_LANTERN_REMOVED_SEATS: readonly FieldLanternSeat[] = [
  { cellX: -30, cellY: -24 },
  { cellX: -15, cellY: -33 },
  { cellX: -33, cellY: -13 },
  { cellX: -25, cellY: -14 },
  { cellX: -15, cellY: -15 },
  { cellX: -25, cellY: -3 },
  { cellX: -17, cellY: -9 },
  { cellX: -3, cellY: -23 },
  { cellX: -3, cellY: -19 },
  { cellX: -30, cellY: -30 },
  { cellX: -22, cellY: -28 },
  { cellX: -21, cellY: -23 },
  { cellX: -5, cellY: -27 },
  { cellX: -12, cellY: -19 },
  { cellX: -19, cellY: -5 },
  { cellX: -9, cellY: -7 },
  { cellX: -11, cellY: -28 },
  { cellX: -3, cellY: -14 },
];
/** Chebyshev gap between lantern seats. Never relaxed to fill the max count. */
export const FIELD_LANTERN_MIN_DISTANCE = 4;
/** Chebyshev gap from a lantern to the edge of any active-object footprint. */
export const FIELD_LANTERN_OBJECT_MIN_DISTANCE = 3;
/** Region around a 3-way+ path cell that may host at most one lantern. */
export const FIELD_LANTERN_JUNCTION_RADIUS = 3;
/** Prefer grass this close to a path cell; farther grass is a last resort. */
export const FIELD_LANTERN_PATH_MAX_DISTANCE = 4;
/** Split the active island into this many sectors per axis for spread. */
export const FIELD_LANTERN_SECTORS = 4;
/** Extra keep-out around the factory so a lamp never sits beside it. */
export const FIELD_LANTERN_FACTORY_MIN_DISTANCE = 4;
/** How many lamps to seed in the empty grass above the warehouse. */
export const FIELD_LANTERN_WAREHOUSE_ABOVE_COUNT = 3;
/** Slightly tighter than the global gap so 3 lamps can fit in that patch. */
export const FIELD_LANTERN_WAREHOUSE_ABOVE_MIN_DISTANCE = 4;
/**
 * Iso occlusion: a lamp is “behind” a farm object when it is farther
 * from the camera and still under the object's screen column.
 */
export const FIELD_LANTERN_OCCLUSION_HALF_WIDTH = 3;
export const FIELD_LANTERN_OCCLUSION_DEPTH = 5;
/** 1 = ~66px tall, in proportion to farm props. */
export const FIELD_LANTERN_SCALE = 1;

export type FieldLanternSeat = {
  cellX: number;
  cellY: number;
};

function envNumber(name: string): number | undefined {
  const raw = (import.meta.env as Record<string, string | undefined>)[name];
  if (raw == null || raw === "") return undefined;
  const parsed = Number(raw);
  return Number.isFinite(parsed) ? parsed : undefined;
}

function envFlag(name: string): boolean | undefined {
  const raw = (import.meta.env as Record<string, string | undefined>)[name];
  if (raw == null || raw === "") return undefined;
  if (raw === "true") return true;
  if (raw === "false") return false;
  return undefined;
}

export type FieldLanternOptions = {
  enabled: boolean;
  count: number;
  seed: number;
  minDistance: number;
  objectMinDistance: number;
  junctionRadius: number;
  pathMaxDistance: number;
  sectors: number;
  factoryMinDistance: number;
  warehouseAboveCount: number;
  warehouseAboveMinDistance: number;
  scale: number;
};

export function resolveFieldLanternOptions(
  overrides: Partial<FieldLanternOptions> = {},
): FieldLanternOptions {
  return {
    enabled: overrides.enabled ?? envFlag("VITE_FIELD_LANTERNS") ?? FIELD_LANTERNS_ENABLED,
    count: overrides.count ?? envNumber("VITE_FIELD_LANTERNS_COUNT") ?? FIELD_LANTERNS_COUNT,
    seed: overrides.seed ?? envNumber("VITE_FIELD_LANTERNS_SEED") ?? FIELD_LANTERNS_SEED,
    minDistance:
      overrides.minDistance ??
      envNumber("VITE_FIELD_LANTERN_MIN_DISTANCE") ??
      FIELD_LANTERN_MIN_DISTANCE,
    objectMinDistance:
      overrides.objectMinDistance ??
      envNumber("VITE_FIELD_LANTERN_OBJECT_MIN_DISTANCE") ??
      FIELD_LANTERN_OBJECT_MIN_DISTANCE,
    junctionRadius: overrides.junctionRadius ?? FIELD_LANTERN_JUNCTION_RADIUS,
    pathMaxDistance: overrides.pathMaxDistance ?? FIELD_LANTERN_PATH_MAX_DISTANCE,
    sectors: overrides.sectors ?? FIELD_LANTERN_SECTORS,
    factoryMinDistance:
      overrides.factoryMinDistance ?? FIELD_LANTERN_FACTORY_MIN_DISTANCE,
    warehouseAboveCount:
      overrides.warehouseAboveCount ?? FIELD_LANTERN_WAREHOUSE_ABOVE_COUNT,
    warehouseAboveMinDistance:
      overrides.warehouseAboveMinDistance ??
      FIELD_LANTERN_WAREHOUSE_ABOVE_MIN_DISTANCE,
    scale: overrides.scale ?? envNumber("VITE_FIELD_LANTERN_SCALE") ?? FIELD_LANTERN_SCALE,
  };
}

function lanternOccupiedCells(): Set<string> {
  const blocked = collectBlockedCells(fieldPathObstacles(), 0);
  const network = generateFieldPathNetwork();
  for (const cell of network.cells) {
    blocked.add(cellKey(cell.cellX, cell.cellY));
  }
  return blocked;
}

function objectFootprintCells(): FieldPathCell[] {
  const pads: FieldPathCell[] = [];
  for (const object of fieldPathObstacles()) {
    pads.push(...blockedCellsForSeat(object, 0));
  }
  return pads;
}

function nearestDistance(
  cell: FieldPathCell,
  others: FieldPathCell[],
): number {
  let best = Infinity;
  for (const other of others) {
    const d = chebyshev(cell, other);
    if (d < best) best = d;
  }
  return best;
}

function nearestManhattan(
  cell: FieldPathCell,
  others: FieldPathCell[],
): number {
  let best = Infinity;
  for (const other of others) {
    const d = manhattanCells(cell, other);
    if (d < best) best = d;
  }
  return best;
}

function chebyshev(
  a: { cellX: number; cellY: number },
  b: { cellX: number; cellY: number },
): number {
  return Math.max(Math.abs(a.cellX - b.cellX), Math.abs(a.cellY - b.cellY));
}

function isoDepth(cell: { cellX: number; cellY: number }): number {
  return cell.cellX + cell.cellY;
}

function isoScreenAxis(cell: { cellX: number; cellY: number }): number {
  return cell.cellX - cell.cellY;
}

/**
 * True when the seat sits farther from the camera than a farm object
 * and under that object's screen column — the sprite would hide the lamp.
 */
export function isLanternBehindFarmObject(
  seat: FieldLanternSeat,
  object: { cellX: number; cellY: number },
): boolean {
  const behind = isoDepth(object) - isoDepth(seat);
  if (behind <= 0 || behind > FIELD_LANTERN_OCCLUSION_DEPTH) return false;
  return (
    Math.abs(isoScreenAxis(seat) - isoScreenAxis(object)) <=
    FIELD_LANTERN_OCCLUSION_HALF_WIDTH
  );
}

export function isLanternHiddenByFarmObjects(seat: FieldLanternSeat): boolean {
  return FARM_CLUSTER_OBJECT_IDS.some((id) =>
    blockedCellsForSeat(FIELD_ISO_OBJECTS[id], 0).some((pad) =>
      isLanternBehindFarmObject(seat, pad),
    ),
  );
}

/** Screen-north of the active-zone center (higher CSS `bottom`). */
export function isLanternInUpperActiveZone(seat: FieldLanternSeat): boolean {
  return isoDepth(seat) < isoDepth(ACTIVE_ZONE_CENTER);
}

/** Chebyshev distance from a seat to the nearest occupied object-pad cell. */
export function lanternObjectClearance(
  seat: FieldLanternSeat,
  pads: FieldPathCell[] = objectFootprintCells(),
): number {
  return nearestDistance(seat, pads);
}

export function fieldPathJunctions(
  path: FieldPathCell[] = generateFieldPathNetwork().cells,
): FieldPathCell[] {
  const pathSet = new Set(path.map((cell) => cellKey(cell.cellX, cell.cellY)));
  return pathJunctions(path, pathSet);
}

function pathDegree(cell: FieldPathCell, pathSet: Set<string>): number {
  let degree = 0;
  for (const dir of ORTHO_NEIGHBORS) {
    if (pathSet.has(cellKey(cell.cellX + dir.dx, cell.cellY + dir.dy))) {
      degree += 1;
    }
  }
  return degree;
}

function pathJunctions(path: FieldPathCell[], pathSet: Set<string>): FieldPathCell[] {
  return path.filter((cell) => pathDegree(cell, pathSet) >= 3);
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

/**
 * Depth z among lanterns. Base stays above grass / path / pad layers
 * (z-index 4) even at the back of the active zone.
 */
export const FIELD_LANTERN_SORT_Z_BASE = 80;

export function fieldLanternSortZ(cellX: number, cellY: number): number {
  return FIELD_LANTERN_SORT_Z_BASE + cellX + cellY;
}

export function sortLanternsForPaint(seats: FieldLanternSeat[]): FieldLanternSeat[] {
  return seats.slice().sort((a, b) => {
    const far = cellCenter(b.cellX, b.cellY).bottom;
    const near = cellCenter(a.cellX, a.cellY).bottom;
    if (far !== near) return far - near;
    return a.cellX - b.cellX || a.cellY - b.cellY;
  });
}

type LanternCandidate = {
  seat: FieldLanternSeat;
  objectDist: number;
  pathDist: number;
  junctionDist: number;
  nearestJunction: FieldPathCell | null;
};

function factoryPadCells(): FieldPathCell[] {
  return blockedCellsForSeat(FIELD_ISO_OBJECTS.factory, 0);
}

/** Screen-above the warehouse: higher CSS bottom, still on the warehouse side. */
export function isLanternAboveWarehouse(seat: FieldLanternSeat): boolean {
  const warehouse = FIELD_ISO_OBJECTS.warehouse;
  const higher = isoDepth(seat) <= isoDepth(warehouse) - 3;
  const warehouseSide = seat.cellX <= warehouse.cellX + 4;
  return higher && warehouseSide;
}

function warehouseAboveTargets(count: number): FieldLanternSeat[] {
  const warehouse = FIELD_ISO_OBJECTS.warehouse;
  const anchors: FieldLanternSeat[] = [
    { cellX: warehouse.cellX - 8, cellY: warehouse.cellY - 9 },
    { cellX: warehouse.cellX - 9, cellY: warehouse.cellY + 1 },
    { cellX: warehouse.cellX, cellY: warehouse.cellY - 12 },
    { cellX: warehouse.cellX - 5, cellY: warehouse.cellY - 6 },
  ];
  return anchors.slice(0, Math.max(0, count));
}

function sectorTargets(sectors: number): FieldLanternSeat[] {
  const count = Math.max(2, Math.floor(sectors));
  const span = ACTIVE_ZONE_RADIUS * 2;
  const targets: FieldLanternSeat[] = [];
  for (let sx = 0; sx < count; sx += 1) {
    for (let sy = 0; sy < count; sy += 1) {
      const cellX = Math.round(
        ACTIVE_ZONE_CENTER.cellX - ACTIVE_ZONE_RADIUS + (sx + 0.5) * (span / count),
      );
      const cellY = Math.round(
        ACTIVE_ZONE_CENTER.cellY - ACTIVE_ZONE_RADIUS + (sy + 0.5) * (span / count),
      );
      if (!isCellActive(cellX, cellY)) continue;
      targets.push({ cellX, cellY });
    }
  }
  return targets;
}

function nearestPickedDistance(
  seat: FieldLanternSeat,
  picked: FieldLanternSeat[],
): number {
  if (picked.length === 0) return Infinity;
  return nearestDistance(seat, picked);
}

function pathBonus(candidate: LanternCandidate, options: FieldLanternOptions): number {
  if (candidate.pathDist <= options.pathMaxDistance) {
    return (options.pathMaxDistance - candidate.pathDist + 1) * 3;
  }
  return 0;
}

function junctionBonus(
  candidate: LanternCandidate,
  options: FieldLanternOptions,
  claimedJunctions: Set<string>,
): number {
  const junctionKey = candidate.nearestJunction
    ? cellKey(candidate.nearestJunction.cellX, candidate.nearestJunction.cellY)
    : "";
  const junctionOpen =
    candidate.nearestJunction != null &&
    candidate.junctionDist <= options.junctionRadius &&
    !claimedJunctions.has(junctionKey);
  if (!junctionOpen) return 0;
  return (options.junctionRadius - candidate.junctionDist + 2) * 2;
}

function sectorCenterScore(
  candidate: LanternCandidate,
  center: FieldLanternSeat,
): number {
  return -chebyshev(candidate.seat, center) * 0.35;
}

function isRemovedLanternSeat(seat: FieldLanternSeat): boolean {
  return FIELD_LANTERN_REMOVED_SEATS.some(
    (gone) => gone.cellX === seat.cellX && gone.cellY === seat.cellY,
  );
}

export function generateFieldLanternSeats(
  overrides: Partial<FieldLanternOptions> = {},
): FieldLanternSeat[] {
  const options = resolveFieldLanternOptions(overrides);
  if (!options.enabled || options.count <= 0) return [];
  if (Object.keys(overrides).length === 0) {
    return sortLanternsForPaint(FIELD_LANTERN_SEATS.slice());
  }

  const occupied = lanternOccupiedCells();
  const pads = objectFootprintCells();
  const factoryPads = factoryPadCells();
  const path = generateFieldPathNetwork().cells;
  const junctions = fieldPathJunctions(path);
  const sectors = Math.max(2, Math.floor(options.sectors));

  const all: LanternCandidate[] = [];

  forEachWorldCell((cellX, cellY) => {
    const seat = { cellX, cellY };
    if (!isCellActive(cellX, cellY)) return;
    if (occupied.has(cellKey(cellX, cellY))) return;
    if (isRemovedLanternSeat(seat)) return;
    if (isLanternHiddenByFarmObjects(seat)) return;
    const objectDist = nearestDistance(seat, pads);
    if (objectDist < options.objectMinDistance) return;
    if (nearestDistance(seat, factoryPads) < options.factoryMinDistance) {
      return;
    }
    const pathDist = nearestManhattan(seat, path);
    let junctionDist = Infinity;
    let nearestJunction: FieldPathCell | null = null;
    for (const junction of junctions) {
      const d = chebyshev(seat, junction);
      if (d < junctionDist) {
        junctionDist = d;
        nearestJunction = junction;
      }
    }
    all.push({ seat, objectDist, pathDist, junctionDist, nearestJunction });
  });

  const nearPathOf = (pool: LanternCandidate[]): LanternCandidate[] =>
    pool.filter(
      (candidate) =>
        candidate.pathDist <= options.pathMaxDistance ||
        candidate.junctionDist <= options.junctionRadius,
    );

  const searchRadius = Math.max(3, Math.ceil(options.minDistance / 2));
  const aboveSearch = Math.max(searchRadius, 6);
  const targets = sectorTargets(sectors);

  const rand = createSeededRng(options.seed);
  const picked: FieldLanternSeat[] = [];
  const claimedJunctions = new Set<string>();

  const isSpread = (seat: FieldLanternSeat, gap = options.minDistance): boolean =>
    picked.every((other) => chebyshev(seat, other) >= gap);

  const junctionTaken = (candidate: LanternCandidate): boolean => {
    if (
      candidate.nearestJunction == null ||
      candidate.junctionDist > options.junctionRadius
    ) {
      return false;
    }
    return claimedJunctions.has(
      cellKey(candidate.nearestJunction.cellX, candidate.nearestJunction.cellY),
    );
  };

  const place = (candidate: LanternCandidate) => {
    picked.push(candidate.seat);
    for (const junction of junctions) {
      if (chebyshev(candidate.seat, junction) <= options.junctionRadius) {
        claimedJunctions.add(cellKey(junction.cellX, junction.cellY));
      }
    }
  };

  const pickBest = (
    pool: LanternCandidate[],
    scoreOf: (candidate: LanternCandidate) => number,
    gap = options.minDistance,
    ignoreJunction = false,
  ): LanternCandidate | null => {
    let best: LanternCandidate | null = null;
    let bestScore = -Infinity;
    for (const candidate of pool) {
      if (!isSpread(candidate.seat, gap)) continue;
      if (!ignoreJunction && junctionTaken(candidate)) continue;
      const score = scoreOf(candidate);
      if (score > bestScore) {
        best = candidate;
        bestScore = score;
      }
    }
    return best;
  };

  for (const target of warehouseAboveTargets(options.warehouseAboveCount)) {
    if (picked.length >= options.count) break;
    const nearby = all.filter(
      (candidate) =>
        isLanternAboveWarehouse(candidate.seat) &&
        chebyshev(candidate.seat, target) <= aboveSearch,
    );
    const best = pickBest(
      nearby,
      (candidate) =>
        sectorCenterScore(candidate, target) +
        pathBonus(candidate, options) * 0.5 +
        rand() * 0.4,
      options.warehouseAboveMinDistance,
      true,
    );
    if (best) place(best);
  }

  while (
    picked.filter((seat) => isLanternAboveWarehouse(seat)).length <
      options.warehouseAboveCount &&
    picked.length < options.count
  ) {
    const above = all.filter((candidate) =>
      isLanternAboveWarehouse(candidate.seat),
    );
    const best = pickBest(
      above,
      (candidate) => {
        const spread = Math.min(nearestPickedDistance(candidate.seat, picked), 24);
        return spread * 4 + pathBonus(candidate, options) * 0.5 + rand() * 0.4;
      },
      options.warehouseAboveMinDistance,
      true,
    );
    if (!best) break;
    place(best);
  }

  const scoreOf = (candidate: LanternCandidate) => {
    const spread = Math.min(nearestPickedDistance(candidate.seat, picked), 24);
    return (
      spread * 4 +
      pathBonus(candidate, options) +
      junctionBonus(candidate, options, claimedJunctions) +
      rand() * 0.4
    );
  };
  const fillFrom = (pool: LanternCandidate[]) => {
    const preferred = nearPathOf(pool);
    return pickBest(preferred, scoreOf) ?? pickBest(pool, scoreOf);
  };

  const upperPool = all.filter((candidate) =>
    isLanternInUpperActiveZone(candidate.seat),
  );
  const lowerPool = all.filter(
    (candidate) => !isLanternInUpperActiveZone(candidate.seat),
  );
  const upperQuota = Math.ceil(options.count / 2);

  while (
    picked.filter((seat) => isLanternInUpperActiveZone(seat)).length <
      upperQuota &&
    picked.length < options.count
  ) {
    const best = fillFrom(upperPool);
    if (!best) break;
    place(best);
  }

  for (const target of shuffle(targets, rand)) {
    if (picked.length >= options.count) break;
    const nearby = all.filter(
      (candidate) => chebyshev(candidate.seat, target) <= searchRadius,
    );
    const preferred = nearPathOf(nearby);
    const pool = preferred.length > 0 ? preferred : nearby;
    const best = pickBest(
      pool,
      (candidate) =>
        pathBonus(candidate, options) +
        junctionBonus(candidate, options, claimedJunctions) +
        sectorCenterScore(candidate, target) +
        rand() * 0.4,
    );
    if (best) place(best);
  }

  while (picked.length < options.count) {
    const best = fillFrom(lowerPool) ?? fillFrom(all);
    if (!best) break;
    place(best);
  }

  return sortLanternsForPaint(picked.filter((seat) => !isRemovedLanternSeat(seat)));
}
