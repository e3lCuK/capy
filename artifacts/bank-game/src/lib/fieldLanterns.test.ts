import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import FieldLanterns from "@/components/FieldLanterns";
import {
  FARM_CLUSTER_OBJECT_IDS,
  FIELD_ISO_OBJECTS,
} from "@/lib/fieldIsoObjects";
import {
  FIELD_LANTERN_ASSET,
  FIELD_LANTERN_DISPLAY_HEIGHT,
  fieldLanternArtScale,
  fieldLanternArtStyle,
} from "@/lib/fieldLanternArt";
import {
  FIELD_LANTERN_REMOVED_SEATS,
  FIELD_LANTERN_SEATS,
  FIELD_LANTERNS_COUNT,
  FIELD_LANTERNS_ENABLED,
  FIELD_LANTERNS_SEED,
  FIELD_LANTERN_FACTORY_MIN_DISTANCE,
  FIELD_LANTERN_SORT_Z_BASE,
  FIELD_LANTERN_JUNCTION_RADIUS,
  FIELD_LANTERN_MIN_DISTANCE,
  FIELD_LANTERN_OBJECT_MIN_DISTANCE,
  FIELD_LANTERN_PATH_MAX_DISTANCE,
  FIELD_LANTERN_SCALE,
  FIELD_LANTERN_SECTORS,
  FIELD_LANTERN_WAREHOUSE_ABOVE_COUNT,
  FIELD_LANTERN_WAREHOUSE_ABOVE_MIN_DISTANCE,
  fieldPathJunctions,
  generateFieldLanternSeats,
  fieldLanternSortZ,
  isLanternAboveWarehouse,
  isLanternBehindFarmObject,
  isLanternInUpperActiveZone,
  isLanternHiddenByFarmObjects,
  lanternObjectClearance,
} from "@/lib/fieldLanterns";
import {
  blockedCellsForSeat,
  cellKey,
  collectBlockedCells,
  fieldPathObstacles,
  generateFieldPathNetwork,
} from "@/lib/fieldPathNetwork";
import { FIELD_STUB_SEATS } from "@/lib/fieldStubs";
import { ACTIVE_ZONE_CENTER, isCellActive } from "@/lib/isoActiveZone";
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

