import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import FieldRocks from "@/components/FieldRocks";
import {
  FARM_CLUSTER_OBJECT_IDS,
  FIELD_ISO_OBJECTS,
} from "@/lib/fieldIsoObjects";
import {
  FIELD_ROCK_ASSETS,
  fieldRockArtScale,
  fieldRockArtStyle,
} from "@/lib/fieldRockArt";
import {
  FIELD_ROCKS_ENABLED,
  FIELD_ROCK_LARGE_COUNT,
  FIELD_ROCK_LANTERN_MIN_DISTANCE,
  FIELD_ROCK_LOG_MIN_DISTANCE,
  FIELD_ROCK_MEDIUM_COUNT,
  FIELD_ROCK_SCALE,
  FIELD_ROCK_LARGE_SEATS,
  FIELD_ROCK_MEDIUM_SEATS,
  FIELD_ROCK_SEATS,
  FIELD_ROCKS_SEED,
  FIELD_ROCK_SMALL_COUNT,
  FIELD_ROCK_SORT_Z_BASE,
  FIELD_ROCK_STUMP_MIN_DISTANCE,
  fieldRockSortZ,
  generateFieldRockSeats,
  sortRocksForPaint,
} from "@/lib/fieldRocks";
import { FIELD_ACTIVE_ROCK_SEATS } from "@/lib/fieldActiveZoneNature";
import { FIELD_GROVE_SEATS } from "@/lib/fieldGroveTrees";
import { FIELD_LANTERN_SEATS } from "@/lib/fieldLanterns";
import { FIELD_LOG_SEATS } from "@/lib/fieldLogs";
import { FIELD_STUMP_SEATS } from "@/lib/fieldStumps";
import {
  NATURE_LARGE_MIN_GAMEPLAY_DISTANCE,
  NATURE_PAD_CLEARANCE,
  NATURE_PATH_CLEARANCE,
  NATURE_ROCK_GROVE_GAP,
  NATURE_ROCK_MAX_GROVE_DISTANCE,
  natureBoxHitsCells,
  natureGameplayDistance,
  natureStageSpacing,
  natureZone,
} from "@/lib/fieldNatureDensity";
import {
  rockSpriteWorldBox,
} from "@/lib/fieldRockArt";
import {
  blockedCellsForSeat,
  cellKey,
  collectBlockedCells,
  fieldPathObstacles,
  generateFieldPathNetwork,
} from "@/lib/fieldPathNetwork";
import { FIELD_STUB_SEATS } from "@/lib/fieldStubs";
import { setIsoGridVisible } from "@/lib/isoGridDebug";
import { cellOverlapsLandmarkSprite, natureBoxOverlapsLandmarkSprite } from "@/lib/fieldLandmarkSprites";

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

