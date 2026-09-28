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
  NATURE_LARGE_MIN_GAMEPLAY_DISTANCE,
  NATURE_PAD_CLEARANCE,
  NATURE_PATH_CLEARANCE,
  natureBoxFitsWorld,
  natureBoxHitsCells,
  natureEdgeFactor,
  natureGameplayDistance,
  natureIsTopForestBelt,
  natureNearestEdge,
  natureStageSpacing,
  natureZone,
} from "@/lib/fieldNatureDensity";
import {
  FIELD_GROVE_ENABLED,
  FIELD_GROVE_LARGE_COUNT,
  FIELD_GROVE_LANTERN_MIN_DISTANCE,
  FIELD_GROVE_LOG_MIN_DISTANCE,
  FIELD_GROVE_MEDIUM_COUNT,
  FIELD_GROVE_SCALE,
  FIELD_GROVE_SEATS,
  FIELD_GROVE_SEED,
  FIELD_GROVE_SMALL_COUNT,
  FIELD_GROVE_SORT_Z_BASE,
  FIELD_GROVE_STUMP_MIN_DISTANCE,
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
import { isWorldCell } from "@/lib/isoActiveZone";
import { setIsoGridVisible } from "@/lib/isoGridDebug";
import { WORLD_HEIGHT, WORLD_SAFE_MARGIN, WORLD_WIDTH } from "@/lib/fieldWorld";
import { cellCenter, worldPointToCss } from "@/lib/isoGrid";
import {
  cellOverlapsLandmarkSprite,
  LANDMARK_TREE_CANOPY_PX,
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

  it("clusters pines with a size hierarchy and a clear farm island", () => {
    const a = FIELD_GROVE_SEATS.slice();
    const b = generateFieldGroveSeats({ seed: FIELD_GROVE_SEED });
    const c = generateFieldGroveSeats({ seed: 99 });
    expect(b).toEqual(FIELD_GROVE_SEATS);
    expect(generateFieldGroveSeats()).toEqual(
      sortGroveForPaint([...FIELD_GROVE_SEATS, ...FIELD_ACTIVE_GROVE_SEATS]),
    );
    const small = a.filter((seat) => seat.stage === "small");
    const medium = a.filter((seat) => seat.stage === "medium");
    const large = a.filter((seat) => seat.stage === "large");
    expect(small.length).toBeGreaterThanOrEqual(FIELD_GROVE_SMALL_COUNT);
    expect(medium.length).toBeGreaterThanOrEqual(FIELD_GROVE_MEDIUM_COUNT);
    expect(large.length).toBeGreaterThanOrEqual(FIELD_GROVE_LARGE_COUNT);
    expect(small.length).toBeLessThanOrEqual(
      FIELD_GROVE_SMALL_COUNT + FOREST_TOP_EXTRA_SMALL,
    );
    expect(medium.length).toBeLessThanOrEqual(
      FIELD_GROVE_MEDIUM_COUNT + FOREST_TOP_EXTRA_MEDIUM,
    );
    expect(large.length).toBeLessThanOrEqual(
      FIELD_GROVE_LARGE_COUNT + FOREST_TOP_EXTRA_LARGE,
    );
    expect(medium.length).toBeGreaterThan(small.length);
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

    const activeNearPads = a.filter(
      (seat) => natureGameplayDistance(seat.cellX, seat.cellY) <= 3,
    );
    expect(activeNearPads.length).toBeLessThan(a.length * 0.12);
    for (const seat of large) {
      expect(natureGameplayDistance(seat.cellX, seat.cellY)).toBeGreaterThanOrEqual(
        NATURE_LARGE_MIN_GAMEPLAY_DISTANCE,
      );
    }
    const meanEdge = (seats: typeof a) =>
      seats.reduce(
        (sum, seat) => sum + natureEdgeFactor(seat.cellX, seat.cellY),
        0,
      ) / Math.max(1, seats.length);
    expect(meanEdge(large)).toBeGreaterThan(meanEdge(medium));
    expect(meanEdge(medium)).toBeGreaterThan(meanEdge(small));
    const meadowSmall = small.filter(
      (seat) => natureZone(seat.cellX, seat.cellY) === "inner_clearing",
    );
    expect(meadowSmall.length).toBeGreaterThan(4);
    const bySide = { left: 0, right: 0, top: 0, bottom: 0 };
    for (const seat of large) {
      bySide[natureNearestEdge(seat.cellX, seat.cellY)] += 1;
      expect(natureZone(seat.cellX, seat.cellY)).not.toBe("active");
      expect(natureZone(seat.cellX, seat.cellY)).not.toBe("inner_clearing");
    }
    expect(bySide.left).toBeGreaterThanOrEqual(6);
    expect(bySide.right).toBeGreaterThanOrEqual(6);
    expect(bySide.top).toBeGreaterThanOrEqual(6);
    expect(bySide.bottom).toBeGreaterThanOrEqual(6);
    for (const side of ["left", "right", "top", "bottom"] as const) {
      const rim = large
        .filter((seat) => natureNearestEdge(seat.cellX, seat.cellY) === side)
        .map((seat) => cellCenter(seat.cellX, seat.cellY))
        .sort((a, b) =>
          side === "left" || side === "right" ? a.bottom - b.bottom : a.x - b.x,
        );
      let longest = 1;
      let run = 1;
      let wideGap = 0;
      for (let i = 1; i < rim.length; i += 1) {
        const prev = rim[i - 1]!;
        const next = rim[i]!;
        const span =
          side === "left" || side === "right"
            ? Math.abs(next.bottom - prev.bottom)
            : Math.abs(next.x - prev.x);
        if (span <= 72) {
          run += 1;
          longest = Math.max(longest, run);
        } else {
          wideGap = Math.max(wideGap, span);
          run = 1;
        }
      }
      expect(longest).toBeLessThan(rim.length);
      if (rim.length >= 8) expect(wideGap).toBeGreaterThan(70);
    }

    const clustered = a.filter((seat) =>
      a.some(
        (other) =>
          other !== seat &&
          chebyshev(seat, other) <= 4,
      ),
    );
    const isolated = a.length - clustered.length;
    expect(clustered.length).toBeGreaterThan(isolated);
    const overflowing = a.filter(
      (seat) =>
        !natureBoxFitsWorld(
          groveSpriteWorldBox(seat.stage, seat.cellX, seat.cellY, seat.flip),
        ),
    );
    expect(overflowing.length).toBeGreaterThan(2);

    const rim = WORLD_SAFE_MARGIN + 90;
    const rimSeats = a.filter((seat) => {
      const c = cellCenter(seat.cellX, seat.cellY);
      return (
        c.x < rim ||
        c.x > WORLD_WIDTH - rim ||
        c.bottom < rim ||
        c.bottom > WORLD_HEIGHT - rim
      );
    });
    expect(rimSeats.length).toBeGreaterThan(a.length * 0.22);
    expect(rimSeats.length).toBeLessThan(a.length * 0.92);

    for (const seat of a) {
      expect(isWorldCell(seat.cellX, seat.cellY)).toBe(true);
      const box = groveSpriteWorldBox(
        seat.stage,
        seat.cellX,
        seat.cellY,
        seat.flip,
      );
      expect(natureBoxHitsCells(box, pathCells)).toBe(false);
      expect(natureBoxHitsCells(box, pads)).toBe(false);
      expect(
        cellOverlapsLandmarkSprite(seat.cellX, seat.cellY, {
          canopyPx: LANDMARK_TREE_CANOPY_PX,
        }),
      ).toBe(false);
      expect(blocked.has(cellKey(seat.cellX, seat.cellY))).toBe(false);
      expect(path.has(cellKey(seat.cellX, seat.cellY))).toBe(false);
      expect(fieldGroveSortZ(seat.cellX, seat.cellY)).toBe(
        FIELD_GROVE_SORT_Z_BASE + seat.cellX + seat.cellY,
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
          FIELD_GROVE_LANTERN_MIN_DISTANCE,
        );
      }
      for (const pile of FIELD_LOG_SEATS) {
        expect(chebyshev(seat, pile)).toBeGreaterThanOrEqual(
          FIELD_GROVE_LOG_MIN_DISTANCE,
        );
      }
      for (const stump of FIELD_STUMP_SEATS) {
        expect(chebyshev(seat, stump)).toBeGreaterThanOrEqual(
          FIELD_GROVE_STUMP_MIN_DISTANCE,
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
    const topBelt = a.filter((seat) =>
      natureIsTopForestBelt(seat.cellX, seat.cellY),
    );
    expect(topBelt.length).toBeGreaterThan(36);
    expect(
      topBelt.filter((seat) => seat.stage !== "small").length,
    ).toBeGreaterThan(24);
    expect(a.length).toBeGreaterThan(215);
  });

  it("plants the three rasters and mounts with farm sprites", () => {
    expect(FIELD_GROVE_ENABLED).toBe(true);
    expect(FIELD_GROVE_SMALL_COUNT).toBe(25);
    expect(FIELD_GROVE_MEDIUM_COUNT).toBe(110);
    expect(FIELD_GROVE_LARGE_COUNT).toBe(80);
    expect(FIELD_GROVE_SEATS.length).toBeGreaterThanOrEqual(
      FIELD_GROVE_SMALL_COUNT +
        FIELD_GROVE_MEDIUM_COUNT +
        FIELD_GROVE_LARGE_COUNT,
    );
    expect(FIELD_GROVE_SEATS.length).toBeLessThanOrEqual(
      FIELD_GROVE_SMALL_COUNT +
        FIELD_GROVE_MEDIUM_COUNT +
        FIELD_GROVE_LARGE_COUNT +
        FOREST_TOP_EXTRA_SMALL +
        FOREST_TOP_EXTRA_MEDIUM +
        FOREST_TOP_EXTRA_LARGE,
    );
    expect(generateFieldGroveSeats()).toEqual(
      sortGroveForPaint([...FIELD_GROVE_SEATS, ...FIELD_ACTIVE_GROVE_SEATS]),
    );
    expect(generateFieldGroveSeats({ seed: FIELD_GROVE_SEED })).toEqual(
      FIELD_GROVE_SEATS,
    );
    expect(FIELD_GROVE_SEED).toBe(20260928);
    expect(FIELD_GROVE_SCALE).toBe(1);
    expect(existsSync(join(here, "../assets/field-grove-small.png"))).toBe(true);
    expect(existsSync(join(here, "../assets/field-grove-medium.png"))).toBe(
      true,
    );
    expect(existsSync(join(here, "../assets/field-grove-large.png"))).toBe(true);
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
    expect(cssSrc).toMatch(
      /position:\s*relative;\s*overflow:\s*visible;\s*container-type/,
    );
    expect(cssSrc).toMatch(
      /\.field-grove-host\s*\{[\s\S]*?overflow:\s*visible/,
    );

    const html = renderToStaticMarkup(createElement(FieldGroveTrees));
    expect(html).toContain('data-field-grove-layer="true"');
    expect(html).toContain('data-nature-layer-width="1920"');
    expect(html).toContain('data-nature-layer-height="1080"');
    expect(html).toContain("field-grove-small.png");
    expect(html).toContain("field-grove-medium.png");
    expect(html).toContain("field-grove-large.png");
    expect(html.match(/data-field-grove="true"/g)?.length).toBe(
      generateFieldGroveSeats().length,
    );
    expect(html.match(/data-grove-stage="small"/g)?.length).toBe(
      generateFieldGroveSeats().filter((seat) => seat.stage === "small").length,
    );
    expect(html).toContain("field-grove-art");
    expect(html).not.toContain("opacity:0");
    expect(html).not.toContain("visibility:hidden");
    expect(html).toContain("data-world-x=");
    expect(html).toContain("data-render-x=");
    expect(html).toContain("var(--field-camera-x)");
    expect(html).toContain("var(--field-world-y-shift)");
    expect(html).toMatch(/data-nature-clip="true"/);
    expect(html).toMatch(/clip-path:\s*inset\(/);
  });

  it("keeps the first twenty grove plants on worldPointToCss", () => {
    const html = renderToStaticMarkup(createElement(FieldGroveTrees));
    const seats = generateFieldGroveSeats().slice(0, 20);
    for (const seat of seats) {
      const plant = cellCenter(seat.cellX, seat.cellY);
      const css = worldPointToCss(plant);
      expect(html).toContain(`data-world-x="${plant.x}"`);
      expect(html).toContain(`data-world-y="${plant.bottom}"`);
      expect(html).toContain(`data-render-x="${css.left}"`);
      expect(html).toContain(`data-render-y="${css.bottom}"`);
      expect(css.left).toBe(`calc(${plant.x}px - var(--field-camera-x))`);
      expect(css.bottom).toBe(
        `calc(${plant.bottom}px + var(--field-world-y-shift))`,
      );
    }
    expect(html.match(/class="field-grove-art"/g)?.length).toBe(
      generateFieldGroveSeats().length,
    );
    expect(html).toMatch(/width:\s*[1-9]/);
    expect(html).toMatch(/height:\s*[1-9]/);
  });

  it("labels grove cells while the grid debug toggle is on", () => {
    const seats = generateFieldGroveSeats();
    setIsoGridVisible(false);
    expect(renderToStaticMarkup(createElement(FieldGroveTrees))).not.toContain(
      'data-iso-anchor-kind="grove"',
    );
    setIsoGridVisible(true);
    const html = renderToStaticMarkup(createElement(FieldGroveTrees));
    const first = seats[0]!;
    expect(html).toContain('data-iso-anchor-kind="grove"');
    expect(html).toContain(`${first.cellX},${first.cellY} (1)`);
    expect(html.match(/data-iso-anchor-kind="grove"/g)?.length).toBe(
      seats.length,
    );
    setIsoGridVisible(false);
  });
});
