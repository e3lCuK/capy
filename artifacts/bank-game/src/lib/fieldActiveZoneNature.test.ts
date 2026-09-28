import { describe, expect, it } from "vitest";
import {
  ACTIVE_ZONE_NATURE_CONFIG,
  ACTIVE_ZONE_NATURE_REJECTS,
  FIELD_ACTIVE_GROVE_SEATS,
  FIELD_ACTIVE_LOG_SEATS,
  FIELD_ACTIVE_ROCK_SEATS,
  FIELD_ACTIVE_STUMP_SEATS,
  activeZoneDepth,
  generateActiveZoneNature,
  isActiveInteriorCell,
} from "@/lib/fieldActiveZoneNature";
import { FIELD_GROVE_SEATS } from "@/lib/fieldGroveTrees";
import { FIELD_LANTERN_SEATS } from "@/lib/fieldLanterns";
import { FIELD_LOG_SEATS } from "@/lib/fieldLogs";
import { NATURE_PAD_CLEARANCE, NATURE_PATH_CLEARANCE } from "@/lib/fieldNatureDensity";
import {
  blockedCellsForSeat,
  cellKey,
  collectBlockedCells,
  fieldPathObstacles,
  generateFieldPathNetwork,
} from "@/lib/fieldPathNetwork";
import { FIELD_ROCK_SEATS } from "@/lib/fieldRocks";
import { FIELD_STUB_SEATS } from "@/lib/fieldStubs";
import { FIELD_STUMP_SEATS } from "@/lib/fieldStumps";
import { isCellActive } from "@/lib/isoActiveZone";

function chebyshev(
  a: { cellX: number; cellY: number },
  b: { cellX: number; cellY: number },
): number {
  return Math.max(Math.abs(a.cellX - b.cellX), Math.abs(a.cellY - b.cellY));
}

function nearest(
  seat: { cellX: number; cellY: number },
  others: readonly { cellX: number; cellY: number }[],
): number {
  return Math.min(...others.map((other) => chebyshev(seat, other)));
}

const forest = [
  ...FIELD_GROVE_SEATS,
  ...FIELD_ROCK_SEATS,
  ...FIELD_LOG_SEATS,
  ...FIELD_STUMP_SEATS,
];

const allActive = [
  ...FIELD_ACTIVE_GROVE_SEATS,
  ...FIELD_ACTIVE_ROCK_SEATS,
  ...FIELD_ACTIVE_LOG_SEATS,
  ...FIELD_ACTIVE_STUMP_SEATS,
];

