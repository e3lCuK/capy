/**
 * Field vault raster — one isometric safe + crates.
 * Does not move cellX/cellY, SAFE_SCALE, or the ground anchor.
 */

import type { CSSProperties } from "react";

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
  nativeWidth: 1024,
  nativeHeight: 1024,
  contentHeight: 847,
  bodyWidth: 845,
  baseX: 510,
  baseY: 938,
};

export function vaultFieldArtScale(): number {
  return (
    (VAULT_DISPLAY_SIZE[0] * VAULT_ART_FIT) / VAULT_FIELD_ASSET.bodyWidth
  );
}

/** Place the raster so its feet hit the existing 52×44 box bottom-center. */
export function vaultFieldArtImageStyle(): CSSProperties {
  const [boxW, boxH] = VAULT_DISPLAY_SIZE;
  const asset = VAULT_FIELD_ASSET;
  const scale = vaultFieldArtScale();
  return {
    width: asset.nativeWidth * scale,
    height: asset.nativeHeight * scale,
    maxWidth: "none",
    maxHeight: "none",
    left: boxW / 2 - asset.baseX * scale,
    top: boxH - asset.baseY * scale,
  };
}
