/**
 * Shared isometric field-raster planting.
 * Scale so bodyWidth fills the wrap width; feet (baseX/baseY) hit bottom-center.
 */

import type { CSSProperties } from "react";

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
): CSSProperties {
  const [boxW, boxH] = box;
  const scale = fieldRasterScale(boxW, asset);
  return {
    width: asset.nativeWidth * scale,
    height: asset.nativeHeight * scale,
    maxWidth: "none",
    maxHeight: "none",
    left: boxW / 2 - asset.baseX * scale,
    top: boxH - asset.baseY * scale,
  };
}
