/**
 * Kapitsa isometric map coordinates.
 *
 * A logical cell is a square. On screen it is a classic 2:1 diamond:
 * horizontal diagonal = TILE_WIDTH, vertical = TILE_HEIGHT, no CSS rotate.
 *
 * Cell space → field world (same X as FIELD_WORLD_X; Y is CSS `bottom`
 * from the 1080px world floor):
 *   world.x      = origin.x + (cellX - cellY) * (TILE_WIDTH / 2)
 *   world.bottom = origin.bottom - (cellX + cellY) * (TILE_HEIGHT / 2)
 *
 * +X is down-right, +Y is down-left. Cell (0, 0) is centered on the farm
 * cluster (world X = FIELD_SLOT_CENTER, planting line = --v3-field-lift).
 * Grid lives inside the fixed 1920×1080 world; viewport/camera do not
 * change cell or world coordinates.
 */

import type { CSSProperties } from "react";
import {
  FIELD_SLOT_CENTER,
  FIELD_VIEW_MOBILE,
  WORLD_HEIGHT,
  WORLD_WIDTH,
} from "@/lib/fieldWorld";

/** Horizontal diamond diagonal. 48px → ~9 cells across the 430px farm slot. */
export const ISO_TILE_WIDTH = 48;
/** Vertical diamond diagonal (2:1 isometric). */
export const ISO_TILE_HEIGHT = ISO_TILE_WIDTH / 2;

export const ISO_TILE_HALF_WIDTH = ISO_TILE_WIDTH / 2;
export const ISO_TILE_HALF_HEIGHT = ISO_TILE_HEIGHT / 2;

/** Screen aspect of one grid cell face (height / width). Always 1/2. */
export const GRID_CELL_FACE_ASPECT = ISO_TILE_HEIGHT / ISO_TILE_WIDTH;

/**
 * Top-face aspect of true-isometric (30°) tile rasters (height / width).
 * iso-tile.webp and stub-lot-field.webp are drawn in that projection.
 * The play grid is 2:1 dimetric, so those rasters must be scaled in Y
 * — never rotated — to share the cell diagonals.
 */
export const TRUE_ISO_FACE_ASPECT = 1 / Math.sqrt(3);

/**
 * Vertical scale that maps a 30° tile face onto a Kapitsa 2:1 cell.
 * Width stays on the cell's horizontal diagonal; no rotate / skew.
 */
export const GRID_PLATFORM_SCALE_Y =
  GRID_CELL_FACE_ASPECT / TRUE_ISO_FACE_ASPECT;

/**
 * Horizontal dual of GRID_PLATFORM_SCALE_Y. Keeps sprite height;
 * widens a 30° ground plane onto the 2:1 cell.
 */
export const GRID_ALIGN_SCALE_X =
  TRUE_ISO_FACE_ASPECT / GRID_CELL_FACE_ASPECT;

/**
 * Hairline raise of the pad face above the grass.
 * Smaller than PATH_TILE_HEIGHT — a thin tile, not a curb.
 * Applied only to the platform face, never to a building host.
 */
export const FIELD_PLATFORM_LIFT_PX = 2;

export function gridPlatformScaleY(
  assetFaceWidth: number,
  assetFaceHeight: number,
): number {
  if (assetFaceWidth <= 0 || assetFaceHeight <= 0) return 1;
  return GRID_CELL_FACE_ASPECT / (assetFaceHeight / assetFaceWidth);
}

/**
 * Screen outline of `cellDiamond` (and any N×N pad face).
 * Same polygon path tiles already clip to.
 */
export const GRID_CELL_DIAMOND_CLIP =
  "polygon(50% 0, 100% 50%, 50% 100%, 0 50%)";

export function gridPlatformFaceSize(cellsX: number, cellsY: number): {
  width: number;
  height: number;
} {
  return {
    width: cellsX * ISO_TILE_WIDTH,
    height: cellsY * ISO_TILE_HEIGHT,
  };
}

/** 30° source box that `scaleY(GRID_PLATFORM_SCALE_Y)` maps onto `gridPlatformFaceSize`. */
export function gridPlatformSourceSize(cellsX: number, cellsY: number): {
  width: number;
  height: number;
} {
  const width = cellsX * ISO_TILE_WIDTH;
  return {
    width,
    height: width * TRUE_ISO_FACE_ASPECT * (cellsY / cellsX),
  };
}

export type GridPlatformArtAsset = {
  nativeWidth: number;
  nativeHeight: number;
  faceWidth: number;
  faceCenterX: number;
  faceCenterY: number;
};

