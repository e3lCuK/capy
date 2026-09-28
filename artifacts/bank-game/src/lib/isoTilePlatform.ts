/**
 * Shared isometric tile pad under farm objects.
 * Grid screen point = tile face center = scaled PNG groundAnchor.
 * Does not move cellX/cellY, object scale, tile size, or iso math.
 */

import { TREE_DISPLAY_SIZE } from "@/components/TreeSVG";
import {
  appleTreeStage1ImageStyle,
  appleTreeStage1Scale,
} from "@/lib/appleTreeStage1Art";
import {
  DVORISHCHE_DISPLAY_SIZE,
  dvorishcheFieldArtImageStyle,
  dvorishcheFieldArtScale,
} from "@/lib/dvorishcheFieldArt";
import {
  FACTORY_DISPLAY_SIZE,
  factoryFieldArtImageStyle,
  factoryFieldArtScale,
} from "@/lib/factoryFieldArt";
import {
  FIELD_ISO_OBJECT_SCALE,
  type FieldIsoObjectId,
} from "@/lib/fieldIsoObjects";
import {
  ISO_TILE_WIDTH,
  TRUE_ISO_FACE_ASPECT,
  gridPlatformArtStyle,
} from "@/lib/isoGrid";
import {
  groundAnchorOnScreen,
  objectGroundAnchorByFieldId,
} from "@/lib/objectGroundAnchors";
import {
  VAULT_DISPLAY_SIZE,
  vaultFieldArtImageStyle,
  vaultFieldArtScale,
} from "@/lib/vaultFieldArt";
import {
  WAREHOUSE_DISPLAY_SIZE,
  warehouseFieldArtImageStyle,
  warehouseFieldArtScale,
} from "@/lib/warehouseFieldArt";
import type { CSSProperties } from "react";

export const FIELD_ISO_TILE_OBJECT_IDS = [
  "tree",
  "warehouse",
  "factory",
  "vault",
  "dvorishche",
] as const;

export type FieldIsoTileObjectId = (typeof FIELD_ISO_TILE_OBJECT_IDS)[number];

export type IsoTileFootprint = {
  cellsX: number;
  cellsY: number;
};

/**
 * Visual feet inside the object's unscaled display box (not the PNG bbox).
 * Raster styles already plant baseX/baseY / trunkX/Y on this point.
 * x from the box left, y from the box top.
 */
export type IsoObjectAnchor = {
  boxW: number;
  boxH: number;
  anchorX: number;
  anchorY: number;
};

function boxFeet(box: readonly [number, number]): IsoObjectAnchor {
  const [boxW, boxH] = box;
  return { boxW, boxH, anchorX: boxW / 2, anchorY: boxH };
}

/**
 * Tile center inside the unscaled display box.
 * PNG groundAnchor (OBJECT_GROUND_ANCHORS) is planted on this same point.
 */
export const FIELD_ISO_OBJECT_ANCHOR: Record<
  FieldIsoTileObjectId,
  IsoObjectAnchor
> = {
  tree: boxFeet(TREE_DISPLAY_SIZE),
  warehouse: boxFeet(WAREHOUSE_DISPLAY_SIZE),
  factory: boxFeet(FACTORY_DISPLAY_SIZE),
  vault: boxFeet(VAULT_DISPLAY_SIZE),
  dvorishche: boxFeet(DVORISHCHE_DISPLAY_SIZE),
};

/**
 * Cropped 3×3 pad raster. Planted as a decorative sprite: uniform
 * scale to the 2×2 face width, no scaleY / clip-path.
 */
export const ISO_TILE_ASSET = {
  nativeWidth: 950,
  nativeHeight: 606,
  faceWidth: 950,
  faceHeight: 950 * TRUE_ISO_FACE_ASPECT,
  faceCenterX: 475,
  faceCenterY: (950 * TRUE_ISO_FACE_ASPECT) / 2,
} as const;

