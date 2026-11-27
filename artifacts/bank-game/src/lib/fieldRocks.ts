/**
 * Decorative rocks on the Kapitsa iso grid.
 * The live map uses explicit cell lists, not a random fill:
 * FIELD_ROCK_SEATS (small), FIELD_ROCK_MEDIUM_SEATS (medium),
 * and FIELD_ROCK_LARGE_SEATS (large).
 * Does not change farm seats, stubs, paths,
 * lanterns, logs, stumps, or pines.
 */

import { FIELD_ACTIVE_ROCK_SEATS, FIELD_ACTIVE_GROVE_SEATS, FIELD_ACTIVE_LOG_SEATS, FIELD_ACTIVE_STUMP_SEATS, ACTIVE_ZONE_NATURE_CONFIG } from "@/lib/fieldActiveZoneNature";
import {
  FIELD_GROVE_SEATS,
  type FieldGroveSeat,
} from "@/lib/fieldGroveTrees";
import { FIELD_LANTERN_SEATS, isLanternHiddenByFarmObjects } from "@/lib/fieldLanterns";
import { FIELD_LOG_SEATS } from "@/lib/fieldLogs";
import { FIELD_STUMP_SEATS } from "@/lib/fieldStumps";
import {
  blockedCellsForSeat,
  cellKey,
  collectBlockedCells,
  createSeededRng,
  fieldPathObstacles,
  generateFieldPathNetwork,
} from "@/lib/fieldPathNetwork";
import { cellOverlapsLandmarkSprite, natureBoxOverlapsLandmarkSprite } from "@/lib/fieldLandmarkSprites";
import {
  EDGE_OVERFLOW,
  NATURE_LARGE_MIN_GAMEPLAY_DISTANCE,
  NATURE_MEDIUM_MIN_GAMEPLAY_DISTANCE,
  NATURE_PAD_CLEARANCE,
  NATURE_PATH_CLEARANCE,
  NATURE_ROCK_GROVE_GAP,
  NATURE_ROCK_MAX_GROVE_DISTANCE,
  NATURE_ROCK_NEAR_GROVE_CHANCE,
  NATURE_ROCK_NEAR_GROVE_RADIUS,
  NATURE_SMALL_MIN_GAMEPLAY_DISTANCE,
  NATURE_STAGE_SPACING,
  natureBoxHitsCells,
  natureDensity,
  natureGameplayDistance,
  natureNearestEdge,
  natureStageSpacing,
  natureValueNoise,
  natureZone,
  natureZoneAllowsRock,
} from "@/lib/fieldNatureDensity";
import {
  rockSeatFitsWorld,
  rockSpriteWorldBox,
} from "@/lib/fieldRockArt";
import { forEachWorldCell, isCellActive, isWorldCell, ACTIVE_ZONE_CENTER, ACTIVE_ZONE_RADIUS } from "@/lib/isoActiveZone";
import { cellCenter } from "@/lib/isoGrid";
import { WORLD_HEIGHT, WORLD_WIDTH } from "@/lib/fieldWorld";

export const FIELD_ROCKS_ENABLED = true;
export const FIELD_ROCK_SMALL_COUNT = 28;
export const FIELD_ROCK_MEDIUM_COUNT = 18;
export const FIELD_ROCK_LARGE_COUNT = 12;
export const FIELD_ROCK_CLUSTER_COUNT = 12;
export const FIELD_ROCK_CLUSTER_GAP = 6;
export const FIELD_ROCKS_SEED = 20260929;
export const FIELD_ROCK_MIN_DISTANCE = 2;
export const FIELD_ROCK_SIDE_MIN_DISTANCE = 3;
export const FIELD_ROCK_OBJECT_MIN_DISTANCE = 3;
export const FIELD_ROCK_LANTERN_MIN_DISTANCE = 3;
export const FIELD_ROCK_LOG_MIN_DISTANCE = 3;
export const FIELD_ROCK_STUMP_MIN_DISTANCE = 3;
export const FIELD_ROCK_GROVE_MIN_DISTANCE = 1;
/** One empty grass cell between a rock and any path tile. */
export const FIELD_ROCK_PATH_MIN_DISTANCE = 2;
export const FIELD_ROCK_SCALE = 1;
export const FIELD_ROCK_SORT_Z_BASE = 80;

export type FieldRockStage = "small" | "medium" | "large";

export type FieldRockSeat = {
  cellX: number;
  cellY: number;
  stage: FieldRockStage;
  flip: boolean;
};

/**
 * Small-rock layer. Edit cellX/cellY here.
 * Not regenerated when stubs or other obstacles move.
 */
