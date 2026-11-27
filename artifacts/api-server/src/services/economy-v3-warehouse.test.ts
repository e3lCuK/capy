import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import {
  V3_WAREHOUSE_CAPACITY_INITIAL,
  V3_WAREHOUSE_STAGE_MULTIPLIER,
  V3_WAREHOUSE_STAGE_TABLE,
  applyGearProgress,
  buildWarehousePublicState,
  computeGearProgress,
  computeSessionGearAward,
  displayGearProgressPercent,
  emptyWarehousePublicState,
  freeWarehouseCapacity,
  migrateWarehouseCapacity,
  resolveWarehouseStageFromCapacity,
  spendWarehouseGears,
  storeWarehouseApples,
  warehouseStageMultiplier,
} from "./economy-v3-warehouse";

describe("warehouse initial state", () => {
  it("1. new warehouse starts at capacity = 10", () => {
    expect(emptyWarehousePublicState().capacity).toBe(
      V3_WAREHOUSE_CAPACITY_INITIAL,
    );
    expect(emptyWarehousePublicState().capacity).toBe(10);
  });

  it("2. new warehouse is Stage I", () => {
    expect(emptyWarehousePublicState().stage).toBe(1);
    expect(
      resolveWarehouseStageFromCapacity(V3_WAREHOUSE_CAPACITY_INITIAL),
    ).toBe(1);
  });
});

describe("stage is derived from capacity", () => {
  it("3–12. capacity thresholds map to stages I–V, including in-between values", () => {
    expect(resolveWarehouseStageFromCapacity(10)).toBe(1);
    expect(resolveWarehouseStageFromCapacity(24)).toBe(1);
    expect(resolveWarehouseStageFromCapacity(25)).toBe(2);
    expect(resolveWarehouseStageFromCapacity(44)).toBe(2);
    expect(resolveWarehouseStageFromCapacity(45)).toBe(3);
    expect(resolveWarehouseStageFromCapacity(69)).toBe(3);
    expect(resolveWarehouseStageFromCapacity(70)).toBe(4);
    expect(resolveWarehouseStageFromCapacity(99)).toBe(4);
    expect(resolveWarehouseStageFromCapacity(100)).toBe(5);
    expect(resolveWarehouseStageFromCapacity(101)).toBe(5);
    expect(resolveWarehouseStageFromCapacity(250)).toBe(5);
  });

  it("does not invent a separate warehouse_growth SoT", () => {
    expect(V3_WAREHOUSE_STAGE_TABLE.map((row) => row.minCapacity)).toEqual([
      10, 25, 45, 70, 100,
    ]);
    expect(V3_WAREHOUSE_STAGE_TABLE.map((row) => row.multiplier)).toEqual([
      ...V3_WAREHOUSE_STAGE_MULTIPLIER,
    ]);
  });
});

describe("spend gears → +1 capacity", () => {
  it("13–14. 1 gear = +1 capacity and decrements gear_count", () => {
    const next = spendWarehouseGears({
      capacity: 20,
      gearCount: 4,
      spend: 1,
    });
    expect(next).toMatchObject({
      ok: true,
      spent: 1,
      capacity: 21,
      gearCount: 3,
    });
  });

  it("15. cannot spend gear when gear_count = 0", () => {
    expect(
      spendWarehouseGears({ capacity: 10, gearCount: 0, spend: 1 }),
    ).toMatchObject({ ok: false, code: "insufficient_gear" });
  });

  it("27. reaching a capacity threshold promotes stage automatically", () => {
    const next = spendWarehouseGears({
      capacity: 24,
      gearCount: 3,
      spend: 1,
    });
    expect(next).toMatchObject({
      ok: true,
      capacity: 25,
      stage: 2,
      previousStage: 1,
    });
  });

  it("28. spending several gears can cross a stage inside one action", () => {
    const next = spendWarehouseGears({
      capacity: 68,
      gearCount: 4,
      spend: 4,
    });
    expect(next).toMatchObject({
      ok: true,
      capacity: 72,
      gearCount: 0,
      stage: 4,
      previousStage: 3,
    });
  });
});

