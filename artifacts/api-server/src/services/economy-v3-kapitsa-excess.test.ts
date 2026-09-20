import { describe, expect, it } from "vitest";
import {
  secondsPerGameSecondForCapital,
  V2_SECONDS_PER_ENERGY_AT_REFERENCE,
} from "./economy-v2";
import { computeV3CapitalBackedExcessGate } from "./economy-v3-excess-gate";
import {
  buildEconomyV3RootsPublicState,
  settleEconomyV3Roots,
} from "./economy-v3-roots";

const NOW = Date.parse("2026-09-02T12:00:00.000Z");
const T = V2_SECONDS_PER_ENERGY_AT_REFERENCE;
const CAP = 25;

const TREE_ONLY = { water: 0, sun: 100_000, fertilizer: 0 };
const TREE_AND_STORAGE = { water: 0, sun: 50_000, fertilizer: 50_000 };
const THREE_OBJECTS = { water: 40_000, sun: 30_000, fertilizer: 30_000 };

function settleKapitsa(overrides: Record<string, unknown> = {}) {
  return settleEconomyV3Roots({
    rootWaterSeconds: 0,
    rootSunSeconds: 0,
    rootFertilizerSeconds: 0,
    generationProgress: 0,
    generationRrCursor: 1,
    generationAnchorAt: NOW - T * 1000,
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
    dailyCapSeconds: CAP,
    visitBonusSeconds: 0,
    excessSeconds: 0,
    excessElapsedMs: 0,
    ...overrides,
  });
}

