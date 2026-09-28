/**
 * Plant the log pile so its ground contact sits on the iso cell center.
 */

import type { CSSProperties } from "react";
import { FIELD_LOG_SCALE } from "@/lib/fieldLogs";

export const FIELD_LOG_ASSET = {
  nativeWidth: 1024,
  nativeHeight: 682,
  /** Ground contact under the front log. */
  baseX: 519,
  baseY: 672,
} as const;

/** On-screen width of the pile at scale 1. */
export const FIELD_LOG_DISPLAY_WIDTH = 40;

export function fieldLogArtScale(scale = FIELD_LOG_SCALE): number {
  return (FIELD_LOG_DISPLAY_WIDTH / FIELD_LOG_ASSET.nativeWidth) * scale;
}

/** Host origin is the cell center; pile feet land on that point. */
export function fieldLogArtStyle(
  scale = FIELD_LOG_SCALE,
  flip = false,
  rotateDeg = 0,
): CSSProperties {
  const artScale = fieldLogArtScale(scale);
  const { nativeWidth, nativeHeight, baseX, baseY } = FIELD_LOG_ASSET;
  const parts: string[] = [];
  if (rotateDeg) parts.push(`rotate(${rotateDeg}deg)`);
  if (flip) parts.push("scaleX(-1)");
  return {
    width: nativeWidth * artScale,
    height: nativeHeight * artScale,
    left: -baseX * artScale,
    bottom: -(nativeHeight - baseY) * artScale,
    transform: parts.length > 0 ? parts.join(" ") : undefined,
    transformOrigin:
      parts.length > 0
        ? `${baseX * artScale}px ${baseY * artScale}px`
        : undefined,
  };
}
