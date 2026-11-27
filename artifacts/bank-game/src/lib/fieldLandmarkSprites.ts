/**
 * Visual keep-out for the mountain and pier rasters.
 * Nature props sit on the empty grass of those square wraps, never on
 * the visible triangle of art (rocks / water).
 */

import {
  MOUNTAIN_SCALE,
  MOUNTAIN_WORLD_ANCHOR,
  PIER_SCALE,
  PIER_WORLD_ANCHOR,
} from "@/lib/fieldIsoObjects";
import {
  MOUNTAIN_DISPLAY_SIZE,
  MOUNTAIN_VISUAL_OFFSET,
} from "@/lib/mountainFieldArt";
import { PIER_DISPLAY_SIZE, PIER_VISUAL_OFFSET } from "@/lib/pierFieldArt";
import { WORLD_HEIGHT, worldYFromBottom } from "@/lib/fieldWorld";
import { cellCenter } from "@/lib/isoGrid";

export type LandmarkWorldBox = {
  left: number;
  top: number;
  right: number;
  bottom: number;
};

/** Small trunk pad — not a lawn around the whole PNG square. */
export const LANDMARK_SPRITE_PAD_PX = 16;
/** Kept for callers; keep-out is the art triangle, not a canopy AABB. */
export const LANDMARK_TREE_CANOPY_PX = 82;
/**
 * Mountain art fills the top-right of its wrap (nx - ny above this).
 * Empty grass is the bottom-left of the square.
 */
export const LANDMARK_MOUNTAIN_DIAGONAL = 0.22;
/**
 * Pier art fills the bottom-left of its wrap (ny - nx above this).
 * Empty grass is the top-right of the square.
 */
export const LANDMARK_PIER_DIAGONAL = 0.06;

function unscaledWrapBox(
  anchor: { x: number; bottom: number },
  size: readonly [number, number],
  offset: { x: number; y: number },
): LandmarkWorldBox {
  const [width, height] = size;
  const originX = anchor.x;
  const originY = worldYFromBottom(anchor.bottom);
  const left = originX - width / 2 + offset.x;
  const top = originY - height + offset.y;
  return {
    left,
    top,
    right: left + width,
    bottom: top + height,
  };
}

function scaleBoxAround(
  box: LandmarkWorldBox,
  originX: number,
  originY: number,
  scale: number,
): LandmarkWorldBox {
  const sx = (x: number) => originX + scale * (x - originX);
  const sy = (y: number) => originY + scale * (y - originY);
  const xs = [sx(box.left), sx(box.right)];
  const ys = [sy(box.top), sy(box.bottom)];
  return {
    left: Math.min(...xs),
    right: Math.max(...xs),
    top: Math.min(...ys),
    bottom: Math.max(...ys),
  };
}

/** Mountain raster after host scale, in world CSS (top-left origin). */
export function mountainSpriteWorldBox(): LandmarkWorldBox {
  const unscaled = unscaledWrapBox(
    MOUNTAIN_WORLD_ANCHOR,
    MOUNTAIN_DISPLAY_SIZE,
    MOUNTAIN_VISUAL_OFFSET,
  );
  return scaleBoxAround(
    unscaled,
    MOUNTAIN_WORLD_ANCHOR.x,
    worldYFromBottom(MOUNTAIN_WORLD_ANCHOR.bottom),
    MOUNTAIN_SCALE,
  );
}

/** Pier raster after host scale, in world CSS (top-left origin). */
export function pierSpriteWorldBox(): LandmarkWorldBox {
  const unscaled = unscaledWrapBox(
    PIER_WORLD_ANCHOR,
    PIER_DISPLAY_SIZE,
    PIER_VISUAL_OFFSET,
  );
  return scaleBoxAround(
    unscaled,
    PIER_WORLD_ANCHOR.x,
    worldYFromBottom(PIER_WORLD_ANCHOR.bottom),
    PIER_SCALE,
  );
}

function pointInExpandedBox(
  x: number,
  cssY: number,
  box: LandmarkWorldBox,
  pad: number,
): { nx: number; ny: number } | null {
  const width = box.right - box.left;
  const height = box.bottom - box.top;
  if (width <= 0 || height <= 0) return null;
  const nx = (x - box.left) / width;
  const ny = (cssY - box.top) / height;
  const px = pad / width;
  const py = pad / height;
  if (nx < -px || nx > 1 + px || ny < -py || ny > 1 + py) return null;
  return { nx, ny };
}

function pointHitsMountainArt(
  x: number,
  cssY: number,
  pad: number,
): boolean {
  const n = pointInExpandedBox(x, cssY, mountainSpriteWorldBox(), pad);
  if (!n) return false;
  return n.nx - n.ny > LANDMARK_MOUNTAIN_DIAGONAL;
}

function pointHitsPierArt(x: number, cssY: number, pad: number): boolean {
  const n = pointInExpandedBox(x, cssY, pierSpriteWorldBox(), pad);
  if (!n) return false;
  return n.ny - n.nx > LANDMARK_PIER_DIAGONAL;
}

/**
 * True when the plant point sits on the visible mountain or pier art.
 * Empty corners of those square wraps are legal grass.
 */
export function cellOverlapsLandmarkSprite(
  cellX: number,
  cellY: number,
  opts: { canopyPx?: number; padPx?: number } = {},
): boolean {
  const pad = opts.padPx ?? LANDMARK_SPRITE_PAD_PX;
  const c = cellCenter(cellX, cellY);
  const cssY = WORLD_HEIGHT - c.bottom;
  if (pointHitsMountainArt(c.x, cssY, pad) || pointHitsPierArt(c.x, cssY, pad)) {
    return true;
  }
  const canopy = opts.canopyPx ?? 0;
  if (canopy <= 0) return false;
  const reach = Math.max(pad, Math.round(canopy * 0.35));
  return (
    pointHitsMountainArt(c.x, cssY - canopy, reach) ||
    pointHitsPierArt(c.x, cssY - canopy, reach) ||
    pointHitsMountainArt(c.x - canopy * 0.45, cssY - canopy * 0.55, reach) ||
    pointHitsPierArt(c.x - canopy * 0.45, cssY - canopy * 0.55, reach) ||
    pointHitsMountainArt(c.x + canopy * 0.45, cssY - canopy * 0.55, reach) ||
    pointHitsPierArt(c.x + canopy * 0.45, cssY - canopy * 0.55, reach)
  );
}

/**
 * True when any part of a sprite layout box sits on mountain rocks
 * or pier water/deck. Planting on the empty wrap grass is still legal
 * when the canopy stays off the art.
 */
export function natureBoxOverlapsLandmarkSprite(
  box: { left: number; top: number; right: number; bottom: number },
  opts: { padPx?: number } = {},
): boolean {
  const pad = opts.padPx ?? LANDMARK_SPRITE_PAD_PX;
  const width = box.right - box.left;
  const height = box.bottom - box.top;
  if (width <= 0 || height <= 0) return false;
  const us = [0, 0.2, 0.4, 0.6, 0.8, 1];
  const vs = [0, 0.15, 0.35, 0.55, 0.8, 1];
  for (const u of us) {
    for (const v of vs) {
      const x = box.left + width * u;
      const cssY = box.top + height * v;
      if (pointHitsMountainArt(x, cssY, pad) || pointHitsPierArt(x, cssY, pad)) {
        return true;
      }
    }
  }
  return false;
}