export const FIELD_ROCK_SEATS: readonly FieldRockSeat[] = sortRocksForPaint([
  { cellX: -55, cellY: -17, stage: "small", flip: false },
  { cellX: -52, cellY: -28, stage: "small", flip: false },
  { cellX: -49, cellY: -21, stage: "small", flip: false },
  { cellX: -47, cellY: -11, stage: "small", flip: false },
  { cellX: -44, cellY: -9, stage: "small", flip: false },
  { cellX: -42, cellY: -25, stage: "small", flip: false },
  { cellX: -40, cellY: -18, stage: "small", flip: false },
  { cellX: -36, cellY: -27, stage: "small", flip: false },
  { cellX: -31, cellY: -32, stage: "small", flip: false },
  { cellX: -29, cellY: -11, stage: "small", flip: false },
  { cellX: -27, cellY: 2, stage: "small", flip: false },
  { cellX: -25, cellY: -25, stage: "small", flip: false },
  { cellX: -23, cellY: -47, stage: "small", flip: false },
  { cellX: -21, cellY: -15, stage: "small", flip: false },
  { cellX: -17, cellY: -48, stage: "small", flip: false },
  { cellX: -17, cellY: -27, stage: "small", flip: false },
  { cellX: -13, cellY: -37, stage: "small", flip: false },
  { cellX: -11, cellY: -41, stage: "small", flip: false },
  { cellX: -8, cellY: -48, stage: "small", flip: false },
  { cellX: -7, cellY: -32, stage: "small", flip: false },
  { cellX: -5, cellY: -20, stage: "small", flip: false },
  { cellX: -3, cellY: -31, stage: "small", flip: false },
  { cellX: -2, cellY: -8, stage: "small", flip: false },
  { cellX: 2, cellY: -38, stage: "small", flip: false },
  { cellX: 3, cellY: -24, stage: "small", flip: false },
  { cellX: 7, cellY: -14, stage: "small", flip: false },
  { cellX: 11, cellY: -23, stage: "small", flip: false },
  { cellX: -23, cellY: 11, stage: "small", flip: false },
  { cellX: -15, cellY: 14, stage: "small", flip: false },
]);

/**
 * Medium-rock layer. Edit cellX/cellY here, independently of the other layers.
 */
export const FIELD_ROCK_MEDIUM_SEATS: readonly FieldRockSeat[] = [
  { cellX: -47, cellY: -27, stage: "medium", flip: false },
  { cellX: -42, cellY: -35, stage: "medium", flip: false },
  { cellX: -32, cellY: -8, stage: "medium", flip: false },
  { cellX: -28, cellY: -37, stage: "medium", flip: false },
  { cellX: -20, cellY: -43, stage: "medium", flip: false },
  { cellX: -18, cellY: -6, stage: "medium", flip: false },
  { cellX: -7, cellY: -39, stage: "medium", flip: false },
  { cellX: -4, cellY: -26, stage: "medium", flip: false },
  { cellX: 3, cellY: -35, stage: "medium", flip: false },
  { cellX: 6, cellY: -21, stage: "medium", flip: false },
  { cellX: 9, cellY: -9, stage: "medium", flip: false },
  { cellX: 15, cellY: -18, stage: "medium", flip: false },
  { cellX: -26, cellY: 12, stage: "medium", flip: false },
  { cellX: -17, cellY: 11, stage: "medium", flip: false },
];

/**
 * Large-rock layer. Edit cellX/cellY here, independently of the other layers.
 */
export const FIELD_ROCK_LARGE_SEATS: readonly FieldRockSeat[] = [
  { cellX: -46, cellY: -22, stage: "large", flip: false },
  { cellX: -46, cellY: -30, stage: "large", flip: false },
  { cellX: -44, cellY: -13, stage: "large", flip: false },
  { cellX: -40, cellY: -37, stage: "large", flip: false },
  { cellX: -39, cellY: -5, stage: "large", flip: false },
  { cellX: -32, cellY: -42, stage: "large", flip: false },
  { cellX: -25, cellY: -47, stage: "large", flip: false },
  { cellX: -16, cellY: 4, stage: "large", flip: false },
  { cellX: -13, cellY: -45, stage: "large", flip: false },
  { cellX: -3, cellY: -2, stage: "large", flip: false },
  { cellX: 1, cellY: -26, stage: "large", flip: false },
  { cellX: 5, cellY: -11, stage: "large", flip: false },
];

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

export function fieldRockSortZ(cellX: number, cellY: number): number {
  return FIELD_ROCK_SORT_Z_BASE + cellX + cellY;
}

export function sortRocksForPaint(seats: FieldRockSeat[]): FieldRockSeat[] {
  return seats.slice().sort((a, b) => {
    const far = cellCenter(b.cellX, b.cellY).bottom;
    const near = cellCenter(a.cellX, a.cellY).bottom;
    if (far !== near) return far - near;
    return a.cellX - b.cellX || a.cellY - b.cellY;
  });
}

function nearest(
  seat: { cellX: number; cellY: number },
  others: readonly { cellX: number; cellY: number }[],
): number {
  if (others.length === 0) return Infinity;
  return Math.min(...others.map((other) => chebyshev(seat, other)));
}

