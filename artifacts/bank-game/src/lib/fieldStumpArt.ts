/**
 * Plant the stump so its root contact sits on the iso cell center.
 */

import type { CSSProperties } from "react";
import { FIELD_STUMP_SCALE } from "@/lib/fieldStumps";

export const FIELD_STUMP_ASSET = {
  nativeWidth: 1024,
  nativeHeight: 682,
  /** Ground contact under the front roots. */
  baseX: 512,
  baseY: 653,
} as const;

/** On-screen width of the stump at scale 1. */
export const FIELD_STUMP_DISPLAY_WIDTH = 36;

export function fieldStumpArtScale(scale = FIELD_STUMP_SCALE): number {
  return (FIELD_STUMP_DISPLAY_WIDTH / FIELD_STUMP_ASSET.nativeWidth) * scale;
}

/** Host origin is the cell center; stump feet land on that point. */
export function fieldStumpArtStyle(
  scale = FIELD_STUMP_SCALE,
  flip = false,
): CSSProperties {
  const artScale = fieldStumpArtScale(scale);
  const { nativeWidth, nativeHeight, baseX, baseY } = FIELD_STUMP_ASSET;
  return {
    width: nativeWidth * artScale,
    height: nativeHeight * artScale,
    left: -baseX * artScale,
    bottom: -(nativeHeight - baseY) * artScale,
    transform: flip ? "scaleX(-1)" : undefined,
    transformOrigin: flip
      ? `${baseX * artScale}px ${baseY * artScale}px`
      : undefined,
  };
}