describe("field rocks", () => {
  it("does not move farm seats, stubs, paths, lanterns, logs, stumps, or pines", () => {
    const before = generateFieldPathNetwork().cells.map((cell) =>
      cellKey(cell.cellX, cell.cellY),
    );
    const groveBefore = FIELD_GROVE_SEATS.map((seat) =>
      cellKey(seat.cellX, seat.cellY),
    );
    generateFieldRockSeats({ seed: 3 });
    for (const id of FARM_CLUSTER_OBJECT_IDS) {
      expect(FIELD_ISO_OBJECTS[id]).toMatchObject(FIXED_FARM_SEATS[id]);
    }
    expect(FIELD_STUB_SEATS).toHaveLength(10);
    expect(FIELD_LANTERN_SEATS).toHaveLength(7);
    expect(FIELD_LOG_SEATS).toHaveLength(5);
    expect(FIELD_STUMP_SEATS).toHaveLength(5);
    expect(FIELD_GROVE_SEATS).toHaveLength(249);
    const after = generateFieldPathNetwork().cells.map((cell) =>
      cellKey(cell.cellX, cell.cellY),
    );
    expect(after).toEqual(before);
    expect(
      FIELD_GROVE_SEATS.map((seat) => cellKey(seat.cellX, seat.cellY)),
    ).toEqual(groveBefore);
  });

  it("plants only the explicit small-rock layer", () => {
    const expected = [
      [-55, -17],
      [-52, -28],
      [-49, -21],
      [-47, -11],
      [-44, -9],
      [-42, -25],
      [-40, -18],
      [-36, -27],
      [-31, -32],
      [-29, -11],
      [-27, 2],
      [-25, -25],
      [-23, -47],
      [-21, -15],
      [-17, -48],
      [-17, -27],
      [-13, -37],
      [-11, -41],
      [-8, -48],
      [-7, -32],
      [-5, -20],
      [-3, -31],
      [-2, -8],
      [2, -38],
      [3, -24],
      [7, -14],
      [11, -23],
      [-23, 11],
      [-15, 14],
    ] as const;
    expect(FIELD_ROCK_SEATS).toHaveLength(expected.length);
    expect(
      FIELD_ROCK_SEATS.map((seat) => [seat.cellX, seat.cellY]).sort(
        (a, b) => a[0] - b[0] || a[1] - b[1],
      ),
    ).toEqual(
      expected
        .map(([cellX, cellY]) => [cellX, cellY])
        .sort((a, b) => a[0] - b[0] || a[1] - b[1]),
    );
    expect(FIELD_ROCK_SEATS.every((seat) => seat.stage === "small")).toBe(
      true,
    );
    const mediumExpected = [
      [-47, -27],
      [-42, -35],
      [-32, -8],
      [-28, -37],
      [-20, -43],
      [-18, -6],
      [-7, -39],
      [-4, -26],
      [3, -35],
      [6, -21],
      [9, -9],
      [15, -18],
      [-26, 12],
      [-17, 11],
    ] as const;
    expect(FIELD_ROCK_MEDIUM_SEATS).toHaveLength(mediumExpected.length);
    expect(
      FIELD_ROCK_MEDIUM_SEATS.map((seat) => [seat.cellX, seat.cellY]).sort(
        (a, b) => a[0] - b[0] || a[1] - b[1],
      ),
    ).toEqual(
      mediumExpected
        .map(([cellX, cellY]) => [cellX, cellY])
        .sort((a, b) => a[0] - b[0] || a[1] - b[1]),
    );
    expect(FIELD_ROCK_MEDIUM_SEATS.every((seat) => seat.stage === "medium")).toBe(
      true,
    );
    const largeExpected = [
      [-46, -22],
      [-46, -30],
      [-44, -13],
      [-40, -37],
      [-39, -5],
      [-32, -42],
      [-25, -47],
      [-16, 4],
      [-13, -45],
      [-3, -2],
      [1, -26],
      [5, -11],
    ] as const;
    expect(FIELD_ROCK_LARGE_SEATS).toHaveLength(largeExpected.length);
    expect(
      FIELD_ROCK_LARGE_SEATS.map((seat) => [seat.cellX, seat.cellY]).sort(
        (a, b) => a[0] - b[0] || a[1] - b[1],
      ),
    ).toEqual(
      largeExpected
        .map(([cellX, cellY]) => [cellX, cellY])
        .sort((a, b) => a[0] - b[0] || a[1] - b[1]),
    );
    expect(FIELD_ROCK_LARGE_SEATS.every((seat) => seat.stage === "large")).toBe(
      true,
    );
    expect(FIELD_ACTIVE_ROCK_SEATS).toHaveLength(0);
    const planted = generateFieldRockSeats();
    expect(planted).toEqual(
      sortRocksForPaint([
        ...FIELD_ROCK_SEATS,
        ...FIELD_ROCK_MEDIUM_SEATS,
        ...FIELD_ROCK_LARGE_SEATS,
        ...FIELD_ACTIVE_ROCK_SEATS,
      ]),
    );
    expect(generateFieldRockSeats({ seed: FIELD_ROCKS_SEED })).toEqual(planted);
    expect(generateFieldRockSeats({ seed: 99 })).toEqual(planted);
    expect(planted.filter((seat) => seat.stage === "small")).toHaveLength(29);
    expect(planted.filter((seat) => seat.stage === "medium")).toHaveLength(14);
    expect(planted.filter((seat) => seat.stage === "large")).toHaveLength(12);
  });

  it("plants the three rasters and mounts behind farm sprites", () => {
    expect(FIELD_ROCKS_ENABLED).toBe(true);
    expect(FIELD_ROCK_SEATS).toHaveLength(29);
    expect(FIELD_ROCK_SEATS.every((seat) => seat.stage === "small")).toBe(true);
    expect(generateFieldRockSeats()).toEqual(
      sortRocksForPaint([
        ...FIELD_ROCK_SEATS,
        ...FIELD_ROCK_MEDIUM_SEATS,
        ...FIELD_ROCK_LARGE_SEATS,
        ...FIELD_ACTIVE_ROCK_SEATS,
      ]),
    );
    expect(FIELD_ROCK_SMALL_COUNT).toBe(28);
    expect(FIELD_ROCK_MEDIUM_COUNT).toBe(18);
    expect(FIELD_ROCK_LARGE_COUNT).toBe(12);
    expect(FIELD_ROCKS_SEED).toBe(20260929);
    expect(FIELD_ROCK_SCALE).toBe(1);
    expect(existsSync(join(here, "../assets/field-rock-small.webp"))).toBe(true);
    expect(existsSync(join(here, "../assets/field-rock-medium.webp"))).toBe(
      true,
    );
    expect(existsSync(join(here, "../assets/field-rock-large.webp"))).toBe(true);
    expect(FIELD_ROCK_ASSETS.small.displayWidth).toBe(30);
    expect(FIELD_ROCK_ASSETS.medium.displayWidth).toBe(42);
    expect(FIELD_ROCK_ASSETS.large.displayWidth).toBe(54);
    expect(fieldRockArtScale("small", 1)).toBeCloseTo(30 / 1024);
    const style = fieldRockArtStyle("small", 1);
    expect(Number(style.width)).toBeCloseTo(30);
    expect(
      Number(style.left) +
        FIELD_ROCK_ASSETS.small.baseX * fieldRockArtScale("small", 1),
    ).toBeCloseTo(0, 5);
    expect(generateFieldRockSeats({ enabled: false })).toEqual([]);
    expect(
      generateFieldRockSeats({
        seed: 1,
        smallCount: 2,
        mediumCount: 1,
        largeCount: 1,
      }).length,
    ).toBeLessThanOrEqual(4);

    expect(pageSrc).toContain('from "@/components/FieldRocks"');
    const stumpIdx = pageSrc.indexOf("<FieldStumps");
    const rockIdx = pageSrc.indexOf("<FieldRocks");
    const stubIdx = pageSrc.indexOf("<FieldStubLots");
    expect(rockIdx).toBeGreaterThan(stumpIdx);
    expect(stubIdx).toBeGreaterThan(rockIdx);
    const rockBlock = cssSrc.match(/\.field-rock-layer\s*\{[^}]*\}/)?.[0];
    expect(rockBlock).toBeTruthy();
    expect(rockBlock).toMatch(/z-index:\s*4/);
    expect(rockBlock).toMatch(/overflow:\s*visible/);
    expect(rockBlock).not.toMatch(/clip-path/);
    expect(rockBlock).not.toContain("isolation");
    expect(cssSrc).toContain(".field-rock-art");
    expect(cssSrc).toContain(".field-rock-art-clip");
    expect(cssSrc).toMatch(
      /\.field-rock-host\s*\{[\s\S]*?overflow:\s*visible/,
    );

    const html = renderToStaticMarkup(createElement(FieldRocks));
    expect(html).toContain('data-field-rock-layer="true"');
    expect(html).toContain('data-nature-layer-width="1920"');
    expect(html.match(/data-field-rock="true"/g)).toHaveLength(55);
    expect(html.match(/data-rock-stage="small"/g)).toHaveLength(29);
    expect(html.match(/data-rock-stage="medium"/g)).toHaveLength(14);
    expect(html.match(/data-rock-stage="large"/g)).toHaveLength(12);
    expect(html).toContain("field-rock-medium");
    expect(html).toContain("field-rock-large");
    for (const seat of [
      ...FIELD_ROCK_SEATS,
      ...FIELD_ROCK_MEDIUM_SEATS,
      ...FIELD_ROCK_LARGE_SEATS,
    ]) {
      expect(html).toContain(
        `data-iso-cell-x="${seat.cellX}" data-iso-cell-y="${seat.cellY}"`,
      );
    }
  });

  it("labels rock cells while the grid debug toggle is on", () => {
    setIsoGridVisible(false);
    expect(renderToStaticMarkup(createElement(FieldRocks))).not.toContain(
      'data-iso-anchor-kind="rock"',
    );
    setIsoGridVisible(true);
    const html = renderToStaticMarkup(createElement(FieldRocks));
    expect(html.match(/data-iso-anchor-kind="rock"/g)).toHaveLength(55);
    setIsoGridVisible(false);
  });
});
