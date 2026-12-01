import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import FieldStumps from "@/components/FieldStumps";
import {
  FARM_CLUSTER_OBJECT_IDS,
  FIELD_ISO_OBJECTS,
} from "@/lib/fieldIsoObjects";
import {
  FIELD_STUMP_ASSET,
  FIELD_STUMP_DISPLAY_WIDTH,
  fieldStumpArtScale,
  fieldStumpArtStyle,
} from "@/lib/fieldStumpArt";
import {
  FIELD_STUMP_REMOVED_SEATS,
  FIELD_STUMP_REMOVE_RATIO,
  FIELD_STUMP_SEATS,
  FIELD_STUMPS_COUNT,
  FIELD_STUMPS_ENABLED,
  FIELD_STUMPS_SEED,
  FIELD_STUMP_LANTERN_MIN_DISTANCE,
  FIELD_STUMP_LOG_MIN_DISTANCE,
  FIELD_STUMP_MIN_DISTANCE,
  FIELD_STUMP_OBJECT_MIN_DISTANCE,
  FIELD_STUMP_SCALE,
  FIELD_STUMP_SORT_Z_BASE,
  fieldStumpSortZ,
  generateFieldStumpSeats,
  sortStumpsForPaint,
} from "@/lib/fieldStumps";
import { FIELD_ACTIVE_STUMP_SEATS } from "@/lib/fieldActiveZoneNature";
import { FIELD_LANTERN_SEATS } from "@/lib/fieldLanterns";
import { FIELD_LOG_SEATS } from "@/lib/fieldLogs";
import {
  blockedCellsForSeat,
  cellKey,
  collectBlockedCells,
  fieldPathObstacles,
  generateFieldPathNetwork,
} from "@/lib/fieldPathNetwork";
import { FIELD_STUB_SEATS } from "@/lib/fieldStubs";
import { isCellActive, isOuterGrassCell } from "@/lib/isoActiveZone";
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

function chebyshev(
  a: { cellX: number; cellY: number },
  b: { cellX: number; cellY: number },
): number {
  return Math.max(Math.abs(a.cellX - b.cellX), Math.abs(a.cellY - b.cellY));
}

