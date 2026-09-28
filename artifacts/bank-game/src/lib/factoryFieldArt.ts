/**
 * Field factory raster — one isometric mill.
 * Does not move cellX/cellY, FACTORY_SCALE, or the ground anchor.
 */

import type { CSSProperties } from "react";
import {
  OBJECT_GROUND_ANCHORS,
  padPlantPoint,
  plantRasterOnTileCenter,
} from "@/lib/objectGroundAnchors";

/** Same 52×44 wrap as the previous field factory SVG. */
export const FACTORY_DISPLAY_SIZE = [52, 44] as const;

export type FactoryFieldAssetLayout = {
  nativeWidth: number;
  nativeHeight: number;
  contentHeight: number;
  /** Visible assembly width, analogous to tree canopy / vault body. */
  bodyWidth: number;
  /** Foot / base pixel that sits on the field anchor. */
  baseX: number;
  baseY: number;
};

export const FACTORY_FIELD_ASSET: FactoryFieldAssetLayout = {
  nativeWidth: 1024,
  nativeHeight: 1024,
  contentHeight: 909,
  bodyWidth: 851,
  baseX: OBJECT_GROUND_ANCHORS.factory.x,
  baseY: OBJECT_GROUND_ANCHORS.factory.y,
};

export function factoryFieldArtScale(): number {
  return FACTORY_DISPLAY_SIZE[0] / FACTORY_FIELD_ASSET.bodyWidth;
}

/** Place the raster so objectScreen + groundAnchor * artScale = tileCenter. */
export function factoryFieldArtImageStyle(
  tileCenter?: { x: number; y: number },
): CSSProperties {
  const [boxW, boxH] = FACTORY_DISPLAY_SIZE;
  const asset = FACTORY_FIELD_ASSET;
  const scale = factoryFieldArtScale();
  const tile = padPlantPoint(tileCenter ?? { x: boxW / 2, y: boxH }, "factory");
  return {
    width: asset.nativeWidth * scale,
    height: asset.nativeHeight * scale,
    maxWidth: "none",
    maxHeight: "none",
    ...plantRasterOnTileCenter(tile, scale, OBJECT_GROUND_ANCHORS.factory),
  };
}
