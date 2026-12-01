import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import FieldFences from "@/components/FieldFences";
import {
  FARM_CLUSTER_OBJECT_IDS,
  FIELD_ISO_OBJECTS,
} from "@/lib/fieldIsoObjects";
import {
  FIELD_FENCE_ALIGN_ROTATE_DEG,
  FIELD_FENCE_ALONG_ASSET,
  FIELD_FENCE_ASSETS,
  FIELD_FENCE_DISPLAY_WIDTH,
  fenceFacingFlip,
  fieldFenceArtScale,
  fieldFenceArtStyle,
  fenceClearanceWorldBox,
  fenceSpriteExtents,
} from "@/lib/fieldFenceArt";
import {
  FIELD_FENCE_LANTERN_MIN_DISTANCE,
  FIELD_FENCE_MIN_DISTANCE,
  FIELD_FENCE_NATURE_MIN_DISTANCE,
  FIELD_FENCE_OBJECT_MIN_DISTANCE,
  FIELD_FENCE_PATH_MIN_DISTANCE,
  FIELD_FENCE_SCALE,
  FIELD_FENCE_SEATS,
  FIELD_FENCE_SORT_Z_BASE,
  FIELD_FENCE_STUB_MIN_DISTANCE,
  FIELD_FENCES_COUNT,
  FIELD_FENCES_ENABLED,
  FIELD_FENCES_SEED,
  fenceFootprintCells,
  fieldFenceSortZ,
  generateFieldFenceSeats,
  sortFencesForPaint,
} from "@/lib/fieldFences";
import {
  ACTIVE_ZONE_NATURE_CONFIG,
  FIELD_ACTIVE_GROVE_SEATS,
  FIELD_ACTIVE_LOG_SEATS,
  FIELD_ACTIVE_ROCK_SEATS,
  FIELD_ACTIVE_STUMP_SEATS,
  isActiveInteriorCell,
} from "@/lib/fieldActiveZoneNature";
import { FIELD_GROVE_SEATS, FIELD_GROVE_SEED } from "@/lib/fieldGroveTrees";
import { FIELD_LANTERN_SEATS } from "@/lib/fieldLanterns";
import { FIELD_LOG_SEATS, FIELD_LOGS_SEED } from "@/lib/fieldLogs";
import {
  natureBoxHitsCells,
  natureSpriteClipLayout,
} from "@/lib/fieldNatureDensity";
import {
  blockedCellsForSeat,
  cellKey,
  collectBlockedCells,
  fieldPathObstacles,
  generateFieldPathNetwork,
} from "@/lib/fieldPathNetwork";
import { FIELD_ROCK_SEATS, FIELD_ROCKS_SEED } from "@/lib/fieldRocks";
import { FIELD_STUB_SEATS } from "@/lib/fieldStubs";
import { FIELD_STUMP_SEATS, FIELD_STUMPS_SEED } from "@/lib/fieldStumps";
import { ACTIVE_ZONE_CENTER, isCellActive } from "@/lib/isoActiveZone";
import { cellCenter, worldPointToCss } from "@/lib/isoGrid";
import { setIsoGridVisible } from "@/lib/isoGridDebug";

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

const GROVE_KEYS = FIELD_GROVE_SEATS.map((seat) =>
  cellKey(seat.cellX, seat.cellY),
);
const ROCK_KEYS = FIELD_ROCK_SEATS.map((seat) =>
  cellKey(seat.cellX, seat.cellY),
);
const LOG_KEYS = FIELD_LOG_SEATS.map((seat) => cellKey(seat.cellX, seat.cellY));
const STUMP_KEYS = FIELD_STUMP_SEATS.map((seat) =>
  cellKey(seat.cellX, seat.cellY),
);

function chebyshev(
  a: { cellX: number; cellY: number },
  b: { cellX: number; cellY: number },
): number {
  return Math.max(Math.abs(a.cellX - b.cellX), Math.abs(a.cellY - b.cellY));
}

