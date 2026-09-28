/**
 * Stage I apple tree — one clean raster, no baked-in apples.
 * Does not move cellX/cellY, APPLE_TREE_SCALE, or the ground anchor.
 */

import type { CSSProperties } from "react";
import { TREE_DISPLAY_SIZE } from "@/components/TreeSVG";
import {
  OBJECT_GROUND_ANCHORS,
  padPlantPoint,
  plantRasterOnTileCenter,
} from "@/lib/objectGroundAnchors";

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
  contentHeight: 984,
  canopyWidth: 860,
  trunkX: OBJECT_GROUND_ANCHORS.appleTree.x,
  trunkY: OBJECT_GROUND_ANCHORS.appleTree.y,
};

/** On-screen canopy width inside the existing 52×62 tree box. */
export const APPLE_TREE_STAGE1_CANOPY_PX = TREE_DISPLAY_SIZE[0];

export function appleTreeStage1Scale(): number {
  return APPLE_TREE_STAGE1_CANOPY_PX / APPLE_TREE_STAGE1_ASSET.canopyWidth;
}

/** Place the raster so objectScreen + groundAnchor * artScale = tileCenter. */
export function appleTreeStage1ImageStyle(
  tileCenter?: { x: number; y: number },
): CSSProperties {
  const [boxW, boxH] = TREE_DISPLAY_SIZE;
  const asset = APPLE_TREE_STAGE1_ASSET;
  const scale = appleTreeStage1Scale();
  const tile = padPlantPoint(tileCenter ?? { x: boxW / 2, y: boxH });
  return {
    width: asset.nativeWidth * scale,
    height: asset.nativeHeight * scale,
    maxWidth: "none",
    maxHeight: "none",
    ...plantRasterOnTileCenter(tile, scale, OBJECT_GROUND_ANCHORS.appleTree),
  };
}
