/**
 * Plant decorative grove trees so the stump feet sit on the iso cell center.
 * Source knockout must keep chromatic dark green (canopy shade), not treat
 * min(r,g,b) as the black studio backdrop.
 */

import type { CSSProperties } from "react";
import type { FieldGroveStage } from "@/lib/fieldGroveTrees";
import {
  getSafePlacementBounds,
  natureBoxFromPlant,
  natureBoxFitsWorld,
  naturePlantFitsWorld,
  type NatureSpriteExtents,
  type NatureWorldBox,
} from "@/lib/fieldNatureDensity";
import { cellCenter } from "@/lib/isoGrid";

export type FieldGroveAsset = {
  nativeWidth: number;
  nativeHeight: number;
  baseX: number;
  baseY: number;
  displayHeight: number;
};

export const FIELD_GROVE_ASSETS: Record<FieldGroveStage, FieldGroveAsset> = {
  small: {
    nativeWidth: 1011,
    nativeHeight: 1024,
    baseX: 534,
    baseY: 978,
    displayHeight: 36,
  },
  medium: {
    nativeWidth: 944,
    nativeHeight: 1024,
    baseX: 482,
    baseY: 1004,
    displayHeight: 64,
  },
  large: {
    nativeWidth: 682,
    nativeHeight: 1024,
    baseX: 346,
    baseY: 1000,
    displayHeight: 82,
  },
};

export function fieldGroveArtScale(
  stage: FieldGroveStage,
  scale = 1,
): number {
  const asset = FIELD_GROVE_ASSETS[stage];
  return (asset.displayHeight / asset.nativeHeight) * scale;
}

export function fieldGroveArtStyle(
  stage: FieldGroveStage,
  scale = 1,
  flip = false,
): CSSProperties {
  const asset = FIELD_GROVE_ASSETS[stage];
  const artScale = fieldGroveArtScale(stage, scale);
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

export function groveSpriteExtents(
  stage: FieldGroveStage,
  flip = false,
  scale = 1,
): NatureSpriteExtents {
  const asset = FIELD_GROVE_ASSETS[stage];
  const artScale = fieldGroveArtScale(stage, scale);
  const left = asset.baseX * artScale;
  const right = (asset.nativeWidth - asset.baseX) * artScale;
  return {
    left: flip ? right : left,
    right: flip ? left : right,
    above: asset.baseY * artScale,
    below: (asset.nativeHeight - asset.baseY) * artScale,
  };
}

export function groveSpriteWorldBox(
  stage: FieldGroveStage,
  cellX: number,
  cellY: number,
  flip = false,
  scale = 1,
): NatureWorldBox {
  return natureBoxFromPlant(
    cellCenter(cellX, cellY),
    groveSpriteExtents(stage, flip, scale),
  );
}

export function groveSeatFitsWorld(
  stage: FieldGroveStage,
  cellX: number,
  cellY: number,
  flip = false,
  scale = 1,
): boolean {
  const extents = groveSpriteExtents(stage, flip, scale);
  const plant = cellCenter(cellX, cellY);
  return (
    naturePlantFitsWorld(plant, extents) &&
    natureBoxFitsWorld(natureBoxFromPlant(plant, extents))
  );
}

export function getGroveSafePlacementBounds(
  stage: FieldGroveStage,
  flip = false,
  scale = 1,
) {
  return getSafePlacementBounds(groveSpriteExtents(stage, flip, scale));
}