function minChebyshevTo(
  cells: readonly { cellX: number; cellY: number }[],
  others: readonly { cellX: number; cellY: number }[],
): number {
  return Math.min(
    ...cells.flatMap((cell) => others.map((other) => chebyshev(cell, other))),
  );
}

function islandSide(seat: { cellX: number; cellY: number }): "x+" | "x-" | "y+" | "y-" {
  const dx = seat.cellX - ACTIVE_ZONE_CENTER.cellX;
  const dy = seat.cellY - ACTIVE_ZONE_CENTER.cellY;
  if (Math.abs(dx) >= Math.abs(dy)) return dx >= 0 ? "x+" : "x-";
  return dy >= 0 ? "y+" : "y-";
}

describe("field wooden fences", () => {
  it("does not move farm seats, stubs, paths, lanterns, or nature freezes", () => {
    const before = generateFieldPathNetwork().cells.map((cell) =>
      cellKey(cell.cellX, cell.cellY),
    );
    generateFieldFenceSeats({ seed: 7, count: 6 });
    for (const id of FARM_CLUSTER_OBJECT_IDS) {
      expect(FIELD_ISO_OBJECTS[id]).toMatchObject(FIXED_FARM_SEATS[id]);
    }
    expect(FIELD_STUB_SEATS).toHaveLength(10);
    expect(FIELD_LANTERN_SEATS).toHaveLength(7);
    expect(FIELD_GROVE_SEATS).toHaveLength(249);
    expect(FIELD_ROCK_SEATS).toHaveLength(29);
    expect(FIELD_LOG_SEATS).toHaveLength(5);
    expect(FIELD_STUMP_SEATS).toHaveLength(5);
    expect(FIELD_GROVE_SEATS.map((seat) => cellKey(seat.cellX, seat.cellY))).toEqual(
      GROVE_KEYS,
    );
    expect(FIELD_ROCK_SEATS.map((seat) => cellKey(seat.cellX, seat.cellY))).toEqual(
      ROCK_KEYS,
    );
    expect(FIELD_LOG_SEATS.map((seat) => cellKey(seat.cellX, seat.cellY))).toEqual(
      LOG_KEYS,
    );
    expect(FIELD_STUMP_SEATS.map((seat) => cellKey(seat.cellX, seat.cellY))).toEqual(
      STUMP_KEYS,
    );
    expect(FIELD_ACTIVE_GROVE_SEATS).toHaveLength(0);
    expect(FIELD_ACTIVE_ROCK_SEATS).toHaveLength(0);
    expect(FIELD_ACTIVE_LOG_SEATS).toHaveLength(1);
    expect(FIELD_ACTIVE_STUMP_SEATS).toHaveLength(2);
    expect(ACTIVE_ZONE_NATURE_CONFIG.maxSmallTrees).toBe(12);
    expect(ACTIVE_ZONE_NATURE_CONFIG.maxSmallRocks).toBe(12);
    expect(ACTIVE_ZONE_NATURE_CONFIG.maxLogs).toBe(4);
    expect(ACTIVE_ZONE_NATURE_CONFIG.maxStumps).toBe(4);
    expect(ACTIVE_ZONE_NATURE_CONFIG.maxTotal).toBe(20);
    const after = generateFieldPathNetwork().cells.map((cell) =>
      cellKey(cell.cellX, cell.cellY),
    );
    expect(after).toEqual(before);
  });

  it("keeps the fence seed independent from grove and other nature seeds", () => {
    expect(FIELD_FENCES_SEED).toBe(20261002);
    expect(FIELD_FENCES_SEED).not.toBe(FIELD_GROVE_SEED);
    expect(FIELD_FENCES_SEED).not.toBe(FIELD_ROCKS_SEED);
    expect(FIELD_FENCES_SEED).not.toBe(FIELD_LOGS_SEED);
    expect(FIELD_FENCES_SEED).not.toBe(FIELD_STUMPS_SEED);
    expect(FIELD_FENCES_SEED).not.toBe(ACTIVE_ZONE_NATURE_CONFIG.seed);
    const a = generateFieldFenceSeats({ seed: 11, count: 6 });
    const b = generateFieldFenceSeats({ seed: 11, count: 6 });
    const c = generateFieldFenceSeats({ seed: 99, count: 6 });
    expect(a).toEqual(b);
    const aKeys = a.map((seat) => cellKey(seat.cellX, seat.cellY)).join("|");
    const cKeys = c.map((seat) => cellKey(seat.cellX, seat.cellY)).join("|");
    expect(aKeys).not.toEqual(cKeys);
    expect(FIELD_GROVE_SEED).toBe(20260928);
    expect(FIELD_GROVE_SEATS).toHaveLength(249);
  });

  it("plants only on legal grass with clearance from buildings, roads, and nature", () => {
    const seats = generateFieldFenceSeats({ seed: FIELD_FENCES_SEED, count: 6 });
    expect(seats.length).toBeGreaterThanOrEqual(3);
    expect(seats.length).toBeLessThanOrEqual(6);

    const blocked = collectBlockedCells(fieldPathObstacles(), 0);
    const path = generateFieldPathNetwork().cells;
    const pathKeys = new Set(path.map((cell) => cellKey(cell.cellX, cell.cellY)));
    const pads = fieldPathObstacles().flatMap((object) =>
      blockedCellsForSeat(object, 0),
    );
    const nature = [
      ...FIELD_GROVE_SEATS,
      ...FIELD_ROCK_SEATS,
      ...FIELD_LOG_SEATS,
      ...FIELD_STUMP_SEATS,
      ...FIELD_ACTIVE_GROVE_SEATS,
      ...FIELD_ACTIVE_ROCK_SEATS,
      ...FIELD_ACTIVE_LOG_SEATS,
      ...FIELD_ACTIVE_STUMP_SEATS,
    ];

    const facings = new Set(seats.map((seat) => seat.facing));
    expect(facings.has("along")).toBe(true);
    expect(facings.has("across")).toBe(true);
    for (const seat of seats) {
      expect(seat.flip).toBe(fenceFacingFlip(seat.facing));
    }

    for (const seat of seats) {
      expect(isCellActive(seat.cellX, seat.cellY)).toBe(true);
      expect(isActiveInteriorCell(seat.cellX, seat.cellY)).toBe(true);
      expect(blocked.has(cellKey(seat.cellX, seat.cellY))).toBe(false);
      expect(pathKeys.has(cellKey(seat.cellX, seat.cellY))).toBe(false);
      const cells = fenceFootprintCells(seat.cellX, seat.cellY, seat.facing);
      expect(cells).toHaveLength(3);
      for (const cell of cells) {
        expect(isCellActive(cell.cellX, cell.cellY)).toBe(true);
        expect(blocked.has(cellKey(cell.cellX, cell.cellY))).toBe(false);
        expect(pathKeys.has(cellKey(cell.cellX, cell.cellY))).toBe(false);
      }
      const box = fenceClearanceWorldBox(
        seat.facing,
        seat.cellX,
        seat.cellY,
        seat.flip,
        FIELD_FENCE_SCALE,
      );
      expect(natureBoxHitsCells(box, pads)).toBe(false);
      expect(minChebyshevTo(cells, pads)).toBeGreaterThanOrEqual(
        FIELD_FENCE_OBJECT_MIN_DISTANCE,
      );
      expect(minChebyshevTo(cells, path)).toBeGreaterThanOrEqual(
        FIELD_FENCE_PATH_MIN_DISTANCE,
      );
      expect(minChebyshevTo(cells, FIELD_LANTERN_SEATS)).toBeGreaterThanOrEqual(
        FIELD_FENCE_LANTERN_MIN_DISTANCE,
      );
      expect(minChebyshevTo(cells, FIELD_STUB_SEATS)).toBeGreaterThanOrEqual(
        FIELD_FENCE_STUB_MIN_DISTANCE,
      );
      expect(minChebyshevTo(cells, nature)).toBeGreaterThanOrEqual(
        FIELD_FENCE_NATURE_MIN_DISTANCE,
      );
      expect(fieldFenceSortZ(seat.cellX, seat.cellY)).toBe(
        FIELD_FENCE_SORT_Z_BASE + seat.cellX + seat.cellY,
      );
    }
    for (let i = 0; i < seats.length; i += 1) {
      for (let j = i + 1; j < seats.length; j += 1) {
        expect(chebyshev(seats[i]!, seats[j]!)).toBeGreaterThanOrEqual(
          FIELD_FENCE_MIN_DISTANCE,
        );
      }
    }
  });

  it("stays sparse and does not form a perimeter frame", () => {
    const seats = generateFieldFenceSeats();
    expect(generateFieldFenceSeats()).toEqual(
      sortFencesForPaint([...FIELD_FENCE_SEATS]),
    );
    expect(seats.length).toBe(FIELD_FENCES_COUNT);
    expect(seats.length).toBeGreaterThanOrEqual(3);
    expect(seats.length).toBeLessThanOrEqual(6);
    for (const seat of FIELD_FENCE_SEATS) {
      expect(seat.flip).toBe(fenceFacingFlip(seat.facing));
    }

    const sides: Record<string, number> = { "x+": 0, "x-": 0, "y+": 0, "y-": 0 };
    for (const seat of seats) {
      expect(isCellActive(seat.cellX, seat.cellY)).toBe(true);
      sides[islandSide(seat)] += 1;
    }
    for (const count of Object.values(sides)) {
      expect(count).toBeLessThanOrEqual(2);
    }
    expect(Math.max(...seats.map((seat) => seat.cellX)) -
      Math.min(...seats.map((seat) => seat.cellX))).toBeGreaterThanOrEqual(12);
    expect(generateFieldFenceSeats({ count: 20, seed: 3 }).length).toBeLessThan(
      12,
    );
  });

  it("plants the fence raster on the 2:1 cell diagonals", () => {
    expect(FIELD_FENCES_ENABLED).toBe(true);
    expect(existsSync(join(here, "../assets/field-fence.webp"))).toBe(true);
    expect(FIELD_FENCE_ALONG_ASSET.nativeWidth).toBe(1024);
    expect(FIELD_FENCE_ALONG_ASSET.nativeHeight).toBe(682);
    expect(FIELD_FENCE_ALONG_ASSET.baseX).toBe(492);
    expect(FIELD_FENCE_ALONG_ASSET.baseY).toBe(503);
    expect(FIELD_FENCE_DISPLAY_WIDTH).toBe(60);
    expect(FIELD_FENCE_ASSETS.across.nativeWidth).toBe(1024);
    expect(FIELD_FENCE_ALIGN_ROTATE_DEG).toBeCloseTo(6.3, 1);
    expect(fieldFenceArtScale("along", 1)).toBeCloseTo(60 / 1024);
    const style = fieldFenceArtStyle("along", 1);
    expect(Number(style.width)).toBeCloseTo(60);
    expect(
      Number(style.left) +
        FIELD_FENCE_ALONG_ASSET.baseX * fieldFenceArtScale("along", 1),
    ).toBeCloseTo(0, 5);
    expect(style.transform).toBe(
      `rotate(${FIELD_FENCE_ALIGN_ROTATE_DEG}deg)`,
    );
    expect(fieldFenceArtStyle("across", 1).transform).toBe(
      `scaleX(-1) rotate(${FIELD_FENCE_ALIGN_ROTATE_DEG}deg)`,
    );
    expect(JSON.stringify(style)).not.toMatch(/rotate\(90/);
    expect(generateFieldFenceSeats({ enabled: false })).toEqual([]);
    expect(
      generateFieldFenceSeats({ seed: 1, count: 3 }).length,
    ).toBeLessThanOrEqual(3);

    expect(pageSrc).toContain('from "@/components/FieldFences"');
    const rockIdx = pageSrc.indexOf("<FieldRocks");
    const fenceIdx = pageSrc.indexOf("<FieldFences");
    const stubIdx = pageSrc.indexOf("<FieldStubLots");
    expect(fenceIdx).toBeGreaterThan(rockIdx);
    expect(stubIdx).toBeGreaterThan(fenceIdx);

    const fenceBlock = cssSrc.match(/\.field-fence-layer\s*\{[^}]*\}/)?.[0];
    expect(fenceBlock).toBeTruthy();
    expect(fenceBlock).not.toContain("z-index");
    expect(fenceBlock).not.toContain("isolation");
    expect(fenceBlock).toMatch(/overflow:\s*visible/);
    expect(fenceBlock).not.toMatch(/clip-path/);
    expect(cssSrc).toContain(".field-fence-art");
    expect(cssSrc).toContain(".field-fence-art-clip");
    expect(cssSrc).toMatch(
      /\.field-fence-host\s*\{[\s\S]*?overflow:\s*visible/,
    );
    // The field node carries both classes: stage positions absolute children,
    // game-area keeps overflow visible and the cqi container.
    expect(pageSrc).toContain("game-area kapitsa-stage");
    expect(cssSrc).toMatch(/\.kapitsa-stage\s*\{[^}]*position:\s*relative/);
    expect(cssSrc).toMatch(/\.game-area\s*\{[^}]*overflow:\s*visible/);
    expect(cssSrc).toMatch(/\.game-area\s*\{[^}]*container-type:\s*inline-size/);
    expect(cssSrc).toMatch(/\.game-area\s*\{[^}]*isolation:\s*isolate/);

    const html = renderToStaticMarkup(createElement(FieldFences));
    expect(html).toContain('data-field-fence-layer="true"');
    expect(html).toContain('data-nature-layer-width="1920"');
    expect(html).toContain('data-nature-layer-height="1080"');
    expect(html).toContain("field-fence.webp");
    expect(html).toContain(`rotate(${FIELD_FENCE_ALIGN_ROTATE_DEG}deg)`);
    expect(html).not.toMatch(/rotate\(90/);
    expect(html.match(/data-field-fence="true"/g)?.length).toBe(seatsCount());
    expect(html).toContain("data-world-x=");
    expect(html).toContain("var(--field-camera-x)");
    expect(html).toContain("var(--field-world-y-shift)");
    for (const seat of generateFieldFenceSeats()) {
      const plant = cellCenter(seat.cellX, seat.cellY);
      const css = worldPointToCss(plant);
      expect(html).toContain(`data-world-x="${plant.x}"`);
      expect(html).toContain(`data-render-x="${css.left}"`);
      expect(html).toContain(`data-fence-facing="${seat.facing}"`);
    }
  });

  it("clips overflowing artwork at the world edge, not the game-area", () => {
    const plant = { x: 8, bottom: 200 };
    const extents = fenceSpriteExtents("along", false, 1);
    const layout = natureSpriteClipLayout(plant, extents);
    expect(layout.clipPath).toMatch(/inset\(/);
    expect(layout.clipPath).toMatch(/px/);
    expect(cssSrc).toContain(".field-fence-art-clip");
    const html = renderToStaticMarkup(createElement(FieldFences));
    expect(html).not.toContain("overflow:hidden");
  });

  it("labels fence cells while the grid debug toggle is on", () => {
    const seats = generateFieldFenceSeats();
    setIsoGridVisible(false);
    expect(renderToStaticMarkup(createElement(FieldFences))).not.toContain(
      'data-iso-anchor-kind="fence"',
    );
    setIsoGridVisible(true);
    const html = renderToStaticMarkup(createElement(FieldFences));
    const first = seats[0]!;
    expect(html).toContain('data-iso-anchor-kind="fence"');
    expect(html).toContain(`${first.cellX},${first.cellY} (1)`);
    expect(html.match(/data-iso-anchor-kind="fence"/g)?.length).toBe(seats.length);
    setIsoGridVisible(false);
  });
});

function seatsCount(): number {
  return generateFieldFenceSeats().length;
}