const ISO_TILE_BOX_WIDTH: Record<FieldIsoTileObjectId, number> = {
  tree: TREE_DISPLAY_SIZE[0],
  warehouse: WAREHOUSE_DISPLAY_SIZE[0],
  factory: FACTORY_DISPLAY_SIZE[0],
  vault: VAULT_DISPLAY_SIZE[0],
  dvorishche: DVORISHCHE_DISPLAY_SIZE[0],
};

export function isIsoTileObject(
  id: FieldIsoObjectId,
): id is FieldIsoTileObjectId {
  return (FIELD_ISO_TILE_OBJECT_IDS as readonly string[]).includes(id);
}

export function isoObjectAnchor(
  id: FieldIsoObjectId,
): IsoObjectAnchor | null {
  if (!isIsoTileObject(id)) return null;
  return FIELD_ISO_OBJECT_ANCHOR[id];
}

export function isoTileFootprint(
  id: FieldIsoObjectId,
): IsoTileFootprint | null {
  if (!isIsoTileObject(id)) return null;
  const visual = ISO_TILE_BOX_WIDTH[id] * FIELD_ISO_OBJECT_SCALE[id];
  const n = Math.max(1, Math.ceil(visual / ISO_TILE_WIDTH - 1e-6));
  return { cellsX: n, cellsY: n };
}

export function isoTileFaceWidth(footprint: IsoTileFootprint): number {
  return footprint.cellsX * ISO_TILE_WIDTH;
}

export function isoTileArtScale(footprint: IsoTileFootprint): number {
  return isoTileFaceWidth(footprint) / ISO_TILE_ASSET.faceWidth;
}

/** Face / plant point in the display box (PNG groundAnchor lands here). */
export function tileCenterInBox(
  id: FieldIsoObjectId,
): { x: number; y: number } | null {
  const box = isoObjectAnchor(id);
  if (!box) return null;
  return { x: box.anchorX, y: box.anchorY };
}

function objectImageStyle(id: FieldIsoObjectId) {
  const tile = tileCenterInBox(id);
  if (!tile) return null;
  if (id === "tree") return appleTreeStage1ImageStyle(tile);
  if (id === "vault") return vaultFieldArtImageStyle(tile);
  if (id === "warehouse") return warehouseFieldArtImageStyle(tile);
  if (id === "factory") return factoryFieldArtImageStyle(tile);
  if (id === "dvorishche") return dvorishcheFieldArtImageStyle(tile);
  return null;
}

/** objectScreen + groundAnchor * artScale. Equals tileCenterInBox + pad nudge. */
export function plantedGroundAnchorInBox(
  id: FieldIsoObjectId,
): { x: number; y: number } | null {
  const feet = objectGroundAnchorByFieldId(id);
  const scale = isoObjectArtScale(id);
  const style = objectImageStyle(id);
  if (!feet || scale == null || !style) return null;
  return groundAnchorOnScreen(
    { left: Number(style.left), top: Number(style.top) },
    scale,
    feet,
  );
}

function isoObjectArtScale(id: FieldIsoObjectId): number | null {
  if (id === "tree") return appleTreeStage1Scale();
  if (id === "vault") return vaultFieldArtScale();
  if (id === "warehouse") return warehouseFieldArtScale();
  if (id === "factory") return factoryFieldArtScale();
  if (id === "dvorishche") return dvorishcheFieldArtScale();
  return null;
}

/** Pad hang point — unchanged. PNG plants on tileCenterInBox, not this origin. */
export function isoTilePlatformOriginStyle(
  id: FieldIsoObjectId,
): CSSProperties | null {
  const box = isoObjectAnchor(id);
  if (!box) return null;
  return {
    left: box.anchorX,
    bottom: box.boxH - box.anchorY,
  };
}

/** Platform PNG only. Do not use on building art. */
export function isoTileArtStyle(id: FieldIsoObjectId): CSSProperties | null {
  const footprint = isoTileFootprint(id);
  if (!footprint) return null;
  return gridPlatformArtStyle(
    ISO_TILE_ASSET,
    footprint.cellsX,
    footprint.cellsY,
  );
}
