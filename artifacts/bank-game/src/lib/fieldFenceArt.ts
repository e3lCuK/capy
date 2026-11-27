/**
 * Plant the wooden fence so the middle post's ground contact sits
 * on the iso cell center. Rails are 30°-ish source art on a 2:1 grid:
 * a small clockwise rotate around that contact aligns the three posts
 * with the cell diagonals. Do not use 90° CSS rotate for facing —
 * `across` is a horizontal mirror of the same raster.
 */

import type { CSSProperties } from "react";
import {
  getSafePlacementBounds,
  natureBoxFromPlant,
  natureBoxFitsWorld,
  naturePlantFitsWorld,
  type NatureSpriteExtents,
  type NatureWorldBox,
} from "@/lib/fieldNatureDensity";
import { cellCenter } from "@/lib/isoGrid";

/** `along` follows +cellX (down-right); `across` is the +cellY mirror. */
export type FieldFenceFacing = "along" | "across";

export type FieldFenceAsset = {
  nativeWidth: number;
  nativeHeight: number;
  baseX: number;
  baseY: number;
  displayWidth: number;
};

/**
 * Clockwise degrees so the three-post ground line matches Kapitsa 2:1
 * (atan(0.5) ≈ 26.57°). Source posts sit at ~20.3°.
 */
export const FIELD_FENCE_ALIGN_ROTATE_DEG = 6.3;

/** Source raster after studio-black knockout. */
export const FIELD_FENCE_ALONG_ASSET: FieldFenceAsset = {
  nativeWidth: 1024,
  nativeHeight: 682,
  /** Ground contact under the middle post. */
  baseX: 492,
  baseY: 503,
  displayWidth: 60,
};

/**
 * Perpendicular facing. Uses the along raster until a second PNG exists.
 * Swap this object (and the component URL map) when that asset lands.
 */
export const FIELD_FENCE_ACROSS_ASSET: FieldFenceAsset = {
  ...FIELD_FENCE_ALONG_ASSET,
};

export const FIELD_FENCE_ASSETS: Record<FieldFenceFacing, FieldFenceAsset> = {
  along: FIELD_FENCE_ALONG_ASSET,
  across: FIELD_FENCE_ACROSS_ASSET,
};

export const FIELD_FENCE_DISPLAY_WIDTH = FIELD_FENCE_ALONG_ASSET.displayWidth;

/** Opaque studio-knockout box in native pixels — used for path/pad clearance. */
export const FIELD_FENCE_OPAQUE_BOX = {
  left: 49,
  top: 53,
  right: 983,
  bottom: 658,
} as const;

export function fieldFenceAsset(
  facing: FieldFenceFacing = "along",
): FieldFenceAsset {
  return FIELD_FENCE_ASSETS[facing] ?? FIELD_FENCE_ASSETS.along;
}

export function fieldFenceArtScale(
  facing: FieldFenceFacing = "along",
  scale = 1,
): number {
  const asset = fieldFenceAsset(facing);
  return (asset.displayWidth / asset.nativeWidth) * scale;
}

/** Mirror the along raster onto the +cellY diagonal. */
export function fenceFacingFlip(facing: FieldFenceFacing): boolean {
  return facing === "across";
}

function fenceAlignTransform(flip: boolean): string {
  const rotate = `rotate(${FIELD_FENCE_ALIGN_ROTATE_DEG}deg)`;
  return flip ? `scaleX(-1) ${rotate}` : rotate;
}

/** Host origin is the cell center; middle-post feet land on that point. */
export function fieldFenceArtStyle(
  facing: FieldFenceFacing = "along",
  scale = 1,
  flip = fenceFacingFlip(facing),
): CSSProperties {
  const asset = fieldFenceAsset(facing);
  const artScale = fieldFenceArtScale(facing, scale);
  const originX = asset.baseX * artScale;
  const originY = asset.baseY * artScale;
  return {
    width: asset.nativeWidth * artScale,
    height: asset.nativeHeight * artScale,
    left: -originX,
    bottom: -(asset.nativeHeight - asset.baseY) * artScale,
    transform: fenceAlignTransform(flip),
    transformOrigin: `${originX}px ${originY}px`,
  };
}

function fenceRotatedExtents(
  facing: FieldFenceFacing,
  flip: boolean,
  scale: number,
  box: { left: number; top: number; right: number; bottom: number },
): NatureSpriteExtents {
  const asset = fieldFenceAsset(facing);
  const artScale = fieldFenceArtScale(facing, scale);
  const th = (FIELD_FENCE_ALIGN_ROTATE_DEG * Math.PI) / 180;
  const cos = Math.cos(th);
  const sin = Math.sin(th);
  const corners: readonly [number, number][] = [
    [box.left - asset.baseX, box.top - asset.baseY],
    [box.right - asset.baseX, box.top - asset.baseY],
    [box.left - asset.baseX, box.bottom - asset.baseY],
    [box.right - asset.baseX, box.bottom - asset.baseY],
  ];
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const [dx, dy] of corners) {
    let x = dx * cos - dy * sin;
    const y = dx * sin + dy * cos;
    if (flip) x = -x;
    minX = Math.min(minX, x);
    maxX = Math.max(maxX, x);
    minY = Math.min(minY, y);
    maxY = Math.max(maxY, y);
  }
  return {
    left: -minX * artScale,
    right: maxX * artScale,
    above: -minY * artScale,
    below: maxY * artScale,
  };
}

export function fenceSpriteExtents(
  facing: FieldFenceFacing = "along",
  flip = fenceFacingFlip(facing),
  scale = 1,
): NatureSpriteExtents {
  const asset = fieldFenceAsset(facing);
  return fenceRotatedExtents(facing, flip, scale, {
    left: 0,
    top: 0,
    right: asset.nativeWidth,
    bottom: asset.nativeHeight,
  });
}

export function fenceClearanceExtents(
  facing: FieldFenceFacing = "along",
  flip = fenceFacingFlip(facing),
  scale = 1,
): NatureSpriteExtents {
  return fenceRotatedExtents(facing, flip, scale, FIELD_FENCE_OPAQUE_BOX);
}

export function fenceClearanceWorldBox(
  facing: FieldFenceFacing,
  cellX: number,
  cellY: number,
  flip = fenceFacingFlip(facing),
  scale = 1,
): NatureWorldBox {
  return natureBoxFromPlant(
    cellCenter(cellX, cellY),
    fenceClearanceExtents(facing, flip, scale),
  );
}

export function fenceSpriteWorldBox(
  facing: FieldFenceFacing,
  cellX: number,
  cellY: number,
  flip = fenceFacingFlip(facing),
  scale = 1,
): NatureWorldBox {
  return natureBoxFromPlant(
    cellCenter(cellX, cellY),
    fenceSpriteExtents(facing, flip, scale),
  );
}

export function fenceSeatFitsWorld(
  facing: FieldFenceFacing,
  cellX: number,
  cellY: number,
  flip = fenceFacingFlip(facing),
  scale = 1,
): boolean {
  const extents = fenceSpriteExtents(facing, flip, scale);
  const plant = cellCenter(cellX, cellY);
  return (
    naturePlantFitsWorld(plant, extents) &&
    natureBoxFitsWorld(natureBoxFromPlant(plant, extents))
  );
}

export function getFenceSafePlacementBounds(
  facing: FieldFenceFacing = "along",
  flip = fenceFacingFlip(facing),
  scale = 1,
) {
  return getSafePlacementBounds(fenceSpriteExtents(facing, flip, scale));
}
