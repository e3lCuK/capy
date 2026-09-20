import { describe, expect, it } from "vitest";
import { computeIncomeForOneGame } from "./economy-v2-care-income";
import { computeV3ActivityIncomeFromOrigin } from "./economy-v3-activity-rewards";
import {
  applyEnergyOriginSettle,
  buildEnergySpendSnapshot,
  consumeEnergyOriginFifo,
  consumeEnergyOriginReserveFifo,
  hydrateEnergyOriginLedger,
  mintEnergyOrigin,
  parseEnergyOriginLedger,
  transferEnergyOriginRootToReserve,
  emptyEnergyOriginLedger,
  energyOriginCountsFromSeconds,
  summarizeEnergyOriginEntries,
} from "./economy-v3-energy-origin";

const K_50K = 50_000;
const K_100K = 100_000;

describe("economy-v3-energy-origin ledger", () => {
  it("1. K=0 mints free energy", () => {
    const ledger = mintEnergyOrigin(
      emptyEnergyOriginLedger(),
      "sun",
      "root",
      19,
      0,
    );
    const summary = summarizeEnergyOriginEntries(ledger.sun.root);
    expect(summary.freeSeconds).toBe(19);
    expect(summary.backedSeconds).toBe(0);
    expect(summary.portions).toEqual([{ seconds: 19, sourceK: 0 }]);
  });

  it("2. K>0 mints capital-backed energy at formation K", () => {
    const ledger = mintEnergyOrigin(
      emptyEnergyOriginLedger(),
      "sun",
      "root",
      5,
      K_100K,
    );
    const summary = summarizeEnergyOriginEntries(ledger.sun.root);
    expect(summary.freeSeconds).toBe(0);
    expect(summary.backedSeconds).toBe(5);
    expect(summary.portions).toEqual([{ seconds: 5, sourceK: K_100K }]);
  });

  it("3. seconds minted at K=0 stay free after later capital is added", () => {
    let ledger = mintEnergyOrigin(
      emptyEnergyOriginLedger(),
      "sun",
      "root",
      19,
      0,
    );
    ledger = mintEnergyOrigin(ledger, "sun", "root", 1, K_100K);
    const summary = summarizeEnergyOriginEntries(ledger.sun.root);
    expect(summary.freeSeconds).toBe(19);
    expect(summary.backedSeconds).toBe(1);
    expect(summary.portions).toEqual([
      { seconds: 19, sourceK: 0 },
      { seconds: 1, sourceK: K_100K },
    ]);
  });

  it("4. seconds minted while capitalized stay backed after capital is withdrawn", () => {
    let ledger = mintEnergyOrigin(
      emptyEnergyOriginLedger(),
      "sun",
      "root",
      5,
      K_100K,
    );
    ledger = mintEnergyOrigin(ledger, "sun", "root", 2, 0);
    const summary = summarizeEnergyOriginEntries(ledger.sun.root);
    expect(summary.backedSeconds).toBe(5);
    expect(summary.freeSeconds).toBe(2);
    expect(summary.portions).toEqual([
      { seconds: 5, sourceK: K_100K },
      { seconds: 2, sourceK: 0 },
    ]);
  });

  it("5. mixed spend: game uses all seconds; money only backed portions at formation K", () => {
    const snapshot = buildEnergySpendSnapshot([
      { seconds: 19, sourceK: 0 },
      { seconds: 1, sourceK: K_100K },
    ]);
    expect(snapshot.totalSeconds).toBe(20);
    expect(snapshot.freeSeconds).toBe(19);
    expect(snapshot.backedSeconds).toBe(1);

    const income = computeV3ActivityIncomeFromOrigin({
      snapshot,
      skill01: 1,
      freshness: 1,
    });
    const paidOnly = computeIncomeForOneGame({
      capital: K_100K,
      presetSeconds: 1,
      skill: 1,
      freshness: 1,
    });
    const wronglyAll20 = computeIncomeForOneGame({
      capital: K_100K,
      presetSeconds: 20,
      skill: 1,
      freshness: 1,
    });
    expect(income.total).toBe(paidOnly.total);
    expect(income.total).toBeGreaterThan(0);
    expect(income.total).toBeLessThan(wronglyAll20.total);
    expect(income.backedSeconds).toBe(1);
    expect(income.freeSeconds).toBe(19);
  });

  it("6. FIFO partial consume keeps remaining origin", () => {
    const { consumed, remaining } = consumeEnergyOriginFifo(
      [
        { seconds: 8, sourceK: 0 },
        { seconds: 4, sourceK: K_100K },
      ],
      5,
    );
    expect(consumed).toEqual([{ seconds: 5, sourceK: 0 }]);
    expect(remaining).toEqual([
      { seconds: 3, sourceK: 0 },
      { seconds: 4, sourceK: K_100K },
    ]);
  });

  it("7. F5: parse round-trips origin (ledger JSON)", () => {
    const original = mintEnergyOrigin(
      mintEnergyOrigin(emptyEnergyOriginLedger(), "sun", "reserve", 19, 0),
      "sun",
      "reserve",
      1,
      K_100K,
    );
    const restored = parseEnergyOriginLedger(JSON.parse(JSON.stringify(original)));
    expect(restored).toEqual(original);
    expect(summarizeEnergyOriginEntries(restored.sun.reserve)).toEqual({
      freeSeconds: 19,
      backedSeconds: 1,
      portions: [
        { seconds: 19, sourceK: 0 },
        { seconds: 1, sourceK: K_100K },
      ],
    });
  });

  it("8. changing K only tags newly minted seconds", () => {
    const before = energyOriginCountsFromSeconds({
      rootWaterSeconds: 0,
      rootSunSeconds: 5,
      rootFertilizerSeconds: 0,
      reserveWaterSeconds: 0,
      reserveSunSeconds: 0,
      reserveFertilizerSeconds: 0,
    });
    const ledger = mintEnergyOrigin(
      emptyEnergyOriginLedger(),
      "sun",
      "root",
      5,
      K_100K,
    );
    const afterWithdraw = applyEnergyOriginSettle({
      ledger,
      before,
      after: {
        ...before,
        root: { ...before.root, sun: 7 },
      },
      sourceKByKind: { water: 0, sun: 0, fertilizer: 0 },
    });
    expect(summarizeEnergyOriginEntries(afterWithdraw.sun.root)).toEqual({
      freeSeconds: 2,
      backedSeconds: 5,
      portions: [
        { seconds: 5, sourceK: K_100K },
        { seconds: 2, sourceK: 0 },
      ],
    });
  });

  it("9. transferring capital between objects does not rewrite existing origin", () => {
    let ledger = mintEnergyOrigin(
      emptyEnergyOriginLedger(),
      "sun",
      "root",
      5,
      K_100K,
    );
    ledger = mintEnergyOrigin(ledger, "water", "root", 3, K_50K);
    const moved = applyEnergyOriginSettle({
      ledger,
      before: energyOriginCountsFromSeconds({
        rootWaterSeconds: 3,
        rootSunSeconds: 5,
        rootFertilizerSeconds: 0,
        reserveWaterSeconds: 0,
        reserveSunSeconds: 0,
        reserveFertilizerSeconds: 0,
      }),
      after: energyOriginCountsFromSeconds({
        rootWaterSeconds: 3,
        rootSunSeconds: 6,
        rootFertilizerSeconds: 0,
        reserveWaterSeconds: 0,
        reserveSunSeconds: 0,
        reserveFertilizerSeconds: 0,
      }),
      sourceKByKind: { water: K_50K, sun: K_50K, fertilizer: 0 },
    });
    expect(summarizeEnergyOriginEntries(moved.sun.root).portions).toEqual([
      { seconds: 5, sourceK: K_100K },
      { seconds: 1, sourceK: K_50K },
    ]);
    expect(summarizeEnergyOriginEntries(moved.water.root).portions).toEqual([
      { seconds: 3, sourceK: K_50K },
    ]);
  });

  it("10. consumed backed energy cannot be spent again (FIFO removes it)", () => {
    let ledger = mintEnergyOrigin(
      emptyEnergyOriginLedger(),
      "sun",
      "reserve",
      19,
      0,
    );
    ledger = mintEnergyOrigin(ledger, "sun", "reserve", 1, K_100K);
    const first = consumeEnergyOriginReserveFifo(ledger, "sun", 20);
    expect(first.snapshot.backedSeconds).toBe(1);
    expect(sumReserve(first.ledger)).toBe(0);
    const second = consumeEnergyOriginReserveFifo(first.ledger, "sun", 20);
    expect(second.snapshot.totalSeconds).toBe(0);
    expect(second.snapshot.backedSeconds).toBe(0);
  });

  it("legacy energy without origin hydrates as free, never current K", () => {
    const hydrated = hydrateEnergyOriginLedger(
      {},
      energyOriginCountsFromSeconds({
        rootWaterSeconds: 0,
        rootSunSeconds: 12,
        rootFertilizerSeconds: 0,
        reserveWaterSeconds: 4,
        reserveSunSeconds: 0,
        reserveFertilizerSeconds: 0,
      }),
    );
    expect(summarizeEnergyOriginEntries(hydrated.sun.root)).toEqual({
      freeSeconds: 12,
      backedSeconds: 0,
      portions: [{ seconds: 12, sourceK: 0 }],
    });
    expect(summarizeEnergyOriginEntries(hydrated.water.reserve)).toEqual({
      freeSeconds: 4,
      backedSeconds: 0,
      portions: [{ seconds: 4, sourceK: 0 }],
    });
  });

  it("root → reserve transfer preserves origin; overflow discards newest", () => {
    let ledger = mintEnergyOrigin(
      emptyEnergyOriginLedger(),
      "sun",
      "root",
      3,
      0,
    );
    ledger = mintEnergyOrigin(ledger, "sun", "root", 5, K_100K);
    const moved = transferEnergyOriginRootToReserve(ledger, "sun", 4);
    expect(moved.sun.root).toEqual([]);
    expect(summarizeEnergyOriginEntries(moved.sun.reserve).portions).toEqual([
      { seconds: 3, sourceK: 0 },
      { seconds: 1, sourceK: K_100K },
    ]);
  });

  it("distinct formation K values do not coalesce", () => {
    let ledger = mintEnergyOrigin(
      emptyEnergyOriginLedger(),
      "water",
      "root",
      2,
      K_50K,
    );
    ledger = mintEnergyOrigin(ledger, "water", "root", 3, K_100K);
    expect(ledger.water.root).toEqual([
      { seconds: 2, sourceK: K_50K },
      { seconds: 3, sourceK: K_100K },
    ]);
    const income = computeV3ActivityIncomeFromOrigin({
      snapshot: buildEnergySpendSnapshot(ledger.water.root),
      skill01: 1,
      freshness: 1,
    });
    const at50 = computeIncomeForOneGame({
      capital: K_50K,
      presetSeconds: 2,
      skill: 1,
      freshness: 1,
    });
    const at100 = computeIncomeForOneGame({
      capital: K_100K,
      presetSeconds: 3,
      skill: 1,
      freshness: 1,
    });
    expect(income.total).toBeCloseTo(at50.total + at100.total, 8);
  });

  it("missing spend snapshot pays nothing even if current K>0", () => {
    const income = computeV3ActivityIncomeFromOrigin({
      snapshot: null,
      skill01: 1,
      freshness: 1,
    });
    expect(income.total).toBe(0);
    expect(income.backedSeconds).toBe(0);
  });
});

function sumReserve(
  ledger: ReturnType<typeof emptyEnergyOriginLedger>,
): number {
  const summary = summarizeEnergyOriginEntries(ledger.sun.reserve);
  return summary.freeSeconds + summary.backedSeconds;
}