describe("Kapitsa v0.4 Excess gate", () => {
  it("1. capital only in tree + tree full → Excess grows", () => {
    const r = settleKapitsa({
      rootSunSeconds: CAP,
    });
    expect(r.generatingExcess).toBe(true);
    expect(r.excessGenerated).toBeGreaterThan(0);
    expect(r.excessSeconds).toBeGreaterThan(0);
    expect(r.rootSunSeconds).toBe(CAP);
  });

  it("2. capital only in tree + tree not full → Excess does not grow", () => {
    const r = settleKapitsa({
      rootSunSeconds: CAP - 5,
    });
    expect(r.generatingExcess).toBe(false);
    expect(r.excessGenerated).toBe(0);
    expect(r.rootSunSeconds).toBeGreaterThan(CAP - 5);
    expect(r.rootSunSeconds).toBeLessThanOrEqual(CAP);
  });

  it("3. capital in tree and storage + only tree full → Excess does not grow", () => {
    const r = settleKapitsa({
      rootCapitals: TREE_AND_STORAGE,
      rootSunSeconds: CAP,
      rootFertilizerSeconds: CAP - 8,
      generationAnchorAt: NOW - 5 * T * 1000,
    });
    expect(r.generatingExcess).toBe(false);
    expect(r.excessGenerated).toBe(0);
    expect(r.rootFertilizerSeconds).toBeGreaterThan(CAP - 8);
    expect(r.rootFertilizerSeconds).toBeLessThan(CAP);
  });

  it("4. capital in tree and storage + both full → Excess grows", () => {
    const r = settleKapitsa({
      rootCapitals: TREE_AND_STORAGE,
      rootSunSeconds: CAP,
      rootFertilizerSeconds: CAP,
    });
    expect(r.generatingExcess).toBe(true);
    expect(r.excessGenerated).toBeGreaterThan(0);
  });

  it("5. capital in three objects + not all full → Excess does not grow", () => {
    const r = settleKapitsa({
      rootCapitals: THREE_OBJECTS,
      rootWaterSeconds: CAP,
      rootSunSeconds: CAP,
      rootFertilizerSeconds: CAP - 4,
    });
    expect(r.generatingExcess).toBe(false);
    expect(r.excessGenerated).toBe(0);
  });

  it("6. capital in three objects + all full → Excess grows", () => {
    const r = settleKapitsa({
      rootCapitals: THREE_OBJECTS,
      rootWaterSeconds: CAP,
      rootSunSeconds: CAP,
      rootFertilizerSeconds: CAP,
    });
    expect(r.generatingExcess).toBe(true);
    expect(r.excessGenerated).toBeGreaterThan(0);
  });

  it("7. K=0 object with full free energy does not block Excess", () => {
    const r = settleKapitsa({
      rootSunSeconds: CAP,
      rootWaterSeconds: CAP,
      rootFertilizerSeconds: CAP,
      rootCapitals: TREE_ONLY,
    });
    expect(r.generatingExcess).toBe(true);
    expect(r.excessGenerated).toBeGreaterThan(0);
  });

  it("8. K_total=0 → Excess does not grow", () => {
    const r = settleKapitsa({
      capital: 0,
      excessCapital: 0,
      rootCapitals: { water: 0, sun: 0, fertilizer: 0 },
      rootSunSeconds: CAP,
      rootWaterSeconds: CAP,
      rootFertilizerSeconds: CAP,
    });
    expect(r.generatingExcess).toBe(false);
    expect(r.excessGenerated).toBe(0);
    expect(r.excessSeconds).toBe(0);
  });

  it("8b. already minting Excess: long server-off window credits full elapsed", () => {
    const awayMs = 2 * 3600_000;
    const priorElapsed = 45_000;
    const priorLedger = 1.25;
    const r = settleKapitsa({
      rootSunSeconds: CAP,
      excessSeconds: priorLedger,
      excessElapsedMs: priorElapsed,
      generationAnchorAt: NOW - awayMs,
    });
    expect(r.generatingExcess).toBe(true);
    expect(r.excessElapsedMsGenerated).toBe(awayMs);
    expect(r.excessElapsedMs).toBe(priorElapsed + awayMs);
    expect(r.excessSeconds).toBeCloseTo(
      priorLedger + awayMs / (T * 1000),
      8,
    );
  });

  it("8c. 2h 45m t_excess with empty seconds ledger still credits the column", () => {
    const elapsedMs = (2 * 3600 + 45 * 60) * 1000;
    const r = settleKapitsa({
      rootSunSeconds: CAP,
      excessSeconds: 0,
      excessElapsedMs: elapsedMs,
      generationAnchorAt: NOW - 1000,
    });
    expect(r.excessSeconds).toBeGreaterThan(13);
    expect(r.excessSeconds).toBeCloseTo(
      elapsedMs / (T * 1000) + 1000 / (T * 1000),
      5,
    );
  });

  it("9. offline catch-up: capital-backed leftover → Excess; K=0 keeps T(0) free energy", () => {
    const r = settleKapitsa({
      rootSunSeconds: 20,
      generationAnchorAt: NOW - 10 * T * 1000,
    });
    expect(r.rootSunSeconds).toBe(CAP);
    expect(r.freeWholeSeconds).toBeGreaterThan(0);
    expect(r.rootWaterSeconds + r.rootFertilizerSeconds).toBe(
      r.freeWholeSeconds,
    );
    expect(r.excessGenerated).toBeGreaterThan(0);
    expect(r.excessElapsedMsGenerated).toBeGreaterThan(0);
    expect(r.generatingExcess).toBe(true);
  });

  it("10. offline catch-up with several capital-backed objects still credits K=0 free energy", () => {
    const r = settleKapitsa({
      rootCapitals: TREE_AND_STORAGE,
      rootSunSeconds: 23,
      rootFertilizerSeconds: 23,
      generationAnchorAt: NOW - 20 * T * 1000,
    });
    expect(r.rootSunSeconds).toBe(CAP);
    expect(r.rootFertilizerSeconds).toBe(CAP);
    expect(r.freeWholeSeconds).toBeGreaterThan(0);
    expect(r.rootWaterSeconds).toBe(r.freeWholeSeconds);
    expect(r.excessGenerated).toBeGreaterThan(0);
    expect(r.generatingExcess).toBe(true);
  });

  it("11. capital move changes the gate without rewriting accumulated Excess", () => {
    const growing = settleKapitsa({
      rootSunSeconds: CAP,
      excessSeconds: 3.5,
      excessElapsedMs: 40_000,
    });
    expect(growing.generatingExcess).toBe(true);
    expect(growing.excessSeconds).toBeGreaterThan(3.5);

    const afterMove = settleKapitsa({
      rootCapitals: TREE_AND_STORAGE,
      rootSunSeconds: CAP,
      rootFertilizerSeconds: 0,
      excessSeconds: growing.excessSeconds,
      excessElapsedMs: growing.excessElapsedMs,
      generationAnchorAt: NOW - T * 1000,
    });
    expect(afterMove.generatingExcess).toBe(false);
    expect(afterMove.excessGenerated).toBe(0);
    expect(afterMove.excessSeconds).toBeCloseTo(growing.excessSeconds, 10);
    expect(afterMove.excessElapsedMs).toBe(growing.excessElapsedMs);
  });

  it("12. accumulated Excess is not zeroed when capital is redistributed", () => {
    const afterMove = settleKapitsa({
      rootCapitals: TREE_AND_STORAGE,
      rootSunSeconds: CAP,
      rootFertilizerSeconds: 4,
      excessSeconds: 12.25,
      excessElapsedMs: 88_000,
    });
    expect(afterMove.excessSeconds).toBeCloseTo(12.25, 10);
    expect(afterMove.excessElapsedMs).toBe(88_000);
    expect(afterMove.excessGenerated).toBe(0);
  });

  it("13. F5 / second settle of the same interval does not mint extra Excess", () => {
    const first = settleKapitsa({
      rootSunSeconds: CAP,
    });
    const second = settleKapitsa({
      rootSunSeconds: CAP,
      generationAnchorAt: first.generationAnchorAt,
      excessSeconds: first.excessSeconds,
      excessElapsedMs: first.excessElapsedMs,
      nowMs: first.generationAnchorAt,
    });
    expect(second.elapsedMs).toBe(0);
    expect(second.excessGenerated).toBe(0);
    expect(second.excessSeconds).toBeCloseTo(first.excessSeconds, 10);
  });

  it("14. repeating the same settled interval does not create additional Excess", () => {
    const first = settleKapitsa({
      rootSunSeconds: CAP,
      generationAnchorAt: NOW - 4 * T * 1000,
    });
    const replay = settleKapitsa({
      rootSunSeconds: CAP,
      generationAnchorAt: first.generationAnchorAt,
      excessSeconds: first.excessSeconds,
      excessElapsedMs: first.excessElapsedMs,
      nowMs: first.generationAnchorAt,
    });
    expect(replay.excessGenerated).toBe(0);
    expect(replay.excessSeconds).toBeCloseTo(first.excessSeconds, 10);
    expect(replay.excessElapsedMs).toBe(first.excessElapsedMs);
  });

  it("15a. only one object with K>0 participates in the gate", () => {
    const gate = computeV3CapitalBackedExcessGate({
      capital: 100_000,
      excessCapital: 100_000,
      rootCapitals: TREE_ONLY,
      rootWaterSeconds: 0,
      rootSunSeconds: CAP,
      rootFertilizerSeconds: 0,
      rootCapacitySeconds: CAP,
    });
    expect(gate.backedKinds).toEqual(["sun"]);
    expect(gate.ready).toBe(true);
  });

  it("15b. very small K>0 still gates Excess", () => {
    const r = settleKapitsa({
      capital: 0.01,
      excessCapital: 0.01,
      rootCapitals: { water: 0, sun: 0.01, fertilizer: 0 },
      rootSunSeconds: CAP,
    });
    expect(r.generatingExcess).toBe(true);
    expect(r.excessGenerated).toBeGreaterThan(0);
  });

  it("15c. K=0 on energy objects (all money in safe) → Excess does not grow", () => {
    const r = settleKapitsa({
      capital: 0,
      excessCapital: 100_000,
      rootCapitals: { water: 0, sun: 0, fertilizer: 0 },
      rootSunSeconds: CAP,
      rootWaterSeconds: CAP,
      rootFertilizerSeconds: CAP,
    });
    expect(r.generatingExcess).toBe(false);
    expect(r.excessGenerated).toBe(0);
  });

  it("15d. object that just reached capacity starts Excess on leftover", () => {
    const r = settleKapitsa({
      rootSunSeconds: CAP - 1,
      generationAnchorAt: NOW - 5 * T * 1000,
    });
    expect(r.rootSunSeconds).toBe(CAP);
    expect(r.generatingExcess).toBe(true);
    expect(r.excessGenerated).toBeGreaterThan(0);
  });

  it("15f. Care leftover+refill mix on the tree does not invent Excess", () => {
    const r = settleKapitsa({
      rootSunSeconds: 15,
      reserveSunSeconds: 10,
      careCycleStatus: "in_progress",
      careCycleHoldingExcess: false,
    });
    expect(r.generatingExcess).toBe(false);
    expect(r.excessGenerated).toBe(0);
  });

  it("16. post-collect + tree already full: days away still credit Excess", () => {
    const awayMs = 3 * 24 * 3600 * 1000;
    const r = settleKapitsa({
      rootSunSeconds: 0,
      reserveSunSeconds: CAP,
      postCollectPause: true,
      generationAnchorAt: NOW - awayMs,
    });
    expect(r.generatingExcess).toBe(true);
    expect(r.excessElapsedMsGenerated).toBe(awayMs);
    expect(r.excessSeconds).toBeCloseTo(awayMs / (T * 1000), 8);
  });

  it("17. post-collect + tree not full: days away fill then leftover → Excess", () => {
    const awayMs = 3 * 24 * 3600 * 1000;
    const r = settleKapitsa({
      rootSunSeconds: 5,
      postCollectPause: true,
      generationAnchorAt: NOW - awayMs,
    });
    expect(r.rootSunSeconds).toBe(CAP);
    expect(r.excessGenerated).toBeGreaterThan(0);
    expect(r.excessElapsedMsGenerated).toBeGreaterThan(0);
    expect(r.generatingExcess).toBe(true);
  });

  it("15e. moving capital onto an object with 0 energy closes Excess", () => {
    const r = settleKapitsa({
      rootCapitals: TREE_AND_STORAGE,
      rootSunSeconds: CAP,
      rootFertilizerSeconds: 0,
      excessSeconds: 6,
      excessElapsedMs: 20_000,
      generationAnchorAt: NOW - 5 * T * 1000,
    });
    expect(r.generatingExcess).toBe(false);
    expect(r.excessGenerated).toBe(0);
    expect(r.excessSeconds).toBe(6);
    expect(r.rootFertilizerSeconds).toBeGreaterThan(0);
  });

  it("18. capital only in tree + RR cursor on water still fills sun in one T(K)", () => {
    const r = settleKapitsa({
      generationRrCursor: 0,
      rootSunSeconds: 0,
    });
    expect(r.rootSunSeconds).toBe(1);
    expect(r.rootWaterSeconds).toBe(0);
    expect(r.excessGenerated).toBe(0);
    expect(r.generatingExcess).toBe(false);
  });

  it("19. capital only in tree + collected sun still refills the empty tree cell", () => {
    const r = settleKapitsa({
      generationRrCursor: 0,
      rootSunSeconds: 0,
      reserveSunSeconds: 8,
      transferredRoots: ["sun"],
    });
    expect(r.rootSunSeconds).toBe(1);
    expect(r.reserveSunSeconds).toBe(8);
    expect(r.excessGenerated).toBe(0);
    expect(r.generatingExcess).toBe(false);
  });

  it("20. collected sun still skips refill while storage (K>0) has room", () => {
    const r = settleKapitsa({
      rootCapitals: TREE_AND_STORAGE,
      generationRrCursor: 0,
      rootSunSeconds: 0,
      reserveSunSeconds: 8,
      rootFertilizerSeconds: 3,
      transferredRoots: ["sun"],
      generationAnchorAt: NOW - 2 * T * 1000,
    });
    expect(r.rootSunSeconds).toBe(0);
    expect(r.rootFertilizerSeconds).toBeGreaterThan(3);
  });

  it("21. public T(K) follows tree capital even when RR cursor is water", () => {
    const snap = buildEconomyV3RootsPublicState(
      {
        v3_root_sun_seconds: 0,
        v3_generation_rr_cursor: 0,
        v3_generation_progress: 0,
        tutorial_done: true,
      },
      {
        capital: 100_000,
        rootCapitals: TREE_ONLY,
        nowMs: NOW,
      },
    );
    expect(snap.generation.accumulating).toBe(true);
    expect(snap.generation.cycleDurationSeconds).toBe(
      secondsPerGameSecondForCapital(100_000),
    );
    expect(snap.generation.nextRoot).toBe("water");
  });

  it("22. refilled tree cell is not published as transferred", () => {
    const snap = buildEconomyV3RootsPublicState(
      {
        v3_root_sun_seconds: 2,
        v3_reserve_sun_seconds: 8,
        v3_transferred_roots: ["sun"],
        v3_generation_rr_cursor: 0,
        tutorial_done: true,
      },
      {
        capital: 100_000,
        rootCapitals: TREE_ONLY,
        nowMs: NOW,
      },
    );
    expect(snap.roots.sun.seconds).toBe(2);
    expect(snap.roots.sun.transferred).toBe(false);
    expect(snap.roots.sun.playableFromRoot).toBe(true);
  });
});
