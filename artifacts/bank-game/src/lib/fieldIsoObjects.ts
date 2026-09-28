/**
 * Field objects seated on the Kapitsa isometric grid.
 * cellX/cellY → world via isoGrid (cellCenter / objectWorldFromCell).
 * Host CSS `left`/`bottom` is the ground anchor (cell center), not the art box.
 */

import type { CSSProperties } from "react";
import {
  WORLD_HEIGHT,
  WORLD_WIDTH,
} from "@/lib/fieldWorld";
import {
  ISO_TILE_WIDTH,
  cellCenter,
  nearestIsoCell,
  objectWorldFromCell,
  worldPointToCss,
  type IsoWorldPoint,
} from "@/lib/isoGrid";
import { MOUNTAIN_VISUAL_OFFSET } from "@/lib/mountainFieldArt";
import { PIER_VISUAL_OFFSET } from "@/lib/pierFieldArt";

export const FIELD_ISO_OBJECT_IDS = [
  "tree",
  "warehouse",
  "factory",
  "vault",
  "dvorishche",
  "mountain",
  "pier",
] as const;

export type FieldIsoObjectId = (typeof FIELD_ISO_OBJECT_IDS)[number];

export type FieldIsoObjectSeat = {
  cellX: number;
  cellY: number;
  /**
   * Image shift along isometric “back” (away from camera).
   * Equal −X/−Y in cell space is 2:1 north (straight up the screen).
   */
  artBackCells: number;
};

/**
 * Mountain planting point = WORLD top-right (1920, 0).
 * Iso `bottom` is distance from the world floor, so that corner is
 * `{ x: WORLD_WIDTH, bottom: WORLD_HEIGHT }` — the same rect corner
 * `cellRangeForWorld()` already uses. Cell comes from worldToCell, not a visual pick.
 */
export const MOUNTAIN_WORLD_ANCHOR: IsoWorldPoint = {
  x: WORLD_WIDTH,
  bottom: WORLD_HEIGHT,
};

const MOUNTAIN_ISO_CELL = nearestIsoCell(MOUNTAIN_WORLD_ANCHOR);

/** Pier planting point = WORLD bottom-left (0, 1080). Iso `bottom` = 0. */
export const PIER_WORLD_ANCHOR: IsoWorldPoint = {
  x: 0,
  bottom: 0,
};

const PIER_ISO_CELL = nearestIsoCell(PIER_WORLD_ANCHOR);

/** Farm props that must keep a 2-cell gap (not mountain / pier). */
export const FARM_CLUSTER_OBJECT_IDS = [
  "tree",
  "warehouse",
  "factory",
  "vault",
  "dvorishche",
] as const;

export type FarmClusterObjectId = (typeof FARM_CLUSTER_OBJECT_IDS)[number];

/**
 * Empty iso cells required between farm objects (and stubs).
 * Pads are 2×2, so seat Chebyshev must be at least this + 2.
 */
export const FARM_OBJECT_MIN_CELL_GAP = 2;

export function isoCellChebyshev(
  a: { cellX: number; cellY: number },
  b: { cellX: number; cellY: number },
): number {
  return Math.max(Math.abs(a.cellX - b.cellX), Math.abs(a.cellY - b.cellY));
}

/** Empty cells between two 2×2 pads (Chebyshev minus one cell of each pad). */
export function farmObjectEmptyCellGap(
  a: { cellX: number; cellY: number },
  b: { cellX: number; cellY: number },
): number {
  return isoCellChebyshev(a, b) - 2;
}

/**
 * Farm cluster: irregular seats, ≥2 empty cells between 2×2 pads.
 * Change a cell here — world CSS follows.
 */
export const FIELD_ISO_OBJECTS: Record<FieldIsoObjectId, FieldIsoObjectSeat> = {
  tree: { cellX: -18, cellY: -19, artBackCells: 0 },
  warehouse: { cellX: -25, cellY: -21, artBackCells: 0 },
  factory: { cellX: -16, cellY: -23, artBackCells: 0 },
  vault: { cellX: -19, cellY: -14, artBackCells: 0 },
  dvorishche: { cellX: -12, cellY: -24, artBackCells: 0 },
  mountain: {
    cellX: MOUNTAIN_ISO_CELL.cellX,
    cellY: MOUNTAIN_ISO_CELL.cellY,
    artBackCells: 0,
  },
  pier: {
    cellX: PIER_ISO_CELL.cellX,
    cellY: PIER_ISO_CELL.cellY,
    artBackCells: 0,
  },
};

