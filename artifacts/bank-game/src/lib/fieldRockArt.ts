/**
 * Plant decorative rocks so the ground contact sits on the iso cell center.
 * Knockout keeps chromatic blue-gray shade, not min(r,g,b) as black.
 */

import type { CSSProperties } from "react";
import type { FieldRockStage } from "@/lib/fieldRocks";
import {
  getSafePlacementBounds,
  natureBoxFromPlant,
  natureBoxFitsWorld,
  naturePlantFitsWorld,
  type NatureSpriteExtents,
  type NatureWorldBox,
} from "@/lib/fieldNatureDensity";
import { cellCenter } from "@/lib/isoGrid";

export type FieldRockAsset = {
  nativeWidth: number;
  nativeHeight: number;
  baseX: number;
  baseY: number;
  displayWidth: number;
};

export const FIELD_ROCK_ASSETS: Record<FieldRockStage, FieldRockAsset> = {
  small: {
    nativeWidth: 1024,
    nativeHeight: 886,
    baseX: 519,
    baseY: 767,
    displayWidth: 30,
  },
  medium: {
    nativeWidth: 1024,
    nativeHeight: 887,
    baseX: 520,
    baseY: 832,
    displayWidth: 42,
  },
  large: {
    nativeWidth: 1024,
    nativeHeight: 937,
    baseX: 459,
    baseY: 897,
    displayWidth: 54,
  },
};

export function fieldRockArtScale(
  stage: FieldRockStage,
  scale = 1,
): number {
  const asset = FIELD_ROCK_ASSETS[stage];
  return (asset.displayWidth / asset.nativeWidth) * scale;
}

export function fieldRockArtStyle(
  stage: FieldRockStage,
  scale = 1,
  flip = false,
): CSSProperties {
  const asset = FIELD_ROCK_ASSETS[stage];
  const artScale = fieldRockArtScale(stage, scale);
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

export function rockSpriteExtents(
  stage: FieldRockStage,
  flip = false,
  scale = 1,
): NatureSpriteExtents {
  const asset = FIELD_ROCK_ASSETS[stage];
  const artScale = fieldRockArtScale(stage, scale);
  const left = asset.baseX * artScale;
  const right = (asset.nativeWidth - asset.baseX) * artScale;
  return {
    left: flip ? right : left,
    right: flip ? left : right,
    above: asset.baseY * artScale,
    below: (asset.nativeHeight - asset.baseY) * artScale,
  };
}

export function rockSpriteWorldBox(
  stage: FieldRockStage,
  cellX: number,
  cellY: number,
  flip = false,
  scale = 1,
): NatureWorldBox {
  return natureBoxFromPlant(
    cellCenter(cellX, cellY),
    rockSpriteExtents(stage, flip, scale),
  );
}

export function rockSeatFitsWorld(
  stage: FieldRockStage,
  cellX: number,
  cellY: number,
  flip = false,
  scale = 1,
): boolean {
  const extents = rockSpriteExtents(stage, flip, scale);
  const plant = cellCenter(cellX, cellY);
  return (
    naturePlantFitsWorld(plant, extents) &&
    natureBoxFitsWorld(natureBoxFromPlant(plant, extents))
  );
}

export function getRockSafePlacementBounds(
  stage: FieldRockStage,
  flip = false,
  scale = 1,
) {
  return getSafePlacementBounds(rockSpriteExtents(stage, flip, scale));
}