describe("field lanterns", () => {
  it("does not move farm seats, stubs, or the path network", () => {
    const before = generateFieldPathNetwork().cells.map((cell) =>
      cellKey(cell.cellX, cell.cellY),
    );
    generateFieldLanternSeats({ seed: 3 });
    for (const id of FARM_CLUSTER_OBJECT_IDS) {
      expect(FIELD_ISO_OBJECTS[id]).toMatchObject(FIXED_FARM_SEATS[id]);
    }
    expect(FIELD_STUB_SEATS).toHaveLength(10);
    const after = generateFieldPathNetwork().cells.map((cell) =>
      cellKey(cell.cellX, cell.cellY),
    );
    expect(after).toEqual(before);
  });

  it("is deterministic and stays off pads, paths, and other lanterns", () => {
    const a = generateFieldLanternSeats({ seed: 11 });
    const b = generateFieldLanternSeats({ seed: 11 });
    const c = generateFieldLanternSeats({ seed: 99 });
    expect(a).toEqual(b);
    expect(a.length).toBeGreaterThan(0);
    expect(a.length).toBeLessThanOrEqual(FIELD_LANTERNS_COUNT);
    const aKeys = a.map((seat) => cellKey(seat.cellX, seat.cellY)).join("|");
    const cKeys = c.map((seat) => cellKey(seat.cellX, seat.cellY)).join("|");
    expect(aKeys).not.toEqual(cKeys);

    const blocked = collectBlockedCells(fieldPathObstacles(), 0);
    const path = new Set(
      generateFieldPathNetwork().cells.map((cell) =>
        cellKey(cell.cellX, cell.cellY),
      ),
    );
    for (const seat of a) {
      expect(isCellActive(seat.cellX, seat.cellY)).toBe(true);
      expect(blocked.has(cellKey(seat.cellX, seat.cellY))).toBe(false);
      expect(path.has(cellKey(seat.cellX, seat.cellY))).toBe(false);
    }
    for (let i = 0; i < a.length; i += 1) {
      for (let j = i + 1; j < a.length; j += 1) {
        const floor =
          isLanternAboveWarehouse(a[i]!) || isLanternAboveWarehouse(a[j]!)
            ? FIELD_LANTERN_WAREHOUSE_ABOVE_MIN_DISTANCE
            : FIELD_LANTERN_MIN_DISTANCE;
        expect(chebyshev(a[i]!, a[j]!)).toBeGreaterThanOrEqual(floor);
      }
    }
  });

  it("spreads across the map, clears objects, and never hides behind them", () => {
    const seats = generateFieldLanternSeats();
    expect(seats.length).toBeGreaterThanOrEqual(6);
    expect(seats.length).toBeLessThanOrEqual(FIELD_LANTERNS_COUNT);
    for (const seat of seats) {
      expect(isLanternHiddenByFarmObjects(seat)).toBe(false);
      expect(lanternObjectClearance(seat)).toBeGreaterThanOrEqual(
        FIELD_LANTERN_OBJECT_MIN_DISTANCE,
      );
    }

    const xs = seats.map((seat) => seat.cellX);
    const ys = seats.map((seat) => seat.cellY);
    expect(Math.max(...xs) - Math.min(...xs)).toBeGreaterThanOrEqual(16);
    expect(Math.max(...ys) - Math.min(...ys)).toBeGreaterThanOrEqual(16);
    const upper = seats.filter((seat) => isLanternInUpperActiveZone(seat));
    expect(upper.length).toBeGreaterThanOrEqual(Math.floor(seats.length / 2));
    for (const seat of seats) {
      expect(fieldLanternSortZ(seat.cellX, seat.cellY)).toBeGreaterThan(4);
    }
    expect(FIELD_LANTERN_SORT_Z_BASE).toBe(80);

    const quadrants = new Set(
      seats.map((seat) => {
        const east = seat.cellX >= ACTIVE_ZONE_CENTER.cellX ? "e" : "w";
        const south = seat.cellY >= ACTIVE_ZONE_CENTER.cellY ? "s" : "n";
        return `${east}${south}`;
      }),
    );
    expect(quadrants.size).toBeGreaterThanOrEqual(3);

    const pathCells = generateFieldPathNetwork().cells;
    const nearPath = seats.filter((seat) =>
      pathCells.some(
        (cell) =>
          Math.abs(seat.cellX - cell.cellX) + Math.abs(seat.cellY - cell.cellY) <=
          FIELD_LANTERN_PATH_MAX_DISTANCE,
      ),
    );
    expect(nearPath.length).toBeGreaterThanOrEqual(Math.ceil(seats.length / 2));

    const vault = FIXED_FARM_SEATS.vault;
    expect(
      isLanternBehindFarmObject(
        { cellX: vault.cellX - 1, cellY: vault.cellY - 1 },
        vault,
      ),
    ).toBe(true);
    expect(
      isLanternBehindFarmObject(
        { cellX: vault.cellX + 1, cellY: vault.cellY + 1 },
        vault,
      ),
    ).toBe(false);

    const junctions = fieldPathJunctions();
    expect(junctions.length).toBeGreaterThan(0);
    for (const junction of junctions) {
      const nearby = seats.filter(
        (seat) => chebyshev(seat, junction) <= FIELD_LANTERN_JUNCTION_RADIUS,
      );
      expect(nearby.length).toBeLessThanOrEqual(1);
    }

    const pads = fieldPathObstacles().flatMap((object) =>
      blockedCellsForSeat(object, 0),
    );
    for (const seat of seats) {
      for (const pad of pads) {
        expect(chebyshev(seat, pad)).toBeGreaterThanOrEqual(
          FIELD_LANTERN_OBJECT_MIN_DISTANCE,
        );
      }
    }

    const factoryPads = blockedCellsForSeat(FIXED_FARM_SEATS.factory, 0);
    for (const seat of seats) {
      const factoryDist = Math.min(
        ...factoryPads.map((pad) => chebyshev(seat, pad)),
      );
      expect(factoryDist).toBeGreaterThanOrEqual(
        FIELD_LANTERN_FACTORY_MIN_DISTANCE,
      );
    }
    expect(
      seats.filter((seat) => isLanternAboveWarehouse(seat)).length,
    ).toBeGreaterThanOrEqual(2);
  });

  it("exposes placement knobs and plants the source lantern raster", () => {
    expect(FIELD_LANTERNS_ENABLED).toBe(true);
    expect(FIELD_LANTERN_REMOVED_SEATS).toHaveLength(18);
    expect(FIELD_LANTERN_SEATS).toHaveLength(FIELD_LANTERNS_COUNT);
    const defaultSeats = generateFieldLanternSeats();
    expect(defaultSeats).toHaveLength(FIELD_LANTERNS_COUNT);
    expect(defaultSeats).toEqual(FIELD_LANTERN_SEATS);
    for (const gone of FIELD_LANTERN_REMOVED_SEATS) {
      expect(
        defaultSeats.some(
          (seat) => seat.cellX === gone.cellX && seat.cellY === gone.cellY,
        ),
      ).toBe(false);
    }
    expect(FIELD_LANTERNS_COUNT).toBe(7);
    expect(FIELD_LANTERNS_SEED).toBe(20260926);
    expect(FIELD_LANTERN_MIN_DISTANCE).toBe(4);
    expect(FIELD_LANTERN_OBJECT_MIN_DISTANCE).toBe(3);
    expect(FIELD_LANTERN_JUNCTION_RADIUS).toBe(3);
    expect(FIELD_LANTERN_PATH_MAX_DISTANCE).toBe(4);
    expect(FIELD_LANTERN_SECTORS).toBe(4);
    expect(FIELD_LANTERN_FACTORY_MIN_DISTANCE).toBe(4);
    expect(FIELD_LANTERN_WAREHOUSE_ABOVE_COUNT).toBe(3);
    expect(FIELD_LANTERN_WAREHOUSE_ABOVE_MIN_DISTANCE).toBe(4);
    expect(FIELD_LANTERN_SCALE).toBe(1);
    expect(existsSync(join(here, "../assets/field-lantern.webp"))).toBe(true);
    expect(FIELD_LANTERN_ASSET.nativeWidth).toBe(1024);
    expect(FIELD_LANTERN_DISPLAY_HEIGHT).toBe(66);
    expect(fieldLanternArtScale(1)).toBeCloseTo(66 / 1024);
    const style = fieldLanternArtStyle(1);
    expect(Number(style.width)).toBeCloseTo(66);
    expect(Number(style.height)).toBeCloseTo(66);
    expect(style.transform).toBeUndefined();

    expect(generateFieldLanternSeats({ enabled: false })).toEqual([]);
    expect(
      generateFieldLanternSeats({ seed: 1, count: 3 }).length,
    ).toBeLessThanOrEqual(3);
  });

  it("mounts in the world stacking context, not a UI overlay", () => {
    expect(pageSrc).toContain('from "@/components/FieldLanterns"');
    const lanternIdx = pageSrc.indexOf("<FieldLanterns");
    const stubIdx = pageSrc.indexOf("<FieldStubLots");
    const treeIdx = pageSrc.indexOf("<AppleTreeStage1Art");
    expect(lanternIdx).toBeGreaterThan(stubIdx);
    expect(treeIdx).toBeGreaterThan(lanternIdx);
    expect(cssSrc).toContain(".field-lantern-layer");
    const layerBlock = cssSrc.match(
      /\.field-lantern-layer\s*\{[^}]+\}/,
    )?.[0] ?? "";
    expect(layerBlock).toContain("pointer-events: none");
    expect(layerBlock).not.toContain("z-index");

    const html = renderToStaticMarkup(createElement(FieldLanterns));
    expect(html).toContain('data-field-lantern-layer="true"');
    expect(html).toContain("field-lantern.webp");
    const painted = html.match(/data-field-lantern="true"/g)?.length ?? 0;
    expect(painted).toBe(generateFieldLanternSeats().length);
    expect(painted).toBeGreaterThan(0);
  });

  it("labels lantern cells and index while the grid debug toggle is on", () => {
    const seats = generateFieldLanternSeats();
    setIsoGridVisible(false);
    expect(renderToStaticMarkup(createElement(FieldLanterns))).not.toContain(
      "data-iso-anchor-kind=\"lantern\"",
    );
    setIsoGridVisible(true);
    const html = renderToStaticMarkup(createElement(FieldLanterns));
    const first = seats[0]!;
    expect(html).toContain('data-iso-anchor-kind="lantern"');
    expect(html).toContain(`${first.cellX},${first.cellY} (1)`);
    expect(html.match(/data-iso-anchor-kind="lantern"/g)?.length).toBe(
      seats.length,
    );
    setIsoGridVisible(false);
  });
});
