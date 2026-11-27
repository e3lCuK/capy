import { describe, expect, it } from "vitest";
import {
  addWarehouseEnergySeconds,
  packWarehouseEnergyCells,
  reconcileWarehouseEnergyCells,
} from "./warehouseEnergyCells";

describe("warehouse energy cells", () => {
  it("keeps a collected hole instead of sliding the row left", () => {
    const packed = packWarehouseEnergyCells(15);
    expect(packed).toEqual([5, 5, 5, 0, 0]);
    const holes = [false, false, true, false, false];
    const afterClick = [5, 5, 0, 0, 0];
    expect(addWarehouseEnergySeconds(afterClick, 1, holes)).toEqual([
      5, 5, 0, 1, 0,
    ]);
  });

  it("collecting the first cell leaves the others where they were", () => {
    const holes = [true, false, false, false, false];
    const afterClick = [0, 5, 5, 0, 0];
    expect(addWarehouseEnergySeconds(afterClick, 2, holes)).toEqual([
      0, 5, 5, 2, 0,
    ]);
  });

  it("a click that already removed one cell does not lose a second when the server agrees", () => {
    const afterClick = [0, 5, 5, 5, 5];
    const holes = [true, false, false, false, false];
    expect(reconcileWarehouseEnergyCells(afterClick, 20, holes)).toEqual(
      afterClick,
    );
  });

  it("does not clear the next cell when the server total hits zero", () => {
    expect(
      reconcileWarehouseEnergyCells(
        [5, 5, 5, 0, 5],
        0,
        [false, false, false, true, false],
      ),
    ).toEqual([5, 5, 5, 0, 5]);
  });

  it("keeps the other cells when a click lands and the server is one cell short", () => {
    const afterClick = [5, 5, 0, 5, 5];
    const holes = [false, false, true, false, false];
    expect(reconcileWarehouseEnergyCells(afterClick, 15, holes)).toEqual(
      afterClick,
    );
  });

  it("shrinks only the untouched end of a full row down to the server total", () => {
    expect(
      reconcileWarehouseEnergyCells([5, 5, 5, 5, 5], 20, [false, false, false, false, false]),
    ).toEqual([5, 5, 5, 5, 0]);
  });
});