describe("gear progress carry", () => {
  it("16–19. leftover is stored; 100/120/250 convert to whole gears", () => {
    expect(applyGearProgress({ currentProgress: 0, rewardPercent: 100 })).toEqual(
      { wholeGears: 1, nextProgress: 0, totalPercent: 100 },
    );
    expect(applyGearProgress({ currentProgress: 0, rewardPercent: 120 })).toEqual(
      { wholeGears: 1, nextProgress: 20, totalPercent: 120 },
    );
    expect(applyGearProgress({ currentProgress: 0, rewardPercent: 250 })).toEqual(
      { wholeGears: 2, nextProgress: 50, totalPercent: 250 },
    );
    expect(applyGearProgress({ currentProgress: 0, rewardPercent: 350 })).toEqual(
      { wholeGears: 3, nextProgress: 50, totalPercent: 350 },
    );
    expect(
      applyGearProgress({ currentProgress: 65, rewardPercent: 50 }),
    ).toMatchObject({ wholeGears: 1, nextProgress: 15 });
  });

  it("display leftover is 0–99, never 1.5 gears", () => {
    expect(displayGearProgressPercent(65.4)).toBe(65);
    expect(displayGearProgressPercent(100)).toBe(0);
    expect(displayGearProgressPercent(0)).toBe(0);
  });
});

describe("gear progress formula ΔG = 100 × (T/25) × (S/0.9) × M(L)", () => {
  it("20. Stage I / 25s / 90% → 100% → 1 gear", () => {
    const award = computeSessionGearAward({ T: 25, skill: 0.9, stage: 1 });
    expect(award.awardedPercent).toBe(100);
    expect(award.wholeGears).toBe(1);
    expect(award.nextProgress).toBe(0);
    expect(award.multiplier).toBe(1);
  });

  it("21. Stage I / 5s / 90% → 20% Gear Progress", () => {
    const award = computeSessionGearAward({ T: 5, skill: 0.9, stage: 1 });
    expect(award.awardedPercent).toBeCloseTo(20, 8);
    expect(award.wholeGears).toBe(0);
    expect(award.nextProgress).toBeCloseTo(20, 8);
  });

  it("22. Stage III / 25s / 90% → 150% → 1 gear + 50%", () => {
    const award = computeSessionGearAward({ T: 25, skill: 0.9, stage: 3 });
    expect(award.multiplier).toBe(1.5);
    expect(award.awardedPercent).toBeCloseTo(150, 8);
    expect(award.wholeGears).toBe(1);
    expect(award.nextProgress).toBeCloseTo(50, 8);
  });

  it("23. Stage V / 25s / 90% → 200% → 2 gears", () => {
    const award = computeSessionGearAward({ T: 25, skill: 0.9, stage: 5 });
    expect(award.multiplier).toBe(2);
    expect(award.awardedPercent).toBeCloseTo(200, 8);
    expect(award.wholeGears).toBe(2);
    expect(award.nextProgress).toBe(0);
  });

  it("24. Skill 0 → 0%, no gears", () => {
    expect(computeGearProgress({ T: 25, skill: 0, stage: 5 }).awardedPercent).toBe(
      0,
    );
    expect(
      computeSessionGearAward({ T: 25, skill: 0, stage: 5 }).wholeGears,
    ).toBe(0);
  });

  it("Skill > 0.9 is not capped — Stage V / 25s / 1.0 ≈ 222.22%", () => {
    const award = computeSessionGearAward({ T: 25, skill: 1, stage: 5 });
    expect(award.awardedPercent).toBeCloseTo(100 * (1 / 0.9) * 2, 8);
    expect(award.wholeGears).toBe(2);
    expect(award.nextProgress).toBeCloseTo(100 * (1 / 0.9) * 2 - 200, 8);
  });

  it("M(L) follows warehouse stage, not tree stage numbers 1–5 as a raw factor", () => {
    expect(warehouseStageMultiplier(1)).toBe(1);
    expect(warehouseStageMultiplier(2)).toBe(1.25);
    expect(warehouseStageMultiplier(3)).toBe(1.5);
    expect(warehouseStageMultiplier(4)).toBe(1.75);
    expect(warehouseStageMultiplier(5)).toBe(2);
  });
});

