/**
 * Decorative grass tufts on free iso cells.
 * The live map uses one seed, so the scatter stays put between visits.
 * It does not move buildings, roads, lanterns, rocks, or trees.
 */

import {
  FIELD_ACTIVE_GROVE_SEATS,
  FIELD_ACTIVE_LOG_SEATS,
  FIELD_ACTIVE_ROCK_SEATS,
  FIELD_ACTIVE_STUMP_SEATS,
} from "@/lib/fieldActiveZoneNature";
import { fenceSpriteWorldBox } from "@/lib/fieldFenceArt";
import { FIELD_FENCE_SEATS } from "@/lib/fieldFences";
import { grassSpriteWorldBox } from "@/lib/fieldGrassArt";
import { groveSpriteWorldBox } from "@/lib/fieldGroveArt";
import { FIELD_GROVE_SEATS } from "@/lib/fieldGroveTrees";
import {
  FARM_CLUSTER_OBJECT_IDS,
  FIELD_ISO_OBJECT_SCALE,
  FIELD_ISO_OBJECTS,
} from "@/lib/fieldIsoObjects";
import { fieldLanternArtScale, FIELD_LANTERN_ASSET } from "@/lib/fieldLanternArt";
import { FIELD_LANTERN_SCALE, FIELD_LANTERN_SEATS } from "@/lib/fieldLanterns";
import { natureBoxOverlapsLandmarkSprite, pierSpriteWorldBox } from "@/lib/fieldLandmarkSprites";
import { fieldLogArtScale, FIELD_LOG_ASSET } from "@/lib/fieldLogArt";
import { FIELD_LOG_SCALE, FIELD_LOG_SEATS } from "@/lib/fieldLogs";
import {
  natureBoxFromPlant,
  natureBoxHitsCells,
  type NatureWorldBox,
} from "@/lib/fieldNatureDensity";
import {
  blockedCellsForSeat,
  createSeededRng,
  fieldPathObstacles,
  generateFieldPathNetwork,
} from "@/lib/fieldPathNetwork";
import { rockSpriteWorldBox } from "@/lib/fieldRockArt";
import {
  FIELD_ROCK_LARGE_SEATS,
  FIELD_ROCK_MEDIUM_SEATS,
  FIELD_ROCK_SEATS,
} from "@/lib/fieldRocks";
import { FIELD_STUB_SEATS } from "@/lib/fieldStubs";
import { STUB_LOT_DISPLAY_SIZE } from "@/lib/stubLotFieldArt";
import { fieldStumpArtScale, FIELD_STUMP_ASSET } from "@/lib/fieldStumpArt";
import { FIELD_STUMP_SCALE, FIELD_STUMP_SEATS } from "@/lib/fieldStumps";
import { forEachWorldCell } from "@/lib/isoActiveZone";
import { cellCenter } from "@/lib/isoGrid";
import {
  FIELD_ISO_OBJECT_ANCHOR,
  isIsoTileObject,
} from "@/lib/isoTilePlatform";

export const FIELD_GRASS_ENABLED = true;
export const FIELD_GRASS_SEED = 20261004;
/** How many tufts the live map keeps. */
export const FIELD_GRASS_COUNT = 120;
/** Chebyshev gap so tufts do not sit on one another. */
export const FIELD_GRASS_GAP = 3;
/** Just under rocks and trees (base 80) so grass reads as ground cover. */
export const FIELD_GRASS_SORT_Z_BASE = 79;

export type FieldGrassSeat = {
  cellX: number;
  cellY: number;
  flip: boolean;
};

function chebyshev(
  a: { cellX: number; cellY: number },
  b: { cellX: number; cellY: number },
): number {
  return Math.max(Math.abs(a.cellX - b.cellX), Math.abs(a.cellY - b.cellY));
}

function tooClose(
  cell: { cellX: number; cellY: number },
  seats: readonly { cellX: number; cellY: number }[],
  gap: number,
): boolean {
  return seats.some((seat) => chebyshev(cell, seat) < gap);
}

function boxesOverlap(a: NatureWorldBox, b: NatureWorldBox): boolean {
  return a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
}

function plantedBox(
  cellX: number,
  cellY: number,
  nativeWidth: number,
  nativeHeight: number,
  baseX: number,
  baseY: number,
  artScale: number,
  flip = false,
): NatureWorldBox {
  const left = (flip ? nativeWidth - baseX : baseX) * artScale;
  const right = (flip ? baseX : nativeWidth - baseX) * artScale;
  return natureBoxFromPlant(cellCenter(cellX, cellY), {
    left,
    right,
    above: baseY * artScale,
    below: (nativeHeight - baseY) * artScale,
  });
}

function uprightObjectBox(
  cellX: number,
  cellY: number,
  width: number,
  height: number,
): NatureWorldBox {
  return natureBoxFromPlant(cellCenter(cellX, cellY), {
    left: width / 2,
    right: width / 2,
    above: height,
    below: 2,
  });
}

type OccupiedMap = {
  boxes: NatureWorldBox[];
  path: { cellX: number; cellY: number }[];
  pads: { cellX: number; cellY: number }[];
};