function pickSeats(
  candidates: { cellX: number; cellY: number }[],
  count: number,
  minDistance: number,
  taken: { cellX: number; cellY: number }[],
  rand: () => number,
  stage: FieldRockStage,
  path: { cellX: number; cellY: number }[],
  pads: { cellX: number; cellY: number }[],
): FieldRockSeat[] {
  const picked: FieldRockSeat[] = [];
  for (const seat of shuffle(candidates, rand)) {
    if (picked.length >= count) break;
    if (taken.some((other) => chebyshev(seat, other) < minDistance)) continue;
    if (picked.some((other) => chebyshev(seat, other) < minDistance)) continue;
    const flip = chooseRockFlip(stage, seat, path, pads, rand);
    if (flip == null) continue;
    picked.push({ ...seat, stage, flip });
  }
  return picked;
}

function chooseRockFlip(
  stage: FieldRockStage,
  seat: { cellX: number; cellY: number },
  path: { cellX: number; cellY: number }[],
  pads: { cellX: number; cellY: number }[],
  rand: () => number,
): boolean | null {
  const order = rand() < 0.5 ? [false, true] : [true, false];
  for (const flip of order) {
    if (!EDGE_OVERFLOW && !rockSeatFitsWorld(stage, seat.cellX, seat.cellY, flip)) {
      continue;
    }
    const box = rockSpriteWorldBox(stage, seat.cellX, seat.cellY, flip);
    if (natureBoxHitsCells(box, path) || natureBoxHitsCells(box, pads)) continue;
    if (natureBoxOverlapsLandmarkSprite(box)) continue;
    return flip;
  }
  return null;
}

function countStage(seats: FieldRockSeat[], stage: FieldRockStage): number {
  return seats.filter((seat) => seat.stage === stage).length;
}

function rockFits(
  seat: { cellX: number; cellY: number },
  stage: FieldRockStage,
  taken: FieldRockSeat[],
): boolean {
  return taken.every(
    (other) => chebyshev(seat, other) >= natureStageSpacing(stage, other.stage),
  );
}

function groveClear(
  seat: { cellX: number; cellY: number },
  pines: readonly FieldGroveSeat[],
): boolean {
  return pines.every(
    (pine) => chebyshev(seat, pine) >= NATURE_ROCK_GROVE_GAP[pine.stage],
  );
}

function pickRockRecipe(
  nearGrove: boolean,
  cellX: number,
  cellY: number,
  rand: () => number,
): FieldRockStage[] {
  const zone = natureZone(cellX, cellY);
  const roll = rand();
  if (zone === "active" || zone === "inner_clearing") {
    return roll < 0.7 ? ["small"] : ["small", "small"];
  }
  if (nearGrove) {
    if (roll < 0.4) return ["small"];
    if (roll < 0.7) return ["small", "small"];
    return ["medium", "small"];
  }
  if (zone === "outer_forest") {
    if (roll < 0.28) return ["large"];
    if (roll < 0.55) return ["medium"];
    return ["small"];
  }
  if (roll < 0.35) return ["small"];
  if (roll < 0.6) return ["medium"];
  if (roll < 0.82) return ["small", "small"];
  return ["medium", "small"];
}

function clusterOffsets(
  count: number,
  radius: number,
  rand: () => number,
  origin: { cellX: number; cellY: number },
  seed: number,
): { cellX: number; cellY: number }[] {
  const out: { cellX: number; cellY: number }[] = [{ cellX: 0, cellY: 0 }];
  let guard = 0;
  const rx = Math.max(1, radius + (rand() < 0.5 ? 0 : 1));
  const ry = Math.max(1, radius + (rand() < 0.5 ? -1 : 0));
  while (out.length < count && guard < count * 24) {
    guard += 1;
    const ox = Math.floor(rand() * (rx * 2 + 1)) - rx;
    const oy = Math.floor(rand() * (ry * 2 + 1)) - ry;
    if (ox === 0 && oy === 0) continue;
    if (Math.abs(ox) > rx || Math.abs(oy) > ry) continue;
    if (out.some((prev) => prev.cellX === ox && prev.cellY === oy)) continue;
    if (
      natureValueNoise(origin.cellX + ox, origin.cellY + oy, seed, 3.1) < 0.3
    ) {
      continue;
    }
    out.push({ cellX: ox, cellY: oy });
  }
  return out;
}

function rockIslandDist(seat: { cellX: number; cellY: number }): number {
  return chebyshev(seat, ACTIVE_ZONE_CENTER);
}

function isPackedLeftRock(seat: { cellX: number; cellY: number }): boolean {
  const plant = cellCenter(seat.cellX, seat.cellY);
  return plant.x < WORLD_WIDTH * 0.36 && plant.bottom > WORLD_HEIGHT * 0.44;
}

