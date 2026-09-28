/**
 * Seeded density field for decorative trees and rocks.
 * Distance to gameplay (buildings, paths, lots) plus blotchy noise
 * so the farm reads as a clearing inside a patchy forest.
 */

import {
  blockedCellsForSeat,
  cellKey,
  fieldPathObstacles,
  generateFieldPathNetwork,
} from "@/lib/fieldPathNetwork";
import {
  isWorldCell,
} from "@/lib/isoActiveZone";
import {
  WORLD_HEIGHT,
  WORLD_WIDTH,
} from "@/lib/fieldWorld";
import {
  ISO_TILE_HALF_HEIGHT,
  ISO_TILE_HALF_WIDTH,
  cellCenter,
} from "@/lib/isoGrid";

export type FieldNatureStage = "small" | "medium" | "large";

export const FIELD_NATURE_DENSITY_SEED = 20260928;

/**
 * Logical belts on the 1920×1080 world rectangle.
 * Plant points stay on `isWorldCell`; canopies may overflow.
 */
export type NatureZone =
  | "active"
  | "inner_clearing"
  | "forest_transition"
  | "outer_forest";

export type NatureWorldEdge = "left" | "right" | "top" | "bottom";

export const NATURE_WORLD_EDGES: readonly NatureWorldEdge[] = [
  "left",
  "right",
  "top",
  "bottom",
];

/** Chebyshev steps from pads/paths that count as the farm island. */
export const ACTIVE_MAX_GAMEPLAY_DISTANCE = 3;
/** edgeFactor at or above this is the perimeter forest wall. */
export const OUTER_FOREST_EDGE_MIN = 0.5;
/** edgeFactor at or above this (and below outer) is the taper belt. */
export const FOREST_TRANSITION_EDGE_MIN = 0.2;

/**
 * Tunable chance / size mix per belt.
 * `density` feeds the seeded field; stage weights are 0..1 allow-weights.
 */
export const NATURE_ZONE_CONFIG = {
  active: {
    density: 0.03,
    small: 0.08,
    medium: 0,
    large: 0,
    rockSmall: 0.12,
    rockMedium: 0,
    rockLarge: 0,
  },
  inner_clearing: {
    density: 0.08,
    small: 1,
    medium: 0,
    large: 0,
    rockSmall: 0.4,
    rockMedium: 0,
    rockLarge: 0,
  },
  forest_transition: {
    density: 0.64,
    small: 0.48,
    medium: 0.94,
    large: 0.08,
    rockSmall: 0.32,
    rockMedium: 0.5,
    rockLarge: 0.18,
  },
  outer_forest: {
    density: 0.98,
    small: 0.28,
    medium: 0.84,
    large: 1,
    rockSmall: 0.2,
    rockMedium: 0.55,
    rockLarge: 0.5,
  },
} as const;

/** Chance of nature on the farm clearing (gameplay pads / paths). */
export const CENTER_NATURE_DENSITY = NATURE_ZONE_CONFIG.inner_clearing.density;
/** Belt between the clearing and the perimeter forest. */
export const FOREST_TRANSITION_DENSITY =
  NATURE_ZONE_CONFIG.forest_transition.density;
/** Peak chance on the world rim. */
export const FOREST_EDGE_DENSITY = NATURE_ZONE_CONFIG.outer_forest.density;
/** Extra density when two rims meet (world corners). */
export const FOREST_CORNER_BOOST = 0.95;
/** Large pines only where edgeFactor is at least this. */
export const LARGE_TREE_EDGE_WEIGHT = OUTER_FOREST_EDGE_MIN;
/** Medium pines prefer this edgeFactor or more. */
export const MEDIUM_TREE_EDGE_WEIGHT = FOREST_TRANSITION_EDGE_MIN;
/** Small pines may sit this far toward the interior (1 = center). */
export const SMALL_TREE_CENTER_WEIGHT = 0.92;
/** Small rocks allowed this far toward the clearing. */
export const ROCK_CENTER_WEIGHT = 0.7;
/** Plant points stay on-world. Sprites may overlap the rim and are clipped by the field layers. */
export const EDGE_OVERFLOW = true;
/** World-px band that counts as “the edge”. */
export const FOREST_EDGE_BAND_PX = 430;
export const FOREST_CORNER_BAND_PX = 520;
/** Slow noise along each world side so left/right/top/bottom are not mirrors. */
export const FOREST_SIDE_ALONG_SCALE = 6;
export const FOREST_SIDE_NOISE_OFFSET: Record<
  NatureWorldEdge,
  { x: number; y: number }
