import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import FieldGroveTrees from "@/components/FieldGroveTrees";
import {
  FARM_CLUSTER_OBJECT_IDS,
  FIELD_ISO_OBJECTS,
} from "@/lib/fieldIsoObjects";
import {
  groveSpriteWorldBox,
  FIELD_GROVE_ASSETS,
  fieldGroveArtScale,
  fieldGroveArtStyle,
} from "@/lib/fieldGroveArt";
import {
  FOREST_TOP_EXTRA_LARGE,
  FOREST_TOP_EXTRA_MEDIUM,
  FOREST_TOP_EXTRA_SMALL,
  FOREST_TOP_OVERFLOW_LARGE,
  FOREST_TOP_OVERFLOW_MEDIUM,
  FOREST_TOP_OVERFLOW_SMALL,
  FOREST_WALL_EXTRA_LARGE,
  FOREST_WALL_EXTRA_MEDIUM,
  NATURE_PATH_CLEARANCE,
  natureBoxFitsWorld,
  natureBoxHitsCells,
  natureEdgeFactor,
  natureGameplayDistance,
  natureIsForcedOuterForest,
  natureIsTopForestBelt,
  natureMinGameplayDistance,
  natureNearestEdge,
  naturePadClearanceFor,
  natureZone,
} from "@/lib/fieldNatureDensity";
import {
  FIELD_GROVE_ENABLED,
  FIELD_GROVE_LARGE_COUNT,
  FIELD_GROVE_LANTERN_MIN_DISTANCE,
  FIELD_GROVE_LOG_MIN_DISTANCE,
  FIELD_GROVE_MEDIUM_COUNT,
  FIELD_GROVE_MIN_DISTANCE,
  FIELD_GROVE_SCALE,
  FIELD_GROVE_SEATS,
  FIELD_GROVE_SEED,
  FIELD_GROVE_SMALL_COUNT,
  FIELD_GROVE_SORT_Z_BASE,
  FIELD_GROVE_STUMP_MIN_DISTANCE,
  FIELD_GROVE_TOP_CLIP_Z_BOOST,
  FIELD_GROVE_TOP_OVERFLOW_KEEP,
  fieldGrovePaintZ,
  fieldGroveSortZ,
  generateFieldGroveSeats,
  sortGroveForPaint,
} from "@/lib/fieldGroveTrees";
import { FIELD_ACTIVE_GROVE_SEATS } from "@/lib/fieldActiveZoneNature";
import { FIELD_LANTERN_SEATS } from "@/lib/fieldLanterns";
import { FIELD_LOG_SEATS } from "@/lib/fieldLogs";
import { FIELD_STUMP_SEATS } from "@/lib/fieldStumps";
import {
  blockedCellsForSeat,
  cellKey,
  collectBlockedCells,
  fieldPathObstacles,
  generateFieldPathNetwork,
} from "@/lib/fieldPathNetwork";
import { FIELD_STUB_SEATS } from "@/lib/fieldStubs";
import { ACTIVE_ZONE_CENTER, isWorldCell } from "@/lib/isoActiveZone";
import { setIsoGridVisible } from "@/lib/isoGridDebug";
import { WORLD_HEIGHT, WORLD_SAFE_MARGIN, WORLD_WIDTH } from "@/lib/fieldWorld";
import { cellCenter, worldPointToCss } from "@/lib/isoGrid";
import {
  cellOverlapsLandmarkSprite,
  natureBoxOverlapsLandmarkSprite,
} from "@/lib/fieldLandmarkSprites";

const here = dirname(fileURLToPath(import.meta.url));
const pageSrc = readFileSync(join(here, "../pages/GamePage.tsx"), "utf8");
const cssSrc = readFileSync(join(here, "../bank.css"), "utf8");

const FIXED_FARM_SEATS = {
  tree: { cellX: -18, cellY: -19 },
  warehouse: { cellX: -25, cellY: -21 },
  factory: { cellX: -16, cellY: -23 },
  vault: { cellX: -19, cellY: -14 },
  dvorishche: { cellX: -12, cellY: -24 },
} as const;