function isPackedRightRock(seat: { cellX: number; cellY: number }): boolean {
  const plant = cellCenter(seat.cellX, seat.cellY);
  return plant.x > WORLD_WIDTH * 0.64 && plant.bottom > WORLD_HEIGHT * 0.44;
}

function rockKeepOut(pines: readonly FieldGroveSeat[]) {
  const path = generateFieldPathNetwork().cells;
  const pads = fieldPathObstacles().flatMap((object) =>
    blockedCellsForSeat(object, 0),
  );
  return {
    path,
    pads,
    lanterns: FIELD_LANTERN_SEATS,
    logs: FIELD_LOG_SEATS,
    stumps: FIELD_STUMP_SEATS,
    pines,
  };
}

function rockCellFreeForMove(
  cell: { cellX: number; cellY: number },
  stage: FieldRockStage,
  flip: boolean,
  others: FieldRockSeat[],
  keep: ReturnType<typeof rockKeepOut>,
): boolean {
  if (!isWorldCell(cell.cellX, cell.cellY)) return false;
  if (isCellActive(cell.cellX, cell.cellY)) return false;
  if (
    nearest(cell, [
      ...FIELD_ACTIVE_GROVE_SEATS,
      ...FIELD_ACTIVE_ROCK_SEATS,
      ...FIELD_ACTIVE_LOG_SEATS,
      ...FIELD_ACTIVE_STUMP_SEATS,
    ]) < ACTIVE_ZONE_NATURE_CONFIG.betweenKinds
  ) {
    return false;
  }
  const zone = natureZone(cell.cellX, cell.cellY);
  if (zone === "active" || zone === "inner_clearing") return false;
  if (!natureZoneAllowsRock(zone, stage)) return false;
  if (nearest(cell, keep.pines) > NATURE_ROCK_MAX_GROVE_DISTANCE) return false;
  if (!groveClear(cell, keep.pines)) return false;
  if (isLanternHiddenByFarmObjects(cell)) return false;
  if (nearest(cell, keep.lanterns) < FIELD_ROCK_LANTERN_MIN_DISTANCE) {
    return false;
  }
  if (nearest(cell, keep.logs) < FIELD_ROCK_LOG_MIN_DISTANCE) return false;
  if (nearest(cell, keep.stumps) < FIELD_ROCK_STUMP_MIN_DISTANCE) return false;
  if (nearest(cell, keep.pads) < NATURE_PAD_CLEARANCE[stage]) return false;
  if (nearest(cell, keep.path) < NATURE_PATH_CLEARANCE[stage]) return false;
  if (stage === "small" && natureGameplayDistance(cell.cellX, cell.cellY) < NATURE_SMALL_MIN_GAMEPLAY_DISTANCE) {
    return false;
  }
  if (stage === "medium" && natureGameplayDistance(cell.cellX, cell.cellY) < NATURE_MEDIUM_MIN_GAMEPLAY_DISTANCE) {
    return false;
  }
  if (stage === "large" && natureGameplayDistance(cell.cellX, cell.cellY) < NATURE_LARGE_MIN_GAMEPLAY_DISTANCE) {
    return false;
  }
  if (cellOverlapsLandmarkSprite(cell.cellX, cell.cellY)) return false;
  if (!rockFits(cell, stage, others)) return false;
  const box = rockSpriteWorldBox(stage, cell.cellX, cell.cellY, flip);
  if (natureBoxHitsCells(box, keep.path) || natureBoxHitsCells(box, keep.pads)) {
    return false;
  }
  if (natureBoxOverlapsLandmarkSprite(box)) return false;
  return true;
}

function tryPullRockTowardIsland(
  seat: FieldRockSeat,
  others: FieldRockSeat[],
  keep: ReturnType<typeof rockKeepOut>,
): FieldRockSeat | null {
  const keepEdge = natureNearestEdge(seat.cellX, seat.cellY);
  const packed = isPackedLeftRock(seat);
  let cur = { cellX: seat.cellX, cellY: seat.cellY };
  let best: FieldRockSeat | null = null;
  const steps = packed ? 20 : 12;
  for (let step = 0; step < steps; step += 1) {
    const sx = Math.sign(ACTIVE_ZONE_CENTER.cellX - cur.cellX);
    const sy = Math.sign(ACTIVE_ZONE_CENTER.cellY - cur.cellY);
    const tries = packed
      ? [
          { cellX: cur.cellX + 1, cellY: cur.cellY - 1 },
          { cellX: cur.cellX + 1, cellY: cur.cellY },
          { cellX: cur.cellX + 1, cellY: cur.cellY + 1 },
          { cellX: cur.cellX + sx, cellY: cur.cellY },
          { cellX: cur.cellX, cellY: cur.cellY + sy },
          { cellX: cur.cellX + sx, cellY: cur.cellY + sy },
        ]
      : [
          { cellX: cur.cellX + sx, cellY: cur.cellY },
          { cellX: cur.cellX, cellY: cur.cellY + sy },
          { cellX: cur.cellX + sx, cellY: cur.cellY + sy },
        ];
    const unique = tries.filter(
      (cell, index, list) =>
        (cell.cellX !== cur.cellX || cell.cellY !== cur.cellY) &&
        list.findIndex(
          (other) => other.cellX === cell.cellX && other.cellY === cell.cellY,
        ) === index,
    );
    let next: { cellX: number; cellY: number } | null = null;
    let nextScore = -Infinity;
    for (const cell of unique) {
      if (natureNearestEdge(cell.cellX, cell.cellY) !== keepEdge) continue;
      if (!rockCellFreeForMove(cell, seat.stage, seat.flip, others, keep)) {
        continue;
      }
      const plant = cellCenter(cell.cellX, cell.cellY);
      let score = -rockIslandDist(cell);
      if (packed) {
        score += plant.x * 0.03;
        if (!isPackedLeftRock(cell)) score += 30;
      }
      if (score > nextScore) {
        nextScore = score;
        next = cell;
      }
    }
    if (!next) break;
    cur = next;
    best = { ...seat, cellX: cur.cellX, cellY: cur.cellY };
  }
  return best;
}

