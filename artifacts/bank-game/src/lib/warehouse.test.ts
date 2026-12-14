import { describe, expect, it } from "vitest";
import {
  V3_WAREHOUSE_STAGE_TABLE,
  describeCurrentWarehouseStage,
  displayGearProgressPercent,
  emptyWarehousePublicState,
  parseWarehousePublic,
  resolveWarehouseStageFromCapacity,
  warehouseCapacityAwarded,
  warehouseRewardTokenOffset,
  formatFieldCollectCredit,
  formatGearCollectCredit,
  formatPlainCredit,
  inferWarehouseGearAward,
  parseWarehouseGearAward,
  warehouseStageName,
  warehouseStageRangeLabel,
} from "@/lib/warehouse";

describe("warehouse client mirror", () => {
  it("new warehouse is 10 / Stage I", () => {
    const empty = emptyWarehousePublicState();
    expect(empty.capacity).toBe(10);
    expect(empty.stage).toBe(1);
    expect(warehouseStageName(empty.stage)).toBe("I");
  });

  it("stage follows capacity thresholds, including 100+", () => {
    expect(resolveWarehouseStageFromCapacity(10)).toBe(1);
    expect(resolveWarehouseStageFromCapacity(24)).toBe(1);
    expect(resolveWarehouseStageFromCapacity(25)).toBe(2);
    expect(resolveWarehouseStageFromCapacity(45)).toBe(3);
    expect(resolveWarehouseStageFromCapacity(70)).toBe(4);
    expect(resolveWarehouseStageFromCapacity(100)).toBe(5);
    expect(resolveWarehouseStageFromCapacity(140)).toBe(5);
  });

  it("catalog feeds the stages help modal", () => {
    expect(V3_WAREHOUSE_STAGE_TABLE.map((row) => row.minCapacity)).toEqual([
      10, 25, 45, 70, 100,
    ]);
    expect(V3_WAREHOUSE_STAGE_TABLE.map((row) => row.multiplier)).toEqual([
      1, 1.25, 1.5, 1.75, 2,
    ]);
    expect(warehouseStageRangeLabel(1)).toBe("10 — 24");
    expect(warehouseStageRangeLabel(2)).toBe("25 — 44");
    expect(warehouseStageRangeLabel(3)).toBe("45 — 69");
    expect(warehouseStageRangeLabel(4)).toBe("70 — 99");
    expect(warehouseStageRangeLabel(5)).toBe("от 100");
    expect(describeCurrentWarehouseStage(24).headline).toContain("стадия I");
    expect(describeCurrentWarehouseStage(24).progressPct).toBeCloseTo(
      ((24 - 10) / (25 - 10)) * 100,
      8,
    );
    expect(describeCurrentWarehouseStage(100).headline).toContain("стадия V");
    expect(describeCurrentWarehouseStage(140).progressPct).toBe(100);
  });

  it("parses a server snapshot without inventing gears on the client", () => {
    const snap = parseWarehousePublic({
      capacity: 45,
      apples: 20,
      juice: 17,
      used: 37,
      stage: 3,
      gearCount: 3,
      gearProgress: 65.4,
    });
    expect(snap.used).toBe(40);
    expect(snap.stage).toBe(3);
    expect(displayGearProgressPercent(snap.gearProgress)).toBe(65);
  });

  it("shows the stored gear count, and a leftover only when nothing was stored", () => {
    expect(formatFieldCollectCredit(0.22)).toBe("+22%");
    expect(formatFieldCollectCredit(0.178)).toBe("+18%");
    expect(formatFieldCollectCredit(1)).toBe("+1");
    expect(formatFieldCollectCredit(1.18)).toBe("+1");
    expect(formatFieldCollectCredit(2)).toBe("+2");
    expect(formatFieldCollectCredit(0)).toBe("");
    expect(formatGearCollectCredit(1, 0.5)).toBe("+1");
    expect(formatGearCollectCredit(3, 3.2)).toBe("+3");
    expect(formatGearCollectCredit(0, 0.22)).toBe("+22%");
    expect(formatGearCollectCredit(0, 0)).toBe("");
  });

  it("parses a fractional gear award and a plain credit", () => {
    expect(parseWarehouseGearAward(0.33)).toBe(0.33);
    expect(formatPlainCredit(0.33)).toBe("+0.33");
    expect(formatPlainCredit(1)).toBe("+1");
    expect(formatPlainCredit(0)).toBe("");
    expect(
      inferWarehouseGearAward({
        prevProgress: 0,
        nextProgress: 33,
        wholeGears: 0,
      }),
    ).toBe(0.33);
  });

  it("splits warehouse roof rewards left and right of the peak", () => {
    const gear = warehouseRewardTokenOffset({
      kind: "gear",
      paired: true,
      radius: 7,
    });
    const coin = warehouseRewardTokenOffset({
      kind: "coin",
      paired: true,
      radius: 7,
    });
    expect(coin.left - gear.left).toBeGreaterThanOrEqual(40);
    expect(
      warehouseRewardTokenOffset({ kind: "gear", paired: false, radius: 7 }).left,
    ).toBe(5);
    const apple = warehouseRewardTokenOffset({
      kind: "apple",
      paired: true,
      radius: 6,
    });
    expect(apple.left).toBe(gear.left);
  });

  it("gear spend awards the capacity delta", () => {
    expect(warehouseCapacityAwarded(10, 11)).toBe(1);
    expect(warehouseCapacityAwarded(24, 25)).toBe(1);
    expect(warehouseCapacityAwarded(10, 10)).toBe(0);
  });
});
