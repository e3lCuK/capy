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
  natureBoxHitsCells,
  natureGameplayDistance,
  natureStageSpacing,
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
import { cellOverlapsLandmarkSprite } from "@/lib/fieldLandmarkSprites";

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
    expect(FIELD_GROVE_SEATS.length).toBeGreaterThanOrEqual(215);
    const after = generateFieldPathNetwork().cells.map((cell) =>
      cellKey(cell.cellX, cell.cellY),
    );
    expect(after).toEqual(before);
    expect(
      FIELD_GROVE_SEATS.map((seat) => cellKey(seat.cellX, seat.cellY)),
    ).toEqual(groveBefore);
  });

  it("clusters stones more rarely than pines and keeps them off the farm", () => {
    const a = FIELD_ROCK_SEATS.slice();
    const b = generateFieldRockSeats({ seed: FIELD_ROCKS_SEED });
    const c = generateFieldRockSeats({ seed: 99 });
    expect(b.length).toBe(FIELD_ROCK_SEATS.length);
    expect(generateFieldRockSeats()).toEqual(
      sortRocksForPaint([...FIELD_ROCK_SEATS, ...FIELD_ACTIVE_ROCK_SEATS]),
    );
    const small = a.filter((seat) => seat.stage === "small");
    const medium = a.filter((seat) => seat.stage === "medium");
    const large = a.filter((seat) => seat.stage === "large");
    expect(small.length).toBe(FIELD_ROCK_SMALL_COUNT);
    expect(medium.length).toBe(FIELD_ROCK_MEDIUM_COUNT);
    expect(large.length).toBe(FIELD_ROCK_LARGE_COUNT);
    expect(small.length).toBeGreaterThan(medium.length);
    expect(medium.length).toBeGreaterThan(large.length);
    expect(a.length).toBeLessThan(FIELD_GROVE_SEATS.length);
    const aKeys = a.map((seat) => cellKey(seat.cellX, seat.cellY)).join("|");
    const cKeys = c.map((seat) => cellKey(seat.cellX, seat.cellY)).join("|");
    expect(aKeys).not.toEqual(cKeys);

    const blocked = collectBlockedCells(fieldPathObstacles(), 0);
    const pathCells = generateFieldPathNetwork().cells;
    const path = new Set(
      pathCells.map((cell) => cellKey(cell.cellX, cell.cellY)),
    );
    const pads = fieldPathObstacles().flatMap((object) =>
      blockedCellsForSeat(object, 0),
    );

    const nearPads = a.filter(
      (seat) => natureGameplayDistance(seat.cellX, seat.cellY) <= 3,
    );
    expect(nearPads.length).toBeLessThan(a.length * 0.12);
    for (const seat of large) {
      expect(natureGameplayDistance(seat.cellX, seat.cellY)).toBeGreaterThanOrEqual(
        NATURE_LARGE_MIN_GAMEPLAY_DISTANCE,
      );
    }

    const nearGrove = a.filter((seat) =>
      FIELD_GROVE_SEATS.some((pine) => chebyshev(seat, pine) <= 4),
    );
    expect(nearGrove.length).toBeGreaterThan(3);

    const clustered = a.filter((seat) =>
      a.some((other) => other !== seat && chebyshev(seat, other) <= 3),
    );
    expect(clustered.length).toBeGreaterThan(2);
    expect(a.length - clustered.length).toBeGreaterThan(2);

    for (const seat of a) {
      const box = rockSpriteWorldBox(
        seat.stage,
        seat.cellX,
        seat.cellY,
        seat.flip,
      );
      expect(natureBoxHitsCells(box, pathCells)).toBe(false);
      expect(natureBoxHitsCells(box, pads)).toBe(false);
      expect(cellOverlapsLandmarkSprite(seat.cellX, seat.cellY)).toBe(false);
      expect(blocked.has(cellKey(seat.cellX, seat.cellY))).toBe(false);
      expect(path.has(cellKey(seat.cellX, seat.cellY))).toBe(false);
      expect(fieldRockSortZ(seat.cellX, seat.cellY)).toBe(
        FIELD_ROCK_SORT_Z_BASE + seat.cellX + seat.cellY,
      );
      for (const pad of pads) {
        expect(chebyshev(seat, pad)).toBeGreaterThanOrEqual(
          NATURE_PAD_CLEARANCE[seat.stage],
        );
      }
      for (const cell of pathCells) {
        expect(chebyshev(seat, cell)).toBeGreaterThanOrEqual(
          NATURE_PATH_CLEARANCE[seat.stage],
        );
      }
      for (const lamp of FIELD_LANTERN_SEATS) {
        expect(chebyshev(seat, lamp)).toBeGreaterThanOrEqual(
          FIELD_ROCK_LANTERN_MIN_DISTANCE,
        );
      }
      for (const pile of FIELD_LOG_SEATS) {
        expect(chebyshev(seat, pile)).toBeGreaterThanOrEqual(
          FIELD_ROCK_LOG_MIN_DISTANCE,
        );
      }
      for (const stump of FIELD_STUMP_SEATS) {
        expect(chebyshev(seat, stump)).toBeGreaterThanOrEqual(
          FIELD_ROCK_STUMP_MIN_DISTANCE,
        );
      }
      for (const pine of FIELD_GROVE_SEATS) {
        expect(chebyshev(seat, pine)).toBeGreaterThanOrEqual(
          NATURE_ROCK_GROVE_GAP[pine.stage],
        );
      }
    }
    for (let i = 0; i < a.length; i += 1) {
      for (let j = i + 1; j < a.length; j += 1) {
        expect(chebyshev(a[i]!, a[j]!)).toBeGreaterThanOrEqual(
          natureStageSpacing(a[i]!.stage, a[j]!.stage),
        );
      }
    }
  });

  it("plants the three rasters and mounts behind farm sprites", () => {
    expect(FIELD_ROCKS_ENABLED).toBe(true);
    expect(FIELD_ROCK_SEATS).toHaveLength(
      FIELD_ROCK_SMALL_COUNT +
        FIELD_ROCK_MEDIUM_COUNT +
        FIELD_ROCK_LARGE_COUNT,
    );
    expect(generateFieldRockSeats()).toEqual(
      sortRocksForPaint([...FIELD_ROCK_SEATS, ...FIELD_ACTIVE_ROCK_SEATS]),
    );
    expect(FIELD_ROCK_SMALL_COUNT).toBe(18);
    expect(FIELD_ROCK_MEDIUM_COUNT).toBe(12);
    expect(FIELD_ROCK_LARGE_COUNT).toBe(8);
    expect(FIELD_ROCKS_SEED).toBe(20260929);
    expect(FIELD_ROCK_SCALE).toBe(1);
    expect(existsSync(join(here, "../assets/field-rock-small.png"))).toBe(true);
    expect(existsSync(join(here, "../assets/field-rock-medium.png"))).toBe(
      true,
    );
    expect(existsSync(join(here, "../assets/field-rock-large.png"))).toBe(true);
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
    expect(html).toContain("field-rock-small.png");
    expect(html).toContain("field-rock-medium.png");
    expect(html).toContain("field-rock-large.png");
    expect(html.match(/data-field-rock="true"/g)?.length).toBe(
      generateFieldRockSeats().length,
    );
    expect(html.match(/data-rock-stage="small"/g)?.length).toBe(
      generateFieldRockSeats().filter((seat) => seat.stage === "small").length,
    );
    expect(html).toContain("data-world-x=");
    expect(html).toContain("var(--field-camera-x)");
    expect(html).toMatch(/data-nature-clip="true"/);
  });

  it("labels rock cells while the grid debug toggle is on", () => {
    const seats = generateFieldRockSeats();
    setIsoGridVisible(false);
    expect(renderToStaticMarkup(createElement(FieldRocks))).not.toContain(
      'data-iso-anchor-kind="rock"',
    );
    setIsoGridVisible(true);
    const html = renderToStaticMarkup(createElement(FieldRocks));
    const first = seats[0]!;
    expect(html).toContain('data-iso-anchor-kind="rock"');
    expect(html).toContain(`${first.cellX},${first.cellY} (1)`);
    expect(html.match(/data-iso-anchor-kind="rock"/g)?.length).toBe(
      seats.length,
    );
    setIsoGridVisible(false);
  });
});
