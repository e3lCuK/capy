/**
 * Field mountain raster — landscape in the world top-right.
 * Spans several iso cells. Does not move existing farm objects.
 */

import type { CSSProperties } from "react";
import {
  fieldRasterImageStyle,
  fieldRasterScale,
  type FieldRasterAssetLayout,
} from "@/lib/fieldRasterArt";

/** ~8 cell widths (48px tile). Raster is clipped to this wrap. */
export const MOUNTAIN_DISPLAY_SIZE = [384, 330] as const;

/**
 * Local art shift from the WORLD top-right anchor (1920, 0).
 * Host origin is wrap bottom-center, so unshifted wrap sits above/right
 * of the world. Top-left WORLD Y grows downward: x < 0 left, y > 0 down.
 * Values equal wrap half-width / height so the wrap fills the top-right
 * of WORLD without moving the anchor.
 */
export const MOUNTAIN_VISUAL_OFFSET = {
  x: -MOUNTAIN_DISPLAY_SIZE[0] / 2,
  y: MOUNTAIN_DISPLAY_SIZE[1],
} as const;

export type MountainFieldAssetLayout = FieldRasterAssetLayout;

export const MOUNTAIN_FIELD_ASSET: MountainFieldAssetLayout = {
  nativeWidth: 1024,
  nativeHeight: 853,
  contentHeight: 812,
  bodyWidth: 887,
  baseX: 547,
  baseY: 835,
};

export function mountainFieldArtScale(): number {
  return fieldRasterScale(MOUNTAIN_DISPLAY_SIZE[0], MOUNTAIN_FIELD_ASSET);
}

export function mountainFieldArtImageStyle(): CSSProperties {
  return fieldRasterImageStyle(MOUNTAIN_DISPLAY_SIZE, MOUNTAIN_FIELD_ASSET);
}
