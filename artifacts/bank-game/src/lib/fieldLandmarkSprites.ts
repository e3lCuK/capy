/**
 * Visual keep-out for the mountain and pier rasters.
 * Nature props sit beside these sprites, never on them.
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

/** Extra grass around the scaled sprite so canopies do not clip the art. */
export const LANDMARK_SPRITE_PAD_PX = 28;
/** Tallest grove pine, used as upward keep-out from the cell base. */
export const LANDMARK_TREE_CANOPY_PX = 82;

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

function boxesOverlap(a: LandmarkWorldBox, b: LandmarkWorldBox): boolean {
  return a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
}

/**
 * True when a planted cell (base plus optional canopy) sits on the
 * mountain or pier sprite.
 */
export function cellOverlapsLandmarkSprite(
  cellX: number,
  cellY: number,
  opts: { canopyPx?: number; padPx?: number } = {},
): boolean {
  const pad = opts.padPx ?? LANDMARK_SPRITE_PAD_PX;
  const canopy = opts.canopyPx ?? 0;
  const c = cellCenter(cellX, cellY);
  const cssY = WORLD_HEIGHT - c.bottom;
  const plant: LandmarkWorldBox = {
    left: c.x - pad,
    right: c.x + pad,
    top: cssY - canopy,
    bottom: cssY + pad,
  };
  return (
    boxesOverlap(plant, mountainSpriteWorldBox()) ||
    boxesOverlap(plant, pierSpriteWorldBox())
  );
}