/**
 * 30° art → 2:1 grid axes. Origin is the ground / face contact.
 * Use on a sprite only — never on a host that also wraps other layers.
 */
export function getGridAlignTransform(
  originX: number,
  originY: number,
): CSSProperties {
  return {
    transform: `scaleY(${GRID_PLATFORM_SCALE_Y})`,
    transformOrigin: `${originX}px ${originY}px`,
  };
}

/** Same 30°→2:1 align without squashing height (for locks / lanterns). */
export function getGridAlignWidthTransform(
  originX: number,
  originY: number,
): CSSProperties {
  return {
    transform: `scaleX(${GRID_ALIGN_SCALE_X})`,
    transformOrigin: `${originX}px ${originY}px`,
  };
}

export type GridAlignMode = false | "y" | "x";

/**
 * Decorative pad sprite on a cell. Uniform size, then 30°→2:1 align
 * from the face center. No clip-path, no rotate.
 * `x` keeps height (stubs with locks); `y` is for flat pads.
 */
export function gridPlatformArtStyle(
  asset: GridPlatformArtAsset,
  cellsX: number,
  cellsY: number,
  align: GridAlignMode = "y",
): CSSProperties {
  const face = gridPlatformFaceSize(cellsX, cellsY);
  const scale =
    align === "x"
      ? face.height / (asset.faceWidth * TRUE_ISO_FACE_ASPECT)
      : face.width / asset.faceWidth;
  const width = asset.nativeWidth * scale;
  const height = asset.nativeHeight * scale;
  const originX = asset.faceCenterX * scale;
  const originY = asset.faceCenterY * scale;
  const alignTx =
    align === "x"
      ? getGridAlignWidthTransform(originX, originY)
      : align === "y"
        ? getGridAlignTransform(originX, originY)
        : {};
  return {
    width,
    height,
    left: -originX,
    bottom: -(height - originY) + FIELD_PLATFORM_LIFT_PX,
    ...alignTx,
  };
}

/**
 * CSS `bottom` of cell (0, 0)'s center. Matches `--v3-field-lift` (planting line).
 */
export const ISO_ORIGIN_BOTTOM = 72;

/** World X of cell (0, 0)'s center — farm-cluster center. */
export const ISO_ORIGIN_WORLD_X = FIELD_SLOT_CENTER;

export type IsoWorldPoint = {
  /** Field world X (same axis as FIELD_WORLD_X / --field-world-*-x). */
  x: number;
  /** CSS `bottom` in px from the bottom of the 1920×1080 world. */
  bottom: number;
};

export type IsoScreenPoint = {
  /** CSS `left` inside the viewport (world X minus camera X). */
  x: number;
  /** CSS `top` inside the viewport (world Y minus camera Y). */
  y: number;
};

export type IsoCell = {
  x: number;
  y: number;
};

export type IsoCellOffset = {
  /** Offset from the cell center along +X, in cell units (1 = one cell). */
  x?: number;
  /** Offset from the cell center along +Y, in cell units. */
  y?: number;
};

/** World position of cell-space point (x, y). Integers are cell centers. */
export function cellToWorld(cellX: number, cellY: number): IsoWorldPoint {
  return {
    x: ISO_ORIGIN_WORLD_X + (cellX - cellY) * ISO_TILE_HALF_WIDTH,
    bottom:
      ISO_ORIGIN_BOTTOM - (cellX + cellY) * ISO_TILE_HALF_HEIGHT,
  };
}

/** Center of integer cell (cellX, cellY). Same as cellToWorld for integers. */
export function cellCenter(cellX: number, cellY: number): IsoWorldPoint {
  return cellToWorld(cellX, cellY);
}

/**
 * Object seat on a cell: center plus optional offset in cell units.
 * `objectWorldFromCell(5, 3)` is where an object with cellX:5 cellY:3 sits.
 */
export function objectWorldFromCell(
  cellX: number,
  cellY: number,
  offset: IsoCellOffset = {},
): IsoWorldPoint {
  return cellToWorld(cellX + (offset.x ?? 0), cellY + (offset.y ?? 0));
}

export function worldToCell(point: IsoWorldPoint): IsoCell {
  const a = (point.x - ISO_ORIGIN_WORLD_X) / ISO_TILE_HALF_WIDTH;
  const b = (ISO_ORIGIN_BOTTOM - point.bottom) / ISO_TILE_HALF_HEIGHT;
  return {
    x: (a + b) / 2,
    y: (b - a) / 2,
  };
}