describe("field stumps", () => {
  it("does not move farm seats, stubs, paths, lanterns, or logs", () => {
    const before = generateFieldPathNetwork().cells.map((cell) =>
      cellKey(cell.cellX, cell.cellY),
    );
    const logsBefore = FIELD_LOG_SEATS.map((seat) =>
      cellKey(seat.cellX, seat.cellY),
    );
    generateFieldStumpSeats({ seed: 3 });
    for (const id of FARM_CLUSTER_OBJECT_IDS) {
      expect(FIELD_ISO_OBJECTS[id]).toMatchObject(FIXED_FARM_SEATS[id]);
    }
    expect(FIELD_STUB_SEATS).toHaveLength(10);
    expect(FIELD_LANTERN_SEATS).toHaveLength(7);
    expect(FIELD_LOG_SEATS).toHaveLength(5);
    const after = generateFieldPathNetwork().cells.map((cell) =>
      cellKey(cell.cellX, cell.cellY),
    );
    expect(after).toEqual(before);
    expect(
      FIELD_LOG_SEATS.map((seat) => cellKey(seat.cellX, seat.cellY)),
    ).toEqual(logsBefore);
  });

  it("spreads around the island outside the active zone and stays off pads, paths, lamps, and logs", () => {
    const a = generateFieldStumpSeats({ seed: 11, count: 14 });
    const b = generateFieldStumpSeats({ seed: 11, count: 14 });
    const c = generateFieldStumpSeats({ seed: 99, count: 14 });
    expect(a).toEqual(b);
    expect(a.length).toBeGreaterThan(8);
    expect(a.length).toBeLessThanOrEqual(14);
    const aKeys = a.map((seat) => cellKey(seat.cellX, seat.cellY)).join("|");
    const cKeys = c.map((seat) => cellKey(seat.cellX, seat.cellY)).join("|");
    expect(aKeys).not.toEqual(cKeys);

    const blocked = collectBlockedCells(fieldPathObstacles(), 0);
    const path = new Set(
      generateFieldPathNetwork().cells.map((cell) =>
        cellKey(cell.cellX, cell.cellY),
      ),
    );
    const pads = fieldPathObstacles().flatMap((object) =>
      blockedCellsForSeat(object, 0),
    );
    const xs = a.map((seat) => seat.cellX);
    const ys = a.map((seat) => seat.cellY);
    expect(Math.max(...xs) - Math.min(...xs)).toBeGreaterThanOrEqual(16);
    expect(Math.max(...ys) - Math.min(...ys)).toBeGreaterThanOrEqual(16);

    for (const seat of a) {
      expect(isCellActive(seat.cellX, seat.cellY)).toBe(false);
      expect(isOuterGrassCell(seat.cellX, seat.cellY)).toBe(true);
      expect(blocked.has(cellKey(seat.cellX, seat.cellY))).toBe(false);
      expect(path.has(cellKey(seat.cellX, seat.cellY))).toBe(false);
      expect(fieldStumpSortZ(seat.cellX, seat.cellY)).toBe(
        FIELD_STUMP_SORT_Z_BASE + seat.cellX + seat.cellY,
      );
      for (const pad of pads) {
        expect(chebyshev(seat, pad)).toBeGreaterThanOrEqual(
          FIELD_STUMP_OBJECT_MIN_DISTANCE,
        );
      }
      for (const lamp of FIELD_LANTERN_SEATS) {
        expect(chebyshev(seat, lamp)).toBeGreaterThanOrEqual(
          FIELD_STUMP_LANTERN_MIN_DISTANCE,
        );
      }
      for (const pile of FIELD_LOG_SEATS) {
        expect(chebyshev(seat, pile)).toBeGreaterThanOrEqual(
          FIELD_STUMP_LOG_MIN_DISTANCE,
        );
      }
    }
    for (let i = 0; i < a.length; i += 1) {
      for (let j = i + 1; j < a.length; j += 1) {
        expect(chebyshev(a[i]!, a[j]!)).toBeGreaterThanOrEqual(
          FIELD_STUMP_MIN_DISTANCE,
        );
      }
    }
  });

  it("plants the stump raster and mounts behind farm sprites", () => {
    expect(FIELD_STUMPS_ENABLED).toBe(true);
    expect(FIELD_STUMP_REMOVE_RATIO).toBe(0.66);
    expect(FIELD_STUMP_SEATS).toHaveLength(FIELD_STUMPS_COUNT);
    const defaultSeats = generateFieldStumpSeats();
    expect(defaultSeats).toEqual(
      sortStumpsForPaint([...FIELD_STUMP_SEATS, ...FIELD_ACTIVE_STUMP_SEATS]),
    );
    expect(FIELD_STUMP_SEATS).toHaveLength(5);
    for (const seat of FIELD_STUMP_SEATS) {
      expect(isCellActive(seat.cellX, seat.cellY)).toBe(false);
      expect(isOuterGrassCell(seat.cellX, seat.cellY)).toBe(true);
    }
    for (const seat of FIELD_ACTIVE_STUMP_SEATS) {
      expect(isCellActive(seat.cellX, seat.cellY)).toBe(true);
    }
    for (const gone of FIELD_STUMP_REMOVED_SEATS) {
      expect(
        defaultSeats.some(
          (seat) => seat.cellX === gone.cellX && seat.cellY === gone.cellY,
        ),
      ).toBe(false);
    }
    expect(FIELD_STUMP_REMOVED_SEATS).toHaveLength(9);
    expect(FIELD_STUMPS_COUNT).toBe(5);
    expect(FIELD_STUMPS_SEED).toBe(20260928);
    expect(FIELD_STUMP_MIN_DISTANCE).toBe(5);
    expect(FIELD_STUMP_OBJECT_MIN_DISTANCE).toBe(3);
    expect(FIELD_STUMP_LANTERN_MIN_DISTANCE).toBe(3);
    expect(FIELD_STUMP_LOG_MIN_DISTANCE).toBe(3);
    expect(FIELD_STUMP_SCALE).toBe(1);
    expect(FIELD_STUMP_SORT_Z_BASE).toBe(80);
    expect(existsSync(join(here, "../assets/field-stump.webp"))).toBe(true);
    expect(FIELD_STUMP_ASSET.nativeWidth).toBe(1024);
    expect(FIELD_STUMP_ASSET.nativeHeight).toBe(682);
    expect(FIELD_STUMP_DISPLAY_WIDTH).toBe(36);
    expect(fieldStumpArtScale(1)).toBeCloseTo(36 / 1024);
    const style = fieldStumpArtStyle(1);
    expect(Number(style.width)).toBeCloseTo(36);
    expect(
      Number(style.left) + FIELD_STUMP_ASSET.baseX * fieldStumpArtScale(1),
    ).toBeCloseTo(0, 5);
    expect(generateFieldStumpSeats({ enabled: false })).toEqual([]);
    expect(
      generateFieldStumpSeats({ seed: 1, count: 4 }).length,
    ).toBeLessThanOrEqual(4);

    expect(pageSrc).toContain('from "@/components/FieldStumps"');
    const logIdx = pageSrc.indexOf("<FieldLogs");
    const stumpIdx = pageSrc.indexOf("<FieldStumps");
    const stubIdx = pageSrc.indexOf("<FieldStubLots");
    expect(stumpIdx).toBeGreaterThan(logIdx);
    expect(stubIdx).toBeGreaterThan(stumpIdx);
    expect(cssSrc).toMatch(/\.field-stump-layer\s*\{[\s\S]*?z-index:\s*4/);
    expect(cssSrc).toContain(".field-stump-art");

    const html = renderToStaticMarkup(createElement(FieldStumps));
    expect(html).toContain('data-field-stump-layer="true"');
    expect(html).toContain("field-stump.webp");
    expect(html.match(/data-field-stump="true"/g)?.length).toBe(
      generateFieldStumpSeats().length,
    );
  });

  it("labels stump cells while the grid debug toggle is on", () => {
    const seats = generateFieldStumpSeats();
    setIsoGridVisible(false);
    expect(renderToStaticMarkup(createElement(FieldStumps))).not.toContain(
      'data-iso-anchor-kind="stump"',
    );
    setIsoGridVisible(true);
    const html = renderToStaticMarkup(createElement(FieldStumps));
    const first = seats[0]!;
    expect(html).toContain('data-iso-anchor-kind="stump"');
    expect(html).toContain(`${first.cellX},${first.cellY} (1)`);
    expect(html.match(/data-iso-anchor-kind="stump"/g)?.length).toBe(
      seats.length,
    );
    setIsoGridVisible(false);
  });
});