describe("active zone nature", () => {
  it("keeps the outer forest freeze untouched", () => {
    expect(FIELD_GROVE_SEATS).toHaveLength(235);
    expect(FIELD_ROCK_SEATS).toHaveLength(38);
    expect(FIELD_LOG_SEATS).toHaveLength(5);
    expect(FIELD_STUMP_SEATS).toHaveLength(5);
  });

  it("plants sparse small debris without filling max caps", () => {
    const live = generateActiveZoneNature({
      grove: FIELD_GROVE_SEATS,
      rocks: FIELD_ROCK_SEATS,
      logs: FIELD_LOG_SEATS,
      stumps: FIELD_STUMP_SEATS,
    });
    expect(live.trees).toEqual(FIELD_ACTIVE_GROVE_SEATS);
    expect(live.rocks).toEqual(FIELD_ACTIVE_ROCK_SEATS);
    expect(live.logs).toEqual(FIELD_ACTIVE_LOG_SEATS);
    expect(live.stumps).toEqual(FIELD_ACTIVE_STUMP_SEATS);
    expect(live.rejected).toEqual(ACTIVE_ZONE_NATURE_REJECTS);

    expect(FIELD_ACTIVE_GROVE_SEATS.length).toBeGreaterThanOrEqual(2);
    expect(FIELD_ACTIVE_GROVE_SEATS.length).toBeLessThan(
      ACTIVE_ZONE_NATURE_CONFIG.maxSmallTrees,
    );
    expect(FIELD_ACTIVE_ROCK_SEATS.length).toBeGreaterThanOrEqual(2);
    expect(FIELD_ACTIVE_ROCK_SEATS.length).toBeLessThan(
      ACTIVE_ZONE_NATURE_CONFIG.maxSmallRocks,
    );
    expect(FIELD_ACTIVE_LOG_SEATS.length).toBeGreaterThanOrEqual(1);
    expect(FIELD_ACTIVE_LOG_SEATS.length).toBeLessThanOrEqual(
      ACTIVE_ZONE_NATURE_CONFIG.maxLogs,
    );
    expect(FIELD_ACTIVE_STUMP_SEATS.length).toBeGreaterThanOrEqual(1);
    expect(FIELD_ACTIVE_STUMP_SEATS.length).toBeLessThanOrEqual(
      ACTIVE_ZONE_NATURE_CONFIG.maxStumps,
    );
    expect(allActive.length).toBeGreaterThanOrEqual(6);
    expect(allActive.length).toBeLessThanOrEqual(ACTIVE_ZONE_NATURE_CONFIG.maxTotal);
    expect(allActive.length).toBeLessThan(26);

    const keys = allActive.map((seat) => cellKey(seat.cellX, seat.cellY));
    expect(new Set(keys).size).toBe(keys.length);

    for (const seat of FIELD_ACTIVE_GROVE_SEATS) expect(seat.stage).toBe("small");
    for (const seat of FIELD_ACTIVE_ROCK_SEATS) expect(seat.stage).toBe("small");
    expect(
      FIELD_ACTIVE_GROVE_SEATS.some((seat) => seat.stage !== "small"),
    ).toBe(false);
  });

  it("stays off buildings, roads, and the active-zone rim", () => {
    const pads = fieldPathObstacles().flatMap((object) =>
      blockedCellsForSeat(object, 0),
    );
    const path = generateFieldPathNetwork().cells;
    const blocked = collectBlockedCells(fieldPathObstacles(), 0);
    for (const cell of path) blocked.add(cellKey(cell.cellX, cell.cellY));

    const depths = allActive.map((seat) =>
      activeZoneDepth(seat.cellX, seat.cellY),
    );
    const rim = depths.filter(
      (depth) => depth <= ACTIVE_ZONE_NATURE_CONFIG.interiorInset,
    );
    expect(rim.length).toBeLessThan(allActive.length);
    expect(new Set(depths).size).toBeGreaterThan(1);

    const xs = allActive.map((seat) => seat.cellX);
    const ys = allActive.map((seat) => seat.cellY);
    expect(Math.max(...xs) - Math.min(...xs)).toBeGreaterThanOrEqual(12);
    expect(Math.max(...ys) - Math.min(...ys)).toBeGreaterThanOrEqual(12);

    for (const seat of allActive) {
      expect(isCellActive(seat.cellX, seat.cellY)).toBe(true);
      expect(isActiveInteriorCell(seat.cellX, seat.cellY)).toBe(true);
      expect(blocked.has(cellKey(seat.cellX, seat.cellY))).toBe(false);
      expect(nearest(seat, pads)).toBeGreaterThanOrEqual(
        ACTIVE_ZONE_NATURE_CONFIG.buildingClearance,
      );
      expect(nearest(seat, path)).toBeGreaterThanOrEqual(
        ACTIVE_ZONE_NATURE_CONFIG.roadClearance,
      );
      expect(nearest(seat, pads)).toBeGreaterThanOrEqual(NATURE_PAD_CLEARANCE.small);
      expect(nearest(seat, path)).toBeGreaterThanOrEqual(NATURE_PATH_CLEARANCE.small);
      expect(nearest(seat, FIELD_STUB_SEATS)).toBeGreaterThanOrEqual(
        ACTIVE_ZONE_NATURE_CONFIG.stubClearance,
      );
      expect(nearest(seat, FIELD_LANTERN_SEATS)).toBeGreaterThanOrEqual(
        ACTIVE_ZONE_NATURE_CONFIG.lanternClearance,
      );
      expect(nearest(seat, forest)).toBeGreaterThanOrEqual(
        ACTIVE_ZONE_NATURE_CONFIG.betweenKinds,
      );
    }
  });

  it("does not form local clumps or same-kind chains", () => {
    const crowded = allActive.filter(
      (seat) =>
        allActive.filter(
          (other) => other !== seat && chebyshev(seat, other) <= 5,
        ).length >= 2,
    );
    expect(crowded).toHaveLength(0);

    for (let i = 0; i < FIELD_ACTIVE_GROVE_SEATS.length; i += 1) {
      for (let j = i + 1; j < FIELD_ACTIVE_GROVE_SEATS.length; j += 1) {
        expect(
          chebyshev(FIELD_ACTIVE_GROVE_SEATS[i]!, FIELD_ACTIVE_GROVE_SEATS[j]!),
        ).toBeGreaterThanOrEqual(ACTIVE_ZONE_NATURE_CONFIG.treeGap);
      }
    }
    for (let i = 0; i < FIELD_ACTIVE_ROCK_SEATS.length; i += 1) {
      for (let j = i + 1; j < FIELD_ACTIVE_ROCK_SEATS.length; j += 1) {
        expect(
          chebyshev(FIELD_ACTIVE_ROCK_SEATS[i]!, FIELD_ACTIVE_ROCK_SEATS[j]!),
        ).toBeGreaterThanOrEqual(ACTIVE_ZONE_NATURE_CONFIG.rockGap);
      }
    }
  });
});
