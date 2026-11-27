import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import {
  WAREHOUSE_FULL_WARNING,
  describeStoredResourceReward,
  warehouseIsFull,
} from "./warehouseOverflow";

const pageSrc = readFileSync(resolve(__dirname, "../pages/GamePage.tsx"), "utf8");
const careSrc = readFileSync(resolve(__dirname, "./v3CareClient.ts"), "utf8");

describe("warehouse fullness", () => {
  it("is full only when apples, juice, and gears fill every slot", () => {
    expect(warehouseIsFull(10, 10)).toBe(true);
    expect(warehouseIsFull(9, 10)).toBe(false);
    expect(warehouseIsFull(0, 10)).toBe(false);
    expect(warehouseIsFull(0, 0)).toBe(false);
  });
});

describe("stored resource reward copy", () => {
  it("shows the stored amount when everything fits", () => {
    expect(
      describeStoredResourceReward({ stored: 2, discarded: 0, kind: "apple" }),
    ).toMatchObject({
      lines: ["+2"],
      noRoom: false,
    });
    expect(
      describeStoredResourceReward({ stored: 1, discarded: 0, kind: "juice" }),
    ).toMatchObject({ lines: ["+1"] });
  });

  it("shows stored and lost amounts separately", () => {
    expect(
      describeStoredResourceReward({ stored: 1, discarded: 1, kind: "apple" })
        .lines,
    ).toEqual(["+1", "1 яблоко не поместилось на склад"]);
    expect(
      describeStoredResourceReward({ stored: 1, discarded: 2, kind: "juice" })
        .lines,
    ).toEqual(["+1", "2 сока не поместились на склад"]);
  });

  it("says there is no room when nothing was stored", () => {
    expect(
      describeStoredResourceReward({ stored: 0, discarded: 2, kind: "apple" })
        .lines,
    ).toEqual(["Нет места!", "2 яблока не поместились на склад"]);
    expect(
      describeStoredResourceReward({ stored: 0, discarded: 5, kind: "juice" })
        .lines,
    ).toEqual(["Нет места!", "5 соков не поместились на склад"]);
  });

  it("does not treat leftover progress as a lost resource", () => {
    expect(
      describeStoredResourceReward({ stored: 0, discarded: 0, kind: "apple" })
        .lines,
    ).toEqual([]);
  });
});

describe("overflow does not block the minigame", () => {
  it("shows the warning from server fullness and leaves the start gates unchanged", () => {
    expect(pageSrc).toContain("warehouseIsFull(warehouse.used, warehouse.capacity)");
    expect(pageSrc).toContain("warehouseFull={warehouseFull}");
    expect(pageSrc).toContain("describeStoredResourceReward");
    expect(pageSrc).not.toContain("warehouseFull &&");
    expect(careSrc).not.toContain("warehouseIsFull");
    expect(WAREHOUSE_FULL_WARNING).toContain("Склад заполнен");
  });
});