function occupiedMap(): OccupiedMap {
  const boxes: NatureWorldBox[] = [];
  for (const seat of [...FIELD_GROVE_SEATS, ...FIELD_ACTIVE_GROVE_SEATS]) {
    boxes.push(groveSpriteWorldBox(seat.stage, seat.cellX, seat.cellY, seat.flip));
  }
  for (const seat of [
    ...FIELD_ROCK_SEATS,
    ...FIELD_ROCK_MEDIUM_SEATS,
    ...FIELD_ROCK_LARGE_SEATS,
    ...FIELD_ACTIVE_ROCK_SEATS,
  ]) {
    boxes.push(rockSpriteWorldBox(seat.stage, seat.cellX, seat.cellY, seat.flip));
  }
  for (const seat of FIELD_FENCE_SEATS) {
    boxes.push(
      fenceSpriteWorldBox(seat.facing, seat.cellX, seat.cellY, seat.flip),
    );
  }
  for (const seat of [...FIELD_LOG_SEATS, ...FIELD_ACTIVE_LOG_SEATS]) {
    boxes.push(
      plantedBox(
        seat.cellX,
        seat.cellY,
        FIELD_LOG_ASSET.nativeWidth,
        FIELD_LOG_ASSET.nativeHeight,
        FIELD_LOG_ASSET.baseX,
        FIELD_LOG_ASSET.baseY,
        fieldLogArtScale(FIELD_LOG_SCALE),
        seat.flip,
      ),
    );
  }
  for (const seat of [...FIELD_STUMP_SEATS, ...FIELD_ACTIVE_STUMP_SEATS]) {
    boxes.push(
      plantedBox(
        seat.cellX,
        seat.cellY,
        FIELD_STUMP_ASSET.nativeWidth,
        FIELD_STUMP_ASSET.nativeHeight,
        FIELD_STUMP_ASSET.baseX,
        FIELD_STUMP_ASSET.baseY,
        fieldStumpArtScale(FIELD_STUMP_SCALE),
        seat.flip,
      ),
    );
  }
  for (const seat of FIELD_LANTERN_SEATS) {
    boxes.push(
      plantedBox(
        seat.cellX,
        seat.cellY,
        FIELD_LANTERN_ASSET.nativeWidth,
        FIELD_LANTERN_ASSET.nativeHeight,
        FIELD_LANTERN_ASSET.baseX,
        FIELD_LANTERN_ASSET.baseY,
        fieldLanternArtScale(FIELD_LANTERN_SCALE),
      ),
    );
  }
  for (const id of FARM_CLUSTER_OBJECT_IDS) {
    if (!isIsoTileObject(id)) continue;
    const seat = FIELD_ISO_OBJECTS[id];
    const anchor = FIELD_ISO_OBJECT_ANCHOR[id];
    const scale = FIELD_ISO_OBJECT_SCALE[id];
    boxes.push(
      uprightObjectBox(
        seat.cellX,
        seat.cellY,
        anchor.boxW * scale,
        anchor.boxH * scale,
      ),
    );
  }
  for (const seat of FIELD_STUB_SEATS) {
    boxes.push(
      uprightObjectBox(
        seat.cellX,
        seat.cellY,
        STUB_LOT_DISPLAY_SIZE[0],
        STUB_LOT_DISPLAY_SIZE[1],
      ),
    );
  }
  boxes.push(pierSpriteWorldBox());
  return {
    boxes,
    path: generateFieldPathNetwork().cells,
    pads: fieldPathObstacles().flatMap((object) => blockedCellsForSeat(object, 0)),
  };
}

/** True when this tuft's sprite covers another map object. */
export function grassOverlapsOccupied(
  cellX: number,
  cellY: number,
  flip = false,
  occupied: OccupiedMap = occupiedMap(),
): boolean {
  const box = grassSpriteWorldBox(cellX, cellY, flip);
  if (natureBoxHitsCells(box, occupied.path)) return true;
  if (natureBoxHitsCells(box, occupied.pads)) return true;
  if (natureBoxOverlapsLandmarkSprite(box)) return true;
  return occupied.boxes.some((other) => boxesOverlap(box, other));
}

export function fieldGrassSortZ(cellX: number, cellY: number): number {
  return FIELD_GRASS_SORT_Z_BASE + cellX + cellY;
}

export function sortGrassForPaint(seats: FieldGrassSeat[]): FieldGrassSeat[] {
  return seats.slice().sort((a, b) => {
    const far = cellCenter(b.cellX, b.cellY).bottom;
    const near = cellCenter(a.cellX, a.cellY).bottom;
    if (far !== near) return far - near;
    return a.cellX - b.cellX || a.cellY - b.cellY;
  });
}

export function generateFieldGrassSeats(
  overrides: {
    enabled?: boolean;
    seed?: number;
    count?: number;
  } = {},
): FieldGrassSeat[] {
  const enabled = overrides.enabled ?? FIELD_GRASS_ENABLED;
  const count = overrides.count ?? FIELD_GRASS_COUNT;
  const seed = overrides.seed ?? FIELD_GRASS_SEED;
  if (!enabled || count <= 0) return [];

  const occupied = occupiedMap();
  const eligible: { cellX: number; cellY: number }[] = [];
  forEachWorldCell((cellX, cellY) => {
    if (grassOverlapsOccupied(cellX, cellY, false, occupied)) return;
    eligible.push({ cellX, cellY });
  });

  const rand = createSeededRng(seed);
  for (let i = eligible.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rand() * (i + 1));
    const swap = eligible[i]!;
    eligible[i] = eligible[j]!;
    eligible[j] = swap;
  }

  const picked: FieldGrassSeat[] = [];
  for (const cell of eligible) {
    if (picked.length >= count) break;
    if (tooClose(cell, picked, FIELD_GRASS_GAP)) continue;
    const flip = rand() < 0.5;
    if (flip && grassOverlapsOccupied(cell.cellX, cell.cellY, true, occupied)) {
      continue;
    }
    picked.push({ cellX: cell.cellX, cellY: cell.cellY, flip });
  }
  return sortGrassForPaint(picked);
}
