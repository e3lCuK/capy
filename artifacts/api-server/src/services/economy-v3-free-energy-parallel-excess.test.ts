/**
 * Kapitsa v0.4: Excess must not stop T(0) free energy on K = 0 objects.
 */
import { describe, expect, it } from "vitest";
import {
  generateEnergyFromElapsed,
  V2_SECONDS_PER_ENERGY_AT_REFERENCE,
  V2_SECONDS_PER_ENERGY_AT_ZERO,
} from "./economy-v2";
import { summarizeEnergyOriginEntries } from "./economy-v3-energy-origin";
import {
  buildEconomyV3RootsPublicState,
  settleEconomyV3Roots,
} from "./economy-v3-roots";

const NOW = Date.parse("2026-09-02T12:00:00.000Z");
const T_REF = V2_SECONDS_PER_ENERGY_AT_REFERENCE;
const T_ZERO = V2_SECONDS_PER_ENERGY_AT_ZERO;
const CAP = 25;

const TREE_ONLY = { water: 0, sun: 100_000, fertilizer: 0 };
const TREE_AND_STORAGE = { water: 0, sun: 100_000, fertilizer: 50_000 };

function settleFreeParallel(overrides: Record<string, unknown> = {}) {
  return settleEconomyV3Roots({
    rootWaterSeconds: 0,
    rootSunSeconds: 0,
    rootFertilizerSeconds: 0,
    generationProgress: 0,
    freeGenerationProgress: 0,
    generationRrCursor: 1,
    generationAnchorAt: NOW - T_ZERO * 1000,
    generationFrozenAt: null,
    dayKey: "2026-09-02",
    capital: 100_000,
    excessCapital: 100_000,
    rootCapitals: TREE_ONLY,
    nowMs: NOW,
    tutorialActive: false,
    reserveWaterSeconds: 0,
    reserveSunSeconds: 0,
    reserveFertilizerSeconds: 0,
    dailyCapSeconds: 20,
    visitBonusSeconds: 5,
    excessSeconds: 0,
    excessElapsedMs: 0,
    ...overrides,
  });
}

describe("v0.4 free energy continues while Excess mints", () => {
  it("1. K only in tree + tree full + storage/juice K=0 → Excess grows, free energy continues", () => {
    const r = settleFreeParallel({
      rootSunSeconds: CAP,
    });
    expect(r.generatingExcess).toBe(true);
    expect(r.excessGenerated).toBeGreaterThan(0);
    expect(r.rootSunSeconds).toBe(CAP);
    expect(r.freeWholeSeconds).toBeGreaterThan(0);
    expect(r.rootWaterSeconds + r.rootFertilizerSeconds).toBe(
      r.freeWholeSeconds,
    );
    expect(r.rootWaterSeconds + r.rootFertilizerSeconds).toBeGreaterThan(0);
  });

  it("2. K in tree+storage, tree full, storage not full → Excess does not grow; both remaining slots work", () => {
    const storageBefore = 4;
    const r = settleFreeParallel({
      rootCapitals: TREE_AND_STORAGE,
      rootSunSeconds: CAP,
      rootFertilizerSeconds: storageBefore,
      generationAnchorAt: NOW - T_ZERO * 1000,
    });
    expect(r.generatingExcess).toBe(false);
    expect(r.excessGenerated).toBe(0);
    expect(r.rootSunSeconds).toBe(CAP);
    expect(r.rootFertilizerSeconds).toBeGreaterThan(storageBefore);
    expect(r.rootWaterSeconds).toBeGreaterThan(0);
    expect(r.freeWholeSeconds).toBe(r.rootWaterSeconds);
  });

  it("3. K=0 object with free energy continues to receive new seconds", () => {
    const first = settleFreeParallel({
      rootSunSeconds: CAP,
      rootWaterSeconds: 2,
    });
    const firstFree =
      first.rootWaterSeconds + first.rootFertilizerSeconds;
    expect(firstFree).toBeGreaterThan(2);
    const second = settleFreeParallel({
      rootSunSeconds: CAP,
      rootWaterSeconds: first.rootWaterSeconds,
      rootFertilizerSeconds: first.rootFertilizerSeconds,
      freeGenerationProgress: first.freeGenerationProgress,
      generationRrCursor: first.generationRrCursor,
      generationAnchorAt: first.generationAnchorAt,
      nowMs: first.generationAnchorAt + T_ZERO * 1000,
      excessSeconds: first.excessSeconds,
      excessElapsedMs: first.excessElapsedMs,
    });
    expect(
      second.rootWaterSeconds + second.rootFertilizerSeconds,
    ).toBeGreaterThan(firstFree);
  });

  it("4. Excess does not change ordinary free-energy rate", () => {
    const r = settleFreeParallel({
      rootSunSeconds: CAP,
      generationAnchorAt: NOW - 2 * T_ZERO * 1000,
    });
    const expectedFree = generateEnergyFromElapsed(0, 2 * T_ZERO);
    expect(r.freeWholeSeconds).toBe(Math.floor(expectedFree));
    expect(r.rootWaterSeconds + r.rootFertilizerSeconds).toBe(
      r.freeWholeSeconds,
    );
    expect(r.excessGenerated).toBeGreaterThan(r.freeWholeSeconds);
    expect(r.excessGenerated).not.toBe(r.freeWholeSeconds);
  });

  it("5. origin ledger records sourceK=0 for zero-capital slots", () => {
    const r = settleFreeParallel({
      rootSunSeconds: CAP,
    });
    expect(r.freeWholeSeconds).toBeGreaterThan(0);
    const water = summarizeEnergyOriginEntries(r.energyLedger.water.root);
    const fertilizer = summarizeEnergyOriginEntries(
      r.energyLedger.fertilizer.root,
    );
    expect(water.freeSeconds + fertilizer.freeSeconds).toBe(r.freeWholeSeconds);
    expect(water.backedSeconds).toBe(0);
    expect(fertilizer.backedSeconds).toBe(0);
    expect(
      [...water.portions, ...fertilizer.portions].every((p) => p.sourceK === 0),
    ).toBe(true);
  });
});

