/**
 * Shared isometric field-raster planting.
 * Scale so bodyWidth fills the wrap width; feet (baseX/baseY) hit bottom-center.
 */

import type { CSSProperties } from "react";
import { plantRasterOnTileCenter } from "@/lib/objectGroundAnchors";

export type FieldRasterAssetLayout = {
  nativeWidth: number;
  nativeHeight: number;
  contentHeight: number;
  bodyWidth: number;
  baseX: number;
  baseY: number;
};

export function fieldRasterScale(
  boxWidth: number,
  asset: FieldRasterAssetLayout,
): number {
  return boxWidth / asset.bodyWidth;
}

export function fieldRasterImageStyle(
  box: readonly [number, number],
  asset: FieldRasterAssetLayout,
  tileCenter?: { x: number; y: number },
): CSSProperties {
  const [boxW, boxH] = box;
  const scale = fieldRasterScale(boxW, asset);
  const tile = tileCenter ?? { x: boxW / 2, y: boxH };
  return {
    width: asset.nativeWidth * scale,
    height: asset.nativeHeight * scale,
    maxWidth: "none",
    maxHeight: "none",
    ...plantRasterOnTileCenter(tile, scale, {
      x: asset.baseX,
      y: asset.baseY,
    }),
  };
}
