/**
 * Plant decorative grass so the ground contact sits on the iso cell center.
 */

import type { CSSProperties } from "react";
import {
  natureBoxFromPlant,
  type NatureSpriteExtents,
  type NatureWorldBox,
} from "@/lib/fieldNatureDensity";
import { cellCenter } from "@/lib/isoGrid";

export type FieldGrassAsset = {
  nativeWidth: number;
  nativeHeight: number;
  baseX: number;
  baseY: number;
  displayWidth: number;
};

export const FIELD_GRASS_ASSET: FieldGrassAsset = {
  nativeWidth: 1024,
  nativeHeight: 1024,
  baseX: 522,
  baseY: 1005,
  displayWidth: 22,
};

export function fieldGrassArtScale(scale = 1): number {
  return (FIELD_GRASS_ASSET.displayWidth / FIELD_GRASS_ASSET.nativeWidth) * scale;
}

export function fieldGrassArtStyle(scale = 1, flip = false): CSSProperties {
  const asset = FIELD_GRASS_ASSET;
  const artScale = fieldGrassArtScale(scale);
  return {
    width: asset.nativeWidth * artScale,
    height: asset.nativeHeight * artScale,
    left: -asset.baseX * artScale,
    bottom: -(asset.nativeHeight - asset.baseY) * artScale,
    transform: flip ? "scaleX(-1)" : undefined,
    transformOrigin: flip
      ? `${asset.baseX * artScale}px ${asset.baseY * artScale}px`
      : undefined,
  };
}

export function grassSpriteExtents(
  flip = false,
  scale = 1,
): NatureSpriteExtents {
  const asset = FIELD_GRASS_ASSET;
  const artScale = fieldGrassArtScale(scale);
  const left = (flip ? asset.nativeWidth - asset.baseX : asset.baseX) * artScale;
  const right =
    (flip ? asset.baseX : asset.nativeWidth - asset.baseX) * artScale;
  return {
    left,
    right,
    above: asset.baseY * artScale,
    below: (asset.nativeHeight - asset.baseY) * artScale,
  };
}

export function grassSpriteWorldBox(
  cellX: number,
  cellY: number,
  flip = false,
  scale = 1,
): NatureWorldBox {
  return natureBoxFromPlant(
    cellCenter(cellX, cellY),
    grassSpriteExtents(flip, scale),
  );
}
