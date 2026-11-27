/**
 * Decorative pines on the Kapitsa iso grid.
 * The live map uses explicit lists: small pines, a circular medium ring,
 * and a circular large ring on the outer forest.
 * Does not change farm seats, stubs, paths, lanterns, logs, stumps, or rocks.
 */

import {
  ACTIVE_ZONE_NATURE_CONFIG,
  FIELD_ACTIVE_GROVE_SEATS,
  FIELD_ACTIVE_LOG_SEATS,
  FIELD_ACTIVE_ROCK_SEATS,
  FIELD_ACTIVE_STUMP_SEATS,
} from "@/lib/fieldActiveZoneNature";
import { FIELD_LANTERN_SEATS, isLanternHiddenByFarmObjects } from "@/lib/fieldLanterns";
import { FIELD_LOG_SEATS } from "@/lib/fieldLogs";
import { FIELD_STUMP_SEATS } from "@/lib/fieldStumps";
import { FIELD_ROCK_SEATS } from "@/lib/fieldRocks";
import {
  cellOverlapsLandmarkSprite,
  natureBoxOverlapsLandmarkSprite,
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
  FOREST_TOP_OVERFLOW_LARGE,
  FOREST_TOP_OVERFLOW_MEDIUM,
  FOREST_TOP_OVERFLOW_SMALL,
  FOREST_TOP_GAP_REDUCTION,
  FOREST_TOP_WIDE_GAP_PX,
  FOREST_WALL_EXTRA_LARGE,
  FOREST_WALL_EXTRA_MEDIUM,
  FOREST_WALL_HOLE_CELLS,
  NATURE_PATH_CLEARANCE,
  NATURE_ROCK_GROVE_GAP,
  NATURE_STAGE_SPACING,
  natureBoxHitsCells,
  natureCornerFactor,
  natureDensity,
  natureGameplayDistance,
  natureIsForcedOuterForest,
  natureIsTopForestBelt,
  natureMinGameplayDistance,
  natureNearestEdge,
  naturePadClearanceFor,
  natureStageSpacing,
  natureTopFactor,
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
export const FIELD_GROVE_SMALL_COUNT = 72;
export const FIELD_GROVE_MEDIUM_COUNT = 160;
export const FIELD_GROVE_LARGE_COUNT = 190;
export const FIELD_GROVE_CLUSTER_COUNT = 42;
export const FIELD_GROVE_CLUSTER_GAP = 4;
export const FIELD_GROVE_SEED = 20260928;
/** Overlapping large pile west of the island — drop these seats after generate. */
const FIELD_GROVE_HAND_THIN = new Set(["-34,-9", "-32,-8"]);
export const FIELD_GROVE_MIN_DISTANCE = 1;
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
/** Crowns that cross world y=0 paint in front of the inner hedge. */
export const FIELD_GROVE_TOP_CLIP_Z_BOOST = 80;
/** Keep this many top-clipped crowns; sink the rest inward. */
export const FIELD_GROVE_TOP_OVERFLOW_KEEP = 32;

export type FieldGroveStage = "small" | "medium" | "large";

export type FieldGroveSeat = {
  cellX: number;
  cellY: number;
  stage: FieldGroveStage;
  flip: boolean;
};

/**
 * Authored small pines: a wide ring, trees inside the active zone,
 * then wide clumps farther out. Edit these cells directly.
 */
const FIELD_GROVE_SMALL_SEATS: readonly FieldGroveSeat[] = [
  { cellX: -1, cellY: -20, stage: "small", flip: false },
  { cellX: 0, cellY: -13, stage: "small", flip: false },
  { cellX: -5, cellY: -7, stage: "small", flip: false },
  { cellX: -10, cellY: -2, stage: "small", flip: false },
  { cellX: -18, cellY: 0, stage: "small", flip: false },
  { cellX: -25, cellY: -2, stage: "small", flip: false },
  { cellX: -32, cellY: -4, stage: "small", flip: false },
  { cellX: -35, cellY: -11, stage: "small", flip: false },
  { cellX: -38, cellY: -18, stage: "small", flip: false },
  { cellX: -37, cellY: -25, stage: "small", flip: false },
  { cellX: -33, cellY: -31, stage: "small", flip: false },
  { cellX: -26, cellY: -37, stage: "small", flip: false },
  { cellX: -20, cellY: -37, stage: "small", flip: false },
  { cellX: -12, cellY: -39, stage: "small", flip: false },
  { cellX: -6, cellY: -34, stage: "small", flip: false },
  { cellX: -3, cellY: -28, stage: "small", flip: false },
  { cellX: 8, cellY: -16, stage: "small", flip: false },
  { cellX: 6, cellY: -4, stage: "small", flip: false },
  { cellX: -2, cellY: 3, stage: "small", flip: false },
  { cellX: -13, cellY: 7, stage: "small", flip: false },
  { cellX: -23, cellY: 9, stage: "small", flip: false },
  { cellX: -33, cellY: 4, stage: "small", flip: false },
  { cellX: -41, cellY: -2, stage: "small", flip: false },
  { cellX: -46, cellY: -13, stage: "small", flip: false },
  { cellX: -45, cellY: -24, stage: "small", flip: false },
  { cellX: -44, cellY: -34, stage: "small", flip: false },
  { cellX: -35, cellY: -41, stage: "small", flip: false },
  { cellX: -27, cellY: -48, stage: "small", flip: false },
  { cellX: -15, cellY: -47, stage: "small", flip: false },
  { cellX: -5, cellY: -42, stage: "small", flip: false },
  { cellX: 5, cellY: -34, stage: "small", flip: false },
  { cellX: 7, cellY: -26, stage: "small", flip: false },
  { cellX: -28, cellY: -20, stage: "small", flip: false },
  { cellX: -25, cellY: -30, stage: "small", flip: false },
  { cellX: -21, cellY: -25, stage: "small", flip: false },
  { cellX: -16, cellY: -29, stage: "small", flip: false },
  { cellX: -10, cellY: -28, stage: "small", flip: false },
  { cellX: -10, cellY: -20, stage: "small", flip: false },
  { cellX: -8, cellY: -14, stage: "small", flip: false },
  { cellX: -13, cellY: -13, stage: "small", flip: false },
  { cellX: -18, cellY: -10, stage: "small", flip: false },
  { cellX: -27, cellY: -10, stage: "small", flip: false },
  { cellX: 17, cellY: -14, stage: "small", flip: false },
  { cellX: 17, cellY: -22, stage: "small", flip: false },
  { cellX: 12, cellY: -15, stage: "small", flip: false },
  { cellX: 13, cellY: -9, stage: "small", flip: false },
  { cellX: 13, cellY: -20, stage: "small", flip: false },
  { cellX: -7, cellY: 12, stage: "small", flip: false },
  { cellX: -14, cellY: 16, stage: "small", flip: false },
  { cellX: -2, cellY: 7, stage: "small", flip: false },
  { cellX: -9, cellY: 8, stage: "small", flip: false },
  { cellX: -13, cellY: 11, stage: "small", flip: false },
  { cellX: -52, cellY: -13, stage: "small", flip: false },
  { cellX: -55, cellY: -20, stage: "small", flip: false },
  { cellX: -47, cellY: -8, stage: "small", flip: false },
  { cellX: -47, cellY: -17, stage: "small", flip: false },
  { cellX: -51, cellY: -19, stage: "small", flip: false },
  { cellX: -28, cellY: -53, stage: "small", flip: false },
  { cellX: -21, cellY: -55, stage: "small", flip: false },
  { cellX: -34, cellY: -47, stage: "small", flip: false },
  { cellX: -23, cellY: -49, stage: "small", flip: false },
];

/**
 * Medium pines in a circular band, shifted outward toward the field edge.
 * Edit these cells directly; a seed does not refill them.
 */
export const FIELD_GROVE_MEDIUM_SEATS: readonly FieldGroveSeat[] = [
  { cellX: 14, cellY: -11, stage: "medium", flip: false },
  { cellX: -9, cellY: 13, stage: "medium", flip: false },
  { cellX: -13, cellY: 14, stage: "medium", flip: false },
  { cellX: 13, cellY: -13, stage: "medium", flip: false },
  { cellX: -15, cellY: -52, stage: "medium", flip: false },
  { cellX: -51, cellY: -15, stage: "medium", flip: false },
  { cellX: -22, cellY: 13, stage: "medium", flip: false },
  { cellX: -20, cellY: 14, stage: "medium", flip: false },
  { cellX: 13, cellY: -24, stage: "medium", flip: false },
  { cellX: -17, cellY: 14, stage: "medium", flip: false },
  { cellX: -51, cellY: -24, stage: "medium", flip: false },
  { cellX: 10, cellY: -7, stage: "medium", flip: false },
  { cellX: 14, cellY: -16, stage: "medium", flip: false },
  { cellX: -4, cellY: 9, stage: "medium", flip: false },
  { cellX: -20, cellY: -51, stage: "medium", flip: false },
  { cellX: -28, cellY: -50, stage: "medium", flip: false },
  { cellX: 11, cellY: -9, stage: "medium", flip: false },
  { cellX: -50, cellY: -17, stage: "medium", flip: false },
  { cellX: -26, cellY: -50, stage: "medium", flip: false },
  { cellX: -20, cellY: 12, stage: "medium", flip: false },
  { cellX: -13, cellY: -49, stage: "medium", flip: false },
  { cellX: 13, cellY: -22, stage: "medium", flip: false },
  { cellX: -48, cellY: -30, stage: "medium", flip: false },
  { cellX: -29, cellY: 9, stage: "medium", flip: false },
  { cellX: -15, cellY: -49, stage: "medium", flip: false },
  { cellX: -7, cellY: 8, stage: "medium", flip: false },
  { cellX: 10, cellY: -25, stage: "medium", flip: false },
  { cellX: 5, cellY: -2, stage: "medium", flip: false },
  { cellX: -30, cellY: 7, stage: "medium", flip: false },
  { cellX: -44, cellY: -7, stage: "medium", flip: false },
  { cellX: -37, cellY: -41, stage: "medium", flip: false },
  { cellX: -15, cellY: 10, stage: "medium", flip: false },
  { cellX: -21, cellY: -48, stage: "medium", flip: false },
  { cellX: -48, cellY: -15, stage: "medium", flip: false },
  { cellX: -48, cellY: -23, stage: "medium", flip: false },
  { cellX: 10, cellY: -17, stage: "medium", flip: false },
  { cellX: 8, cellY: -7, stage: "medium", flip: false },
  { cellX: -7, cellY: 6, stage: "medium", flip: false },
  { cellX: -48, cellY: -13, stage: "medium", flip: false },
  { cellX: -44, cellY: -30, stage: "medium", flip: false },
  { cellX: -8, cellY: -46, stage: "medium", flip: false },
  { cellX: 8, cellY: -30, stage: "medium", flip: false },
  { cellX: -3, cellY: -41, stage: "medium", flip: false },
  { cellX: 6, cellY: -30, stage: "medium", flip: false },
  { cellX: -33, cellY: -45, stage: "medium", flip: false },
  { cellX: -26, cellY: 8, stage: "medium", flip: false },
  { cellX: -29, cellY: -46, stage: "medium", flip: false },
  { cellX: 8, cellY: -24, stage: "medium", flip: false },
  { cellX: -4, cellY: 4, stage: "medium", flip: false },
  { cellX: -45, cellY: -28, stage: "medium", flip: false },
  { cellX: -25, cellY: 10, stage: "medium", flip: false },
  { cellX: -13, cellY: -47, stage: "medium", flip: false },
  { cellX: -39, cellY: -2, stage: "medium", flip: false },
  { cellX: 8, cellY: -12, stage: "medium", flip: false },
  { cellX: -26, cellY: 6, stage: "medium", flip: false },
  { cellX: -11, cellY: -44, stage: "medium", flip: false },
  { cellX: -31, cellY: -44, stage: "medium", flip: false },
  { cellX: -6, cellY: 4, stage: "medium", flip: false },
  { cellX: -41, cellY: -33, stage: "medium", flip: false },
  { cellX: 4, cellY: -32, stage: "medium", flip: false },
  { cellX: -11, cellY: 7, stage: "medium", flip: false },
  { cellX: -46, cellY: -19, stage: "medium", flip: false },
  { cellX: 5, cellY: -6, stage: "medium", flip: false },
  { cellX: -43, cellY: -11, stage: "medium", flip: false },
  { cellX: -26, cellY: -45, stage: "medium", flip: false },
  { cellX: -37, cellY: -1, stage: "medium", flip: false },
  { cellX: -1, cellY: -36, stage: "medium", flip: false },
  { cellX: -33, cellY: 2, stage: "medium", flip: false },
  { cellX: -7, cellY: -42, stage: "medium", flip: false },
  { cellX: -45, cellY: -15, stage: "medium", flip: false },
  { cellX: -4, cellY: -39, stage: "medium", flip: false },
  { cellX: 1, cellY: -2, stage: "medium", flip: false },
  { cellX: 8, cellY: -20, stage: "medium", flip: false },
  { cellX: -18, cellY: -45, stage: "medium", flip: false },
  { cellX: -19, cellY: 7, stage: "medium", flip: false },
  { cellX: -31, cellY: -40, stage: "medium", flip: false },
  { cellX: -38, cellY: -35, stage: "medium", flip: false },
  { cellX: -26, cellY: 4, stage: "medium", flip: false },
  { cellX: 5, cellY: -13, stage: "medium", flip: false },
  { cellX: -13, cellY: -43, stage: "medium", flip: false },
  { cellX: -40, cellY: -35, stage: "medium", flip: false },
  { cellX: -15, cellY: 6, stage: "medium", flip: false },
  { cellX: -2, cellY: 0, stage: "medium", flip: false },
  { cellX: 6, cellY: -23, stage: "medium", flip: false },
  { cellX: -6, cellY: 2, stage: "medium", flip: false },
  { cellX: -22, cellY: -44, stage: "medium", flip: false },
  { cellX: -42, cellY: -8, stage: "medium", flip: false },
  { cellX: -33, cellY: 0, stage: "medium", flip: false },
  { cellX: -44, cellY: -26, stage: "medium", flip: false },
  { cellX: 2, cellY: -31, stage: "medium", flip: false },
];

/**
 * Large pines along the edge of the playing field, two deep,
 * plus an uneven clipped fringe on the top, left, and right edges.
 * Edit these cells directly; a seed does not refill them.
 */
export const FIELD_GROVE_LARGE_SEATS: readonly FieldGroveSeat[] = [
  { cellX: 21, cellY: -16, stage: "large", flip: false },
  { cellX: 16, cellY: -11, stage: "large", flip: false },
  { cellX: 10, cellY: -5, stage: "large", flip: false },
  { cellX: 2, cellY: 3, stage: "large", flip: false },
  { cellX: -1, cellY: 5, stage: "large", flip: false },
  { cellX: -7, cellY: 10, stage: "large", flip: false },
  { cellX: -12, cellY: 17, stage: "large", flip: false },
  { cellX: -22, cellY: 15, stage: "large", flip: false },
  { cellX: -27, cellY: 10, stage: "large", flip: false },
  { cellX: -32, cellY: 6, stage: "large", flip: false },
  { cellX: -37, cellY: 1, stage: "large", flip: false },
  { cellX: -43, cellY: -5, stage: "large", flip: false },
  { cellX: -50, cellY: -12, stage: "large", flip: false },
  { cellX: -53, cellY: -15, stage: "large", flip: false },
  { cellX: -57, cellY: -20, stage: "large", flip: false },
  { cellX: -51, cellY: -26, stage: "large", flip: false },
  { cellX: -45, cellY: -32, stage: "large", flip: false },
  { cellX: -38, cellY: -39, stage: "large", flip: false },
  { cellX: -34, cellY: -43, stage: "large", flip: false },
  { cellX: -29, cellY: -48, stage: "large", flip: false },
  { cellX: -23, cellY: -54, stage: "large", flip: false },
  { cellX: -20, cellY: -53, stage: "large", flip: false },
  { cellX: -13, cellY: -51, stage: "large", flip: false },
  { cellX: -6, cellY: -44, stage: "large", flip: false },
  { cellX: 1, cellY: -36, stage: "large", flip: false },
  { cellX: 6, cellY: -32, stage: "large", flip: false },
  { cellX: 12, cellY: -26, stage: "large", flip: false },
  { cellX: 18, cellY: -20, stage: "large", flip: false },
  { cellX: 19, cellY: -14, stage: "large", flip: false },
  { cellX: 12, cellY: -7, stage: "large", flip: false },
  { cellX: 8, cellY: -3, stage: "large", flip: false },
  { cellX: 2, cellY: 1, stage: "large", flip: false },
  { cellX: -4, cellY: 6, stage: "large", flip: false },
  { cellX: -9, cellY: 11, stage: "large", flip: false },
  { cellX: -10, cellY: 15, stage: "large", flip: false },
  { cellX: -16, cellY: 16, stage: "large", flip: false },
  { cellX: -24, cellY: 14, stage: "large", flip: false },
  { cellX: -28, cellY: 7, stage: "large", flip: false },
  { cellX: -45, cellY: -11, stage: "large", flip: false },
  { cellX: -53, cellY: -17, stage: "large", flip: false },
  { cellX: -55, cellY: -22, stage: "large", flip: false },
  { cellX: -49, cellY: -28, stage: "large", flip: false },
  { cellX: -43, cellY: -32, stage: "large", flip: false },
  { cellX: -38, cellY: -37, stage: "large", flip: false },
  { cellX: -33, cellY: -40, stage: "large", flip: false },
  { cellX: -31, cellY: -46, stage: "large", flip: false },
  { cellX: -25, cellY: -52, stage: "large", flip: false },
  { cellX: -22, cellY: -52, stage: "large", flip: false },
  { cellX: -11, cellY: -49, stage: "large", flip: false },
  { cellX: -10, cellY: -46, stage: "large", flip: false },
  { cellX: 10, cellY: -28, stage: "large", flip: false },
  { cellX: 15, cellY: -23, stage: "large", flip: false },
  { cellX: -53, cellY: -24, stage: "large", flip: false },
  { cellX: -52, cellY: -21, stage: "large", flip: false },
  { cellX: -48, cellY: -25, stage: "large", flip: false },
  { cellX: -39, cellY: -33, stage: "large", flip: false },
  { cellX: -35, cellY: -37, stage: "large", flip: false },
  { cellX: -30, cellY: -42, stage: "large", flip: false },
  { cellX: -43, cellY: -28, stage: "large", flip: false },
  { cellX: -40, cellY: -30, stage: "large", flip: false },
  { cellX: -36, cellY: -34, stage: "large", flip: false },
  { cellX: -27, cellY: -43, stage: "large", flip: false },
  { cellX: 5, cellY: 0, stage: "large", flip: false },
  { cellX: 12, cellY: -11, stage: "large", flip: false },
  { cellX: 15, cellY: -14, stage: "large", flip: false },
  { cellX: 18, cellY: -17, stage: "large", flip: false },
  { cellX: 3, cellY: -3, stage: "large", flip: false },
  { cellX: -4, cellY: 2, stage: "large", flip: false },
  { cellX: 6, cellY: -8, stage: "large", flip: false },
  { cellX: -15, cellY: 12, stage: "large", flip: false },
  { cellX: -58, cellY: -23, stage: "large", flip: false },
  { cellX: -55, cellY: -24, stage: "large", flip: false },
  { cellX: -53, cellY: -26, stage: "large", flip: false },
  { cellX: -50, cellY: -31, stage: "large", flip: false },
  { cellX: -48, cellY: -32, stage: "large", flip: false },
  { cellX: -44, cellY: -36, stage: "large", flip: false },
  { cellX: -42, cellY: -37, stage: "large", flip: false },
  { cellX: -39, cellY: -42, stage: "large", flip: false },
  { cellX: -37, cellY: -43, stage: "large", flip: false },
  { cellX: -32, cellY: -49, stage: "large", flip: false },
  { cellX: -30, cellY: -51, stage: "large", flip: false },
  { cellX: -25, cellY: -54, stage: "large", flip: false },
  { cellX: -26, cellY: 14, stage: "large", flip: false },
  { cellX: -28, cellY: 12, stage: "large", flip: false },
  { cellX: -32, cellY: 8, stage: "large", flip: false },
  { cellX: -35, cellY: 4, stage: "large", flip: false },
  { cellX: -39, cellY: 1, stage: "large", flip: false },
  { cellX: -45, cellY: -5, stage: "large", flip: false },
  { cellX: -50, cellY: -10, stage: "large", flip: false },
  { cellX: -55, cellY: -15, stage: "large", flip: false },
  { cellX: -57, cellY: -18, stage: "large", flip: false },
  { cellX: 14, cellY: -26, stage: "large", flip: false },
  { cellX: 12, cellY: -28, stage: "large", flip: false },
  { cellX: 10, cellY: -30, stage: "large", flip: false },
  { cellX: 0, cellY: -40, stage: "large", flip: false },
  { cellX: -3, cellY: -43, stage: "large", flip: false },
  { cellX: -6, cellY: -46, stage: "large", flip: false },
  { cellX: -11, cellY: -51, stage: "large", flip: false },
];

/** Live grove: small, medium, and large pines. */
export const FIELD_GROVE_SEATS: readonly FieldGroveSeat[] = sortGroveForPaint([
  ...FIELD_GROVE_SMALL_SEATS,
  ...FIELD_GROVE_MEDIUM_SEATS,
  ...FIELD_GROVE_LARGE_SEATS,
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

/** Paint order for a seat. Overflowing crowns sit above the inner top hedge. */
export function fieldGrovePaintZ(seat: FieldGroveSeat): number {
  const z = fieldGroveSortZ(seat.cellX, seat.cellY);
  const box = groveSpriteWorldBox(seat.stage, seat.cellX, seat.cellY, seat.flip);
  return box.top < 0 ? z + FIELD_GROVE_TOP_CLIP_Z_BOOST : z;
}

export function sortGroveForPaint(seats: FieldGroveSeat[]): FieldGroveSeat[] {
  return seats.slice().sort((a, b) => {
    const far = cellCenter(b.cellX, b.cellY).bottom;
    const near = cellCenter(a.cellX, a.cellY).bottom;
    if (far !== near) return far - near;
    return a.cellX - b.cellX || a.cellY - b.cellY;
  });
}

function thinGroveHands(seats: FieldGroveSeat[]): FieldGroveSeat[] {
  return seats.filter(
    (seat) => !FIELD_GROVE_HAND_THIN.has(cellKey(seat.cellX, seat.cellY)),
  );
}

/** Drop surplus top-rim pines so grove mass matches the bottom rim. */
function thinTopGroveToBottomEtalon(seats: FieldGroveSeat[]): FieldGroveSeat[] {
  const edgeOf = (seat: FieldGroveSeat) =>
    natureNearestEdge(seat.cellX, seat.cellY);
  const bottomN = seats.filter((seat) => edgeOf(seat) === "bottom").length;
  const top = seats.filter((seat) => edgeOf(seat) === "top");
  const excess = top.length - bottomN;
  if (excess <= 0) return seats;

  const neighborCount = (seat: FieldGroveSeat): number => {
    let n = 0;
    for (const other of top) {
      if (other === seat) continue;
      if (chebyshev(seat, other) <= 3) n += 1;
    }
    return n;
  };

  const ranked = top
    .map((seat) => {
      const plant = cellCenter(seat.cellX, seat.cellY);
      const box = groveSpriteWorldBox(
        seat.stage,
        seat.cellX,
        seat.cellY,
        seat.flip,
      );
      const overflowing = box.top < 0;
      const inward = WORLD_HEIGHT - plant.bottom;
      const noise = natureValueNoise(seat.cellX, seat.cellY, FIELD_GROVE_SEED + 17, 3.1);
      let score = inward + neighborCount(seat) * 10 + noise * 40;
      if (overflowing) score -= 800;
      if (seat.stage === "large") score += 25;
      else if (seat.stage === "medium") score += 8;
      return { seat, score };
    })
    .sort((a, b) => b.score - a.score);

  const drop = new Set(
    ranked.slice(0, excess).map((row) => cellKey(row.seat.cellX, row.seat.cellY)),
  );
  return seats.filter(
    (seat) => !drop.has(cellKey(seat.cellX, seat.cellY)),
  );
}

function groveCrownClipPx(seat: FieldGroveSeat): number {
  return -groveSpriteWorldBox(seat.stage, seat.cellX, seat.cellY, seat.flip)
    .top;
}

function groveIsTopOverflow(seat: FieldGroveSeat): boolean {
  return groveCrownClipPx(seat) > 0;
}

/** Demote extra top larges to medium until the top matches the bottom etalon. */
function matchTopLargeToBottomEtalon(seats: FieldGroveSeat[]): FieldGroveSeat[] {
  const edgeOf = (seat: FieldGroveSeat) =>
    natureNearestEdge(seat.cellX, seat.cellY);
  const bottomLarge = seats.filter(
    (seat) => edgeOf(seat) === "bottom" && seat.stage === "large",
  ).length;
  const topLarge = seats.filter(
    (seat) => edgeOf(seat) === "top" && seat.stage === "large",
  );
  const excess = topLarge.length - bottomLarge;
  if (excess <= 0) return seats;

  const ranked = topLarge
    .map((seat) => {
      const clip = groveCrownClipPx(seat);
      const overflowing = clip > 0;
      const plant = cellCenter(seat.cellX, seat.cellY);
      const inward = WORLD_HEIGHT - plant.bottom;
      const noise = natureValueNoise(
        seat.cellX,
        seat.cellY,
        FIELD_GROVE_SEED + 19,
        3.1,
      );
      let score = noise * 20;
      if (overflowing) score += 400 + clip;
      else score += inward * 0.12;
      return { seat, score };
    })
    .sort((a, b) => b.score - a.score);

  const demote = new Set(
    ranked
      .slice(0, excess)
      .map((row) => cellKey(row.seat.cellX, row.seat.cellY)),
  );
  return seats.map((seat) =>
    demote.has(cellKey(seat.cellX, seat.cellY))
      ? { ...seat, stage: "medium" as const }
      : seat,
  );
}

function groveSinkKeepOut(): {
  path: readonly { cellX: number; cellY: number }[];
  pads: readonly { cellX: number; cellY: number }[];
  lanterns: readonly { cellX: number; cellY: number }[];
  logs: readonly { cellX: number; cellY: number }[];
  stumps: readonly { cellX: number; cellY: number }[];
  rocks: readonly { cellX: number; cellY: number; stage?: FieldGroveStage }[];
} {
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
    rocks: FIELD_ROCK_SEATS,
  };
}

function groveCellFreeForSink(
  cell: { cellX: number; cellY: number },
  stage: FieldGroveStage,
  flip: boolean,
  others: FieldGroveSeat[],
  keep: ReturnType<typeof groveSinkKeepOut>,
): boolean {
  if (!isWorldCell(cell.cellX, cell.cellY)) return false;
  if (isCellActive(cell.cellX, cell.cellY)) return false;
  if (
    nearest(cell, islandNatureKeepOut()) < ACTIVE_ZONE_NATURE_CONFIG.betweenKinds
  ) {
    return false;
  }
  const zone = natureZone(cell.cellX, cell.cellY);
  if (zone === "active" || zone === "inner_clearing") return false;
  if (cellOverlapsLandmarkSprite(cell.cellX, cell.cellY)) return false;
  if (isLanternHiddenByFarmObjects(cell)) return false;
  if (nearest(cell, keep.lanterns) < FIELD_GROVE_LANTERN_MIN_DISTANCE) {
    return false;
  }
  if (nearest(cell, keep.logs) < FIELD_GROVE_LOG_MIN_DISTANCE) return false;
  if (nearest(cell, keep.stumps) < FIELD_GROVE_STUMP_MIN_DISTANCE) {
    return false;
  }
  if (
    nearest(cell, keep.pads) <
    naturePadClearanceFor(stage, cell.cellX, cell.cellY)
  ) {
    return false;
  }
  if (nearest(cell, keep.path) < NATURE_PATH_CLEARANCE[stage]) return false;
  if (stage === "small" && continuesSmallIsoRow(cell, others)) return false;
  if (!groveFits(cell, stage, others)) return false;
  for (const rock of keep.rocks) {
    const gap = NATURE_ROCK_GROVE_GAP[stage];
    if (chebyshev(cell, rock) < gap) return false;
  }
  const box = groveSpriteWorldBox(stage, cell.cellX, cell.cellY, flip);
  if (natureBoxOverlapsLandmarkSprite(box)) return false;
  if (natureBoxHitsCells(box, keep.pads)) return false;
  if (
    !natureIsForcedOuterForest(cell.cellX, cell.cellY) &&
    natureBoxHitsCells(box, keep.path)
  ) {
    return false;
  }
  return true;
}

function trySinkOverflowSeat(
  seat: FieldGroveSeat,
  others: FieldGroveSeat[],
  keep: ReturnType<typeof groveSinkKeepOut>,
): FieldGroveSeat | null {
  for (let step = 1; step <= 10; step += 1) {
    for (let dx = 0; dx <= step; dx += 1) {
      const cell = {
        cellX: seat.cellX + dx,
        cellY: seat.cellY + (step - dx),
      };
      if (natureNearestEdge(cell.cellX, cell.cellY) !== "top") continue;
      if (!groveCellFreeForSink(cell, seat.stage, seat.flip, others, keep)) {
        continue;
      }
      const box = groveSpriteWorldBox(
        seat.stage,
        cell.cellX,
        cell.cellY,
        seat.flip,
      );
      if (box.top < 0) continue;
      return { ...seat, cellX: cell.cellX, cellY: cell.cellY };
    }
  }
  return null;
}

/** Lower surplus top-clipped pines; keep a ragged clipped rim. */
function sinkSomeTopOverflow(seats: FieldGroveSeat[]): FieldGroveSeat[] {
  const overflowing = seats.filter(
    (seat) =>
      groveIsTopOverflow(seat) &&
      natureNearestEdge(seat.cellX, seat.cellY) === "top",
  );
  const excess = overflowing.length - FIELD_GROVE_TOP_OVERFLOW_KEEP;
  if (excess <= 0) return seats;

  const keep = groveSinkKeepOut();
  const ranked = overflowing
    .map((seat) => {
      const clip = groveCrownClipPx(seat);
      const plant = cellCenter(seat.cellX, seat.cellY);
      const isoRow = seat.cellX + seat.cellY;
      let isoRun = 0;
      let xGap = Infinity;
      for (const other of overflowing) {
        if (other === seat) continue;
        const otherPlant = cellCenter(other.cellX, other.cellY);
        xGap = Math.min(xGap, Math.abs(otherPlant.x - plant.x));
        if (
          other.cellX + other.cellY === isoRow &&
          chebyshev(seat, other) <= 5
        ) {
          isoRun += 1;
        }
      }
      const noise = natureValueNoise(
        seat.cellX,
        seat.cellY,
        FIELD_GROVE_SEED + 23,
        2.8,
      );
      let score =
        clip * 2 + isoRun * 18 - Math.min(80, xGap) * 0.35 + noise * 10;
      if (seat.stage === "large") score += 12;
      if (Math.abs(plant.x / WORLD_WIDTH - 0.5) < 0.22) score += 8;
      return { seat, score };
    })
    .sort((a, b) => b.score - a.score);

  const sinkKeys = new Set(
    ranked
      .slice(0, excess)
      .map((row) => cellKey(row.seat.cellX, row.seat.cellY)),
  );
  const out = seats.map((seat) => ({ ...seat }));
  for (let i = 0; i < out.length; i += 1) {
    const seat = out[i]!;
    if (!sinkKeys.has(cellKey(seat.cellX, seat.cellY))) continue;
    const others = out.filter((_, index) => index !== i);
    const moved = trySinkOverflowSeat(seat, others, keep);
    if (moved) out[i] = moved;
  }
  return out;
}

function islandNatureKeepOut(): { cellX: number; cellY: number }[] {
  return [
    ...FIELD_ACTIVE_GROVE_SEATS,
    ...FIELD_ACTIVE_ROCK_SEATS,
    ...FIELD_ACTIVE_LOG_SEATS,
    ...FIELD_ACTIVE_STUMP_SEATS,
  ];
}

function groveIslandDist(seat: { cellX: number; cellY: number }): number {
  return chebyshev(seat, ACTIVE_ZONE_CENTER);
}

function isPackedLeftCorner(seat: { cellX: number; cellY: number }): boolean {
  const plant = cellCenter(seat.cellX, seat.cellY);
  return plant.x < WORLD_WIDTH * 0.36 && plant.bottom > WORLD_HEIGHT * 0.44;
}

function isPackedRightCorner(seat: { cellX: number; cellY: number }): boolean {
  const plant = cellCenter(seat.cellX, seat.cellY);
  return plant.x > WORLD_WIDTH * 0.64 && plant.bottom > WORLD_HEIGHT * 0.44;
}

function groveCellFreeForMove(
  cell: { cellX: number; cellY: number },
  stage: FieldGroveStage,
  flip: boolean,
  others: FieldGroveSeat[],
  keep: ReturnType<typeof groveSinkKeepOut>,
): boolean {
  if (!isWorldCell(cell.cellX, cell.cellY)) return false;
  if (isCellActive(cell.cellX, cell.cellY)) return false;
  if (
    nearest(cell, islandNatureKeepOut()) < ACTIVE_ZONE_NATURE_CONFIG.betweenKinds
  ) {
    return false;
  }
  const zone = natureZone(cell.cellX, cell.cellY);
  if (zone === "active") return false;
  if (zone === "inner_clearing" && stage !== "small") return false;
  if (!natureZoneAllowsStage(zone, stage)) return false;
  if (
    natureGameplayDistance(cell.cellX, cell.cellY) <
    natureMinGameplayDistance(stage, cell.cellX, cell.cellY)
  ) {
    return false;
  }
  if (cellOverlapsLandmarkSprite(cell.cellX, cell.cellY)) return false;
  if (isLanternHiddenByFarmObjects(cell)) return false;
  if (nearest(cell, keep.lanterns) < FIELD_GROVE_LANTERN_MIN_DISTANCE) {
    return false;
  }
  if (nearest(cell, keep.logs) < FIELD_GROVE_LOG_MIN_DISTANCE) return false;
  if (nearest(cell, keep.stumps) < FIELD_GROVE_STUMP_MIN_DISTANCE) {
    return false;
  }
  if (
    nearest(cell, keep.pads) <
    naturePadClearanceFor(stage, cell.cellX, cell.cellY)
  ) {
    return false;
  }
  if (nearest(cell, keep.path) < NATURE_PATH_CLEARANCE[stage]) return false;
  if (stage === "small" && continuesSmallIsoRow(cell, others)) return false;
  if (!groveFits(cell, stage, others)) return false;
  for (const rock of keep.rocks) {
    if (chebyshev(cell, rock) < NATURE_ROCK_GROVE_GAP[stage]) return false;
  }
  const box = groveSpriteWorldBox(stage, cell.cellX, cell.cellY, flip);
  if (natureBoxOverlapsLandmarkSprite(box)) return false;
  if (natureBoxHitsCells(box, keep.pads)) return false;
  if (
    !natureIsForcedOuterForest(cell.cellX, cell.cellY) &&
    natureBoxHitsCells(box, keep.path)
  ) {
    return false;
  }
  return true;
}

function tryPullTowardIsland(
  seat: FieldGroveSeat,
  others: FieldGroveSeat[],
  keep: ReturnType<typeof groveSinkKeepOut>,
): FieldGroveSeat | null {
  const keepEdge = natureNearestEdge(seat.cellX, seat.cellY);
  const packed = isPackedLeftCorner(seat);
  let cur = { cellX: seat.cellX, cellY: seat.cellY };
  let best: FieldGroveSeat | null = null;
  const steps = packed ? 28 : 18;
  for (let step = 0; step < steps; step += 1) {
    const sx = Math.sign(ACTIVE_ZONE_CENTER.cellX - cur.cellX);
    const sy = Math.sign(ACTIVE_ZONE_CENTER.cellY - cur.cellY);
    const tries = packed
      ? [
          { cellX: cur.cellX + 1, cellY: cur.cellY - 1 },
          { cellX: cur.cellX + 1, cellY: cur.cellY },
          { cellX: cur.cellX + 2, cellY: cur.cellY - 1 },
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
      if (!groveCellFreeForMove(cell, seat.stage, seat.flip, others, keep)) {
        continue;
      }
      const dist = groveIslandDist(cell);
      const plant = cellCenter(cell.cellX, cell.cellY);
      let score = -dist;
      if (packed) {
        score += plant.x * 0.03;
        if (!isPackedLeftCorner(cell)) score += 40;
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

/** Drop surplus left-rim pines so the packed HUD corner matches the right. */
function thinLeftGroveToRightEtalon(seats: FieldGroveSeat[]): FieldGroveSeat[] {
  const edgeOf = (seat: FieldGroveSeat) =>
    natureNearestEdge(seat.cellX, seat.cellY);
  const rightN = seats.filter((seat) => edgeOf(seat) === "right").length;
  const left = seats.filter((seat) => edgeOf(seat) === "left");
  const excess = left.length - rightN;
  if (excess <= 0) return seats;

  const ranked = left
    .map((seat) => {
      const plant = cellCenter(seat.cellX, seat.cellY);
      let neighbors = 0;
      for (const other of left) {
        if (other === seat) continue;
        if (chebyshev(seat, other) <= 3) neighbors += 1;
      }
      const noise = natureValueNoise(
        seat.cellX,
        seat.cellY,
        FIELD_GROVE_SEED + 29,
        3.2,
      );
      let score = neighbors * 12 + noise * 20;
      if (isPackedLeftCorner(seat)) score += 80;
      if (plant.bottom > WORLD_HEIGHT * 0.55) score += 25;
      if (seat.stage === "large") score += 10;
      if (groveIsTopOverflow(seat)) score += 40;
      return { seat, score };
    })
    .sort((a, b) => b.score - a.score);

  const drop = new Set(
    ranked
      .slice(0, excess)
      .map((row) => cellKey(row.seat.cellX, row.seat.cellY)),
  );
  return seats.filter(
    (seat) => !drop.has(cellKey(seat.cellX, seat.cellY)),
  );
}

/** Pull packed / far pines toward the island; keep each tree on its own rim. */
function pullGroveTowardIsland(seats: FieldGroveSeat[]): FieldGroveSeat[] {
  const keep = groveSinkKeepOut();
  const minIsland = ACTIVE_ZONE_RADIUS + 5;
  const ranked = seats
    .map((seat) => {
      const packed = isPackedLeftCorner(seat);
      if (
        groveIsTopOverflow(seat) &&
        natureNearestEdge(seat.cellX, seat.cellY) === "top" &&
        !packed
      ) {
        return { seat, score: -1 };
      }
      const dist = groveIslandDist(seat);
      if (!packed && dist <= minIsland) return { seat, score: -1 };
      let neighbors = 0;
      for (const other of seats) {
        if (other === seat) continue;
        if (chebyshev(seat, other) <= 3) neighbors += 1;
      }
      let score = dist * 3 + neighbors * 8;
      if (packed) score += 140;
      if (natureNearestEdge(seat.cellX, seat.cellY) === "top") score += 20;
      return { seat, score };
    })
    .filter((row) => row.score > 0)
    .sort((a, b) => b.score - a.score);

  const pullN = Math.min(140, ranked.length);
  const out = seats.map((seat) => ({ ...seat }));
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
    const moved = tryPullTowardIsland(out[i]!, others, keep);
    if (moved) out[i] = moved;
  }
  return out;
}

function packedLeftOverflowCount(seats: readonly FieldGroveSeat[]): number {
  return seats.filter((seat) => {
    if (!groveIsTopOverflow(seat)) return false;
    return cellCenter(seat.cellX, seat.cellY).x < WORLD_WIDTH * 0.38;
  }).length;
}

function tryRelocatePackedSeat(
  seat: FieldGroveSeat,
  others: FieldGroveSeat[],
  keep: ReturnType<typeof groveSinkKeepOut>,
  dests: readonly { cellX: number; cellY: number }[],
): FieldGroveSeat | null {
  const origin = cellCenter(seat.cellX, seat.cellY);
  const originDist = groveIslandDist(seat);
  let best: FieldGroveSeat | null = null;
  let bestScore = -Infinity;
  for (const cell of dests) {
    const plant = cellCenter(cell.cellX, cell.cellY);
    if (plant.x + plant.bottom < origin.x + origin.bottom - 80 && plant.x < origin.x) {
      continue;
    }
    const dist = groveIslandDist(cell);
    if (dist > originDist && plant.x <= origin.x + 40) continue;
    if (!groveCellFreeForMove(cell, seat.stage, seat.flip, others, keep)) {
      continue;
    }
    let score = -dist * 6 + plant.x * 0.06;
    if (!isPackedLeftCorner(cell)) score += 50;
    if (plant.x > origin.x) score += 20;
    if (dist < originDist) score += 30;
    if (score > bestScore) {
      bestScore = score;
      best = { ...seat, cellX: cell.cellX, cellY: cell.cellY };
    }
  }
  return best;
}

/** Jump leftover HUD-corner pines along the same rim, toward the island. */
function relocatePackedLeftGrove(seats: FieldGroveSeat[]): FieldGroveSeat[] {
  const keep = groveSinkKeepOut();
  const packed = seats.filter(isPackedLeftCorner);
  const rightN = seats.filter(isPackedRightCorner).length;
  const excess = Math.max(0, packed.length - rightN);
  if (packed.length === 0) return seats;

  const destByEdge: Record<
    "left" | "right" | "top" | "bottom",
    { cellX: number; cellY: number }[]
  > = { left: [], right: [], top: [], bottom: [] };
  forEachWorldCell((cellX, cellY) => {
    if (isCellActive(cellX, cellY)) return;
    if (isPackedLeftCorner({ cellX, cellY })) return;
    destByEdge[natureNearestEdge(cellX, cellY)].push({ cellX, cellY });
  });

  const ranked = packed
    .map((seat) => {
      let neighbors = 0;
      for (const other of packed) {
        if (other === seat) continue;
        if (chebyshev(seat, other) <= 3) neighbors += 1;
      }
      const plant = cellCenter(seat.cellX, seat.cellY);
      let score =
        neighbors * 10 +
        groveIslandDist(seat) * 2 +
        (WORLD_WIDTH * 0.36 - plant.x) * 0.08;
      if (groveIsTopOverflow(seat)) score += 8;
      return { seat, score };
    })
    .sort((a, b) => b.score - a.score);

  const want = Math.min(
    packed.length,
    Math.max(excess, Math.ceil(packed.length * 0.7)),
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
    if (
      groveIsTopOverflow(out[i]!) &&
      packedLeftOverflowCount(out) <= 10
    ) {
      continue;
    }
    const keepEdge = natureNearestEdge(out[i]!.cellX, out[i]!.cellY);
    const others = out.filter((_, index) => index !== i);
    const moved = tryRelocatePackedSeat(
      out[i]!,
      others,
      keep,
      destByEdge[keepEdge],
    );
    if (moved) out[i] = moved;
  }
  return out;
}

/** Match top medium / small mix to the bottom rim etalon. */
function matchTopMediumSmallToBottomEtalon(
  seats: FieldGroveSeat[],
): FieldGroveSeat[] {
  const edgeOf = (seat: FieldGroveSeat) =>
    natureNearestEdge(seat.cellX, seat.cellY);
  const bottomMedium = seats.filter(
    (seat) => edgeOf(seat) === "bottom" && seat.stage === "medium",
  ).length;
  const bottomSmall = seats.filter(
    (seat) => edgeOf(seat) === "bottom" && seat.stage === "small",
  ).length;
  const topMedium = seats.filter(
    (seat) => edgeOf(seat) === "top" && seat.stage === "medium",
  );
  const excessMedium = topMedium.length - bottomMedium;
  const topSmallN = seats.filter(
    (seat) => edgeOf(seat) === "top" && seat.stage === "small",
  ).length;
  const smallNeed = bottomSmall - topSmallN;
  const convert = Math.max(0, Math.min(excessMedium, Math.max(smallNeed, excessMedium)));
  if (convert <= 0) return seats;

  const ranked = topMedium
    .map((seat) => {
      const plant = cellCenter(seat.cellX, seat.cellY);
      const noise = natureValueNoise(
        seat.cellX,
        seat.cellY,
        FIELD_GROVE_SEED + 31,
        3.0,
      );
      let score = noise * 20;
      if (isPackedLeftCorner(seat)) score += 40;
      if (groveIsTopOverflow(seat)) score += 15;
      score += (WORLD_HEIGHT - plant.bottom) * 0.04;
      return { seat, score };
    })
    .sort((a, b) => b.score - a.score);

  const demote = new Set(
    ranked
      .slice(0, convert)
      .map((row) => cellKey(row.seat.cellX, row.seat.cellY)),
  );
  return seats.map((seat) =>
    demote.has(cellKey(seat.cellX, seat.cellY))
      ? { ...seat, stage: "small" as const }
      : seat,
  );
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
    if (natureBoxHitsCells(box, pads)) continue;
    if (natureBoxOverlapsLandmarkSprite(box)) continue;
    if (
      !natureIsForcedOuterForest(seat.cellX, seat.cellY) &&
      natureBoxHitsCells(box, path)
    ) {
      continue;
    }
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
    const zone = natureZone(seat.cellX, seat.cellY);
    if (zone === "outer_forest" || zone === "forest_transition") {
      gap = 1;
      if (
        stage === "medium" &&
        other.stage === "medium" &&
        (natureZone(other.cellX, other.cellY) === "outer_forest" ||
          natureZone(other.cellX, other.cellY) === "forest_transition")
      ) {
        gap = 2;
      }
    } else if (
      stage === "small" &&
      other.stage === "small" &&
      zone === "inner_clearing" &&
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
    if (roll < 0.62) return ["large"];
    if (roll < 0.88) return ["large", "medium"];
    return ["large", "large"];
  }
  if (roll < 0.34) return ["large"];
  if (roll < 0.62) return ["medium"];
  if (roll < 0.82) return ["large", "medium"];
  if (roll < 0.94) return ["medium", "small"];
  return ["medium"];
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

/** Local preferred plant-Y on the top belt so crowns are not one clipped shelf. */
function topIdealBottom(cellX: number, cellY: number, seed: number): number {
  const along = natureValueNoise(cellX, 3, seed + 201, 8.5);
  const local = natureValueNoise(cellX, cellY, seed + 214, 3.6);
  const mix = Math.min(0.92, Math.max(0.08, 0.12 + 0.7 * along + 0.18 * (local - 0.35)));
  return WORLD_HEIGHT - 28 - mix * 310;
}

function isFlatTopHedge(
  seat: { cellX: number; cellY: number },
  seats: readonly FieldGroveSeat[],
): boolean {
  const plant = cellCenter(seat.cellX, seat.cellY);
  if (plant.bottom < WORLD_HEIGHT - 360) return false;
  const isoRow = seat.cellX + seat.cellY;
  let run = 0;
  for (const other of seats) {
    if (other.stage === "small") continue;
    if (other.cellX + other.cellY !== isoRow) continue;
    if (chebyshev(seat, other) <= 4) run += 1;
  }
  return run >= 2;
}

function continuesSmallIsoRow(
  seat: { cellX: number; cellY: number },
  taken: readonly FieldGroveSeat[],
): boolean {
  const diagSum = seat.cellX + seat.cellY;
  const diagDiff = seat.cellX - seat.cellY;
  let sumRun = 0;
  let diffRun = 0;
  for (const other of taken) {
    if (other.stage !== "small") continue;
        if (chebyshev(seat, other) > 5) continue;
    if (other.cellX + other.cellY === diagSum) sumRun += 1;
    if (other.cellX - other.cellY === diagDiff) diffRun += 1;
  }
  return sumRun >= 2 || diffRun >= 2;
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
    if (gameplayDist < natureMinGameplayDistance(stage, seat.cellX, seat.cellY)) {
      return false;
    }
    if (nearest(seat, pads) < naturePadClearanceFor(stage, seat.cellX, seat.cellY)) {
      return false;
    }
    if (nearest(seat, path) < NATURE_PATH_CLEARANCE[stage]) return false;
    const plantBottom = cellCenter(seat.cellX, seat.cellY).bottom;
    const score = natureTopForestScore(seat.cellX, seat.cellY, seed);
    const gap = topBeltXGap(seat, seats);
    const wideHole = gap > FOREST_TOP_WIDE_GAP_PX;
    const depthErr = Math.abs(plantBottom - topIdealBottom(seat.cellX, seat.cellY, seed));
    if (depthErr > 120 && !wideHole) return false;
    if (stage === "large" && score < (wideHole ? 0.02 : 0.05) && depthErr > 70) {
      return false;
    }
    if (stage === "medium" && score < (wideHole ? 0.01 : 0.03)) return false;
    if (stage === "small" && score < 0.01 && !wideHole) return false;
    return true;
  };

  const tryAddTop = (
    seat: { cellX: number; cellY: number },
    stage: FieldGroveStage,
  ): boolean => {
    if (!canExtra(stage) || !allowedTop(stage, seat)) return false;
    if (isFlatTopHedge(seat, seats)) return false;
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
    const aPlant = cellCenter(a.cellX, a.cellY);
    const bPlant = cellCenter(b.cellX, b.cellY);
    const aErr = Math.abs(
      aPlant.bottom - topIdealBottom(a.cellX, a.cellY, seed),
    );
    const bErr = Math.abs(
      bPlant.bottom - topIdealBottom(b.cellX, b.cellY, seed),
    );
    if (aErr !== bErr) return aErr - bErr;
    const centerD =
      Math.abs(aPlant.x / WORLD_WIDTH - 0.5) -
      Math.abs(bPlant.x / WORLD_WIDTH - 0.5);
    if (centerD !== 0) return centerD;
    const gapD = topBeltXGap(b, seats) - topBeltXGap(a, seats);
    if (gapD !== 0) return gapD;
    const scoreD =
      natureTopForestScore(b.cellX, b.cellY, seed) -
      natureTopForestScore(a.cellX, a.cellY, seed);
    if (scoreD !== 0) return scoreD;
    return a.cellX - b.cellX || a.cellY - b.cellY;
  });
  for (const cell of holeRanked) {
    if (!canExtra("large")) break;
    tryAddTop(cell, "large");
  }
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
    if (glade && gap < FOREST_TOP_WIDE_GAP_PX * 0.55 && corner < 0.18) continue;
    if (gap < FOREST_TOP_WIDE_GAP_PX * 0.4 && corner < 0.12) continue;
    if (score < 0.02 && gap < FOREST_TOP_WIDE_GAP_PX * 0.7) continue;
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
    if (topBeltXGap(cell, seats) < FOREST_TOP_WIDE_GAP_PX * 0.45) continue;
    tryAddTop(cell, "large");
  }

  for (const cell of shuffle(topCells, topRand)) {
    if (!canExtra("medium")) break;
    const score = natureTopForestScore(cell.cellX, cell.cellY, seed);
    const gap = topBeltXGap(cell, seats);
    if (gap < FOREST_TOP_WIDE_GAP_PX && topRand() > 0.18 + score * 0.82) continue;
    if (gap >= FOREST_TOP_WIDE_GAP_PX && topRand() > 0.88 + score * 0.1) continue;
    tryAddTop(cell, "medium");
  }

  for (const cell of shuffle(topCells, topRand)) {
    if (!canExtra("small")) break;
    const gap = topBeltXGap(cell, seats);
    if (gap < FOREST_TOP_WIDE_GAP_PX * 0.45 && topRand() > 0.28) continue;
    tryAddTop(cell, "small");
  }
}

/** Pines on the world top rim: crowns clip past the frame, mixed depth and size. */
function fillTopOverflowClip(
  seats: FieldGroveSeat[],
  eligible: { cellX: number; cellY: number }[],
  path: { cellX: number; cellY: number }[],
  pads: { cellX: number; cellY: number }[],
  seed: number,
): void {
  const overflowRand = createSeededRng(seed + 9907);
  const extraCaps = {
    large: countStage(seats, "large") + FOREST_TOP_OVERFLOW_LARGE,
    medium: countStage(seats, "medium") + FOREST_TOP_OVERFLOW_MEDIUM,
    small: countStage(seats, "small") + FOREST_TOP_OVERFLOW_SMALL,
  };
  const clipBand: Record<FieldGroveStage, { min: number; max: number }> = {
    large: { min: 12, max: 48 },
    medium: { min: 10, max: 34 },
    small: { min: 8, max: 18 },
  };
  const minXGap: Record<FieldGroveStage, number> = {
    large: 16,
    medium: 14,
    small: 12,
  };

  const crownClipPx = (
    seat: { cellX: number; cellY: number },
    stage: FieldGroveStage,
  ): number => {
    const box = groveSpriteWorldBox(stage, seat.cellX, seat.cellY, false);
    return -box.top;
  };

  const isRimOverflow = (other: FieldGroveSeat): boolean => {
    const clip = crownClipPx(other, other.stage);
    const band = clipBand[other.stage];
    return clip >= band.min && clip <= band.max;
  };

  const overflowXGap = (
    seat: { cellX: number; cellY: number },
    stage: FieldGroveStage,
  ): number => {
    const plant = cellCenter(seat.cellX, seat.cellY);
    let best = Infinity;
    for (const other of seats) {
      if (!isRimOverflow(other)) continue;
      const otherPlant = cellCenter(other.cellX, other.cellY);
      best = Math.min(best, Math.abs(otherPlant.x - plant.x));
    }
    return best;
  };

  const overflowIsoRun = (seat: { cellX: number; cellY: number }): number => {
    const isoRow = seat.cellX + seat.cellY;
    let run = 0;
    for (const other of seats) {
      if (!isRimOverflow(other)) continue;
      if (other.cellX + other.cellY !== isoRow) continue;
      if (chebyshev(seat, other) <= 5) run += 1;
    }
    return run;
  };

  const allowedOverflow = (
    seat: { cellX: number; cellY: number },
    stage: FieldGroveStage,
  ): boolean => {
    const clip = crownClipPx(seat, stage);
    const band = clipBand[stage];
    if (clip < band.min || clip > band.max) return false;
    const zone = natureZone(seat.cellX, seat.cellY);
    if (zone === "active" || zone === "inner_clearing") return false;
    if (
      natureGameplayDistance(seat.cellX, seat.cellY) <
      natureMinGameplayDistance(stage, seat.cellX, seat.cellY)
    ) {
      return false;
    }
    if (nearest(seat, pads) < naturePadClearanceFor(stage, seat.cellX, seat.cellY)) {
      return false;
    }
    if (nearest(seat, path) < NATURE_PATH_CLEARANCE[stage]) return false;
    if (overflowXGap(seat, stage) < minXGap[stage]) return false;
    if (stage === "small" && continuesSmallIsoRow(seat, seats)) return false;
    if (stage === "large" && overflowIsoRun(seat) >= 3) return false;
    return true;
  };

  const rankOverflow = (
    a: { cellX: number; cellY: number },
    b: { cellX: number; cellY: number },
    stage: FieldGroveStage,
  ): number => {
    const aPlant = cellCenter(a.cellX, a.cellY);
    const bPlant = cellCenter(b.cellX, b.cellY);
    const gapD = overflowXGap(b, stage) - overflowXGap(a, stage);
    if (gapD !== 0) return gapD;
    const aLeft = aPlant.x < WORLD_WIDTH * 0.42 ? 0 : 1;
    const bLeft = bPlant.x < WORLD_WIDTH * 0.42 ? 0 : 1;
    if (aLeft !== bLeft) return aLeft - bLeft;
    const aHud = Math.abs(aPlant.x / WORLD_WIDTH - 0.5);
    const bHud = Math.abs(bPlant.x / WORLD_WIDTH - 0.5);
    if (aHud !== bHud) return aHud - bHud;
    const aNoise = natureValueNoise(a.cellX, a.cellY, seed + 331, 2.4);
    const bNoise = natureValueNoise(b.cellX, b.cellY, seed + 331, 2.4);
    if (aNoise !== bNoise) return bNoise - aNoise;
    return a.cellX - b.cellX || a.cellY - b.cellY;
  };

  const plantStage = (stage: FieldGroveStage): void => {
    const ranked = eligible
      .filter((cell) => allowedOverflow(cell, stage))
      .sort((a, b) => rankOverflow(a, b, stage));
    for (const cell of ranked) {
      if (countStage(seats, stage) >= extraCaps[stage]) break;
      if (!allowedOverflow(cell, stage)) continue;
      if (!groveFits(cell, stage, seats)) continue;
      const flip = chooseGroveFlip(stage, cell, path, pads, overflowRand);
      if (flip == null) continue;
      seats.push({ ...cell, stage, flip });
    }
  };

  plantStage("large");
  plantStage("medium");
  plantStage("small");
}

function nearestGroveGap(
  seat: { cellX: number; cellY: number },
  others: readonly FieldGroveSeat[],
): number {
  let best = Infinity;
  for (const other of others) {
    best = Math.min(best, chebyshev(seat, other));
  }
  return best;
}

function fillForestWallGaps(
  seats: FieldGroveSeat[],
  eligible: { cellX: number; cellY: number }[],
  path: { cellX: number; cellY: number }[],
  pads: { cellX: number; cellY: number }[],
  seed: number,
): void {
  const wallRand = createSeededRng(seed + 8803);
  const start = {
    medium: countStage(seats, "medium"),
    large: countStage(seats, "large"),
  };
  const extraCaps = {
    medium: start.medium + FOREST_WALL_EXTRA_MEDIUM,
    large: start.large + FOREST_WALL_EXTRA_LARGE,
  };
  const canExtra = (stage: "medium" | "large") =>
    countStage(seats, stage) < extraCaps[stage];

  const allowedWall = (
    stage: "medium" | "large",
    seat: { cellX: number; cellY: number },
  ): boolean => {
    const zone = natureZone(seat.cellX, seat.cellY);
    if (zone !== "outer_forest" && zone !== "forest_transition") return false;
    if (!natureZoneAllowsStage(zone, stage)) return false;
    const gameplayDist = natureGameplayDistance(seat.cellX, seat.cellY);
    if (gameplayDist < natureMinGameplayDistance(stage, seat.cellX, seat.cellY)) {
      return false;
    }
    if (nearest(seat, pads) < naturePadClearanceFor(stage, seat.cellX, seat.cellY)) {
      return false;
    }
    if (nearest(seat, path) < NATURE_PATH_CLEARANCE[stage]) return false;
    const density = natureDensity(seat.cellX, seat.cellY, seed);
    if (stage === "large" && density < 0.02) return false;
    if (stage === "medium" && density < 0.01) return false;
    return true;
  };

  const tryAddWall = (
    seat: { cellX: number; cellY: number },
    stage: "medium" | "large",
  ): boolean => {
    if (!canExtra(stage) || !allowedWall(stage, seat)) return false;
    if (!groveFits(seat, stage, seats)) return false;
    const flip = chooseGroveFlip(stage, seat, path, pads, wallRand);
    if (flip == null) return false;
    seats.push({ ...seat, stage, flip });
    return true;
  };

  const wallCells = eligible.filter((cell) => {
    const zone = natureZone(cell.cellX, cell.cellY);
    return zone === "outer_forest" || zone === "forest_transition";
  });
  const ranked = wallCells.slice().sort((a, b) => {
    const gapD = nearestGroveGap(b, seats) - nearestGroveGap(a, seats);
    if (gapD !== 0) return gapD;
    const cornerD =
      natureCornerFactor(b.cellX, b.cellY) - natureCornerFactor(a.cellX, a.cellY);
    if (cornerD !== 0) return cornerD;
    const topD = natureTopFactor(b.cellX, b.cellY) - natureTopFactor(a.cellX, a.cellY);
    if (topD !== 0) return topD;
    return a.cellX - b.cellX || a.cellY - b.cellY;
  });

  for (const cell of ranked) {
    if (!canExtra("large")) break;
    if (nearestGroveGap(cell, seats) < FOREST_WALL_HOLE_CELLS) continue;
    tryAddWall(cell, "large");
  }
  for (const cell of ranked) {
    if (!canExtra("medium")) break;
    if (nearestGroveGap(cell, seats) < FOREST_WALL_HOLE_CELLS) continue;
    if (wallRand() > 0.42) continue;
    tryAddWall(cell, "medium");
  }

  const corners = wallCells
    .filter((cell) => natureCornerFactor(cell.cellX, cell.cellY) > 0.18)
    .sort(
      (a, b) =>
        natureCornerFactor(b.cellX, b.cellY) -
        natureCornerFactor(a.cellX, a.cellY),
    );
  for (const cell of corners) {
    if (!canExtra("large") && !canExtra("medium")) break;
    if (tryAddWall(cell, "large")) continue;
    tryAddWall(cell, "medium");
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
  const explicitCounts =
    overrides.smallCount != null ||
    overrides.mediumCount != null ||
    overrides.largeCount != null;
  if (!explicitCounts) {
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
    if (isCellActive(cellX, cellY)) return;
    if (occupied.has(cellKey(cellX, cellY))) return;
    if (isLanternHiddenByFarmObjects(seat)) return;
    if (nearest(seat, lanterns) < FIELD_GROVE_LANTERN_MIN_DISTANCE) return;
    if (nearest(seat, logs) < FIELD_GROVE_LOG_MIN_DISTANCE) return;
    if (nearest(seat, stumps) < FIELD_GROVE_STUMP_MIN_DISTANCE) return;
    if (cellOverlapsLandmarkSprite(cellX, cellY)) {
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
    if (gameplayDist < natureMinGameplayDistance(stage, seat.cellX, seat.cellY)) {
      return false;
    }
    if (nearest(seat, pads) < naturePadClearanceFor(stage, seat.cellX, seat.cellY)) {
      return false;
    }
    if (nearest(seat, path) < NATURE_PATH_CLEARANCE[stage]) return false;
    const weight = natureZoneStageWeight(zone, stage);
    const nearIslandSmall =
      stage === "small" &&
      chebyshev(seat, ACTIVE_ZONE_CENTER) <= ACTIVE_ZONE_RADIUS + 8;
    if (
      !nearIslandSmall &&
      weight < 0.15 &&
      natureValueNoise(seat.cellX, seat.cellY, seed, 4.2) > weight
    ) {
      return false;
    }
    const density = natureDensity(seat.cellX, seat.cellY, seed);
    if (stage === "large" && density < 0.05) return false;
    if (stage === "medium" && density < 0.03) return false;
    if (stage === "small" && density < 0.006) return false;
    return true;
  };

  const tryAdd = (
    seat: { cellX: number; cellY: number },
    stage: FieldGroveStage,
    seats: FieldGroveSeat[],
  ): boolean => {
    if (!canTake(stage, seats) || !allowedFor(stage, seat)) return false;
    if (stage === "small" && continuesSmallIsoRow(seat, seats)) return false;
    if (stage !== "small" && isFlatTopHedge(seat, seats)) return false;
    if (
      stage === "medium" &&
      natureZone(seat.cellX, seat.cellY) === "outer_forest"
    ) {
      let nearLarge = 0;
      for (const other of seats) {
        if (other.stage === "large" && chebyshev(seat, other) <= 2) {
          nearLarge += 1;
        }
      }
      if (
        nearLarge >= 2 &&
        natureValueNoise(seat.cellX, seat.cellY, seed + 77, 3) > 0.28
      ) {
        return false;
      }
    }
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
    return sortGroveForPaint(thinGroveHands(seats));
  }

  const topPool = eligible.filter(
    (cell) =>
      natureIsForcedOuterForest(cell.cellX, cell.cellY) ||
      natureIsTopForestBelt(cell.cellX, cell.cellY),
  );
  const topArcQuota = Math.min(64, caps.large);
  const topSeeds: { cellX: number; cellY: number }[] = [];
  for (const cell of shuffle(topPool, rand)) {
    if (topSeeds.length >= 28) break;
    const plant = cellCenter(cell.cellX, cell.cellY);
    if (Math.abs(plant.bottom - topIdealBottom(cell.cellX, cell.cellY, seed)) > 86) {
      continue;
    }
    if (topSeeds.some((center) => chebyshev(center, cell) < 5)) continue;
    if (!allowedFor("large", cell)) continue;
    topSeeds.push(cell);
  }
  let topArcPlanted = 0;
  for (const center of topSeeds) {
    if (topArcPlanted >= topArcQuota || countStage(seats, "large") >= caps.large) {
      break;
    }
    const size = 3 + Math.floor(rand() * 4);
    const radius = 2 + (rand() < 0.45 ? 2 : 1);
    const offsets = clusterOffsets(size, radius, rand, center, seed);
    for (const offset of offsets) {
      if (topArcPlanted >= topArcQuota || countStage(seats, "large") >= caps.large) {
        break;
      }
      const candidate = byKey.get(
        cellKey(center.cellX + offset.cellX, center.cellY + offset.cellY),
      );
      if (candidate && tryAdd(candidate, "large", seats)) topArcPlanted += 1;
    }
  }
  for (const cell of shuffle(topPool, rand)) {
    if (topArcPlanted >= topArcQuota || countStage(seats, "large") >= caps.large) {
      break;
    }
    const plant = cellCenter(cell.cellX, cell.cellY);
    const err = Math.abs(plant.bottom - topIdealBottom(cell.cellX, cell.cellY, seed));
    if (err > 96 && rand() > 0.22) continue;
    if (tryAdd(cell, "large", seats)) topArcPlanted += 1;
  }

  const smallCenters: { cellX: number; cellY: number }[] = [];
  for (const cell of shuffle(eligible, rand)) {
    if (smallCenters.length >= 24) break;
    const radius = chebyshev(cell, ACTIVE_ZONE_CENTER);
    if (radius < ACTIVE_ZONE_RADIUS + 1 || radius > ACTIVE_ZONE_RADIUS + 10) {
      continue;
    }
    if (natureZone(cell.cellX, cell.cellY) === "active") continue;
    if (rand() > 0.58) continue;
    if (smallCenters.some((center) => chebyshev(center, cell) < 5)) continue;
    smallCenters.push(cell);
  }
  for (const center of smallCenters) {
    if (countStage(seats, "small") >= caps.small) break;
    const bunch = 2 + (rand() < 0.38 ? 1 : 0);
    const offsets = clusterOffsets(bunch, 2, rand, center, seed);
    for (const offset of offsets) {
      if (countStage(seats, "small") >= caps.small) break;
      const candidate = byKey.get(
        cellKey(center.cellX + offset.cellX, center.cellY + offset.cellY),
      );
      if (candidate) tryAdd(candidate, "small", seats);
    }
  }

  const largeSeeds: { cellX: number; cellY: number }[] = [];
  for (const cell of shuffle(eligible, rand)) {
    if (largeSeeds.length >= FOREST_LARGE_CLUSTER_COUNT) break;
    const zone = natureZone(cell.cellX, cell.cellY);
    const corner = natureCornerFactor(cell.cellX, cell.cellY);
    if (zone === "active" || zone === "inner_clearing") continue;
    const density = natureDensity(cell.cellX, cell.cellY, seed);
    if (density < 0.08) continue;
    if (rand() > Math.min(1, density * 1.15 + 0.32 * corner)) continue;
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
    if (density < 0.04) continue;
    if (rand() > 0.1 + density * 0.48) continue;
    tryAdd(cell, "medium", seats);
  }

  if (countStage(seats, "large") < caps.large) {
    const largeFill = eligible
      .filter((cell) => {
        const zone = natureZone(cell.cellX, cell.cellY);
        return zone === "outer_forest" || zone === "forest_transition";
      })
      .sort((a, b) => {
        const topD =
          natureTopFactor(b.cellX, b.cellY) - natureTopFactor(a.cellX, a.cellY);
        if (topD !== 0) return topD;
        const cornerD =
          natureCornerFactor(b.cellX, b.cellY) -
          natureCornerFactor(a.cellX, a.cellY);
        if (cornerD !== 0) return cornerD;
        const densD =
          natureDensity(b.cellX, b.cellY, seed) -
          natureDensity(a.cellX, a.cellY, seed);
        if (densD !== 0) return densD;
        return a.cellX - b.cellX || a.cellY - b.cellY;
      });
    for (const cell of largeFill) {
      if (countStage(seats, "large") >= caps.large) break;
      tryAdd(cell, "large", seats);
    }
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
        if (zone === "active") continue;
        if (density < 0.008) continue;
        if (rand() > 0.5 + density) continue;
      } else if (density < 0.1 || rand() > density * 0.72) {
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
      if (stage === "medium") {
        if (density < 0.12) continue;
        if (rand() > 0.4) continue;
      }
      tryAdd(cell, stage, seats);
    }
  }

  fillTopForestBelt(seats, eligible, byKey, path, pads, seed);
  fillForestWallGaps(seats, eligible, path, pads, seed);
  fillTopOverflowClip(seats, eligible, path, pads, seed);

  return sortGroveForPaint(
    matchTopMediumSmallToBottomEtalon(
      matchTopLargeToBottomEtalon(
        relocatePackedLeftGrove(
          sinkSomeTopOverflow(
            relocatePackedLeftGrove(
              pullGroveTowardIsland(
                thinLeftGroveToRightEtalon(
                  sinkSomeTopOverflow(
                    matchTopLargeToBottomEtalon(
                      thinTopGroveToBottomEtalon(thinGroveHands(seats)),
                    ),
                  ),
                ),
              ),
            ),
          ),
        ),
      ),
    ),
  );
}
