/**
 * Locked-lot stub raster — decorative empty plots in the active zone.
 * Pad is 30° art. Plant from the diamond's left–right axis, then scaleX
 * onto the 2×2 / 2:1 cell. Never scaleY — that squashes the lock.
 */

import type { CSSProperties } from "react";
import {
  fieldRasterScale,
  type FieldRasterAssetLayout,
} from "@/lib/fieldRasterArt";
import {
  gridPlatformArtStyle,
  gridPlatformFaceSize,
} from "@/lib/isoGrid";

/** Target face width for the decorative 2×2 stub sprite. */
export const STUB_LOT_DISPLAY_SIZE = [
  gridPlatformFaceSize(2, 2).width,
  gridPlatformFaceSize(2, 2).height,
] as const;

/** CSS rotate is clockwise-positive. Nudge the pad onto the grid axes. */
export const STUB_LOT_ALIGN_ROTATE_DEG = -2;

export type StubLotFieldAssetLayout = FieldRasterAssetLayout;

export const STUB_LOT_FIELD_ASSET: StubLotFieldAssetLayout = {
  nativeWidth: 1024,
  nativeHeight: 682,
  contentHeight: 643,
  bodyWidth: 909,
  /** Horizontal diagonal of the pad (left/right cube tips), not the lock. */
  baseX: 512,
  baseY: 334,
};

export function stubLotFieldArtScale(): number {
  return fieldRasterScale(STUB_LOT_DISPLAY_SIZE[0], STUB_LOT_FIELD_ASSET);
}

export function stubLotFieldArtImageStyle(): CSSProperties {
  const style = gridPlatformArtStyle(
    {
      nativeWidth: STUB_LOT_FIELD_ASSET.nativeWidth,
      nativeHeight: STUB_LOT_FIELD_ASSET.nativeHeight,
      faceWidth: STUB_LOT_FIELD_ASSET.bodyWidth,
      faceCenterX: STUB_LOT_FIELD_ASSET.baseX,
      faceCenterY: STUB_LOT_FIELD_ASSET.baseY,
    },
    2,
    2,
    "x",
  );
  return {
    ...style,
    transform: `rotate(${STUB_LOT_ALIGN_ROTATE_DEG}deg) ${style.transform}`,
  };
}
