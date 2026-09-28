/**
 * Seeded decorative pine stages on the field.
 * Clustered natural distribution: denser toward the world rim,
 * sparse near the farm island. Does not change farm seats, stubs,
 * paths, lanterns, logs, stumps, or rocks.
 */

import { FIELD_ACTIVE_GROVE_SEATS } from "@/lib/fieldActiveZoneNature";
import { FIELD_LANTERN_SEATS, isLanternHiddenByFarmObjects } from "@/lib/fieldLanterns";
import { FIELD_LOG_SEATS } from "@/lib/fieldLogs";
import { FIELD_STUMP_SEATS } from "@/lib/fieldStumps";
import { FIELD_ROCK_SEATS } from "@/lib/fieldRocks";
import {
  cellOverlapsLandmarkSprite,
  LANDMARK_TREE_CANOPY_PX,
} from "@/lib/fieldLandmarkSprites";
import {
  groveSeatFitsWorld,
  groveSpriteWorldBox,
} from "@/lib/fieldGroveArt";
import {
  EDGE_OVERFLOW,
  FOREST_CLEARING_SMALL_GAP,
  FOREST_LARGE_CLUSTER_COUNT,
  FOREST_LARGE_CLUSTER_GAP,
  FOREST_LARGE_CLUSTER_MAX,
  FOREST_LARGE_CLUSTER_MIN,
  FOREST_TOP_CLUSTER_BOOST,
  FOREST_TOP_EXTRA_LARGE,
  FOREST_TOP_EXTRA_MEDIUM,
  FOREST_TOP_EXTRA_SMALL,
  FOREST_TOP_GAP_REDUCTION,
  FOREST_TOP_WIDE_GAP_PX,
  NATURE_LARGE_MIN_GAMEPLAY_DISTANCE,
  NATURE_MEDIUM_MIN_GAMEPLAY_DISTANCE,
  NATURE_PAD_CLEARANCE,
  NATURE_PATH_CLEARANCE,
  NATURE_ROCK_GROVE_GAP,
  NATURE_SMALL_MIN_GAMEPLAY_DISTANCE,
  NATURE_STAGE_SPACING,
  natureBoxHitsCells,
  natureCornerFactor,
  natureDensity,
  natureGameplayDistance,
  natureIsTopForestBelt,
  natureStageSpacing,
  natureTopForestScore,
  natureValueNoise,
  natureZone,
  natureZoneAllowsStage,
  natureZoneStageWeight,
} from "@/lib/fieldNatureDensity";
import {
  blockedCellsForSeat,
  cellKey,
  collectBlockedCells,
  createSeededRng,
  fieldPathObstacles,
  generateFieldPathNetwork,
} from "@/lib/fieldPathNetwork";
import {
  ACTIVE_ZONE_CENTER,
  ACTIVE_ZONE_RADIUS,
  forEachWorldCell,
  isCellActive,
  isWorldCell,
} from "@/lib/isoActiveZone";
import { WORLD_HEIGHT, WORLD_SAFE_MARGIN, WORLD_WIDTH } from "@/lib/fieldWorld";
import { cellCenter } from "@/lib/isoGrid";

export const FIELD_GROVE_ENABLED = true;
export const FIELD_GROVE_SMALL_COUNT = 25;
export const FIELD_GROVE_MEDIUM_COUNT = 110;
export const FIELD_GROVE_LARGE_COUNT = 80;
export const FIELD_GROVE_CLUSTER_COUNT = 28;
export const FIELD_GROVE_CLUSTER_GAP = 5;
export const FIELD_GROVE_SEED = 20260928;
export const FIELD_GROVE_MIN_DISTANCE = 2;
export const FIELD_GROVE_SIDE_MIN_DISTANCE = 3;
export const FIELD_GROVE_OBJECT_MIN_DISTANCE = 4;
export const FIELD_GROVE_PATH_MIN_DISTANCE = 2;
export const FIELD_GROVE_LANTERN_MIN_DISTANCE = 3;
export const FIELD_GROVE_LOG_MIN_DISTANCE = 3;
export const FIELD_GROVE_STUMP_MIN_DISTANCE = 3;
export const FIELD_GROVE_ROCK_MIN_DISTANCE = 1;
/** Wider belt than logs/stumps so sides and corners can pack. */
export const FIELD_GROVE_OUTER_RADIUS = ACTIVE_ZONE_RADIUS + 10;
export const FIELD_GROVE_CORNER_MIN = 12;
export const FIELD_GROVE_SCALE = 1;
export const FIELD_GROVE_SORT_Z_BASE = 80;

export type FieldGroveStage = "small" | "medium" | "large";

export type FieldGroveSeat = {
  cellX: number;
  cellY: number;
  stage: FieldGroveStage;
  flip: boolean;
};

/**
 * Default grove after the first plant. Not regenerated when
 * stubs or other obstacles move.
 */
