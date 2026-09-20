/**
 * Field yard raster.
 * Does not move cellX/cellY, YARD_SCALE, or the ground anchor.
 */

import type { CSSProperties } from "react";
import {
  fieldRasterImageStyle,
  fieldRasterScale,
  type FieldRasterAssetLayout,
} from "@/lib/fieldRasterArt";

/** Same 52×44 wrap as the current field yard SVG. */
export const DVORISHCHE_DISPLAY_SIZE = [52, 44] as const;

/** True → field draws dvorishche-field.png. */
export const DVORISHCHE_FIELD_RASTER_READY = true;

export type DvorishcheFieldAssetLayout = FieldRasterAssetLayout;

export const DVORISHCHE_FIELD_ASSET: DvorishcheFieldAssetLayout = {
  nativeWidth: 1024,
  nativeHeight: 1024,
  contentHeight: 860,
  bodyWidth: 995,
  baseX: 519,
  baseY: 948,
};

export function dvorishcheFieldArtScale(): number {
  return fieldRasterScale(DVORISHCHE_DISPLAY_SIZE[0], DVORISHCHE_FIELD_ASSET);
}

export function dvorishcheFieldArtImageStyle(): CSSProperties {
  return fieldRasterImageStyle(DVORISHCHE_DISPLAY_SIZE, DVORISHCHE_FIELD_ASSET);
}