describe("v0.4 Excess is not a mode that disables RR", () => {
  it("omitted rootCapitals publish the dedicated T(0) clock, not Excess-zeroed gold", () => {
    const snap = buildEconomyV3RootsPublicState(
      {
        tutorial_done: true,
        v3_generation_progress: 0,
        v3_free_generation_progress: 0.35,
        v3_generation_rr_cursor: 0,
        v3_root_water_seconds: 0,
        v3_root_sun_seconds: 0,
        v3_root_fertilizer_seconds: 0,
      },
      {
        capital: 0,
        nowMs: NOW,
      },
    );
    expect(snap.generation.freeProgress).toBeCloseTo(0.35, 8);
    expect(snap.generation.progress).toBeCloseTo(0, 8);
  });

  it("all-free farm publishes ordinary progress as the T(0) flask clock", () => {
    const snap = buildEconomyV3RootsPublicState(
      {
        tutorial_done: true,
        v3_generation_progress: 0.4,
        v3_free_generation_progress: 0,
        v3_generation_rr_cursor: 0,
        v3_root_water_seconds: 0,
        v3_root_sun_seconds: 0,
        v3_root_fertilizer_seconds: 0,
      },
      {
        capital: 0,
        rootCapitals: { water: 0, sun: 0, fertilizer: 0 },
        nowMs: NOW,
      },
    );
    expect(snap.generation.freeProgress).toBeCloseTo(0.4, 8);
    expect(snap.generation.progress).toBeCloseTo(0.4, 8);
  });

  it("all K=0 does not double-count T(0) against the ordinary stream", () => {
    const r = settleFreeParallel({
      capital: 0,
      excessCapital: 0,
      rootCapitals: { water: 0, sun: 0, fertilizer: 0 },
      generationRrCursor: 0,
      generationAnchorAt: NOW - T_ZERO * 1000,
    });
    expect(r.generatingExcess).toBe(false);
    expect(r.freeWholeSeconds).toBe(0);
    expect(r.wholeSeconds).toBe(1);
    expect(
      r.rootWaterSeconds + r.rootSunSeconds + r.rootFertilizerSeconds,
    ).toBe(1);
  });

  it("T(0) does not award seconds when K=0 buttons are already at day-1 cap", () => {
    const r = settleFreeParallel({
      dailyCapSeconds: 20,
      visitBonusSeconds: 1,
      rootSunSeconds: 21,
      reserveWaterSeconds: 21,
      reserveSunSeconds: 21,
      reserveFertilizerSeconds: 21,
      generationAnchorAt: NOW - T_ZERO * 1000,
    });
    expect(r.effectivePresetSeconds).toBe(21);
    expect(r.freeWholeSeconds).toBe(0);
    expect(r.freeGenerationProgress).toBe(0);
    expect(r.rootWaterSeconds).toBe(0);
    expect(r.rootFertilizerSeconds).toBe(0);
  });

  it("full K=0 cells keep the 49:49 remainder and do not gain energy", () => {
    const remainder = 611 / 3600;
    const full = {
      capital: 0,
      excessCapital: 0,
      rootCapitals: { water: 0, sun: 0, fertilizer: 0 },
      dailyCapSeconds: 20,
      visitBonusSeconds: 5,
      rootWaterSeconds: 25,
      rootSunSeconds: 25,
      rootFertilizerSeconds: 25,
      freeGenerationProgress: remainder,
      generationProgress: remainder,
      generationAnchorAt: NOW - 2 * 3600 * 1000,
    };
    const held = settleFreeParallel(full);
    expect(held.effectivePresetSeconds).toBe(25);
    expect(held.rootWaterSeconds).toBe(25);
    expect(held.rootSunSeconds).toBe(25);
    expect(held.rootFertilizerSeconds).toBe(25);
    expect(held.freeWholeSeconds).toBe(0);
    expect(held.excessGenerated).toBe(0);
    expect(held.generationProgress).toBe(0);
    const crept = settleFreeParallel({
      ...full,
      generationAnchorAt: NOW - 600 * 1000,
    });
    expect(crept.rootWaterSeconds).toBe(25);
    expect(crept.generationProgress).toBe(0);

    const resumed = settleFreeParallel({
      ...full,
      rootWaterSeconds: 20,
      generationProgress: held.generationProgress,
      generationAnchorAt: NOW - 3600 * 1000,
      nowMs: NOW,
    });
    expect(resumed.rootWaterSeconds).toBe(21);
    expect(resumed.rootSunSeconds).toBe(25);
    expect(resumed.rootFertilizerSeconds).toBe(25);
    expect(resumed.generationProgress).toBe(0);

    const treeStillOpen = settleFreeParallel({
      ...full,
      rootSunSeconds: 0,
      generationAnchorAt: NOW - 600 * 1000,
    });
    expect(treeStillOpen.rootWaterSeconds).toBe(25);
    expect(treeStillOpen.rootSunSeconds).toBe(0);
    expect(treeStillOpen.generationProgress).toBeCloseTo(remainder + 600 / 3600, 8);
  });

  it("T(0) still fills a K=0 object that has room while another button is at cap", () => {
    const r = settleFreeParallel({
      dailyCapSeconds: 20,
      visitBonusSeconds: 1,
      rootSunSeconds: 21,
      reserveWaterSeconds: 21,
      reserveSunSeconds: 21,
      reserveFertilizerSeconds: 0,
      generationAnchorAt: NOW - T_ZERO * 1000,
    });
    expect(r.effectivePresetSeconds).toBe(21);
    expect(r.freeWholeSeconds).toBeGreaterThan(0);
    expect(r.rootFertilizerSeconds).toBe(r.freeWholeSeconds);
    expect(r.rootWaterSeconds).toBe(0);
  });

  it("offline catch-up while all roots transferred still advances T(0)", () => {
    const r = settleFreeParallel({
      transferredRoots: ["water", "sun", "fertilizer"],
      generationAnchorAt: NOW - 0.25 * T_ZERO * 1000,
      freeGenerationProgress: 0.1,
    });
    expect(r.generatingExcess).toBe(false);
    expect(r.excessGenerated).toBe(0);
    expect(r.freeGenerationProgress).toBeCloseTo(0.35, 8);
  });

  it("several days away: tree-only capital fills factory/storage T(0) to cap", () => {
    const r = settleFreeParallel({
      generationAnchorAt: NOW - 3 * 24 * 3600 * 1000,
    });
    expect(r.rootSunSeconds).toBe(CAP);
    expect(r.rootWaterSeconds).toBe(CAP);
    expect(r.rootFertilizerSeconds).toBe(CAP);
    expect(r.excessGenerated).toBeGreaterThan(0);
  });

  it("several days away with tree already full still fills K=0 columns", () => {
    const r = settleFreeParallel({
      rootSunSeconds: CAP,
      generationAnchorAt: NOW - 3 * 24 * 3600 * 1000,
    });
    expect(r.generatingExcess).toBe(true);
    expect(r.rootSunSeconds).toBe(CAP);
    expect(r.rootWaterSeconds).toBe(CAP);
    expect(r.rootFertilizerSeconds).toBe(CAP);
  });

  it("several days away while trio transferred still credits T(0) onto K=0 roots", () => {
    const r = settleFreeParallel({
      transferredRoots: ["water", "sun", "fertilizer"],
      generationAnchorAt: NOW - 3 * 24 * 3600 * 1000,
    });
    expect(r.rootSunSeconds).toBe(0);
    expect(r.rootWaterSeconds).toBe(CAP);
    expect(r.rootFertilizerSeconds).toBe(CAP);
    expect(r.freeWholeSeconds).toBe(CAP * 2);
  });

  it("short Excess window still advances T(0) free progress", () => {
    const r = settleFreeParallel({
      rootSunSeconds: CAP,
      generationAnchorAt: NOW - T_REF * 1000,
    });
    expect(r.generatingExcess).toBe(true);
    expect(r.freeWholeSeconds).toBe(0);
    expect(r.freeGenerationProgress).toBeCloseTo(T_REF / T_ZERO, 8);
    expect(r.rootWaterSeconds).toBe(0);
    expect(r.rootFertilizerSeconds).toBe(0);
  });
});