function tryRelocatePackedRock(
  seat: FieldRockSeat,
  others: FieldRockSeat[],
  keep: ReturnType<typeof rockKeepOut>,
): FieldRockSeat | null {
  const keepEdge = natureNearestEdge(seat.cellX, seat.cellY);
  const origin = cellCenter(seat.cellX, seat.cellY);
  let best: FieldRockSeat | null = null;
  let bestScore = -Infinity;
  const seen = new Set<string>();
  for (let k = 2; k <= 18; k += 1) {
    const jumps = [
      { cellX: seat.cellX + k, cellY: seat.cellY - k },
      { cellX: seat.cellX + k, cellY: seat.cellY },
      { cellX: seat.cellX + k, cellY: seat.cellY + Math.floor(k / 2) },
      { cellX: seat.cellX + k, cellY: seat.cellY + k },
    ];
    for (const cell of jumps) {
      const key = cellKey(cell.cellX, cell.cellY);
      if (seen.has(key)) continue;
      seen.add(key);
      if (natureNearestEdge(cell.cellX, cell.cellY) !== keepEdge) continue;
      if (isPackedLeftRock(cell)) continue;
      if (!rockCellFreeForMove(cell, seat.stage, seat.flip, others, keep)) {
        continue;
      }
      const plant = cellCenter(cell.cellX, cell.cellY);
      if (plant.x <= origin.x + 24) continue;
      const score = plant.x * 0.08 - rockIslandDist(cell) * 4;
      if (score > bestScore) {
        bestScore = score;
        best = { ...seat, cellX: cell.cellX, cellY: cell.cellY };
      }
    }
  }
  return best;
}

function relocatePackedLeftRocks(
  seats: FieldRockSeat[],
  pines: readonly FieldGroveSeat[],
): FieldRockSeat[] {
  const keep = rockKeepOut(pines);
  const packed = seats.filter(isPackedLeftRock);
  const rightN = seats.filter(isPackedRightRock).length;
  const excess = Math.max(0, packed.length - rightN);
  if (packed.length === 0) return seats;

  const ranked = packed
    .map((seat) => {
      const plant = cellCenter(seat.cellX, seat.cellY);
      return {
        seat,
        score: rockIslandDist(seat) * 3 + (WORLD_WIDTH * 0.36 - plant.x) * 0.08,
      };
    })
    .sort((a, b) => b.score - a.score);

  const want = Math.min(
    packed.length,
    Math.max(excess, Math.ceil(packed.length * 0.5)),
  );
  const out = seats.map((seat) => ({ ...seat }));
  for (let n = 0; n < want; n += 1) {
    const target = ranked[n]!.seat;
    const i = out.findIndex(
      (seat) =>
        seat.cellX === target.cellX &&
        seat.cellY === target.cellY &&
        seat.stage === target.stage,
    );
    if (i < 0) continue;
    const others = out.filter((_, index) => index !== i);
    const moved = tryRelocatePackedRock(out[i]!, others, keep);
    if (moved) out[i] = moved;
  }
  return out;
}

type NatureEdge = "left" | "right" | "top" | "bottom";