/** Nearest integer cell whose center is closest to a world point. */
export function nearestIsoCell(point: IsoWorldPoint): {
  cellX: number;
  cellY: number;
} {
  const cell = worldToCell(point);
  return {
    cellX: Math.round(cell.x),
    cellY: Math.round(cell.y),
  };
}

export function worldToScreen(
  point: IsoWorldPoint,
  cameraX: number,
  viewHeight: number,
  cameraY = Math.max(0, WORLD_HEIGHT - viewHeight),
): IsoScreenPoint {
  return {
    x: point.x - cameraX,
    y: WORLD_HEIGHT - point.bottom - cameraY,
  };
}

export function cellToScreen(
  cellX: number,
  cellY: number,
  cameraX: number,
  viewHeight: number,
  cameraY = Math.max(0, WORLD_HEIGHT - viewHeight),
): IsoScreenPoint {
  return worldToScreen(
    cellToWorld(cellX, cellY),
    cameraX,
    viewHeight,
    cameraY,
  );
}

/** CSS left/bottom for a world point inside `.game-area` (camera via CSS var). */
export function worldPointToCss(point: IsoWorldPoint): {
  left: string;
  bottom: string;
} {
  return {
    left: `calc(${point.x}px - var(--field-camera-x))`,
    bottom: `calc(${point.bottom}px + var(--field-world-y-shift))`,
  };
}

export type IsoDiamond = {
  north: IsoWorldPoint;
  east: IsoWorldPoint;
  south: IsoWorldPoint;
  west: IsoWorldPoint;
};

/** Four vertices of the diamond for integer cell (cellX, cellY). */
export function cellDiamond(cellX: number, cellY: number): IsoDiamond {
  return {
    north: cellToWorld(cellX - 0.5, cellY - 0.5),
    east: cellToWorld(cellX + 0.5, cellY - 0.5),
    south: cellToWorld(cellX + 0.5, cellY + 0.5),
    west: cellToWorld(cellX - 0.5, cellY + 0.5),
  };
}

function overlayY(bottom: number, areaHeight: number): number {
  return areaHeight - bottom;
}

/** Integer cell-index bounds covering the 1920×1080 world (padded). */
export function cellRangeForWorld(): {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
} {
  const corners: IsoWorldPoint[] = [
    { x: 0, bottom: 0 },
    { x: WORLD_WIDTH, bottom: 0 },
    { x: 0, bottom: WORLD_HEIGHT },
    { x: WORLD_WIDTH, bottom: WORLD_HEIGHT },
  ];
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const corner of corners) {
    const cell = worldToCell(corner);
    if (cell.x < minX) minX = cell.x;
    if (cell.x > maxX) maxX = cell.x;
    if (cell.y < minY) minY = cell.y;
    if (cell.y > maxY) maxY = cell.y;
  }
  return {
    minX: Math.floor(minX) - 2,
    maxX: Math.ceil(maxX) + 2,
    minY: Math.floor(minY) - 2,
    maxY: Math.ceil(maxY) + 2,
  };
}

function lineTo(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
): string {
  const r = (n: number) => Math.round(n * 10) / 10;
  return `M${r(x1)} ${r(y1)}L${r(x2)} ${r(y2)}`;
}

/**
 * SVG path of diamond edges covering the 1920×1080 world rect.
 * Overlay local coords: x = world X, y = CSS top.
 */
export function buildIsoGridPath(worldHeight: number = WORLD_HEIGHT): string {
  if (!(worldHeight > 0)) return "";
  const { minX, maxX, minY, maxY } = cellRangeForWorld();
  const parts: string[] = [];

  for (let x = minX; x <= maxX; x += 1) {
    const edge = x + 0.5;
    const a = cellToWorld(edge, minY);
    const b = cellToWorld(edge, maxY);
    parts.push(
      lineTo(
        a.x,
        overlayY(a.bottom, worldHeight),
        b.x,
        overlayY(b.bottom, worldHeight),
      ),
    );
  }
  for (let y = minY; y <= maxY; y += 1) {
    const edge = y + 0.5;
    const a = cellToWorld(minX, edge);
    const b = cellToWorld(maxX, edge);
    parts.push(
      lineTo(
        a.x,
        overlayY(a.bottom, worldHeight),
        b.x,
        overlayY(b.bottom, worldHeight),
      ),
    );
  }
  return parts.join("");
}

/** Farm-slot cells along a horizontal screen row (sanity for tile size). */
export const ISO_CELLS_ACROSS_FARM_SLOT =
  FIELD_VIEW_MOBILE / ISO_TILE_WIDTH;
