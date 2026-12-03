/**
 * Locked-lot stub raster — decorative empty plots in the active zone.
 * The drawing is already in the field's 2:1 view. Plant it with one
 * uniform scale from the pad's left–right center. No rotate, skew, or
 * scaleX/scaleY: the lock stays upright and the picture keeps its proportions.
 */

import type { CSSProperties } from "react";
import type { FieldRasterAssetLayout } from "@/lib/fieldRasterArt";
import { FIELD_PLATFORM_LIFT_PX, gridPlatformFaceSize } from "@/lib/isoGrid";

/** Target face width for the decorative 2×2 stub sprite. */
export const STUB_LOT_DISPLAY_SIZE = [
  gridPlatformFaceSize(2, 2).width,
  gridPlatformFaceSize(2, 2).height,
] as const;

export type StubLotFieldAssetLayout = FieldRasterAssetLayout;

export const STUB_LOT_FIELD_ASSET: StubLotFieldAssetLayout = {
  nativeWidth: 1024,
  nativeHeight: 682,
  contentHeight: 458,
  /** Left stone tip to right stone tip of stub-lot-field.webp. */
  bodyWidth: 858,
  /** Center of that left–right axis, shared with the construction pad. */
  baseX: 512,
  baseY: 346,
};

/**
 * Visible left–right span of the stub diamond in field pixels.
 * The picture's transparent margin is not included.
 */
export function stubLotDiamondWidth(): number {
  return STUB_LOT_DISPLAY_SIZE[0];
}

export function stubLotFieldArtImageStyle(): CSSProperties {
  const { nativeWidth, nativeHeight, bodyWidth, baseX, baseY } = STUB_LOT_FIELD_ASSET;
  const scale = STUB_LOT_DISPLAY_SIZE[0] / bodyWidth;
  const width = nativeWidth * scale;
  const height = nativeHeight * scale;
  const originX = baseX * scale;
  const originY = baseY * scale;
  return {
    width,
    height,
    left: -originX,
    bottom: -(height - originY) + FIELD_PLATFORM_LIFT_PX,
  };
}