function balanceRockEdges(
  seats: FieldRockSeat[],
  pines: readonly FieldGroveSeat[],
): FieldRockSeat[] {
  const keep = rockKeepOut(pines);
  const dest: Record<NatureEdge, { cellX: number; cellY: number }[]> = {
    left: [],
    right: [],
    top: [],
    bottom: [],
  };
  forEachWorldCell((cellX, cellY) => {
    dest[natureNearestEdge(cellX, cellY)].push({ cellX, cellY });
  });

  const out = seats.map((seat) => ({ ...seat }));
  const edgeOf = (seat: FieldRockSeat): NatureEdge =>
    natureNearestEdge(seat.cellX, seat.cellY);

  const moveToward = (from: NatureEdge, to: NatureEdge) => {
    const heavy = out.filter((seat) => edgeOf(seat) === from);
    const light = out.filter((seat) => edgeOf(seat) === to);
    const moveN = Math.floor((heavy.length - light.length) / 2);
    if (moveN <= 0) return;

    const lightMix = { small: 0, medium: 0, large: 0 };
    const heavyMix = { small: 0, medium: 0, large: 0 };
    for (const seat of light) lightMix[seat.stage] += 1;
    for (const seat of heavy) heavyMix[seat.stage] += 1;

    const ranked = heavy
      .map((seat) => {
        let score = rockIslandDist(seat);
        if (isPackedLeftRock(seat)) score += 40;
        if (heavyMix[seat.stage] > lightMix[seat.stage]) score += 20;
        return { seat, score };
      })
      .sort((a, b) => b.score - a.score);

    for (let n = 0; n < moveN; n += 1) {
      const target = ranked[n]?.seat;
      if (!target) break;
      const i = out.findIndex(
        (seat) =>
          seat.cellX === target.cellX &&
          seat.cellY === target.cellY &&
          seat.stage === target.stage,
      );
      if (i < 0) continue;
      const others = out.filter((_, index) => index !== i);
      let best: FieldRockSeat | null = null;
      let bestScore = -Infinity;
      for (const cell of dest[to]) {
        if (!rockCellFreeForMove(cell, target.stage, target.flip, others, keep)) {
          continue;
        }
        const score = -rockIslandDist(cell);
        if (score > bestScore) {
          bestScore = score;
          best = { ...target, cellX: cell.cellX, cellY: cell.cellY };
        }
      }
      if (best) out[i] = best;
    }
  };

  moveToward("top", "bottom");
  moveToward("bottom", "top");
  moveToward("left", "right");
  moveToward("right", "left");
  return equalizeRockStagesTopBottom(out);
}

function equalizeRockStagesTopBottom(seats: FieldRockSeat[]): FieldRockSeat[] {
  const out = seats.map((seat) => ({ ...seat }));
  const edgeOf = (seat: FieldRockSeat): NatureEdge =>
    natureNearestEdge(seat.cellX, seat.cellY);
  const stages: FieldRockStage[] = ["large", "medium", "small"];
  for (let guard = 0; guard < 16; guard += 1) {
    let swapped = false;
    for (const stage of stages) {
      const top = out.filter(
        (seat) => edgeOf(seat) === "top" && seat.stage === stage,
      );
      const bottom = out.filter(
        (seat) => edgeOf(seat) === "bottom" && seat.stage === stage,
      );
      if (Math.abs(top.length - bottom.length) <= 1) continue;
      const heavyEdge = top.length > bottom.length ? "top" : "bottom";
      const lightEdge = heavyEdge === "top" ? "bottom" : "top";
      const heavyIdx = out.findIndex(
        (seat) => edgeOf(seat) === heavyEdge && seat.stage === stage,
      );
      const lightIdx = out.findIndex(
        (seat) =>
          edgeOf(seat) === lightEdge &&
          seat.stage !== stage &&
          out.filter(
            (other) => edgeOf(other) === lightEdge && other.stage === seat.stage,
          ).length >
            out.filter(
              (other) =>
                edgeOf(other) === heavyEdge && other.stage === seat.stage,
            ).length,
      );
      if (heavyIdx < 0 || lightIdx < 0) continue;
      const heavySeat = out[heavyIdx]!;
      const lightSeat = out[lightIdx]!;
      if (
        (lightSeat.stage === "large" &&
          natureGameplayDistance(heavySeat.cellX, heavySeat.cellY) <
            NATURE_LARGE_MIN_GAMEPLAY_DISTANCE) ||
        (heavySeat.stage === "large" &&
          natureGameplayDistance(lightSeat.cellX, lightSeat.cellY) <
            NATURE_LARGE_MIN_GAMEPLAY_DISTANCE)
      ) {
        continue;
      }
      const heavyStage = heavySeat.stage;
      heavySeat.stage = lightSeat.stage;
      lightSeat.stage = heavyStage;
      swapped = true;
    }
    if (!swapped) break;
  }
  return out;
}