function chebyshev(
  a: { cellX: number; cellY: number },
  b: { cellX: number; cellY: number },
): number {
  return Math.max(Math.abs(a.cellX - b.cellX), Math.abs(a.cellY - b.cellY));
}

describe("field grove trees", () => {
  it("does not move farm seats, stubs, paths, lanterns, logs, or stumps", () => {
    const before = generateFieldPathNetwork().cells.map((cell) =>
      cellKey(cell.cellX, cell.cellY),
    );
    const logsBefore = FIELD_LOG_SEATS.map((seat) =>
      cellKey(seat.cellX, seat.cellY),
    );
    const stumpsBefore = FIELD_STUMP_SEATS.map((seat) =>
      cellKey(seat.cellX, seat.cellY),
    );
    generateFieldGroveSeats({ seed: 3 });
    for (const id of FARM_CLUSTER_OBJECT_IDS) {
      expect(FIELD_ISO_OBJECTS[id]).toMatchObject(FIXED_FARM_SEATS[id]);
    }
    expect(FIELD_STUB_SEATS).toHaveLength(10);
    expect(FIELD_LANTERN_SEATS).toHaveLength(7);
    expect(FIELD_LOG_SEATS).toHaveLength(5);
    expect(FIELD_STUMP_SEATS).toHaveLength(5);
    const after = generateFieldPathNetwork().cells.map((cell) =>
      cellKey(cell.cellX, cell.cellY),
    );
    expect(after).toEqual(before);
    expect(
      FIELD_LOG_SEATS.map((seat) => cellKey(seat.cellX, seat.cellY)),
    ).toEqual(logsBefore);
    expect(
      FIELD_STUMP_SEATS.map((seat) => cellKey(seat.cellX, seat.cellY)),
    ).toEqual(stumpsBefore);
  });

  it("keeps the authored small pines and does not refill them from a seed", () => {
    expect(FIELD_GROVE_SEATS).toHaveLength(249);
    expect(
      FIELD_GROVE_SEATS.filter((seat) => seat.stage === "small"),
    ).toHaveLength(61);
    expect(
      FIELD_GROVE_SEATS.filter((seat) => seat.stage === "medium"),
    ).toHaveLength(90);
    expect(
      FIELD_GROVE_SEATS.filter((seat) => seat.stage === "large"),
    ).toHaveLength(98);
    expect(FIELD_GROVE_SEATS.every((seat) => !seat.flip)).toBe(true);
    expect(generateFieldGroveSeats({ seed: FIELD_GROVE_SEED })).toEqual([
      ...FIELD_GROVE_SEATS,
    ]);
    expect(generateFieldGroveSeats()).toEqual(
      sortGroveForPaint([...FIELD_GROVE_SEATS, ...FIELD_ACTIVE_GROVE_SEATS]),
    );
    expect(generateFieldGroveSeats({ seed: 99 })).toEqual(
      generateFieldGroveSeats(),
    );
  });

  it("plants the three rasters and mounts with farm sprites", () => {
    expect(FIELD_GROVE_ENABLED).toBe(true);
    expect(FIELD_GROVE_SMALL_COUNT).toBe(72);
    expect(FIELD_GROVE_MEDIUM_COUNT).toBe(160);
    expect(FIELD_GROVE_LARGE_COUNT).toBe(190);
    expect(FIELD_GROVE_SEATS).toHaveLength(249);
    expect(generateFieldGroveSeats()).toEqual(
      sortGroveForPaint([...FIELD_GROVE_SEATS, ...FIELD_ACTIVE_GROVE_SEATS]),
    );
    expect(generateFieldGroveSeats({ seed: FIELD_GROVE_SEED })).toEqual(
      FIELD_GROVE_SEATS,
    );
    expect(FIELD_GROVE_SEED).toBe(20260928);
    expect(FIELD_GROVE_SCALE).toBe(1);
    expect(existsSync(join(here, "../assets/field-grove-small.webp"))).toBe(true);
    expect(existsSync(join(here, "../assets/field-grove-medium.webp"))).toBe(
      true,
    );
    expect(existsSync(join(here, "../assets/field-grove-large.webp"))).toBe(true);
    expect(FIELD_GROVE_ASSETS.small.displayHeight).toBe(36);
    expect(FIELD_GROVE_ASSETS.medium.displayHeight).toBe(64);
    expect(FIELD_GROVE_ASSETS.large.displayHeight).toBe(82);
    expect(fieldGroveArtScale("small", 1)).toBeCloseTo(36 / 1024);
    const style = fieldGroveArtStyle("small", 1);
    expect(Number(style.height)).toBeCloseTo(36);
    expect(
      Number(style.left) +
        FIELD_GROVE_ASSETS.small.baseX * fieldGroveArtScale("small", 1),
    ).toBeCloseTo(0, 5);
    expect(generateFieldGroveSeats({ enabled: false })).toEqual([]);
    expect(
      generateFieldGroveSeats({
        seed: 1,
        smallCount: 2,
        mediumCount: 1,
        largeCount: 1,
      }).length,
    ).toBeLessThanOrEqual(4);

    expect(pageSrc).toContain('from "@/components/FieldGroveTrees"');
    const lanternIdx = pageSrc.indexOf("<FieldLanterns");
    const groveIdx = pageSrc.indexOf("<FieldGroveTrees");
    const mountainIdx = pageSrc.indexOf("<Mountain");
    expect(groveIdx).toBeGreaterThan(lanternIdx);
    expect(mountainIdx).toBeGreaterThan(groveIdx);
    expect(cssSrc).toContain(".field-grove-layer");
    expect(cssSrc).toContain(".field-grove-art");
    const groveBlock = cssSrc.match(/\.field-grove-layer\s*\{[^}]*\}/)?.[0];
    expect(groveBlock).toBeTruthy();
    expect(groveBlock).not.toContain("z-index");
    expect(groveBlock).not.toContain("isolation");
    expect(groveBlock).toMatch(/overflow:\s*visible/);
    expect(groveBlock).not.toMatch(/clip-path/);
    expect(cssSrc).toContain(".field-grove-art-clip");
    expect(pageSrc).toContain("game-area kapitsa-stage");
    expect(cssSrc).toMatch(/\.kapitsa-stage\s*\{[^}]*position:\s*relative/);
    expect(cssSrc).toMatch(/\.game-area\s*\{[^}]*overflow:\s*visible/);
    expect(cssSrc).toMatch(/\.game-area\s*\{[^}]*container-type:\s*inline-size/);
    expect(cssSrc).toMatch(/\.game-area\s*\{[^}]*isolation:\s*isolate/);
    expect(cssSrc).toMatch(
      /\.field-grove-host\s*\{[\s\S]*?overflow:\s*visible/,
    );

    const html = renderToStaticMarkup(createElement(FieldGroveTrees));
    expect(html).toContain('data-field-grove-layer="true"');
    expect(html).toContain('data-nature-layer-width="1920"');
    expect(html).toContain('data-nature-layer-height="1080"');
    expect(html.match(/data-field-grove="true"/g)?.length).toBe(249);
    expect(html.match(/data-grove-stage="small"/g)?.length).toBe(61);
    expect(html.match(/data-grove-stage="medium"/g)?.length).toBe(90);
    expect(html.match(/data-grove-stage="large"/g)?.length).toBe(98);
  });

  it("keeps the first twenty grove plants on worldPointToCss", () => {
    const html = renderToStaticMarkup(createElement(FieldGroveTrees));
    const seats = generateFieldGroveSeats().slice(0, 20);
    expect(seats).toHaveLength(20);
    for (const seat of seats) {
      const plant = cellCenter(seat.cellX, seat.cellY);
      const css = worldPointToCss(plant);
      expect(html).toContain(`data-render-x="${css.left}"`);
      expect(html).toContain(`data-render-y="${css.bottom}"`);
    }
    expect(html.match(/class="field-grove-art"/g)?.length).toBe(249);
  });

  it("labels grove cells while the grid debug toggle is on", () => {
    setIsoGridVisible(false);
    expect(renderToStaticMarkup(createElement(FieldGroveTrees))).not.toContain(
      'data-iso-anchor-kind="grove"',
    );
    setIsoGridVisible(true);
    const html = renderToStaticMarkup(createElement(FieldGroveTrees));
    expect(html).toContain('data-iso-anchor-kind="grove"');
    setIsoGridVisible(false);
  });
});
