/**
 * Seeded decorative rocks on the field.
 * Clustered with the grove: rarer than trees, mixed solitary
 * stones and small groups. Does not change farm seats, stubs,
 * paths, lanterns, logs, stumps, or pines.
 */

import { FIELD_ACTIVE_ROCK_SEATS } from "@/lib/fieldActiveZoneNature";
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
import { cellOverlapsLandmarkSprite } from "@/lib/fieldLandmarkSprites";
import {
  EDGE_OVERFLOW,
  NATURE_LARGE_MIN_GAMEPLAY_DISTANCE,
  NATURE_MEDIUM_MIN_GAMEPLAY_DISTANCE,
  NATURE_PAD_CLEARANCE,
  NATURE_PATH_CLEARANCE,
  NATURE_ROCK_GROVE_GAP,
  NATURE_ROCK_NEAR_GROVE_CHANCE,
  NATURE_ROCK_NEAR_GROVE_RADIUS,
  NATURE_SMALL_MIN_GAMEPLAY_DISTANCE,
  NATURE_STAGE_SPACING,
  natureBoxHitsCells,
  natureDensity,
  natureGameplayDistance,
  natureStageSpacing,
  natureValueNoise,
  natureZone,
  natureZoneAllowsRock,
} from "@/lib/fieldNatureDensity";
import {
  rockSeatFitsWorld,
  rockSpriteWorldBox,
} from "@/lib/fieldRockArt";
import { forEachWorldCell } from "@/lib/isoActiveZone";
import { cellCenter } from "@/lib/isoGrid";

export const FIELD_ROCKS_ENABLED = true;
export const FIELD_ROCK_SMALL_COUNT = 18;
export const FIELD_ROCK_MEDIUM_COUNT = 12;
export const FIELD_ROCK_LARGE_COUNT = 8;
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
 * Default rocks after the first plant. Not regenerated when
 * stubs or other obstacles move.
 */
export const FIELD_ROCK_SEATS: readonly FieldRockSeat[] = sortRocksForPaint([
  { cellX: -29, cellY: -54, stage: "small", flip: true },
  { cellX: -45, cellY: -37, stage: "small", flip: false },
  { cellX: -59, cellY: -20, stage: "large", flip: false },
  { cellX: -54, cellY: -23, stage: "large", flip: true },
  { cellX: -47, cellY: -26, stage: "medium", flip: false },
  { cellX: -42, cellY: -30, stage: "large", flip: false },
  { cellX: -24, cellY: -48, stage: "small", flip: false },
  { cellX: -54, cellY: -15, stage: "medium", flip: false },
  { cellX: -51, cellY: -18, stage: "small", flip: false },
  { cellX: -43, cellY: -23, stage: "medium", flip: false },
  { cellX: -32, cellY: -34, stage: "medium", flip: true },
  { cellX: -20, cellY: -46, stage: "medium", flip: true },
  { cellX: -22, cellY: -41, stage: "large", flip: false },
  { cellX: -15, cellY: -46, stage: "medium", flip: true },
  { cellX: -50, cellY: -10, stage: "small", flip: true },
  { cellX: -17, cellY: -43, stage: "small", flip: false },
  { cellX: -8, cellY: -45, stage: "small", flip: true },
  { cellX: -39, cellY: -13, stage: "small", flip: true },
  { cellX: -14, cellY: -38, stage: "small", flip: false },
  { cellX: -34, cellY: -9, stage: "small", flip: false },
  { cellX: -38, cellY: 1, stage: "large", flip: true },
  { cellX: -34, cellY: 5, stage: "large", flip: false },
  { cellX: 2, cellY: -30, stage: "medium", flip: false },
  { cellX: -27, cellY: 3, stage: "medium", flip: false },
  { cellX: -30, cellY: 7, stage: "small", flip: true },
  { cellX: -24, cellY: 2, stage: "small", flip: false },
  { cellX: 8, cellY: -29, stage: "small", flip: false },
  { cellX: -27, cellY: 11, stage: "small", flip: true },
  { cellX: -18, cellY: 3, stage: "small", flip: true },
  { cellX: -12, cellY: 3, stage: "medium", flip: true },
  { cellX: 3, cellY: -12, stage: "large", flip: false },
  { cellX: 8, cellY: -17, stage: "small", flip: false },
  { cellX: -5, cellY: 1, stage: "medium", flip: false },
  { cellX: -11, cellY: 8, stage: "medium", flip: false },
  { cellX: 17, cellY: -19, stage: "medium", flip: true },
  { cellX: -6, cellY: 11, stage: "small", flip: false },
  { cellX: 7, cellY: -2, stage: "small", flip: false },
  { cellX: -17, cellY: 23, stage: "large", flip: false },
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
  if (Object.keys(overrides).length === 0) {
    return sortRocksForPaint([
      ...FIELD_ROCK_SEATS,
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
    if (occupied.has(cellKey(cellX, cellY))) return;
    if (pineKeys.has(cellKey(cellX, cellY))) return;
    if (isLanternHiddenByFarmObjects(seat)) return;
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

  return sortRocksForPaint(seats);
}
