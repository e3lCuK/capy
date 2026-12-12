/**
 * Field warehouse raster.
 * Does not move cellX/cellY, WAREHOUSE_SCALE, or the ground anchor.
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

/** Same 36×46 wrap as the field warehouse. */
export const WAREHOUSE_DISPLAY_SIZE = [36, 46] as const;

export type WarehouseFieldAssetLayout = FieldRasterAssetLayout;

export const WAREHOUSE_FIELD_ASSET: WarehouseFieldAssetLayout = {
  nativeWidth: 512,
  nativeHeight: 512,
  contentHeight: 489,
  bodyWidth: 346.5,
  baseX: OBJECT_GROUND_ANCHORS.warehouse.x,
  baseY: OBJECT_GROUND_ANCHORS.warehouse.y,
};

export function warehouseFieldArtScale(): number {
  return fieldRasterScale(WAREHOUSE_DISPLAY_SIZE[0], WAREHOUSE_FIELD_ASSET);
}

export function warehouseFieldArtImageStyle(
  tileCenter?: { x: number; y: number },
): CSSProperties {
  const [boxW, boxH] = WAREHOUSE_DISPLAY_SIZE;
  return fieldRasterImageStyle(
    WAREHOUSE_DISPLAY_SIZE,
    WAREHOUSE_FIELD_ASSET,
    padPlantPoint(tileCenter ?? { x: boxW / 2, y: boxH }),
  );
}
