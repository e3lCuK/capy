/**
 * Field pier raster — landscape in the world bottom-left.
 * Spans several iso cells. Does not move existing farm objects.
 */

import type { CSSProperties } from "react";
import {
  fieldRasterImageStyle,
  fieldRasterScale,
  type FieldRasterAssetLayout,
} from "@/lib/fieldRasterArt";

/** ~8 cell widths (48px tile). Art may overflow the wrap. */
export const PIER_DISPLAY_SIZE = [384, 330] as const;

/**
 * Local art shift from the WORLD bottom-left anchor (0, 1080).
 * Host origin is wrap bottom-center, so unshifted wrap hangs left of x=0.
 * Shift right by half wrap width so the wrap sits inside WORLD.
 * Art already grows up from the world floor — no Y shift.
 */
export const PIER_VISUAL_OFFSET = {
  x: PIER_DISPLAY_SIZE[0] / 2,
  y: 0,
} as const;

export type PierFieldAssetLayout = FieldRasterAssetLayout;

export const PIER_FIELD_ASSET: PierFieldAssetLayout = {
  nativeWidth: 1024,
  nativeHeight: 853,
  contentHeight: 815,
  bodyWidth: 1010,
  baseX: 516,
  baseY: 824,
};

export function pierFieldArtScale(): number {
  return fieldRasterScale(PIER_DISPLAY_SIZE[0], PIER_FIELD_ASSET);
}

export function pierFieldArtImageStyle(): CSSProperties {
  return fieldRasterImageStyle(PIER_DISPLAY_SIZE, PIER_FIELD_ASSET);
}