/**
 * Visual scale relative to the current unscaled art box.
 * Applied from the ground anchor (bottom center). Does not move cellX/cellY.
 *
 * Art widths now: tree/vault/factory/yard 52px, warehouse 36px,
 * mountain 384px (~8 cells).
 * Cell horizontal diagonal = 48px. Base oval is always 48×12 (one cell).
 * Sprites may overflow the diamond upward.
 */
export const APPLE_TREE_SCALE = 1.5;
export const WAREHOUSE_SCALE = 1.68;
export const FACTORY_SCALE = 1.44;
export const SAFE_SCALE = 1.5;
export const YARD_SCALE = 1.5;
export const MOUNTAIN_SCALE = 0.6;
export const PIER_SCALE = 0.6;

export const FIELD_ISO_OBJECT_SCALE: Record<FieldIsoObjectId, number> = {
  tree: APPLE_TREE_SCALE,
  warehouse: WAREHOUSE_SCALE,
  factory: FACTORY_SCALE,
  vault: SAFE_SCALE,
  dvorishche: YARD_SCALE,
  mountain: MOUNTAIN_SCALE,
  pier: PIER_SCALE,
};

/** Ground oval — one cell wide, independent of art scale. */
export const ISO_GROUND_OVAL_WIDTH = ISO_TILE_WIDTH;
export const ISO_GROUND_OVAL_HEIGHT = 12;

export function fieldObjectAnchor(id: FieldIsoObjectId): IsoWorldPoint {
  const seat = FIELD_ISO_OBJECTS[id];
  return cellCenter(seat.cellX, seat.cellY);
}

/** Art seat: same cell, shifted iso-back from the anchor. */
export function fieldObjectArtWorld(id: FieldIsoObjectId): IsoWorldPoint {
  const seat = FIELD_ISO_OBJECTS[id];
  const back = seat.artBackCells;
  return objectWorldFromCell(seat.cellX, seat.cellY, {
    x: -back,
    y: -back,
  });
}

export function fieldObjectAnchorCss(id: FieldIsoObjectId): {
  left: string;
  bottom: string;
} {
  return worldPointToCss(fieldObjectAnchor(id));
}

export function fieldIsoHostAttrs(id: FieldIsoObjectId): {
  "data-iso-object": FieldIsoObjectId;
  "data-iso-cell-x": string;
  "data-iso-cell-y": string;
} {
  const seat = FIELD_ISO_OBJECTS[id];
  return {
    "data-iso-object": id,
    "data-iso-cell-x": String(seat.cellX),
    "data-iso-cell-y": String(seat.cellY),
  };
}

/** CSS vars on `.game-area` so hosts follow cellX/cellY and visual scale. */
export function fieldIsoCssVars(): CSSProperties {
  const vars: Record<string, string> = {
    "--field-world-width": `${WORLD_WIDTH}px`,
    "--field-world-height": `${WORLD_HEIGHT}px`,
    "--iso-ground-oval-width": `${ISO_GROUND_OVAL_WIDTH}px`,
    "--iso-ground-oval-height": `${ISO_GROUND_OVAL_HEIGHT}px`,
  };
  for (const id of FIELD_ISO_OBJECT_IDS) {
    const anchor = fieldObjectAnchor(id);
    vars[`--field-world-${id}-x`] = `${anchor.x}px`;
    vars[`--field-iso-${id}-bottom`] = `${anchor.bottom}px`;
    const art = fieldObjectArtWorld(id);
    vars[`--field-iso-${id}-art-bottom`] = `${art.bottom - anchor.bottom}px`;
    vars[`--field-iso-${id}-scale`] = String(FIELD_ISO_OBJECT_SCALE[id]);
  }
  vars["--field-mountain-visual-x"] = `${MOUNTAIN_VISUAL_OFFSET.x}px`;
  vars["--field-mountain-visual-y"] = `${MOUNTAIN_VISUAL_OFFSET.y}px`;
  vars["--field-pier-visual-x"] = `${PIER_VISUAL_OFFSET.x}px`;
  vars["--field-pier-visual-y"] = `${PIER_VISUAL_OFFSET.y}px`;
  return vars as CSSProperties;
}