export const FIELD_GROVE_SEATS: readonly FieldGroveSeat[] = sortGroveForPaint([
  { cellX: -59, cellY: -25, stage: "large", flip: false },
  { cellX: -56, cellY: -28, stage: "large", flip: true },
  { cellX: -47, cellY: -37, stage: "medium", flip: true },
  { cellX: -39, cellY: -45, stage: "large", flip: false },
  { cellX: -30, cellY: -54, stage: "medium", flip: true },
  { cellX: -51, cellY: -32, stage: "medium", flip: true },
  { cellX: -33, cellY: -50, stage: "large", flip: false },
  { cellX: -61, cellY: -21, stage: "medium", flip: true },
  { cellX: -59, cellY: -23, stage: "large", flip: true },
  { cellX: -57, cellY: -25, stage: "large", flip: false },
  { cellX: -47, cellY: -35, stage: "large", flip: true },
  { cellX: -41, cellY: -41, stage: "medium", flip: true },
  { cellX: -36, cellY: -46, stage: "medium", flip: false },
  { cellX: -27, cellY: -55, stage: "medium", flip: true },
  { cellX: -53, cellY: -28, stage: "large", flip: false },
  { cellX: -51, cellY: -30, stage: "large", flip: true },
  { cellX: -39, cellY: -42, stage: "large", flip: false },
  { cellX: -31, cellY: -50, stage: "large", flip: true },
  { cellX: -43, cellY: -37, stage: "medium", flip: true },
  { cellX: -37, cellY: -43, stage: "medium", flip: false },
  { cellX: -34, cellY: -46, stage: "medium", flip: true },
  { cellX: -32, cellY: -48, stage: "medium", flip: true },
  { cellX: -27, cellY: -53, stage: "large", flip: true },
  { cellX: -54, cellY: -25, stage: "small", flip: true },
  { cellX: -49, cellY: -30, stage: "medium", flip: false },
  { cellX: -46, cellY: -33, stage: "medium", flip: false },
  { cellX: -41, cellY: -38, stage: "large", flip: false },
  { cellX: -35, cellY: -44, stage: "large", flip: false },
  { cellX: -28, cellY: -51, stage: "medium", flip: false },
  { cellX: -56, cellY: -22, stage: "large", flip: false },
  { cellX: -32, cellY: -46, stage: "large", flip: false },
  { cellX: -49, cellY: -28, stage: "large", flip: false },
  { cellX: -47, cellY: -30, stage: "medium", flip: true },
  { cellX: -43, cellY: -34, stage: "small", flip: false },
  { cellX: -39, cellY: -38, stage: "large", flip: false },
  { cellX: -33, cellY: -44, stage: "large", flip: false },
  { cellX: -30, cellY: -47, stage: "medium", flip: false },
  { cellX: -25, cellY: -52, stage: "large", flip: true },
  { cellX: -57, cellY: -19, stage: "medium", flip: true },
  { cellX: -54, cellY: -22, stage: "medium", flip: true },
  { cellX: -45, cellY: -30, stage: "medium", flip: false },
  { cellX: -37, cellY: -38, stage: "medium", flip: true },
  { cellX: -43, cellY: -31, stage: "medium", flip: false },
  { cellX: -29, cellY: -45, stage: "medium", flip: true },
  { cellX: -25, cellY: -49, stage: "medium", flip: true },
  { cellX: -23, cellY: -51, stage: "large", flip: true },
  { cellX: -54, cellY: -19, stage: "small", flip: true },
  { cellX: -49, cellY: -24, stage: "large", flip: true },
  { cellX: -46, cellY: -27, stage: "medium", flip: false },
  { cellX: -39, cellY: -34, stage: "small", flip: true },
  { cellX: -31, cellY: -42, stage: "large", flip: true },
  { cellX: -51, cellY: -21, stage: "large", flip: false },
  { cellX: -47, cellY: -25, stage: "medium", flip: true },
  { cellX: -33, cellY: -39, stage: "large", flip: true },
  { cellX: -29, cellY: -43, stage: "medium", flip: true },
  { cellX: -23, cellY: -49, stage: "medium", flip: false },
  { cellX: -36, cellY: -35, stage: "large", flip: true },
  { cellX: -31, cellY: -40, stage: "medium", flip: false },
  { cellX: -54, cellY: -16, stage: "medium", flip: false },
  { cellX: -48, cellY: -22, stage: "large", flip: true },
  { cellX: -41, cellY: -29, stage: "medium", flip: true },
  { cellX: -34, cellY: -36, stage: "medium", flip: true },
  { cellX: -39, cellY: -30, stage: "medium", flip: false },
  { cellX: -26, cellY: -43, stage: "large", flip: false },
  { cellX: -23, cellY: -46, stage: "medium", flip: true },
  { cellX: -45, cellY: -23, stage: "medium", flip: true },
  { cellX: -20, cellY: -48, stage: "medium", flip: true },
  { cellX: -51, cellY: -16, stage: "large", flip: false },
  { cellX: -46, cellY: -21, stage: "medium", flip: true },
  { cellX: -42, cellY: -25, stage: "large", flip: true },
  { cellX: -24, cellY: -43, stage: "large", flip: true },
  { cellX: -52, cellY: -14, stage: "medium", flip: false },
  { cellX: -34, cellY: -32, stage: "small", flip: false },
  { cellX: -49, cellY: -16, stage: "medium", flip: true },
  { cellX: -40, cellY: -24, stage: "medium", flip: false },
  { cellX: -21, cellY: -43, stage: "medium", flip: false },
  { cellX: -42, cellY: -21, stage: "medium", flip: false },
  { cellX: -17, cellY: -46, stage: "medium", flip: true },
  { cellX: -51, cellY: -11, stage: "medium", flip: false },
  { cellX: -45, cellY: -17, stage: "medium", flip: false },
  { cellX: -24, cellY: -38, stage: "medium", flip: false },
  { cellX: -47, cellY: -14, stage: "large", flip: false },
  { cellX: -39, cellY: -22, stage: "medium", flip: true },
  { cellX: -29, cellY: -32, stage: "small", flip: false },
  { cellX: -49, cellY: -11, stage: "medium", flip: false },
  { cellX: -21, cellY: -39, stage: "small", flip: true },
  { cellX: -40, cellY: -19, stage: "medium", flip: true },
  { cellX: -17, cellY: -41, stage: "medium", flip: false },
  { cellX: -10, cellY: -48, stage: "medium", flip: false },
  { cellX: -18, cellY: -39, stage: "medium", flip: true },
  { cellX: -48, cellY: -8, stage: "medium", flip: false },
  { cellX: -46, cellY: -10, stage: "large", flip: false },
  { cellX: -12, cellY: -44, stage: "large", flip: true },
  { cellX: -43, cellY: -12, stage: "medium", flip: false },
  { cellX: -40, cellY: -15, stage: "small", flip: true },
  { cellX: -10, cellY: -45, stage: "large", flip: false },
  { cellX: -8, cellY: -47, stage: "medium", flip: false },
  { cellX: -45, cellY: -8, stage: "medium", flip: false },
  { cellX: -17, cellY: -36, stage: "small", flip: true },
  { cellX: -13, cellY: -40, stage: "medium", flip: false },
  { cellX: -42, cellY: -10, stage: "large", flip: true },
  { cellX: -9, cellY: -43, stage: "large", flip: false },
  { cellX: -45, cellY: -6, stage: "large", flip: true },
  { cellX: -7, cellY: -44, stage: "medium", flip: true },
  { cellX: -8, cellY: -41, stage: "large", flip: false },
  { cellX: -37, cellY: -11, stage: "small", flip: false },
  { cellX: -4, cellY: -44, stage: "medium", flip: false },
  { cellX: -8, cellY: -38, stage: "medium", flip: false },
  { cellX: -32, cellY: -11, stage: "small", flip: false },
  { cellX: -5, cellY: -38, stage: "medium", flip: false },
  { cellX: -2, cellY: -41, stage: "large", flip: false },
  { cellX: -35, cellY: -7, stage: "medium", flip: true },
  { cellX: -37, cellY: -3, stage: "medium", flip: false },
  { cellX: -5, cellY: -34, stage: "medium", flip: false },
  { cellX: -34, cellY: -4, stage: "medium", flip: true },
  { cellX: -6, cellY: -31, stage: "small", flip: false },
  { cellX: -2, cellY: -35, stage: "large", flip: false },
  { cellX: 2, cellY: -38, stage: "medium", flip: false },
  { cellX: -35, cellY: 1, stage: "large", flip: false },
  { cellX: 0, cellY: -34, stage: "large", flip: false },
  { cellX: -36, cellY: 3, stage: "large", flip: true },
  { cellX: 2, cellY: -35, stage: "medium", flip: true },
  { cellX: -33, cellY: 1, stage: "medium", flip: true },
  { cellX: -6, cellY: -26, stage: "small", flip: false },
  { cellX: -30, cellY: -1, stage: "small", flip: false },
  { cellX: 2, cellY: -32, stage: "large", flip: true },
  { cellX: -1, cellY: -28, stage: "small", flip: true },
  { cellX: -27, cellY: -1, stage: "small", flip: true },
  { cellX: -32, cellY: 5, stage: "large", flip: true },
  { cellX: -29, cellY: 2, stage: "small", flip: true },
  { cellX: 4, cellY: -31, stage: "large", flip: false },
  { cellX: 6, cellY: -33, stage: "large", flip: true },
  { cellX: -33, cellY: 7, stage: "medium", flip: true },
  { cellX: 3, cellY: -29, stage: "medium", flip: true },
  { cellX: 0, cellY: -25, stage: "small", flip: false },
  { cellX: 7, cellY: -31, stage: "medium", flip: false },
  { cellX: -25, cellY: 2, stage: "medium", flip: true },
  { cellX: 6, cellY: -29, stage: "large", flip: false },
  { cellX: -22, cellY: 0, stage: "medium", flip: false },
  { cellX: -2, cellY: -20, stage: "medium", flip: true },
  { cellX: 3, cellY: -25, stage: "small", flip: true },
  { cellX: -26, cellY: 5, stage: "medium", flip: false },
  { cellX: -18, cellY: -3, stage: "small", flip: false },
  { cellX: 6, cellY: -27, stage: "large", flip: false },
  { cellX: -29, cellY: 9, stage: "large", flip: false },
  { cellX: -27, cellY: 7, stage: "medium", flip: true },
  { cellX: 2, cellY: -22, stage: "medium", flip: false },
  { cellX: -24, cellY: 5, stage: "medium", flip: false },
  { cellX: -20, cellY: 1, stage: "medium", flip: false },
  { cellX: -7, cellY: -12, stage: "small", flip: true },
  { cellX: 8, cellY: -27, stage: "medium", flip: false },
  { cellX: -25, cellY: 7, stage: "large", flip: false },
  { cellX: 11, cellY: -29, stage: "medium", flip: true },
  { cellX: -4, cellY: -13, stage: "small", flip: false },
  { cellX: -25, cellY: 9, stage: "large", flip: false },
  { cellX: -23, cellY: 7, stage: "medium", flip: false },
  { cellX: -19, cellY: 3, stage: "medium", flip: false },
  { cellX: 4, cellY: -20, stage: "medium", flip: false },
  { cellX: -15, cellY: 0, stage: "medium", flip: true },
  { cellX: 2, cellY: -17, stage: "small", flip: true },
  { cellX: 8, cellY: -23, stage: "medium", flip: true },
  { cellX: 10, cellY: -25, stage: "medium", flip: true },
  { cellX: 12, cellY: -27, stage: "large", flip: true },
  { cellX: -23, cellY: 9, stage: "medium", flip: true },
  { cellX: -7, cellY: -7, stage: "small", flip: false },
  { cellX: -1, cellY: -13, stage: "medium", flip: true },
  { cellX: -26, cellY: 13, stage: "large", flip: false },
  { cellX: -16, cellY: 3, stage: "small", flip: true },
  { cellX: 7, cellY: -20, stage: "small", flip: true },
  { cellX: -9, cellY: -3, stage: "small", flip: true },
  { cellX: -3, cellY: -9, stage: "medium", flip: false },
  { cellX: -1, cellY: -11, stage: "medium", flip: false },
  { cellX: 2, cellY: -14, stage: "small", flip: true },
  { cellX: 5, cellY: -17, stage: "small", flip: true },
  { cellX: 14, cellY: -26, stage: "medium", flip: false },
  { cellX: -18, cellY: 7, stage: "large", flip: false },
  { cellX: -4, cellY: -7, stage: "large", flip: false },
  { cellX: 10, cellY: -21, stage: "large", flip: true },
  { cellX: 12, cellY: -23, stage: "large", flip: false },
  { cellX: -1, cellY: -9, stage: "large", flip: false },
  { cellX: -18, cellY: 9, stage: "large", flip: false },
  { cellX: -13, cellY: 4, stage: "medium", flip: false },
  { cellX: 10, cellY: -19, stage: "medium", flip: false },
  { cellX: 14, cellY: -23, stage: "large", flip: false },
  { cellX: -14, cellY: 6, stage: "large", flip: true },
  { cellX: -3, cellY: -5, stage: "medium", flip: true },
  { cellX: 5, cellY: -13, stage: "medium", flip: false },
  { cellX: -15, cellY: 8, stage: "large", flip: true },
  { cellX: 10, cellY: -17, stage: "medium", flip: true },
  { cellX: 14, cellY: -21, stage: "large", flip: false },
  { cellX: -10, cellY: 4, stage: "large", flip: true },
  { cellX: 3, cellY: -9, stage: "large", flip: true },
  { cellX: 9, cellY: -15, stage: "medium", flip: true },
  { cellX: -17, cellY: 12, stage: "medium", flip: false },
  { cellX: -15, cellY: 10, stage: "medium", flip: false },
  { cellX: -12, cellY: 7, stage: "medium", flip: true },
  { cellX: -4, cellY: 0, stage: "medium", flip: true },
  { cellX: -2, cellY: -2, stage: "medium", flip: true },
  { cellX: 13, cellY: -17, stage: "medium", flip: false },
  { cellX: 15, cellY: -19, stage: "medium", flip: true },
  { cellX: -15, cellY: 12, stage: "medium", flip: true },
  { cellX: 4, cellY: -7, stage: "large", flip: true },
  { cellX: -12, cellY: 10, stage: "medium", flip: true },
  { cellX: -5, cellY: 3, stage: "medium", flip: false },
  { cellX: -2, cellY: 0, stage: "large", flip: false },
  { cellX: -10, cellY: 9, stage: "medium", flip: true },
  { cellX: -8, cellY: 7, stage: "large", flip: true },
  { cellX: -3, cellY: 2, stage: "medium", flip: true },
  { cellX: 0, cellY: 0, stage: "large", flip: false },
  { cellX: 4, cellY: -4, stage: "medium", flip: false },
  { cellX: 15, cellY: -15, stage: "medium", flip: true },
  { cellX: 18, cellY: -18, stage: "medium", flip: true },
  { cellX: 20, cellY: -20, stage: "large", flip: false },
  { cellX: 2, cellY: -1, stage: "large", flip: true },
  { cellX: 6, cellY: -5, stage: "large", flip: true },
  { cellX: 8, cellY: -7, stage: "medium", flip: true },
  { cellX: -10, cellY: 12, stage: "medium", flip: true },
  { cellX: -4, cellY: 6, stage: "large", flip: false },
  { cellX: -2, cellY: 4, stage: "large", flip: true },
  { cellX: 18, cellY: -16, stage: "large", flip: true },
  { cellX: 20, cellY: -18, stage: "medium", flip: true },
  { cellX: 4, cellY: -1, stage: "medium", flip: false },
  { cellX: 17, cellY: -14, stage: "large", flip: false },
  { cellX: -6, cellY: 10, stage: "medium", flip: true },
  { cellX: -4, cellY: 8, stage: "medium", flip: true },
  { cellX: 10, cellY: -6, stage: "large", flip: false },
  { cellX: 22, cellY: -18, stage: "medium", flip: false },
  { cellX: -10, cellY: 15, stage: "large", flip: true },
  { cellX: 1, cellY: 4, stage: "medium", flip: false },
  { cellX: 4, cellY: 1, stage: "large", flip: false },
  { cellX: 12, cellY: -7, stage: "large", flip: false },
  { cellX: 17, cellY: -12, stage: "medium", flip: false },
  { cellX: 19, cellY: -14, stage: "large", flip: false },
  { cellX: -7, cellY: 13, stage: "large", flip: false },
  { cellX: 7, cellY: -1, stage: "medium", flip: false },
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

export function fieldGroveSortZ(cellX: number, cellY: number): number {
  return FIELD_GROVE_SORT_Z_BASE + cellX + cellY;
}

export function sortGroveForPaint(seats: FieldGroveSeat[]): FieldGroveSeat[] {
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

export function isGroveOuterCell(cellX: number, cellY: number): boolean {
  if (!isWorldCell(cellX, cellY) || isCellActive(cellX, cellY)) return false;
  const dx = Math.abs(cellX - ACTIVE_ZONE_CENTER.cellX);
  const dy = Math.abs(cellY - ACTIVE_ZONE_CENTER.cellY);
  if (Math.max(dx, dy) > FIELD_GROVE_OUTER_RADIUS) return false;
  const c = cellCenter(cellX, cellY);
  return (
    c.x >= WORLD_SAFE_MARGIN &&
    c.x <= WORLD_WIDTH - WORLD_SAFE_MARGIN &&
    c.bottom >= WORLD_SAFE_MARGIN &&
    c.bottom <= WORLD_HEIGHT - WORLD_SAFE_MARGIN
  );
}

export function isGroveCornerCell(cellX: number, cellY: number): boolean {
  if (!isGroveOuterCell(cellX, cellY)) return false;
  const dx = Math.abs(cellX - ACTIVE_ZONE_CENTER.cellX);
  const dy = Math.abs(cellY - ACTIVE_ZONE_CENTER.cellY);
  return dx >= FIELD_GROVE_CORNER_MIN && dy >= FIELD_GROVE_CORNER_MIN;
}

/** Grass beyond the island ring, still on the world. */
export function isGroveFarCell(cellX: number, cellY: number): boolean {
  if (!isWorldCell(cellX, cellY) || isCellActive(cellX, cellY)) return false;
  const dx = Math.abs(cellX - ACTIVE_ZONE_CENTER.cellX);
  const dy = Math.abs(cellY - ACTIVE_ZONE_CENTER.cellY);
  if (Math.max(dx, dy) <= FIELD_GROVE_OUTER_RADIUS) return false;
  const c = cellCenter(cellX, cellY);
  return (
    c.x >= WORLD_SAFE_MARGIN &&
    c.x <= WORLD_WIDTH - WORLD_SAFE_MARGIN &&
    c.bottom >= WORLD_SAFE_MARGIN &&
    c.bottom <= WORLD_HEIGHT - WORLD_SAFE_MARGIN
  );
}

/** Far grass in the upper-left of the 1920×1080 world. */
export function isGroveTopLeftFarCell(cellX: number, cellY: number): boolean {
  if (!isGroveFarCell(cellX, cellY)) return false;
  const c = cellCenter(cellX, cellY);
  return c.x < WORLD_WIDTH / 2 && c.bottom > WORLD_HEIGHT / 2;
}

/** Far grass in the lower-right of the 1920×1080 world. */
export function isGroveBottomRightFarCell(
  cellX: number,
  cellY: number,
): boolean {
  if (!isGroveFarCell(cellX, cellY)) return false;
  const c = cellCenter(cellX, cellY);
  return c.x > WORLD_WIDTH / 2 && c.bottom < WORLD_HEIGHT / 2;
}

/** Far grass by the mountain in the upper-right. */
export function isGroveTopRightFarCell(cellX: number, cellY: number): boolean {
  if (!isGroveFarCell(cellX, cellY)) return false;
  const c = cellCenter(cellX, cellY);
  return c.x > WORLD_WIDTH / 2 && c.bottom > WORLD_HEIGHT / 2;
}

/** Far grass by the pier in the lower-left. */
export function isGroveBottomLeftFarCell(cellX: number, cellY: number): boolean {
  if (!isGroveFarCell(cellX, cellY)) return false;
  const c = cellCenter(cellX, cellY);
  return c.x < WORLD_WIDTH / 2 && c.bottom < WORLD_HEIGHT / 2;
}

function pickSeats(
  candidates: { cellX: number; cellY: number }[],
  count: number,
  minDistance: number,
  taken: { cellX: number; cellY: number }[],
  rand: () => number,
  stage: FieldGroveStage,
  path: { cellX: number; cellY: number }[],
  pads: { cellX: number; cellY: number }[],
): FieldGroveSeat[] {
  const picked: FieldGroveSeat[] = [];
  for (const seat of shuffle(candidates, rand)) {
    if (picked.length >= count) break;
    if (taken.some((other) => chebyshev(seat, other) < minDistance)) continue;
    if (picked.some((other) => chebyshev(seat, other) < minDistance)) continue;
    const flip = chooseGroveFlip(stage, seat, path, pads, rand);
    if (flip == null) continue;
    picked.push({ ...seat, stage, flip });
  }
  return picked;
}

function chooseGroveFlip(
  stage: FieldGroveStage,
  seat: { cellX: number; cellY: number },
  path: { cellX: number; cellY: number }[],
  pads: { cellX: number; cellY: number }[],
  rand: () => number,
): boolean | null {
    const order = rand() < 0.5 ? [false, true] : [true, false];
  for (const flip of order) {
    if (!EDGE_OVERFLOW && !groveSeatFitsWorld(stage, seat.cellX, seat.cellY, flip)) {
      continue;
    }
    const box = groveSpriteWorldBox(stage, seat.cellX, seat.cellY, flip);
    if (natureBoxHitsCells(box, path) || natureBoxHitsCells(box, pads)) continue;
    return flip;
  }
  return null;
}

function countStage(seats: FieldGroveSeat[], stage: FieldGroveStage): number {
  return seats.filter((seat) => seat.stage === stage).length;
}

function groveFits(
  seat: { cellX: number; cellY: number },
  stage: FieldGroveStage,
  taken: FieldGroveSeat[],
): boolean {
  return taken.every((other) => {
    let gap = natureStageSpacing(stage, other.stage);
    if (
      stage === "small" &&
      other.stage === "small" &&
      natureZone(seat.cellX, seat.cellY) === "inner_clearing" &&
      natureZone(other.cellX, other.cellY) === "inner_clearing"
    ) {
      gap = Math.max(gap, FOREST_CLEARING_SMALL_GAP);
    }
    return chebyshev(seat, other) >= gap;
  });
}

function pickRecipe(
  cellX: number,
  cellY: number,
  rand: () => number,
): FieldGroveStage[] {
  const zone = natureZone(cellX, cellY);
  const roll = rand();
  if (zone === "active" || zone === "inner_clearing") {
    if (roll < 0.55) return ["small"];
    if (roll < 0.88) return ["small", "small"];
    return ["small", "small", "small"];
  }
  if (zone === "outer_forest") {
    if (roll < 0.5) return ["large"];
    if (roll < 0.82) return ["large", "medium"];
    return ["medium", "medium"];
  }
  if (roll < 0.28) return ["medium"];
  if (roll < 0.55) return ["medium", "small"];
  if (roll < 0.78) return ["small", "small"];
  if (roll < 0.9) return ["medium", "small", "small"];
  return ["small"];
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
  const ry = Math.max(1, radius + (rand() < 0.5 ? -1 : 1));
  while (out.length < count && guard < count * 24) {
    guard += 1;
    const ox = Math.floor(rand() * (rx * 2 + 1)) - rx;
    const oy = Math.floor(rand() * (ry * 2 + 1)) - ry;
    if (ox === 0 && oy === 0) continue;
    if (Math.abs(ox) > rx || Math.abs(oy) > ry) continue;
    if (out.some((prev) => prev.cellX === ox && prev.cellY === oy)) continue;
    if (
      natureValueNoise(origin.cellX + ox, origin.cellY + oy, seed, 2.8) < 0.16
    ) {
      continue;
    }
    out.push({ cellX: ox, cellY: oy });
  }
  return out;
}

function topBeltXGap(
  seat: { cellX: number; cellY: number },
  others: readonly FieldGroveSeat[],
): number {
  const plant = cellCenter(seat.cellX, seat.cellY);
  let best = Infinity;
  for (const other of others) {
    const otherPlant = cellCenter(other.cellX, other.cellY);
    if (Math.abs(otherPlant.bottom - plant.bottom) > 160) continue;
    best = Math.min(best, Math.abs(otherPlant.x - plant.x));
  }
  return best;
}

function fillTopForestBelt(
  seats: FieldGroveSeat[],
  eligible: { cellX: number; cellY: number }[],
  byKey: Map<string, { cellX: number; cellY: number }>,
  path: { cellX: number; cellY: number }[],
  pads: { cellX: number; cellY: number }[],
  seed: number,
): void {
  const topRand = createSeededRng(seed + 7701);
  const start = {
    small: countStage(seats, "small"),
    medium: countStage(seats, "medium"),
    large: countStage(seats, "large"),
  };
  const extraCaps = {
    small: start.small + FOREST_TOP_EXTRA_SMALL,
    medium: start.medium + FOREST_TOP_EXTRA_MEDIUM,
    large: start.large + FOREST_TOP_EXTRA_LARGE,
  };
  const canExtra = (stage: FieldGroveStage) =>
    countStage(seats, stage) < extraCaps[stage];

  const allowedTop = (
    stage: FieldGroveStage,
    seat: { cellX: number; cellY: number },
  ): boolean => {
    if (!natureIsTopForestBelt(seat.cellX, seat.cellY)) return false;
    const gameplayDist = natureGameplayDistance(seat.cellX, seat.cellY);
    const zone = natureZone(seat.cellX, seat.cellY);
    if (!natureZoneAllowsStage(zone, stage) && stage !== "small") return false;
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
    if (
      FIELD_ROCK_SEATS.some(
        (rock) =>
          chebyshev(seat, rock) <
          Math.max(FIELD_GROVE_ROCK_MIN_DISTANCE, NATURE_ROCK_GROVE_GAP[stage]),
      )
    ) {
      return false;
    }
    const score = natureTopForestScore(seat.cellX, seat.cellY, seed);
    const gap = topBeltXGap(seat, seats);
    const wideHole = gap > FOREST_TOP_WIDE_GAP_PX;
    if (stage === "large" && score < (wideHole ? 0.06 : 0.1)) return false;
    if (stage === "medium" && score < (wideHole ? 0.03 : 0.05)) return false;
    if (stage === "small" && score < 0.02 && !wideHole) return false;
    return true;
  };

  const tryAddTop = (
    seat: { cellX: number; cellY: number },
    stage: FieldGroveStage,
  ): boolean => {
    if (!canExtra(stage) || !allowedTop(stage, seat)) return false;
    if (!groveFits(seat, stage, seats)) return false;
    const flip = chooseGroveFlip(stage, seat, path, pads, topRand);
    if (flip == null) return false;
    seats.push({ ...seat, stage, flip });
    return true;
  };

  const topCells = eligible.filter((cell) =>
    natureIsTopForestBelt(cell.cellX, cell.cellY),
  );
  const extraSeeds = Math.max(
    2,
    Math.round(FOREST_LARGE_CLUSTER_COUNT * FOREST_TOP_CLUSTER_BOOST),
  );
  const holeRanked = topCells.slice().sort((a, b) => {
    const gapD = topBeltXGap(b, seats) - topBeltXGap(a, seats);
    if (gapD !== 0) return gapD;
    const scoreD =
      natureTopForestScore(b.cellX, b.cellY, seed) -
      natureTopForestScore(a.cellX, a.cellY, seed);
    if (scoreD !== 0) return scoreD;
    return a.cellX - b.cellX || a.cellY - b.cellY;
  });
  const largeSeeds: { cellX: number; cellY: number }[] = [];
  for (const cell of holeRanked) {
    if (largeSeeds.length >= extraSeeds) break;
    if (!canExtra("large")) break;
    const score = natureTopForestScore(cell.cellX, cell.cellY, seed);
    const corner = natureCornerFactor(cell.cellX, cell.cellY);
    const gap = topBeltXGap(cell, seats);
    const glade =
      natureValueNoise(cell.cellX, cell.cellY, seed + 44, 11) <
      0.18 * (1 - FOREST_TOP_GAP_REDUCTION);
    if (glade && gap < FOREST_TOP_WIDE_GAP_PX && corner < 0.35) continue;
    if (gap < FOREST_TOP_WIDE_GAP_PX * 0.75 && corner < 0.22) continue;
    if (score < 0.05 && gap < FOREST_TOP_WIDE_GAP_PX) continue;
    if (
      largeSeeds.some(
        (center) => chebyshev(center, cell) < FOREST_LARGE_CLUSTER_GAP,
      )
    ) {
      continue;
    }
    largeSeeds.push(cell);
  }

  for (const center of largeSeeds) {
    if (!canExtra("large")) break;
    const size =
      FOREST_LARGE_CLUSTER_MIN +
      Math.floor(
        topRand() * (FOREST_LARGE_CLUSTER_MAX - FOREST_LARGE_CLUSTER_MIN + 1),
      );
    const offsets = clusterOffsets(size, 3, topRand, center, seed);
    for (const offset of offsets) {
      if (!canExtra("large")) break;
      const candidate = byKey.get(
        cellKey(center.cellX + offset.cellX, center.cellY + offset.cellY),
      );
      if (candidate) tryAddTop(candidate, "large");
    }
  }

  for (const cell of holeRanked) {
    if (!canExtra("large")) break;
    if (topBeltXGap(cell, seats) < FOREST_TOP_WIDE_GAP_PX * 0.8) continue;
    tryAddTop(cell, "large");
  }

  for (const cell of shuffle(topCells, topRand)) {
    if (!canExtra("medium")) break;
    const score = natureTopForestScore(cell.cellX, cell.cellY, seed);
    const gap = topBeltXGap(cell, seats);
    if (gap < FOREST_TOP_WIDE_GAP_PX && topRand() > score * 0.9) continue;
    if (gap >= FOREST_TOP_WIDE_GAP_PX && topRand() > 0.72 + score * 0.2) continue;
    tryAddTop(cell, "medium");
  }

  for (const cell of shuffle(topCells, topRand)) {
    if (!canExtra("small")) break;
    const gap = topBeltXGap(cell, seats);
    if (gap < FOREST_TOP_WIDE_GAP_PX * 0.7 && topRand() > 0.45) continue;
    tryAddTop(cell, "small");
  }
}

export function generateFieldGroveSeats(overrides: {
  enabled?: boolean;
  seed?: number;
  smallCount?: number;
  mediumCount?: number;
  largeCount?: number;
} = {}): FieldGroveSeat[] {
  const enabled = overrides.enabled ?? FIELD_GROVE_ENABLED;
  const seed = overrides.seed ?? FIELD_GROVE_SEED;
  const smallCount = overrides.smallCount ?? FIELD_GROVE_SMALL_COUNT;
  const mediumCount = overrides.mediumCount ?? FIELD_GROVE_MEDIUM_COUNT;
  const largeCount = overrides.largeCount ?? FIELD_GROVE_LARGE_COUNT;
  if (!enabled || smallCount + mediumCount + largeCount <= 0) return [];
  if (Object.keys(overrides).length === 0) {
    return sortGroveForPaint([
      ...FIELD_GROVE_SEATS,
      ...FIELD_ACTIVE_GROVE_SEATS,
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
  const eligible: { cellX: number; cellY: number }[] = [];
  const byKey = new Map<string, { cellX: number; cellY: number }>();

  forEachWorldCell((cellX, cellY) => {
    const seat = { cellX, cellY };
    if (occupied.has(cellKey(cellX, cellY))) return;
    if (isLanternHiddenByFarmObjects(seat)) return;
    if (nearest(seat, lanterns) < FIELD_GROVE_LANTERN_MIN_DISTANCE) return;
    if (nearest(seat, logs) < FIELD_GROVE_LOG_MIN_DISTANCE) return;
    if (nearest(seat, stumps) < FIELD_GROVE_STUMP_MIN_DISTANCE) return;
    if (
      cellOverlapsLandmarkSprite(cellX, cellY, {
        canopyPx: LANDMARK_TREE_CANOPY_PX,
      })
    ) {
      return;
    }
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

  const canTake = (stage: FieldGroveStage, seats: FieldGroveSeat[]) =>
    countStage(seats, stage) < caps[stage];

  const allowedFor = (stage: FieldGroveStage, seat: { cellX: number; cellY: number }) => {
    const gameplayDist = natureGameplayDistance(seat.cellX, seat.cellY);
    const zone = natureZone(seat.cellX, seat.cellY);
    if (!natureZoneAllowsStage(zone, stage)) return false;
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
    const weight = natureZoneStageWeight(zone, stage);
    if (weight < 0.15 && natureValueNoise(seat.cellX, seat.cellY, seed, 4.2) > weight) {
      return false;
    }
    const density = natureDensity(seat.cellX, seat.cellY, seed);
    if (stage === "large" && density < 0.12) return false;
    if (stage === "medium" && density < 0.05) return false;
    if (stage === "small" && density < 0.006) return false;
    return true;
  };

  const tryAdd = (
    seat: { cellX: number; cellY: number },
    stage: FieldGroveStage,
    seats: FieldGroveSeat[],
  ): boolean => {
    if (!canTake(stage, seats) || !allowedFor(stage, seat)) return false;
    if (!groveFits(seat, stage, seats)) return false;
    const flip = chooseGroveFlip(stage, seat, path, pads, rand);
    if (flip == null) return false;
    seats.push({ ...seat, stage, flip });
    return true;
  };

  const seats: FieldGroveSeat[] = [];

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
        if (groveFits(seat, stage, seats)) seats.push(seat);
      });
    }
    return sortGroveForPaint(seats);
  }

  const largeSeeds: { cellX: number; cellY: number }[] = [];
  for (const cell of shuffle(eligible, rand)) {
    if (largeSeeds.length >= FOREST_LARGE_CLUSTER_COUNT) break;
    const zone = natureZone(cell.cellX, cell.cellY);
    const corner = natureCornerFactor(cell.cellX, cell.cellY);
    if (zone !== "outer_forest" && corner < 0.4) continue;
    const density = natureDensity(cell.cellX, cell.cellY, seed);
    if (density < 0.14) continue;
    if (rand() > Math.min(1, density * 1.1 + 0.25 * corner)) continue;
    if (
      largeSeeds.some(
        (center) => chebyshev(center, cell) < FOREST_LARGE_CLUSTER_GAP,
      )
    ) {
      continue;
    }
    largeSeeds.push(cell);
  }

  for (const center of largeSeeds) {
    if (countStage(seats, "large") >= caps.large) break;
    const size =
      FOREST_LARGE_CLUSTER_MIN +
      Math.floor(
        rand() * (FOREST_LARGE_CLUSTER_MAX - FOREST_LARGE_CLUSTER_MIN + 1),
      );
    const offsets = clusterOffsets(size, 3, rand, center, seed);
    for (const offset of offsets) {
      if (countStage(seats, "large") >= caps.large) break;
      const candidate = byKey.get(
        cellKey(center.cellX + offset.cellX, center.cellY + offset.cellY),
      );
      if (candidate) tryAdd(candidate, "large", seats);
    }
  }

  const mediumBelt = eligible.filter((cell) => {
    const zone = natureZone(cell.cellX, cell.cellY);
    return zone === "outer_forest" || zone === "forest_transition";
  });
  for (const cell of shuffle(mediumBelt, rand)) {
    if (countStage(seats, "medium") >= caps.medium) break;
    const density = natureDensity(cell.cellX, cell.cellY, seed);
    if (density < 0.08) continue;
    if (rand() > density * 0.95) continue;
    tryAdd(cell, "medium", seats);
  }

  const centers: { cellX: number; cellY: number }[] = [];
  for (const cell of shuffle(eligible, rand)) {
    if (centers.length >= FIELD_GROVE_CLUSTER_COUNT) break;
    const zone = natureZone(cell.cellX, cell.cellY);
    if (zone === "active") continue;
    if (zone === "inner_clearing" && rand() > 0.7) continue;
    const density = natureDensity(cell.cellX, cell.cellY, seed);
    if (zone === "inner_clearing" && density < 0.03) continue;
    if (zone !== "inner_clearing" && density < 0.1) continue;
    if (rand() > density * 1.05) continue;
    if (centers.some((center) => chebyshev(center, cell) < FIELD_GROVE_CLUSTER_GAP)) {
      continue;
    }
    centers.push(cell);
  }

  for (const center of centers) {
    if (
      countStage(seats, "small") +
        countStage(seats, "medium") +
        countStage(seats, "large") >=
      smallCount + mediumCount + largeCount
    ) {
      break;
    }
    const recipe = pickRecipe(center.cellX, center.cellY, rand).filter((stage) =>
      canTake(stage, seats),
    );
    if (recipe.length === 0) continue;
    const radius = 2 + Math.floor(rand() * 3);
    const offsets = clusterOffsets(recipe.length, radius, rand, center, seed);
    for (let i = 0; i < recipe.length; i += 1) {
      const stage = recipe[i]!;
      const offset = offsets[i] ?? { cellX: 0, cellY: 0 };
      const key = cellKey(center.cellX + offset.cellX, center.cellY + offset.cellY);
      const candidate = byKey.get(key);
      if (candidate) tryAdd(candidate, stage, seats);
    }
  }

  for (const stage of ["medium", "small"] as const) {
    if (countStage(seats, stage) >= caps[stage]) continue;
    for (const cell of shuffle(eligible, rand)) {
      if (countStage(seats, stage) >= caps[stage]) break;
      const zone = natureZone(cell.cellX, cell.cellY);
      const density = natureDensity(cell.cellX, cell.cellY, seed);
      if (stage === "small") {
        if (zone === "outer_forest") continue;
        if (zone === "active" && rand() > 0.25) continue;
        if (density < 0.008) continue;
        if (rand() > 0.62 + density) continue;
      } else if (density < 0.08 || rand() > density) {
        continue;
      }
      tryAdd(cell, stage, seats);
    }
  }

  for (const stage of ["medium", "small"] as const) {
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
      const density = natureDensity(cell.cellX, cell.cellY, seed);
      if (stage === "small" && natureZone(cell.cellX, cell.cellY) === "outer_forest") {
        continue;
      }
      if (stage !== "small" && density < 0.04) continue;
      tryAdd(cell, stage, seats);
    }
  }

  fillTopForestBelt(seats, eligible, byKey, path, pads, seed);

  return sortGroveForPaint(seats);
}