> = {
  left: { x: 3, y: 11 },
  right: { x: 41, y: 7 },
  top: { x: 19, y: 29 },
  bottom: { x: 8, y: 53 },
};
/** Wide blotches that open glades in the outer mass (corners stay dense). */
export const FOREST_MASS_GAP_SCALE = 11;
export const FOREST_MASS_GAP_THRESHOLD = 0.26;
export const FOREST_MASS_GAP_KEEP = 0.22;
export const FOREST_CORNER_GAP_PROTECT = 0.42;
/** Large pines spawn in groups, not as a rim loop. */
export const FOREST_LARGE_CLUSTER_COUNT = 34;
export const FOREST_LARGE_CLUSTER_GAP = 6;
export const FOREST_LARGE_CLUSTER_MIN = 3;
export const FOREST_LARGE_CLUSTER_MAX = 5;
/** Extra empty cells between small pines on the meadow. */
export const FOREST_CLEARING_SMALL_GAP = 5;
/** Top-edge belt only — does not change left/right/bottom packing. */
export const FOREST_TOP_BAND_PX = 340;
/** Extra chance on the top belt; `outer_forest.density` stays 0.98. */
export const FOREST_TOP_DENSITY_BOOST = 0.32;
/** Extra large-cluster seeds on the top belt, as a fraction of 34. */
export const FOREST_TOP_CLUSTER_BOOST = 0.12;
/** Close wide top glades without erasing small irregular gaps. */
export const FOREST_TOP_GAP_REDUCTION = 0.62;
/** Extra quota used only by the top-belt fill pass. */
export const FOREST_TOP_EXTRA_LARGE = 8;
export const FOREST_TOP_EXTRA_MEDIUM = 12;
export const FOREST_TOP_EXTRA_SMALL = 6;
/** World-X hole on the top rim that should get a filler tree. */
export const FOREST_TOP_WIDE_GAP_PX = 88;

/** World-CSS box, top-left origin, same space as WORLD 1920×1080. */
export type NatureWorldBox = {
  left: number;
  right: number;
  top: number;
  bottom: number;
};

export type NatureSpriteExtents = {
  left: number;
  right: number;
  above: number;
  below: number;
};

export const NATURE_WORLD_INSET_PX = 1;

export const NATURE_SMALL_MIN_GAMEPLAY_DISTANCE = 3;
export const NATURE_MEDIUM_MIN_GAMEPLAY_DISTANCE = 5;
export const NATURE_LARGE_MIN_GAMEPLAY_DISTANCE = 7;

function clamp01(n: number): number {
  if (n < 0) return 0;
  if (n > 1) return 1;
  return n;
}

function fade(t: number): number {
  return t * t * (3 - 2 * t);
}

