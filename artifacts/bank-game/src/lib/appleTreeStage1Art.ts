/**
 * Stage I apple tree — one clean raster, no baked-in apples.
 * Does not move cellX/cellY, APPLE_TREE_SCALE, or the ground anchor.
 */

import type { CSSProperties } from "react";
import { TREE_DISPLAY_SIZE } from "@/components/TreeSVG";

export type AppleTreeStage1AssetLayout = {
  nativeWidth: number;
  nativeHeight: number;
  contentHeight: number;
  canopyWidth: number;
  /** Trunk / base pixel that sits on the field anchor. */
  trunkX: number;
  trunkY: number;
};

export const APPLE_TREE_STAGE1_ASSET: AppleTreeStage1AssetLayout = {
  nativeWidth: 1024,
  nativeHeight: 1024,
  contentHeight: 978,
  canopyWidth: 808,
  trunkX: 508,
  trunkY: 991,
};

/** On-screen canopy width inside the existing 52×62 tree box. */
export const APPLE_TREE_STAGE1_CANOPY_PX = TREE_DISPLAY_SIZE[0];

export function appleTreeStage1Scale(): number {
  return APPLE_TREE_STAGE1_CANOPY_PX / APPLE_TREE_STAGE1_ASSET.canopyWidth;
}

/** Place the raster so its trunk base hits the existing 52×62 box bottom-center. */
export function appleTreeStage1ImageStyle(): CSSProperties {
  const [boxW, boxH] = TREE_DISPLAY_SIZE;
  const asset = APPLE_TREE_STAGE1_ASSET;
  const scale = appleTreeStage1Scale();
  return {
    width: asset.nativeWidth * scale,
    height: asset.nativeHeight * scale,
    maxWidth: "none",
    maxHeight: "none",
    left: boxW / 2 - asset.trunkX * scale,
    top: boxH - asset.trunkY * scale,
  };
}
