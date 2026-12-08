import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  addWarehouseEnergySeconds,
  emptyWarehouseEnergyCells,
} from "@/lib/warehouseEnergyCells";
import { minExcessSecondsForPreset } from "@/lib/excessEconomyDerive";
import {
  acceptDebugExcessCellSeconds,
  debugExcessSecondsMissingFromCells,
  splitDebugCellCollect,
  yardCellSeconds,
} from "@/lib/debugExcessCellStage";

const here = dirname(fileURLToPath(import.meta.url));
const page = readFileSync(join(here, "../pages/GamePage.tsx"), "utf8");

describe("debug excess seconds land in cells", () => {
  it("a first +5 already moves the column, so nothing extra is staged", () => {
    expect(
      debugExcessSecondsMissingFromCells({
        beforeSeconds: 0,
        afterSeconds: 5,
        beforeElapsedMs: 0,
        afterElapsedMs: 3_600_000,
        addedSeconds: 5,
      }),
    ).toBe(0);
  });

  it("a ledger step that does not raise T is staged into the cells", () => {
    const ledger = minExcessSecondsForPreset(8);
    expect(
      debugExcessSecondsMissingFromCells({
        beforeSeconds: ledger,
        afterSeconds: ledger + 5,
        addedSeconds: 5,
      }),
    ).toBe(5);
  });

  it("empty, partial, and full rows follow the natural cell fill", () => {
    const holes = emptyWarehouseEnergyCells().map(() => false);

    const empty = addWarehouseEnergySeconds(
      emptyWarehouseEnergyCells(),
      5,
      holes,
    );
    expect(empty).toEqual([5, 0, 0, 0, 0]);

    const partial = addWarehouseEnergySeconds([5, 2, 0, 0, 0], 5, holes);
    expect(partial).toEqual([5, 5, 2, 0, 0]);

    const full = addWarehouseEnergySeconds([5, 5, 5, 5, 5], 5, holes);
    expect(full).toEqual([5, 5, 5, 5, 5]);
    expect(
      acceptDebugExcessCellSeconds({
        naturalRemaining: 25,
        alreadyStaged: 0,
        incoming: 5,
      }),
    ).toBe(0);
  });

  it("a collected hole stays empty until the other cells are full", () => {
    const holes = [true, false, false, false, false];
    expect(addWarehouseEnergySeconds([0, 3, 0, 0, 0], 4, holes)).toEqual([
      0, 5, 2, 0, 0,
    ]);
  });

  it("partial room takes only what fits and does not touch the bar", () => {
    expect(
      acceptDebugExcessCellSeconds({
        naturalRemaining: 22,
        alreadyStaged: 0,
        incoming: 5,
      }),
    ).toBe(3);
    expect(
      yardCellSeconds({ naturalRemaining: 22, staged: 3 }),
    ).toBe(25);
  });

  it("the bar receives seconds only when a cell is collected", () => {
    const waiting = splitDebugCellCollect({
      naturalRemaining: 0,
      staged: 5,
      take: 0,
    });
    expect(waiting.fromNatural + waiting.fromStaged).toBe(0);
    expect(waiting.nextStaged).toBe(5);

    const collected = splitDebugCellCollect({
      naturalRemaining: 2,
      staged: 5,
      take: 5,
    });
    expect(collected).toEqual({
      fromNatural: 2,
      fromStaged: 3,
      nextStaged: 2,
    });
  });

  it("GamePage stages debug seconds onto the yard cells, not the reserve", () => {
    expect(page).toContain("onDebugExcessCellsAdded");
    expect(page).toContain("stagedCellSeconds={debugStagedCellSeconds}");
    expect(page).toContain("splitDebugCellCollect");
    expect(page).not.toContain("setMetelkaReserveSeconds(debugStaged");
  });
});