function hash2(x: number, y: number, seed: number): number {
  let n = Math.imul(x + seed, 374761393) ^ Math.imul(y + seed * 3, 668265263);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

/** Deterministic value noise in cell space. */
export function natureValueNoise(
  cellX: number,
  cellY: number,
  seed: number,
  scale: number,
): number {
  const gx = cellX / scale;
  const gy = cellY / scale;
  const x0 = Math.floor(gx);
  const y0 = Math.floor(gy);
  const fx = gx - x0;
  const fy = gy - y0;
  const sx = fade(fx);
  const sy = fade(fy);
  const n00 = hash2(x0, y0, seed);
  const n10 = hash2(x0 + 1, y0, seed);
  const n01 = hash2(x0, y0 + 1, seed);
  const n11 = hash2(x0 + 1, y0 + 1, seed);
  const nx0 = n00 + (n10 - n00) * sx;
  const nx1 = n01 + (n11 - n01) * sx;
  return nx0 + (nx1 - nx0) * sy;
}

const CHEB_NEIGHBORS: { dx: number; dy: number }[] = [];
for (let dx = -1; dx <= 1; dx += 1) {
  for (let dy = -1; dy <= 1; dy += 1) {
    if (dx === 0 && dy === 0) continue;
    CHEB_NEIGHBORS.push({ dx, dy });
  }
}

let gameplayDistanceField: Map<string, number> | null = null;

function buildGameplayDistanceField(): Map<string, number> {
  const dist = new Map<string, number>();
  const queue: { cellX: number; cellY: number; d: number }[] = [];
  const seeds = [
    ...fieldPathObstacles().flatMap((object) => blockedCellsForSeat(object, 0)),
    ...generateFieldPathNetwork().cells,
  ];
  for (const cell of seeds) {
    const key = cellKey(cell.cellX, cell.cellY);
    if (dist.has(key)) continue;
    dist.set(key, 0);
    queue.push({ cellX: cell.cellX, cellY: cell.cellY, d: 0 });
  }
  let head = 0;
  while (head < queue.length) {
    const cur = queue[head]!;
    head += 1;
    for (const dir of CHEB_NEIGHBORS) {
      const cellX = cur.cellX + dir.dx;
      const cellY = cur.cellY + dir.dy;
      if (!isWorldCell(cellX, cellY)) continue;
      const key = cellKey(cellX, cellY);
      if (dist.has(key)) continue;
      const d = cur.d + 1;
      dist.set(key, d);
      queue.push({ cellX, cellY, d });
    }
  }
  return dist;
}

/** Chebyshev steps from the nearest farm pad or path tile. */
export function natureGameplayDistance(cellX: number, cellY: number): number {
  if (!gameplayDistanceField) gameplayDistanceField = buildGameplayDistanceField();
  return gameplayDistanceField.get(cellKey(cellX, cellY)) ?? 99;
}

/**
 * 1 at the world rectangle edge, 0 in the interior.
 * Used so the forest packs the perimeter without a hard ring cutoff.
 */
export function natureEdgeFactor(cellX: number, cellY: number): number {
  const c = cellCenter(cellX, cellY);
  const dist = Math.min(
    c.x,
    WORLD_WIDTH - c.x,
    c.bottom,
    WORLD_HEIGHT - c.bottom,
  );
  return clamp01(1 - dist / FOREST_EDGE_BAND_PX);
}

/** 1 in world corners, 0 along edge midpoints and the interior. */
export function natureCornerFactor(cellX: number, cellY: number): number {
  const c = cellCenter(cellX, cellY);
  const nx = 1 - clamp01(Math.min(c.x, WORLD_WIDTH - c.x) / FOREST_CORNER_BAND_PX);
  const ny =
    1 -
    clamp01(Math.min(c.bottom, WORLD_HEIGHT - c.bottom) / FOREST_CORNER_BAND_PX);
  return clamp01(nx * ny);
}

/** World-px distance from the cell center to each side of the 1920×1080 rect. */
export function natureEdgeDistances(
  cellX: number,
  cellY: number,
): Record<NatureWorldEdge, number> {
  const c = cellCenter(cellX, cellY);
  return {
    left: c.x,
    right: WORLD_WIDTH - c.x,
    bottom: c.bottom,
    top: WORLD_HEIGHT - c.bottom,
  };
}

/** 1 on the world top edge, 0 below `FOREST_TOP_BAND_PX`. */
export function natureTopFactor(cellX: number, cellY: number): number {
  return clamp01(1 - natureEdgeDistances(cellX, cellY).top / FOREST_TOP_BAND_PX);
}

/** Outer / taper cells that sit in the upper forest belt. */
export function natureIsTopForestBelt(cellX: number, cellY: number): boolean {
  const zone = natureZone(cellX, cellY);
  if (zone !== "outer_forest" && zone !== "forest_transition") return false;
  return natureTopFactor(cellX, cellY) > 0.12;
}

/**
 * Top-only placement score. Corners stay denser than the upper center,
 * but the center still scores so wide holes can fill.
 */
export function natureTopForestScore(
  cellX: number,
  cellY: number,
  seed: number = FIELD_NATURE_DENSITY_SEED,
): number {
  const top = natureTopFactor(cellX, cellY);
  if (top <= 0) return 0;
  const corner = natureCornerFactor(cellX, cellY);
  const along = natureAlongEdge(cellX, cellY, seed);
  const center = 1 - Math.abs(cellCenter(cellX, cellY).x / WORLD_WIDTH - 0.5) * 2;
  const shape = 0.38 + 0.62 * Math.max(corner, 0.28 + 0.5 * center);
  return clamp01(
    top * (1 + FOREST_TOP_DENSITY_BOOST) * shape * (0.42 + 0.58 * along),
  );
}

/** Nearest side of the world rectangle in CSS/world space. */
export function natureNearestEdge(cellX: number, cellY: number): NatureWorldEdge {
  const distances = natureEdgeDistances(cellX, cellY);
  let best: NatureWorldEdge = "left";
  let min = distances.left;
  for (const edge of NATURE_WORLD_EDGES) {
    const dist = distances[edge];
    if (dist < min) {
      min = dist;
      best = edge;
    }
  }
  return best;
}

/**
 * Slow 0..1 variation along the nearest world side.
 * Different offsets per side so the four rims are not mirrors.
 */
export function natureAlongEdge(
  cellX: number,
  cellY: number,
  seed: number = FIELD_NATURE_DENSITY_SEED,
): number {
  const edge = natureNearestEdge(cellX, cellY);
  const c = cellCenter(cellX, cellY);
  const along =
    edge === "left" || edge === "right" ? c.bottom / 24 : c.x / 24;
  const offset = FOREST_SIDE_NOISE_OFFSET[edge];
  return natureValueNoise(along + offset.x, offset.y, seed + 4, FOREST_SIDE_ALONG_SCALE);
}

/**
 * Farm island, open meadow, taper belt, or perimeter wall.
 * Uses gameplay distance plus world-rectangle edgeFactor — not screenshot pixels.
 */
export function natureZone(cellX: number, cellY: number): NatureZone {
  if (natureGameplayDistance(cellX, cellY) <= ACTIVE_MAX_GAMEPLAY_DISTANCE) {
    return "active";
  }
  const edge = natureEdgeFactor(cellX, cellY);
  if (edge >= OUTER_FOREST_EDGE_MIN) return "outer_forest";
  if (edge >= FOREST_TRANSITION_EDGE_MIN) return "forest_transition";
  return "inner_clearing";
}

export function natureZoneAllowsStage(
  zone: NatureZone,
  stage: FieldNatureStage,
): boolean {
  return NATURE_ZONE_CONFIG[zone][stage] > 0;
}

export function natureZoneStageWeight(
  zone: NatureZone,
  stage: FieldNatureStage,
): number {
  return NATURE_ZONE_CONFIG[zone][stage];
}

export function natureZoneAllowsRock(
  zone: NatureZone,
  stage: FieldNatureStage,
): boolean {
  const key =
    stage === "small"
      ? "rockSmall"
      : stage === "medium"
        ? "rockMedium"
        : "rockLarge";
  return NATURE_ZONE_CONFIG[zone][key] > 0;
}

/**
 * Base forest chance from the zone map, before noise.
 * Corners of the outer wall get an extra boost.
 */
export function natureBaseDensity(cellX: number, cellY: number): number {
  const zone = natureZone(cellX, cellY);
  const corner = natureCornerFactor(cellX, cellY);
  let band = NATURE_ZONE_CONFIG[zone].density;
  if (zone === "outer_forest") {
    band = clamp01(band * (1 + FOREST_CORNER_BOOST * corner));
  }
  return band;
}

/**
 * 0 = keep the settlement open, 1 = strongest chance of nature.
 * Edge falloff plus blotches. Outer mass gets along-edge variation and
 * glades so the rim is a forest, not a fence. Corners stay dense.
 */
export function natureDensity(
  cellX: number,
  cellY: number,
  seed: number = FIELD_NATURE_DENSITY_SEED,
): number {
  const base = natureBaseDensity(cellX, cellY);
  const blotch = natureValueNoise(cellX, cellY, seed, 6.5);
  const blotchWide = natureValueNoise(cellX + 19, cellY - 11, seed + 17, 12);
  let density = base * (0.34 + 0.66 * blotch) * (0.48 + 0.52 * blotchWide);
  const zone = natureZone(cellX, cellY);
  const corner = natureCornerFactor(cellX, cellY);
  if (zone === "outer_forest") {
    const along = natureAlongEdge(cellX, cellY, seed);
    density *= 0.38 + 0.62 * along;
    const mass = natureValueNoise(cellX, cellY, seed + 44, FOREST_MASS_GAP_SCALE);
    if (corner < FOREST_CORNER_GAP_PROTECT && mass < FOREST_MASS_GAP_THRESHOLD) {
      density *= FOREST_MASS_GAP_KEEP + mass;
    }
  } else if (zone === "forest_transition" || zone === "inner_clearing") {
    const gap = natureValueNoise(cellX, cellY, seed + 91, 9);
    if (gap < 0.22) density *= 0.35 + gap;
  }
  return clamp01(density);
}

export function getSafePlacementBounds(extents: NatureSpriteExtents): {
  minX: number;
  maxX: number;
  minBottom: number;
  maxBottom: number;
} {
  const pad = NATURE_WORLD_INSET_PX;
  return {
    minX: extents.left + pad,
    maxX: WORLD_WIDTH - extents.right - pad,
    minBottom: extents.below + pad,
    maxBottom: WORLD_HEIGHT - extents.above - pad,
  };
}

export function naturePlantFitsWorld(
  plant: { x: number; bottom: number },
  extents: NatureSpriteExtents,
): boolean {
  const bounds = getSafePlacementBounds(extents);
  return (
    plant.x >= bounds.minX &&
    plant.x <= bounds.maxX &&
    plant.bottom >= bounds.minBottom &&
    plant.bottom <= bounds.maxBottom
  );
}

export function natureBoxFromPlant(
  plant: { x: number; bottom: number },
  extents: NatureSpriteExtents,
): NatureWorldBox {
  return {
    left: plant.x - extents.left,
    right: plant.x + extents.right,
    top: WORLD_HEIGHT - (plant.bottom + extents.above),
    bottom: WORLD_HEIGHT - (plant.bottom - extents.below),
  };
}

export function natureBoxFitsWorld(box: NatureWorldBox): boolean {
  const pad = NATURE_WORLD_INSET_PX;
  return (
    box.left >= pad &&
    box.right <= WORLD_WIDTH - pad &&
    box.top >= pad &&
    box.bottom <= WORLD_HEIGHT - pad
  );
}

/**
 * Clip a sprite's layout box to the 1920×1080 world.
 * Insets are in the art element's own border-box (not game-area).
 * Returns undefined when the layout is already inside the world.
 */
export function natureLayoutClipPath(
  plant: { x: number; bottom: number },
  layout: {
    offsetLeft: number;
    offsetBottom: number;
    width: number;
    height: number;
  },
): string | undefined {
  const layoutLeft = plant.x + layout.offsetLeft;
  const layoutRight = layoutLeft + layout.width;
  const layoutBottomFloor = plant.bottom + layout.offsetBottom;
  const layoutTopFloor = layoutBottomFloor + layout.height;
  const layoutTop = WORLD_HEIGHT - layoutTopFloor;
  const layoutBottom = WORLD_HEIGHT - layoutBottomFloor;
  const insetTop = Math.max(0, -layoutTop);
  const insetLeft = Math.max(0, -layoutLeft);
  const insetRight = Math.max(0, layoutRight - WORLD_WIDTH);
  const insetBottom = Math.max(0, layoutBottom - WORLD_HEIGHT);
  if (insetTop === 0 && insetLeft === 0 && insetRight === 0 && insetBottom === 0) {
    return undefined;
  }
  return `inset(${insetTop}px ${insetRight}px ${insetBottom}px ${insetLeft}px)`;
}

/** Flip-aware sprite box relative to the plant, plus a world-edge clip if needed. */
export function natureSpriteClipLayout(
  plant: { x: number; bottom: number },
  extents: NatureSpriteExtents,
): {
  left: number;
  bottom: number;
  width: number;
  height: number;
  clipPath: string | undefined;
} {
  const left = -extents.left;
  const bottom = -extents.below;
  const width = extents.left + extents.right;
  const height = extents.above + extents.below;
  return {
    left,
    bottom,
    width,
    height,
    clipPath: natureLayoutClipPath(plant, {
      offsetLeft: left,
      offsetBottom: bottom,
      width,
      height,
    }),
  };
}

export function cellDiamondWorldBox(
  cellX: number,
  cellY: number,
): NatureWorldBox {
  const c = cellCenter(cellX, cellY);
  return {
    left: c.x - ISO_TILE_HALF_WIDTH,
    right: c.x + ISO_TILE_HALF_WIDTH,
    top: WORLD_HEIGHT - (c.bottom + ISO_TILE_HALF_HEIGHT),
    bottom: WORLD_HEIGHT - (c.bottom - ISO_TILE_HALF_HEIGHT),
  };
}

function boxesOverlap(a: NatureWorldBox, b: NatureWorldBox): boolean {
  return a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
}

export function natureBoxHitsCells(
  box: NatureWorldBox,
  cells: readonly { cellX: number; cellY: number }[],
): boolean {
  return cells.some((cell) =>
    boxesOverlap(box, cellDiamondWorldBox(cell.cellX, cell.cellY)),
  );
}

export const NATURE_STAGE_SPACING: Record<FieldNatureStage, number> = {
  small: 3,
  medium: 2,
  large: 2,
};

export function natureStageSpacing(
  a: FieldNatureStage,
  b: FieldNatureStage,
): number {
  return Math.max(NATURE_STAGE_SPACING[a], NATURE_STAGE_SPACING[b]);
}

export const NATURE_PATH_CLEARANCE: Record<FieldNatureStage, number> = {
  small: 2,
  medium: 2,
  large: 3,
};

export const NATURE_PAD_CLEARANCE: Record<FieldNatureStage, number> = {
  small: 3,
  medium: 4,
  large: 6,
};

/** Chebyshev gap from a rock to a tree of this stage. */
export const NATURE_ROCK_GROVE_GAP: Record<FieldNatureStage, number> = {
  small: 1,
  medium: 1,
  large: 2,
};

export const NATURE_ROCK_NEAR_GROVE_CHANCE = 0.48;
export const NATURE_ROCK_NEAR_GROVE_RADIUS = 4;
