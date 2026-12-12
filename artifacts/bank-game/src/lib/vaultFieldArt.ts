/**
 * Field vault raster — one isometric safe + crates.
 * Does not move cellX/cellY, SAFE_SCALE, or the ground anchor.
 */

import type { CSSProperties } from "react";
import {
  OBJECT_GROUND_ANCHORS,
  padPlantPoint,
  plantRasterOnTileCenter,
} from "@/lib/objectGroundAnchors";

/** Same 52×44 wrap as the previous field vault SVG. */
export const VAULT_DISPLAY_SIZE = [52, 44] as const;

/** Sprite fit inside the wrap. 1 = fill 52px width. Host SAFE_SCALE is separate. */
export const VAULT_ART_FIT = 0.8;

export type VaultFieldAssetLayout = {
  nativeWidth: number;
  nativeHeight: number;
  contentHeight: number;
  /** Visible assembly width (safe + crates), analogous to tree canopy. */
  bodyWidth: number;
  /** Foot / base pixel that sits on the field anchor. */
  baseX: number;
  baseY: number;
};

export const VAULT_FIELD_ASSET: VaultFieldAssetLayout = {
  nativeWidth: 512,
  nativeHeight: 512,
  contentHeight: 466,
  bodyWidth: 485.5,
  baseX: OBJECT_GROUND_ANCHORS.safe.x,
  baseY: OBJECT_GROUND_ANCHORS.safe.y,
};

export function vaultFieldArtScale(): number {
  return (
    (VAULT_DISPLAY_SIZE[0] * VAULT_ART_FIT) / VAULT_FIELD_ASSET.bodyWidth
  );
}

/** Place the raster so objectScreen + groundAnchor * artScale = tileCenter. */
export function vaultFieldArtImageStyle(
  tileCenter?: { x: number; y: number },
): CSSProperties {
  const [boxW, boxH] = VAULT_DISPLAY_SIZE;
  const asset = VAULT_FIELD_ASSET;
  const scale = vaultFieldArtScale();
  const tile = padPlantPoint(tileCenter ?? { x: boxW / 2, y: boxH });
  return {
    width: asset.nativeWidth * scale,
    height: asset.nativeHeight * scale,
    maxWidth: "none",
    maxHeight: "none",
    ...plantRasterOnTileCenter(tile, scale, OBJECT_GROUND_ANCHORS.safe),
  };
}
