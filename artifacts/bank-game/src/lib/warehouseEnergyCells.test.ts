import { describe, expect, it } from "vitest";
import {
  addWarehouseEnergySeconds,
  armWarehouseEnergyCollectGuard,
  idleWarehouseEnergyCollectGuard,
  packWarehouseEnergyCells,
  reconcileWarehouseEnergyCells,
  sumWarehouseEnergyCells,
  type WarehouseEnergyCollectGuard,
  type WarehouseEnergyReconcile,
} from "./warehouseEnergyCells";

function painted(
  slots: number[],
  acknowledged: number,
  guard: WarehouseEnergyCollectGuard = idleWarehouseEnergyCollectGuard(),
) {
  return { slots, acknowledged, guard };
}

function step(
  slots: number[],
  server: number,
  holes: boolean[],
  acknowledged: number,
  guard: WarehouseEnergyCollectGuard,
): WarehouseEnergyReconcile {
  return reconcileWarehouseEnergyCells(slots, server, holes, acknowledged, guard);
}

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
    expect(reconcileWarehouseEnergyCells(afterClick, 20, holes).slots).toEqual(
      afterClick,
    );
  });

  it("does not clear the next cell when the server total hits zero", () => {
    expect(
      reconcileWarehouseEnergyCells(
        [5, 5, 5, 0, 5],
        0,
        [false, false, false, true, false],
      ).slots,
    ).toEqual([5, 5, 5, 0, 5]);
  });

  it("keeps the other cells when a click lands and the server is one cell short", () => {
    const afterClick = [5, 5, 0, 5, 5];
    const holes = [false, false, true, false, false];
    expect(reconcileWarehouseEnergyCells(afterClick, 15, holes).slots).toEqual(
      afterClick,
    );
  });

  it("shrinks only the untouched end of a full row down to the server total", () => {
    expect(
      reconcileWarehouseEnergyCells(
        [5, 5, 5, 5, 5],
        20,
        [false, false, false, false, false],
      ).slots,
    ).toEqual([5, 5, 5, 5, 0]);
  });

  it("follows 15, one collect, a stale 15, the confirm of 10, then +3 once", () => {
    const holes = [true, false, false, false, false];
    let slots = [0, 5, 5, 0, 0];
    let acknowledged = 15;
    let guard = armWarehouseEnergyCollectGuard(idleWarehouseEnergyCollectGuard(), 15, 5);
    expect(packWarehouseEnergyCells(15)).toEqual([5, 5, 5, 0, 0]);

    let result = step(slots, 15, holes, acknowledged, guard);
    expect(result.slots).toEqual([0, 5, 5, 0, 0]);
    expect(result.acknowledgedServer).toBe(15);
    acknowledged = result.acknowledgedServer;
    guard = result.guard;

    result = step(slots, 10, holes, acknowledged, guard);
    expect(result.slots).toEqual([0, 5, 5, 0, 0]);
    expect(result.acknowledgedServer).toBe(10);
    slots = result.slots;
    acknowledged = result.acknowledgedServer;
    guard = result.guard;

    result = step(slots, 13, holes, acknowledged, guard);
    expect(result.slots).toEqual([0, 5, 5, 3, 0]);
    expect(sumWarehouseEnergyCells(result.slots)).toBe(13);
    expect(result.acknowledgedServer).toBe(13);
    slots = result.slots;
    acknowledged = result.acknowledgedServer;
    guard = result.guard;

    result = step(slots, 13, holes, acknowledged, guard);
    expect(result.slots).toEqual([0, 5, 5, 3, 0]);
    expect(result.acknowledgedServer).toBe(13);
  });

  it("adds a fresh return to the pre-click total around the collected cell", () => {
    const holes = [true, false, false, false, false];
    const guard = armWarehouseEnergyCollectGuard(
      idleWarehouseEnergyCollectGuard(),
      15,
      5,
    );
    const confirmed = step([0, 5, 5, 0, 0], 10, holes, 15, guard);
    const grown = step(
      confirmed.slots,
      15,
      holes,
      confirmed.acknowledgedServer,
      confirmed.guard,
    );
    expect(grown.slots).toEqual([0, 5, 5, 5, 0]);
    expect(grown.slots[0]).toBe(0);
    const repeat = step(
      grown.slots,
      15,
      holes,
      grown.acknowledgedServer,
      grown.guard,
    );
    expect(repeat.slots).toEqual(grown.slots);
  });

  it("adds energy that arrives in the same reply as the collect", () => {
    const holes = [true, false, false, false, false];
    const result = step(
      [0, 5, 5, 0, 0],
      13,
      holes,
      15,
      armWarehouseEnergyCollectGuard(idleWarehouseEnergyCollectGuard(), 15, 5),
    );
    expect(result.slots).toEqual([0, 5, 5, 3, 0]);
    expect(result.acknowledgedServer).toBe(13);
  });

  it("collects several cells in order and still shows a later +3", () => {
    let slots = packWarehouseEnergyCells(15);
    let holes = [false, false, false, false, false];
    let acknowledged = 15;
    let guard = idleWarehouseEnergyCollectGuard();

    for (const index of [0, 1]) {
      const collected = slots[index];
      guard = armWarehouseEnergyCollectGuard(guard, acknowledged, collected);
      slots = slots.slice();
      slots[index] = 0;
      holes = holes.slice();
      holes[index] = true;
      const stale = step(slots, acknowledged, holes, acknowledged, guard);
      expect(stale.slots).toEqual(slots);
      const confirmedTotal = sumWarehouseEnergyCells(slots);
      const confirmed = step(
        stale.slots,
        confirmedTotal,
        holes,
        stale.acknowledgedServer,
        stale.guard,
      );
      expect(sumWarehouseEnergyCells(confirmed.slots)).toBe(confirmedTotal);
      expect(confirmed.slots[index]).toBe(0);
      slots = confirmed.slots;
      acknowledged = confirmed.acknowledgedServer;
      guard = confirmed.guard;
    }

    expect(sumWarehouseEnergyCells(slots)).toBe(5);
    const grown = step(slots, 8, holes, acknowledged, guard);
    expect(sumWarehouseEnergyCells(grown.slots)).toBe(8);
    expect(grown.slots[0]).toBe(0);
    expect(grown.slots[1]).toBe(0);
    const repeat = step(grown.slots, 8, holes, grown.acknowledgedServer, grown.guard);
    expect(repeat.slots).toEqual(grown.slots);
  });

  it("shows new energy after every cell has been collected", () => {
    const holes = [true, true, true, true, true];
    const guard = armWarehouseEnergyCollectGuard(
      idleWarehouseEnergyCollectGuard(),
      15,
      5,
    );
    const confirmed = step([0, 0, 0, 0, 0], 0, holes, 15, guard);
    expect(confirmed.slots).toEqual([0, 0, 0, 0, 0]);
    expect(confirmed.acknowledgedServer).toBe(0);
    const grown = step(
      confirmed.slots,
      3,
      holes,
      confirmed.acknowledgedServer,
      confirmed.guard,
    );
    expect(sumWarehouseEnergyCells(grown.slots)).toBe(3);
    const repeat = step(grown.slots, 3, holes, grown.acknowledgedServer, grown.guard);
    expect(repeat.slots).toEqual(grown.slots);
  });

  it("fills back to the daily cap around the collected cell", () => {
    const packed = packWarehouseEnergyCells(21);
    expect(sumWarehouseEnergyCells(packed)).toBe(21);
    const slots = packed.slice();
    slots[0] = 0;
    const holes = [true, false, false, false, false];
    const guard = armWarehouseEnergyCollectGuard(
      idleWarehouseEnergyCollectGuard(),
      21,
      5,
    );
    const confirmed = step(slots, 16, holes, 21, guard);
    expect(sumWarehouseEnergyCells(confirmed.slots)).toBe(16);
    const atCap = step(
      confirmed.slots,
      21,
      holes,
      confirmed.acknowledgedServer,
      confirmed.guard,
    );
    expect(sumWarehouseEnergyCells(atCap.slots)).toBe(21);
    expect(atCap.slots[0]).toBeLessThan(5);
    const repeat = step(
      atCap.slots,
      21,
      holes,
      atCap.acknowledgedServer,
      atCap.guard,
    );
    expect(repeat.slots).toEqual(atCap.slots);
  });

  it("still adds seconds before any cell is collected", () => {
    const grown = reconcileWarehouseEnergyCells(
      packWarehouseEnergyCells(15),
      18,
      [false, false, false, false, false],
      15,
    );
    expect(grown.slots).toEqual([5, 5, 5, 3, 0]);
    const repeat = reconcileWarehouseEnergyCells(
      grown.slots,
      18,
      [false, false, false, false, false],
      grown.acknowledgedServer,
    );
    expect(repeat.slots).toEqual(grown.slots);
  });

  it("keeps a second collect when the first server reply has not caught up", () => {
    const holes = [true, true, false, false, false];
    let guard = armWarehouseEnergyCollectGuard(
      idleWarehouseEnergyCollectGuard(),
      15,
      5,
    );
    guard = armWarehouseEnergyCollectGuard(guard, 15, 5);
    const slots = [0, 0, 5, 0, 0];
    const first = step(slots, 10, holes, 15, guard);
    expect(first.slots).toEqual(slots);
    expect(first.acknowledgedServer).toBe(10);
    expect(first.guard.pendingCollects).toEqual([5]);
    const both = step(first.slots, 5, holes, first.acknowledgedServer, first.guard);
    expect(both.slots).toEqual(slots);
    expect(both.acknowledgedServer).toBe(5);
    const during = step(slots, 8, holes, 15, guard);
    expect(sumWarehouseEnergyCells(during.slots)).toBe(8);
    expect(during.slots[0]).toBe(0);
    expect(during.slots[1]).toBe(0);
  });

  it("does not add the painted gap when the server is still on the pre-click total", () => {
    const result = step(
      [0, 5, 5, 0, 0],
      15,
      [true, false, false, false, false],
      15,
      armWarehouseEnergyCollectGuard(idleWarehouseEnergyCollectGuard(), 15, 5),
    );
    expect(result.slots).toEqual([0, 5, 5, 0, 0]);
    expect(painted(result.slots, result.acknowledgedServer).acknowledged).toBe(15);
  });
});
