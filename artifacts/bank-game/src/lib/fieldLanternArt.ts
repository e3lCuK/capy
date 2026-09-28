/**
 * Plant the lantern PNG so the pedestal feet sit on the iso cell center.
 * Source proportions stay intact; FIELD_LANTERN_SCALE only changes size.
 */

import type { CSSProperties } from "react";
import { FIELD_LANTERN_SCALE } from "@/lib/fieldLanterns";

export const FIELD_LANTERN_ASSET = {
  nativeWidth: 1024,
  nativeHeight: 1024,
  /** Pedestal ground contact in the source PNG. */
  baseX: 440,
  baseY: 968,
} as const;

/** On-screen height at scale 1. */
export const FIELD_LANTERN_DISPLAY_HEIGHT = 66;

export function fieldLanternArtScale(scale = FIELD_LANTERN_SCALE): number {
  return (FIELD_LANTERN_DISPLAY_HEIGHT / FIELD_LANTERN_ASSET.nativeHeight) * scale;
}

/** Host origin is the cell center; feet of the pedestal land on that point. */
export function fieldLanternArtStyle(scale = FIELD_LANTERN_SCALE): CSSProperties {
  const artScale = fieldLanternArtScale(scale);
  return {
    width: FIELD_LANTERN_ASSET.nativeWidth * artScale,
    height: FIELD_LANTERN_ASSET.nativeHeight * artScale,
    left: -FIELD_LANTERN_ASSET.baseX * artScale,
    bottom: -(FIELD_LANTERN_ASSET.nativeHeight - FIELD_LANTERN_ASSET.baseY) * artScale,
  };
}
