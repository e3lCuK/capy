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
import {
  OBJECT_GROUND_ANCHORS,
  padPlantPoint,
} from "@/lib/objectGroundAnchors";

/** Same 52×44 wrap as the current field yard SVG. */
export const DVORISHCHE_DISPLAY_SIZE = [52, 44] as const;

/** True → field draws dvorishche-field.webp. */
export const DVORISHCHE_FIELD_RASTER_READY = true;

export type DvorishcheFieldAssetLayout = FieldRasterAssetLayout;

export const DVORISHCHE_FIELD_ASSET: DvorishcheFieldAssetLayout = {
  nativeWidth: 1024,
  nativeHeight: 1024,
  contentHeight: 860,
  bodyWidth: 995,
  baseX: OBJECT_GROUND_ANCHORS.yard.x,
  baseY: OBJECT_GROUND_ANCHORS.yard.y,
};

export function dvorishcheFieldArtScale(): number {
  return fieldRasterScale(DVORISHCHE_DISPLAY_SIZE[0], DVORISHCHE_FIELD_ASSET);
}

export function dvorishcheFieldArtImageStyle(
  tileCenter?: { x: number; y: number },
): CSSProperties {
  const [boxW, boxH] = DVORISHCHE_DISPLAY_SIZE;
  return fieldRasterImageStyle(
    DVORISHCHE_DISPLAY_SIZE,
    DVORISHCHE_FIELD_ASSET,
    padPlantPoint(tileCenter ?? { x: boxW / 2, y: boxH }),
  );
}