function pullRocksTowardIsland(
  seats: FieldRockSeat[],
  pines: readonly FieldGroveSeat[],
): FieldRockSeat[] {
  const keep = rockKeepOut(pines);
  const minIsland = ACTIVE_ZONE_RADIUS + 4;
  const ranked = seats
    .map((seat) => {
      const packed = isPackedLeftRock(seat);
      const dist = rockIslandDist(seat);
      if (!packed && dist <= minIsland) return { seat, score: -1 };
      let score = dist * 3;
      if (packed) score += 90;
      if (natureNearestEdge(seat.cellX, seat.cellY) === "top") score += 15;
      return { seat, score };
    })
    .filter((row) => row.score > 0)
    .sort((a, b) => b.score - a.score);

  const out = seats.map((seat) => ({ ...seat }));
  const pullN = Math.min(40, ranked.length);
  for (let n = 0; n < pullN; n += 1) {
    const target = ranked[n]!.seat;
    const i = out.findIndex(
      (seat) =>
        seat.cellX === target.cellX &&
        seat.cellY === target.cellY &&
        seat.stage === target.stage,
    );
    if (i < 0) continue;
    const others = out.filter((_, index) => index !== i);
    const moved = tryPullRockTowardIsland(out[i]!, others, keep);
    if (moved) out[i] = moved;
  }
  return out;
}

