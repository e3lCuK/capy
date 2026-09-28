/**
 * Active / inactive cells on the existing isometric grid.
 * Zone lives in cell space (not viewport pixels). Camera does not resize it.
 *
 * Shape: Chebyshev square of radius R with corners cut so the silhouette
 * is an 8-sided polygon of whole diamonds — a faceted circle, not a disc.
 */

import { WORLD_HEIGHT, WORLD_SAFE_MARGIN, WORLD_WIDTH } from "@/lib/fieldWorld";
import {
  cellCenter,
  cellDiamond,
  cellRangeForWorld,
  nearestIsoCell,
} from "@/lib/isoGrid";

/**
 * Active-zone radius in **cell steps** from ACTIVE_ZONE_CENTER.
 * Raise to grow the buildable island; lower to shrink it.
 * Does not change WORLD, camera, or object seats.
 */
export const ACTIVE_ZONE_RADIUS = 16;

/** Cell nearest the 1920×1080 world center (farm cluster sits here). */
export const ACTIVE_ZONE_CENTER = nearestIsoCell({
  x: WORLD_WIDTH / 2,
  bottom: WORLD_HEIGHT / 2,
});

/**
 * Manhattan cap that cuts the Chebyshev square into a regular-ish octagon.
 * Derived from radius so only ACTIVE_ZONE_RADIUS needs editing.
 */
export const ACTIVE_ZONE_MANHATTAN_CAP = Math.floor(
  ACTIVE_ZONE_RADIUS * Math.SQRT2,
);

function overlayY(bottom: number, worldHeight: number): number {
  return worldHeight - bottom;
}

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

/** True when the cell-center sits inside the WORLD rectangle. */
export function isWorldCell(cellX: number, cellY: number): boolean {
  const c = cellCenter(cellX, cellY);
  return (
    c.x >= 0 &&
    c.x <= WORLD_WIDTH &&
    c.bottom >= 0 &&
    c.bottom <= WORLD_HEIGHT
  );
}

/**
 * Whether integer cell (cellX, cellY) is inside the central buildable island.
 * Whole cells only — never splits a diamond.
 */
export function isCellActive(cellX: number, cellY: number): boolean {
  const dx = Math.abs(cellX - ACTIVE_ZONE_CENTER.cellX);
  const dy = Math.abs(cellY - ACTIVE_ZONE_CENTER.cellY);
  if (dx > ACTIVE_ZONE_RADIUS || dy > ACTIVE_ZONE_RADIUS) return false;
  return dx + dy <= ACTIVE_ZONE_MANHATTAN_CAP;
}

/**
 * Inactive grass around the island where logs and stumps may sit.
 * Stays on the world, off the buildable octagon, and not at the far corners.
 */
export const OUTER_PROP_RADIUS = ACTIVE_ZONE_RADIUS + 6;

export function isOuterGrassCell(cellX: number, cellY: number): boolean {
  if (!isWorldCell(cellX, cellY) || isCellActive(cellX, cellY)) return false;
  const dx = Math.abs(cellX - ACTIVE_ZONE_CENTER.cellX);
  const dy = Math.abs(cellY - ACTIVE_ZONE_CENTER.cellY);
  if (Math.max(dx, dy) > OUTER_PROP_RADIUS) return false;
  const c = cellCenter(cellX, cellY);
  return (
    c.x >= WORLD_SAFE_MARGIN &&
    c.x <= WORLD_WIDTH - WORLD_SAFE_MARGIN &&
    c.bottom >= WORLD_SAFE_MARGIN &&
    c.bottom <= WORLD_HEIGHT - WORLD_SAFE_MARGIN
  );
}

/**
 * Left/right flanks of the island in screen X — not the near/far tips.
 * Medium and large grove trees sit here.
 */
export const SIDE_GRASS_AXIS_MIN = 8;

export function isSideGrassCell(cellX: number, cellY: number): boolean {
  if (!isOuterGrassCell(cellX, cellY)) return false;
  const axis = Math.abs(
    cellX -
      cellY -
      (ACTIVE_ZONE_CENTER.cellX - ACTIVE_ZONE_CENTER.cellY),
  );
  return axis >= SIDE_GRASS_AXIS_MIN;
}

export function forEachWorldCell(
  fn: (cellX: number, cellY: number) => void,
): void {
  const { minX, maxX, minY, maxY } = cellRangeForWorld();
  for (let cellX = minX; cellX <= maxX; cellX += 1) {
    for (let cellY = minY; cellY <= maxY; cellY += 1) {
      if (!isWorldCell(cellX, cellY)) continue;
      fn(cellX, cellY);
    }
  }
}

export type ActiveZoneStats = {
  active: number;
  inactive: number;
};

export function activeZoneStats(): ActiveZoneStats {
  let active = 0;
  let inactive = 0;
  forEachWorldCell((cellX, cellY) => {
    if (isCellActive(cellX, cellY)) active += 1;
    else inactive += 1;
  });
  return { active, inactive };
}

function diamondPath(cellX: number, cellY: number, worldHeight: number): string {
  const d = cellDiamond(cellX, cellY);
  const pt = (p: { x: number; bottom: number }) =>
    `${round1(p.x)} ${round1(overlayY(p.bottom, worldHeight))}`;
  return `M${pt(d.north)}L${pt(d.east)}L${pt(d.south)}L${pt(d.west)}Z`;
}

const EDGE_NEIGHBORS: ReadonlyArray<{
  dx: number;
  dy: number;
  a: "north" | "east" | "south" | "west";
  b: "north" | "east" | "south" | "west";
}> = [
  { dx: 0, dy: -1, a: "north", b: "east" },
  { dx: 1, dy: 0, a: "east", b: "south" },
  { dx: 0, dy: 1, a: "south", b: "west" },
  { dx: -1, dy: 0, a: "west", b: "north" },
];

function outlineSegment(
  cellX: number,
  cellY: number,
  a: "north" | "east" | "south" | "west",
  b: "north" | "east" | "south" | "west",
  worldHeight: number,
): string {
  const d = cellDiamond(cellX, cellY);
  const pa = d[a];
  const pb = d[b];
  return `M${round1(pa.x)} ${round1(overlayY(pa.bottom, worldHeight))}L${round1(pb.x)} ${round1(overlayY(pb.bottom, worldHeight))}`;
}

export type ActiveZoneOverlayPaths = {
  active: string;
  inactive: string;
  outline: string;
};

/** SVG paths in overlay space (x = world X, y = CSS top). */
export function buildActiveZoneOverlayPaths(
  worldHeight: number = WORLD_HEIGHT,
): ActiveZoneOverlayPaths {
  if (!(worldHeight > 0)) {
    return { active: "", inactive: "", outline: "" };
  }
  const activeParts: string[] = [];
  const inactiveParts: string[] = [];
  const outlineParts: string[] = [];
  forEachWorldCell((cellX, cellY) => {
    const path = diamondPath(cellX, cellY, worldHeight);
    if (isCellActive(cellX, cellY)) {
      activeParts.push(path);
      for (const edge of EDGE_NEIGHBORS) {
        if (!isCellActive(cellX + edge.dx, cellY + edge.dy)) {
          outlineParts.push(
            outlineSegment(cellX, cellY, edge.a, edge.b, worldHeight),
          );
        }
      }
    } else {
      inactiveParts.push(path);
    }
  });
  return {
    active: activeParts.join(""),
    inactive: inactiveParts.join(""),
    outline: outlineParts.join(""),
  };
}
