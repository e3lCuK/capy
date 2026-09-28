/**
 * One-cell dirt path tile: flat top face + a short iso skirt.
 * Top stays on the cell plane (at or below object-pad tops).
 * PATH_TILE_HEIGHT is only the visible side drop toward the grass.
 */

import type { CSSProperties } from "react";
import {
  GRID_CELL_DIAMOND_CLIP,
  ISO_TILE_HEIGHT,
  ISO_TILE_WIDTH,
} from "@/lib/isoGrid";

export const PATH_TILE_ASSET = {
  nativeWidth: 1024,
  nativeHeight: 682,
  faceWidth: 811,
  faceCenterX: 510,
  faceCenterY: 323,
} as const;

export const PATH_TILE_FACE_WIDTH = ISO_TILE_WIDTH;
export const PATH_TILE_FACE_HEIGHT = ISO_TILE_HEIGHT;

/**
 * Visible side-face drop in CSS px.
 * Barely above the grass — a hairline slab, not a curb.
 * Farm object pads sit ~13px tall on a 2×2 iso tile.
 */
export const PATH_TILE_HEIGHT = 1.5;

export const PATH_TILE_SIDE_SE = "#c48a4e";
export const PATH_TILE_SIDE_SW = "#b07d40";

export const PATH_TILE_DIAMOND_CLIP = GRID_CELL_DIAMOND_CLIP;

export function pathTileArtScale(): number {
  return PATH_TILE_FACE_WIDTH / PATH_TILE_ASSET.faceWidth;
}

export function pathTileSlabHeight(): number {
  return PATH_TILE_FACE_HEIGHT + PATH_TILE_HEIGHT;
}

export function pathTileSlabClip(): string {
  const h = pathTileSlabHeight();
  const y = (n: number) => `${(n / h) * 100}%`;
  const mid = PATH_TILE_FACE_HEIGHT / 2;
  return `polygon(50% 0, 100% ${y(mid)}, 100% ${y(mid + PATH_TILE_HEIGHT)}, 50% 100%, 0 ${y(mid + PATH_TILE_HEIGHT)}, 0 ${y(mid)})`;
}

export function pathTileHostStyle(): CSSProperties {
  return {
    width: PATH_TILE_FACE_WIDTH,
    height: pathTileSlabHeight(),
    clipPath: pathTileSlabClip(),
  };
}

export function pathTileFaceStyle(): CSSProperties {
  return {
    width: PATH_TILE_FACE_WIDTH,
    height: PATH_TILE_FACE_HEIGHT,
    clipPath: PATH_TILE_DIAMOND_CLIP,
  };
}

/** Plant the sand face into the 48×24 diamond. */
export function pathTileArtStyle(): CSSProperties {
  const scale = pathTileArtScale();
  return {
    width: PATH_TILE_ASSET.nativeWidth * scale,
    height: PATH_TILE_ASSET.nativeHeight * scale,
    left: PATH_TILE_FACE_WIDTH / 2 - PATH_TILE_ASSET.faceCenterX * scale,
    top: PATH_TILE_FACE_HEIGHT / 2 - PATH_TILE_ASSET.faceCenterY * scale,
  };
}

function sideClip(
  ax: number,
  ay: number,
  bx: number,
  by: number,
  cy: number,
  dy: number,
): string {
  const w = PATH_TILE_FACE_WIDTH;
  const h = pathTileSlabHeight();
  const p = (x: number, y: number) => `${(x / w) * 100}% ${(y / h) * 100}%`;
  return `polygon(${p(ax, ay)}, ${p(bx, by)}, ${p(bx, cy)}, ${p(ax, dy)})`;
}

/** Front-right skirt. Hidden when the +X neighbor is also a path cell. */
export function pathTileSideSEStyle(): CSSProperties {
  const mid = PATH_TILE_FACE_HEIGHT / 2;
  const south = PATH_TILE_FACE_HEIGHT;
  return {
    clipPath: sideClip(
      PATH_TILE_FACE_WIDTH,
      mid,
      PATH_TILE_FACE_WIDTH / 2,
      south,
      south + PATH_TILE_HEIGHT,
      mid + PATH_TILE_HEIGHT,
    ),
    background: PATH_TILE_SIDE_SE,
  };
}

/** Front-left skirt. Hidden when the +Y neighbor is also a path cell. */
export function pathTileSideSWStyle(): CSSProperties {
  const mid = PATH_TILE_FACE_HEIGHT / 2;
  const south = PATH_TILE_FACE_HEIGHT;
  return {
    clipPath: sideClip(
      0,
      mid,
      PATH_TILE_FACE_WIDTH / 2,
      south,
      south + PATH_TILE_HEIGHT,
      mid + PATH_TILE_HEIGHT,
    ),
    background: PATH_TILE_SIDE_SW,
  };
}