export function generateFieldRockSeats(overrides: {
  enabled?: boolean;
  seed?: number;
  smallCount?: number;
  mediumCount?: number;
  largeCount?: number;
  pines?: readonly FieldGroveSeat[];
} = {}): FieldRockSeat[] {
  const enabled = overrides.enabled ?? FIELD_ROCKS_ENABLED;
  const seed = overrides.seed ?? FIELD_ROCKS_SEED;
  const smallCount = overrides.smallCount ?? FIELD_ROCK_SMALL_COUNT;
  const mediumCount = overrides.mediumCount ?? FIELD_ROCK_MEDIUM_COUNT;
  const largeCount = overrides.largeCount ?? FIELD_ROCK_LARGE_COUNT;
  if (!enabled || smallCount + mediumCount + largeCount <= 0) return [];
  const explicitCounts =
    overrides.smallCount != null ||
    overrides.mediumCount != null ||
    overrides.largeCount != null;
  if (!explicitCounts) {
    return sortRocksForPaint([
      ...FIELD_ROCK_SEATS,
      ...FIELD_ROCK_MEDIUM_SEATS,
      ...FIELD_ROCK_LARGE_SEATS,
      ...FIELD_ACTIVE_ROCK_SEATS,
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
  const stumps = FIELD_STUMP_SEATS;
  const pines = overrides.pines ?? FIELD_GROVE_SEATS;
  const pineKeys = new Set(pines.map((pine) => cellKey(pine.cellX, pine.cellY)));
  const eligible: { cellX: number; cellY: number }[] = [];
  const byKey = new Map<string, { cellX: number; cellY: number }>();

  forEachWorldCell((cellX, cellY) => {
    const seat = { cellX, cellY };
    if (isCellActive(cellX, cellY)) return;
    if (occupied.has(cellKey(cellX, cellY))) return;
    if (pineKeys.has(cellKey(cellX, cellY))) return;
    if (isLanternHiddenByFarmObjects(seat)) return;
    const zone = natureZone(cellX, cellY);
    if (zone === "active" || zone === "inner_clearing") return;
    if (nearest(seat, pines) > NATURE_ROCK_MAX_GROVE_DISTANCE) return;
    if (nearest(seat, lanterns) < FIELD_ROCK_LANTERN_MIN_DISTANCE) return;
    if (nearest(seat, logs) < FIELD_ROCK_LOG_MIN_DISTANCE) return;
    if (nearest(seat, stumps) < FIELD_ROCK_STUMP_MIN_DISTANCE) return;
    if (!groveClear(seat, pines)) return;
    if (cellOverlapsLandmarkSprite(cellX, cellY)) return;
    eligible.push(seat);
    byKey.set(cellKey(cellX, cellY), seat);
  });

  const rand = createSeededRng(seed);
  const caps = {
    small: smallCount,
    medium: mediumCount,
    large: largeCount,
  };
  const clustered =
    overrides.smallCount == null &&
    overrides.mediumCount == null &&
    overrides.largeCount == null;

  const canTake = (stage: FieldRockStage, seats: FieldRockSeat[]) =>
    countStage(seats, stage) < caps[stage];

  const allowedFor = (
    stage: FieldRockStage,
    seat: { cellX: number; cellY: number },
  ) => {
    const gameplayDist = natureGameplayDistance(seat.cellX, seat.cellY);
    const zone = natureZone(seat.cellX, seat.cellY);
    if (!natureZoneAllowsRock(zone, stage)) return false;
    if (zone === "active" || zone === "inner_clearing") return false;
    if (nearest(seat, pines) > NATURE_ROCK_MAX_GROVE_DISTANCE) return false;
    if (stage === "small" && gameplayDist < NATURE_SMALL_MIN_GAMEPLAY_DISTANCE) {
      return false;
    }
    if (stage === "medium" && gameplayDist < NATURE_MEDIUM_MIN_GAMEPLAY_DISTANCE) {
      return false;
    }
    if (stage === "large" && gameplayDist < NATURE_LARGE_MIN_GAMEPLAY_DISTANCE) {
      return false;
    }
    if (nearest(seat, pads) < NATURE_PAD_CLEARANCE[stage]) return false;
    if (nearest(seat, path) < NATURE_PATH_CLEARANCE[stage]) return false;
    if (zone === "outer_forest") return true;
    if (zone !== "forest_transition") return false;
    const density = natureDensity(seat.cellX, seat.cellY, seed);
    if (stage === "medium" && density < 0.04) return false;
    if (stage === "small" && density < 0.01) return false;
    return true;
  };

  const tryAdd = (
    seat: { cellX: number; cellY: number },
    stage: FieldRockStage,
    seats: FieldRockSeat[],
  ): boolean => {
    if (!canTake(stage, seats) || !allowedFor(stage, seat)) return false;
    if (!rockFits(seat, stage, seats)) return false;
    const flip = chooseRockFlip(stage, seat, path, pads, rand);
    if (flip == null) return false;
    seats.push({ ...seat, stage, flip });
    return true;
  };

  const seats: FieldRockSeat[] = [];

  if (!clustered) {
    for (const stage of ["large", "medium", "small"] as const) {
      const pool = shuffle(
        eligible.filter((cell) => allowedFor(stage, cell)),
        rand,
      );
      pickSeats(
        pool,
        caps[stage],
        NATURE_STAGE_SPACING[stage],
        seats,
        rand,
        stage,
        path,
        pads,
      ).forEach((seat) => {
        if (rockFits(seat, stage, seats)) seats.push(seat);
      });
    }
    return sortRocksForPaint(seats);
  }

  for (const pine of shuffle(pines.slice(), rand)) {
    if (rand() > NATURE_ROCK_NEAR_GROVE_CHANCE) continue;
    const recipe = pickRockRecipe(true, pine.cellX, pine.cellY, rand).filter(
      (stage) => canTake(stage, seats),
    );
    if (recipe.length === 0) continue;
    const radius = 1 + Math.floor(rand() * NATURE_ROCK_NEAR_GROVE_RADIUS);
    const offsets = clusterOffsets(recipe.length, radius, rand, pine, seed);
    for (let i = 0; i < recipe.length; i += 1) {
      const stage = recipe[i]!;
      const offset = offsets[i] ?? { cellX: 0, cellY: 0 };
      const candidate = byKey.get(
        cellKey(pine.cellX + offset.cellX, pine.cellY + offset.cellY),
      );
      if (candidate) tryAdd(candidate, stage, seats);
    }
  }

  const centers: { cellX: number; cellY: number }[] = [];
  for (const cell of shuffle(eligible, rand)) {
    if (centers.length >= FIELD_ROCK_CLUSTER_COUNT) break;
    const zone = natureZone(cell.cellX, cell.cellY);
    if (zone !== "outer_forest" && zone !== "forest_transition") continue;
    const density = natureDensity(cell.cellX, cell.cellY, seed);
    if (density < 0.22) continue;
    if (rand() > density * 0.55) continue;
    if (centers.some((center) => chebyshev(center, cell) < FIELD_ROCK_CLUSTER_GAP)) {
      continue;
    }
    centers.push(cell);
  }

  for (const center of centers) {
    const recipe = pickRockRecipe(false, center.cellX, center.cellY, rand).filter(
      (stage) => canTake(stage, seats),
    );
    if (recipe.length === 0) continue;
    const radius = 1 + Math.floor(rand() * 3);
    const offsets = clusterOffsets(recipe.length, radius, rand, center, seed);
    for (let i = 0; i < recipe.length; i += 1) {
      const stage = recipe[i]!;
      const offset = offsets[i] ?? { cellX: 0, cellY: 0 };
      const candidate = byKey.get(
        cellKey(center.cellX + offset.cellX, center.cellY + offset.cellY),
      );
      if (candidate) tryAdd(candidate, stage, seats);
    }
  }

  for (const stage of ["large", "medium", "small"] as const) {
    if (countStage(seats, stage) >= caps[stage]) continue;
    for (const cell of shuffle(eligible, rand)) {
      if (countStage(seats, stage) >= caps[stage]) break;
      const density = natureDensity(cell.cellX, cell.cellY, seed);
      if (density < 0.16) continue;
      if (rand() > density * 0.7) continue;
      tryAdd(cell, stage, seats);
    }
  }

  for (const stage of ["large", "medium", "small"] as const) {
    if (countStage(seats, stage) >= caps[stage]) continue;
    const ranked = eligible.slice().sort((a, b) => {
      const d =
        natureDensity(b.cellX, b.cellY, seed) -
        natureDensity(a.cellX, a.cellY, seed);
      if (d !== 0) return d;
      return a.cellX - b.cellX || a.cellY - b.cellY;
    });
    for (const cell of ranked) {
      if (countStage(seats, stage) >= caps[stage]) break;
      tryAdd(cell, stage, seats);
    }
  }

  return sortRocksForPaint(
    balanceRockEdges(
      relocatePackedLeftRocks(pullRocksTowardIsland(seats, pines), pines),
      pines,
    ),
  );
}
