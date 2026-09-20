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

/** Same 36×46 wrap as the current field warehouse SVG. */
export const WAREHOUSE_DISPLAY_SIZE = [36, 46] as const;

/** True → field draws warehouse-field.png. Help modal stays SVG. */
export const WAREHOUSE_FIELD_RASTER_READY = true;

export type WarehouseFieldAssetLayout = FieldRasterAssetLayout;

export const WAREHOUSE_FIELD_ASSET: WarehouseFieldAssetLayout = {
  nativeWidth: 1024,
  nativeHeight: 1024,
  contentHeight: 996,
  bodyWidth: 693,
  baseX: 556,
  baseY: 1001,
};

export function warehouseFieldArtScale(): number {
  return fieldRasterScale(WAREHOUSE_DISPLAY_SIZE[0], WAREHOUSE_FIELD_ASSET);
}

export function warehouseFieldArtImageStyle(): CSSProperties {
  return fieldRasterImageStyle(WAREHOUSE_DISPLAY_SIZE, WAREHOUSE_FIELD_ASSET);
}