describe("shared apple + juice capacity", () => {
  it("25. apples and juice share one capacity", () => {
    const snap = buildWarehousePublicState({
      capacity: 45,
      apples: 20,
      juice: 17,
      gearCount: 3,
      gearProgress: 65,
    });
    expect(snap.used).toBe(40);
    expect(snap.capacity).toBe(45);
    expect(snap.stage).toBe(3);
    expect(freeWarehouseCapacity(snap)).toBe(5);
  });

  it("a gear occupies one warehouse slot in tutorial and live play", () => {
    const snap = buildWarehousePublicState({
      capacity: 10,
      apples: 1,
      juice: 0,
      gearCount: 1,
    });
    expect(snap.used).toBe(2);
    expect(freeWarehouseCapacity(snap)).toBe(8);
    const blocked = storeWarehouseApples({
      capacity: 10,
      apples: 8,
      juice: 0,
      gearCount: 2,
      addApples: 3,
    });
    expect(blocked.stored).toBe(0);
    expect(blocked.used).toBe(10);
  });

  it("26. used_capacity never exceeds capacity; overflow apples are destroyed", () => {
    const full = storeWarehouseApples({
      capacity: 10,
      apples: 9,
      juice: 0,
      addApples: 3,
    });
    expect(full.stored).toBe(1);
    expect(full.discarded).toBe(2);
    expect(full.apples).toBe(10);
    expect(full.used).toBe(10);
    expect(full.used).toBeLessThanOrEqual(10);

    const blocked = storeWarehouseApples({
      capacity: 10,
      apples: 7,
      juice: 3,
      addApples: 5,
    });
    expect(blocked.stored).toBe(0);
    expect(blocked.discarded).toBe(5);
    expect(blocked.used).toBe(10);
  });

  it("does not raise capacity when the warehouse is full", () => {
    const next = storeWarehouseApples({
      capacity: 10,
      apples: 10,
      juice: 0,
      addApples: 4,
    });
    expect(next.apples).toBe(10);
    expect(next.stored).toBe(0);
  });
});

describe("migration of existing apple counts", () => {
  it("capacity = max(10, apples + juice) so existing stock is kept", () => {
    expect(migrateWarehouseCapacity({ apples: 0, juice: 0 })).toBe(10);
    expect(migrateWarehouseCapacity({ apples: 7, juice: 0 })).toBe(10);
    expect(migrateWarehouseCapacity({ apples: 47, juice: 0 })).toBe(47);
    expect(migrateWarehouseCapacity({ apples: 20, juice: 5 })).toBe(25);
  });
});

describe("economy safety — warehouse must not rewrite energy systems", () => {
  const here = resolve(__dirname);
  const warehouseSrc = readFileSync(resolve(here, "economy-v3-warehouse.ts"), "utf8");
  const spendSrc = readFileSync(resolve(here, "economy-v3-warehouse-spend.ts"), "utf8");
  const tKSrc = readFileSync(resolve(here, "economy-v2.ts"), "utf8");

  it("31–35. T(K), origin, free/backed energy, Excess stay out of warehouse code", () => {
    expect(tKSrc).toContain("T(K) = 3600 / (1 + 4·(K/10000)^0.15)");
    for (const src of [warehouseSrc, spendSrc]) {
      expect(src).not.toContain("secondsPerGameSecondForCapital");
      expect(src).not.toContain("economy-v3-energy-origin");
      expect(src).not.toContain("economy-v3-excess");
      expect(src).not.toContain("free energy");
      expect(src).not.toContain("sourceK");
    }
  });
});
