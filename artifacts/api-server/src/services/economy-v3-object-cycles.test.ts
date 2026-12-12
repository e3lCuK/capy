import { describe, expect, it } from "vitest";
import {
  accrueIndependentObject,
  migrateSharedProgressToObjects,
  readObjectCycleProgress,
  settleIndependentObjectCycles,
} from "./economy-v3-object-cycles";
import { settleEconomyV3Roots } from "./economy-v3-roots";

const HOUR = 3600;
const ZERO = { water: 0, sun: 0, fertilizer: 0 };
const OPEN = { water: false, sun: false, fertilizer: false };

function settle(overrides: Record<string, unknown> = {}) {
  return settleIndependentObjectCycles({
    elapsedSeconds: HOUR,
    capitals: ZERO,
    excessCapital: 0,
    progress: ZERO,
    rootWaterSeconds: 0,
    rootSunSeconds: 0,
    rootFertilizerSeconds: 0,
    reserveWaterSeconds: 0,
    reserveSunSeconds: 0,
    reserveFertilizerSeconds: 0,
    capacitySeconds: 25,
    ...overrides,
  });
}

describe("independent object energy cycles", () => {
  it("A. three zero-capital objects each gain 1 second in one hour", () => {
    const r = settle();
    expect(r.rootSunSeconds).toBe(1);
    expect(r.rootFertilizerSeconds).toBe(1);
    expect(r.rootWaterSeconds).toBe(1);
    expect(r.objectProgress).toEqual(ZERO);
    expect(r.excessGenerated).toBe(0);
  });

  it("B. warehouse at 10 000 ₽ gains 5 while the others gain 1 free second", () => {
    const r = settle({
      capitals: { water: 0, sun: 0, fertilizer: 10_000 },
      excessCapital: 10_000,
    });
    expect(r.rootSunSeconds).toBe(1);
    expect(r.rootWaterSeconds).toBe(1);
    expect(r.rootFertilizerSeconds).toBe(5);
    expect(r.awarded).toEqual({ water: 1, sun: 1, fertilizer: 5 });
    expect(r.excessGenerated).toBe(0);
  });

  it("C. three objects at 10 000 ₽ each gain 5 capital seconds", () => {
    const r = settle({
      capitals: { water: 10_000, sun: 10_000, fertilizer: 10_000 },
      excessCapital: 30_000,
    });
    expect(r.rootWaterSeconds).toBe(5);
    expect(r.rootSunSeconds).toBe(5);
    expect(r.rootFertilizerSeconds).toBe(5);
    expect(r.excessGenerated).toBe(0);
  });

  it("keeps each object's fraction and does not share a clock", () => {
    const r = settle({
      elapsedSeconds: HOUR / 2,
      progress: { water: 0.75, sun: 0.4, fertilizer: 0.2 },
    });
    expect(r.rootWaterSeconds).toBe(1);
    expect(r.objectProgress.water).toBeCloseTo(0.25, 8);
    expect(r.rootSunSeconds).toBe(0);
    expect(r.objectProgress.sun).toBeCloseTo(0.9, 8);
    expect(r.rootFertilizerSeconds).toBe(0);
    expect(r.objectProgress.fertilizer).toBeCloseTo(0.7, 8);
  });

  it("A. full withdrawal keeps 50% and the new hour has 30 minutes left", () => {
    const kept = accrueIndependentObject({
      progress: 0.5,
      capital: 0,
      elapsedSeconds: 0,
      rootSeconds: 0,
      reserveSeconds: 0,
      capacitySeconds: 25,
    });
    expect(kept.progress).toBeCloseTo(0.5, 8);
    expect((1 - kept.progress) * 3600).toBeCloseTo(30 * 60, 6);
  });

  it("B. depositing 10 000 ₽ keeps 50% and leaves 6 minutes", () => {
    const kept = accrueIndependentObject({
      progress: 0.5,
      capital: 10_000,
      elapsedSeconds: 0,
      rootSeconds: 0,
      reserveSeconds: 0,
      capacitySeconds: 25,
    });
    expect(kept.progress).toBeCloseTo(0.5, 8);
    expect((1 - kept.progress) * 720).toBeCloseTo(6 * 60, 6);
  });

  it("C. moving 10 000 ₽ from the tree to the warehouse does not copy fractions", () => {
    const tree = accrueIndependentObject({
      progress: 0.5,
      capital: 0,
      elapsedSeconds: 0,
      rootSeconds: 0,
      reserveSeconds: 0,
      capacitySeconds: 25,
    });
    const warehouse = accrueIndependentObject({
      progress: 0.2,
      capital: 10_000,
      elapsedSeconds: 0,
      rootSeconds: 0,
      reserveSeconds: 0,
      capacitySeconds: 25,
    });
    const factory = accrueIndependentObject({
      progress: 0.75,
      capital: 0,
      elapsedSeconds: 0,
      rootSeconds: 0,
      reserveSeconds: 0,
      capacitySeconds: 25,
    });
    expect((1 - tree.progress) * 3600).toBeCloseTo(30 * 60, 6);
    expect((1 - warehouse.progress) * 720).toBeCloseTo(9 * 60 + 36, 6);
    expect((1 - factory.progress) * 3600).toBeCloseTo(15 * 60, 6);
  });

  it("a full object stops and zeroes only itself", () => {
    const r = settle({
      rootSunSeconds: 25,
      progress: { water: 0.2, sun: 0.4, fertilizer: 0.1 },
    });
    expect(r.rootSunSeconds).toBe(25);
    expect(r.objectProgress.sun).toBe(0);
    expect(r.rootWaterSeconds).toBe(1);
    expect(r.objectProgress.water).toBeCloseTo(0.2, 8);
    expect(r.rootFertilizerSeconds).toBe(1);
    expect(r.objectProgress.fertilizer).toBeCloseTo(0.1, 8);
  });

  it("time spent full does not move the fraction", () => {
    const held = accrueIndependentObject({
      progress: 0.4,
      capital: 0,
      elapsedSeconds: 5 * HOUR,
      rootSeconds: 25,
      reserveSeconds: 0,
      capacitySeconds: 25,
    });
    expect(held.rootSeconds).toBe(25);
    expect(held.awarded).toBe(0);
    expect(held.progress).toBe(0);
    expect(held.filledAtSeconds).toBe(0);
  });

  it("one long hour matches two half-hours", () => {
    const once = settle({ elapsedSeconds: HOUR });
    const first = settle({ elapsedSeconds: HOUR / 2 });
    const second = settle({
      elapsedSeconds: HOUR / 2,
      progress: first.objectProgress,
      rootWaterSeconds: first.rootWaterSeconds,
      rootSunSeconds: first.rootSunSeconds,
      rootFertilizerSeconds: first.rootFertilizerSeconds,
    });
    expect(second.rootWaterSeconds).toBe(once.rootWaterSeconds);
    expect(second.objectProgress.water).toBeCloseTo(once.objectProgress.water, 8);
  });

  it("excess starts only after the last capital object fills", () => {
    const r = settle({
      elapsedSeconds: 3 * HOUR,
      capitals: { water: 0, sun: 10_000, fertilizer: 10_000 },
      excessCapital: 20_000,
      rootSunSeconds: 24,
      rootFertilizerSeconds: 20,
      progress: { water: 0, sun: 0, fertilizer: 0 },
    });
    expect(r.rootSunSeconds).toBe(25);
    expect(r.rootFertilizerSeconds).toBe(25);
    expect(r.rootWaterSeconds).toBe(3);
    expect(r.objectProgress.sun).toBe(0);
    expect(r.objectProgress.fertilizer).toBe(0);
    // Sun fills after 1 cycle (720s). Warehouse needs 5 cycles (3600s).
    expect(r.excessAfterSeconds).toBeCloseTo(3600, 6);
    expect(r.excessElapsedMs).toBeCloseTo(2 * HOUR * 1000, 4);
    expect(r.excessGenerated).toBeCloseTo(2 * HOUR / 720, 6);
  });

  it("zero-capital objects do not open excess", () => {
    const r = settle({
      elapsedSeconds: 30 * HOUR,
      rootWaterSeconds: 25,
      rootSunSeconds: 25,
      rootFertilizerSeconds: 25,
    });
    expect(r.excessGenerated).toBe(0);
    expect(r.rootWaterSeconds).toBe(25);
  });

  it("withdrawing the last capital closes excess for the following window", () => {
    const before = settle({
      elapsedSeconds: 0,
      capitals: { water: 0, sun: 10_000, fertilizer: 0 },
      excessCapital: 10_000,
      rootSunSeconds: 25,
    });
    expect(before.excessAfterSeconds).toBe(0);
    const after = settle({
      elapsedSeconds: HOUR,
      capitals: ZERO,
      excessCapital: 0,
      rootSunSeconds: 25,
    });
    expect(after.excessGenerated).toBe(0);
    expect(after.rootWaterSeconds).toBe(1);
  });

  it("migrates shared fractions once and zeroes a full object", () => {
    const mixed = migrateSharedProgressToObjects({
      generationProgress: 0.5,
      freeGenerationProgress: 0.2,
      capitals: { water: 0, sun: 10_000, fertilizer: 0 },
      full: { ...OPEN, water: true },
    });
    expect(mixed).toEqual({ water: 0, sun: 0.5, fertilizer: 0.2 });

    const allFree = migrateSharedProgressToObjects({
      generationProgress: 0.4,
      freeGenerationProgress: 0.9,
      capitals: ZERO,
      full: OPEN,
    });
    expect(allFree).toEqual({ water: 0.4, sun: 0.4, fertilizer: 0.4 });

    const again = migrateSharedProgressToObjects({
      generationProgress: 0.5,
      freeGenerationProgress: 0.2,
      capitals: { water: 0, sun: 10_000, fertilizer: 0 },
      full: OPEN,
    });
    expect(again.sun).toBe(0.5);
    expect(again.fertilizer).toBe(0.2);
  });

  it("a partial collect does not touch the fraction", () => {
    const kept = accrueIndependentObject({
      progress: 0.33,
      capital: 0,
      elapsedSeconds: 0,
      rootSeconds: 10,
      reserveSeconds: 0,
      capacitySeconds: 25,
    });
    expect(kept.progress).toBeCloseTo(0.33, 8);
    expect(kept.awarded).toBe(0);
  });

  it("does not read a stored split again", () => {
    const stored = readObjectCycleProgress({
      water: 0.2,
      sun: 0.5,
      fertilizer: 0,
    });
    expect(stored).toEqual({ water: 0.2, sun: 0.5, fertilizer: 0 });
    expect(
      readObjectCycleProgress({ water: null, sun: 0.5, fertilizer: 0 }),
    ).toBeNull();
  });

  it("ignores the old shared fractions once object progress is stored", () => {
    const NOW = Date.parse("2026-07-25T12:00:00.000Z");
    const r = settleEconomyV3Roots({
      rootWaterSeconds: 0,
      rootSunSeconds: 0,
      rootFertilizerSeconds: 0,
      generationProgress: 0.9,
      freeGenerationProgress: 0.9,
      generationRrCursor: 0,
      generationAnchorAt: NOW - HOUR * 1000,
      generationFrozenAt: null,
      dayKey: "2026-07-25",
      capital: 10_000,
      excessCapital: 10_000,
      rootCapitals: { water: 0, sun: 10_000, fertilizer: 0 },
      nowMs: NOW,
      tutorialActive: false,
      reserveWaterSeconds: 0,
      reserveSunSeconds: 0,
      reserveFertilizerSeconds: 0,
      dailyCapSeconds: 20,
      visitBonusSeconds: 5,
      excessSeconds: 0,
      excessElapsedMs: 0,
      objectProgress: { water: 0, sun: 0, fertilizer: 0 },
    });
    expect(r.rootSunSeconds).toBe(5);
    expect(r.rootWaterSeconds).toBe(1);
    expect(r.rootFertilizerSeconds).toBe(1);
    expect(r.energyLedger.sun.root).toEqual([{ seconds: 5, sourceK: 10_000 }]);
    expect(r.energyLedger.water.root).toEqual([{ seconds: 1, sourceK: 0 }]);
    expect(r.energyLedger.fertilizer.root).toEqual([{ seconds: 1, sourceK: 0 }]);
  });

  it("a second finished after a mid-cycle deposit belongs to the new capital", () => {
    const NOW = Date.parse("2026-07-25T12:00:00.000Z");
    const r = settleEconomyV3Roots({
      rootWaterSeconds: 0,
      rootSunSeconds: 0,
      rootFertilizerSeconds: 0,
      generationProgress: 0,
      freeGenerationProgress: 0,
      generationRrCursor: 0,
      generationAnchorAt: NOW - 360 * 1000,
      generationFrozenAt: null,
      dayKey: "2026-07-25",
      capital: 10_000,
      excessCapital: 10_000,
      rootCapitals: { water: 0, sun: 10_000, fertilizer: 0 },
      nowMs: NOW,
      tutorialActive: false,
      reserveWaterSeconds: 0,
      reserveSunSeconds: 0,
      reserveFertilizerSeconds: 0,
      dailyCapSeconds: 20,
      visitBonusSeconds: 5,
      excessSeconds: 0,
      excessElapsedMs: 0,
      objectProgress: { water: 0, sun: 0.5, fertilizer: 0 },
    });
    expect(r.rootSunSeconds).toBe(1);
    expect(r.objectProgress?.sun).toBeCloseTo(0, 8);
    expect(r.energyLedger.sun.root).toEqual([{ seconds: 1, sourceK: 10_000 }]);
    expect(r.rootWaterSeconds).toBe(0);
  });

  it("a second request at the same instant does not award the hour again", () => {
    const first = settle({ elapsedSeconds: HOUR });
    const second = settle({
      elapsedSeconds: 0,
      progress: first.objectProgress,
      rootWaterSeconds: first.rootWaterSeconds,
      rootSunSeconds: first.rootSunSeconds,
      rootFertilizerSeconds: first.rootFertilizerSeconds,
    });
    expect(second.rootWaterSeconds).toBe(first.rootWaterSeconds);
    expect(second.awarded).toEqual(ZERO);
  });

  it("changing a nonzero capital keeps that object's fraction", () => {
    const kept = accrueIndependentObject({
      progress: 0.4,
      capital: 50_000,
      elapsedSeconds: 0,
      rootSeconds: 3,
      reserveSeconds: 0,
      capacitySeconds: 25,
    });
    expect(kept.progress).toBeCloseTo(0.4, 8);
    expect(kept.awarded).toBe(0);
    expect(kept.rootSeconds).toBe(3);
  });

  it("a dropped daily cap spills the overflow and stops only that object", () => {
    const NOW = Date.parse("2026-07-25T12:00:00.000Z");
    const r = settleEconomyV3Roots({
      rootWaterSeconds: 10,
      rootSunSeconds: 25,
      rootFertilizerSeconds: 0,
      generationProgress: 0.4,
      freeGenerationProgress: 0.4,
      generationRrCursor: 0,
      generationAnchorAt: NOW - HOUR * 1000,
      generationFrozenAt: null,
      dayKey: "2026-07-25",
      capital: 0,
      excessCapital: 0,
      rootCapitals: ZERO,
      nowMs: NOW,
      tutorialActive: false,
      reserveWaterSeconds: 0,
      reserveSunSeconds: 0,
      reserveFertilizerSeconds: 0,
      dailyCapSeconds: 20,
      visitBonusSeconds: 0,
      excessSeconds: 0,
      excessElapsedMs: 0,
      objectProgress: { water: 0.3, sun: 0.4, fertilizer: 0.1 },
    });
    expect(r.effectivePresetSeconds).toBe(20);
    expect(r.rootSunSeconds).toBe(20);
    expect(r.objectProgress?.sun).toBe(0);
    expect(r.rootWaterSeconds).toBe(11);
    expect(r.objectProgress?.water).toBeCloseTo(0.3, 8);
    expect(r.rootFertilizerSeconds).toBe(1);
    expect(r.excessSeconds).toBeGreaterThan(0);
  });

  it("daily cap 21 still stops that object at 21", () => {
    const r = settle({
      capacitySeconds: 21,
      rootSunSeconds: 20,
      progress: { water: 0, sun: 0.5, fertilizer: 0 },
      elapsedSeconds: 2 * HOUR,
    });
    expect(r.rootSunSeconds).toBe(21);
    expect(r.objectProgress.sun).toBe(0);
    expect(r.rootWaterSeconds).toBe(2);
  });
});
