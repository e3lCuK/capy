import { describe, expect, it } from "vitest";
import type { EconomyV3RootsState } from "@/lib/api";
import {
  energyOriginTotal,
  formatEnergyOriginLedgerLines,
  restoreEnergyOriginAfterReload,
} from "@/lib/energyOrigin";
import { normalizeEconomyV3RootsSnapshot } from "@/lib/v3Roots";

function emptyKind() {
  return {
    seconds: 0,
    fullSegments: 0,
    partialSegmentSeconds: 0,
    capacitySeconds: 20,
    fillFraction: 0,
    playableFromRoot: false,
    transferred: false,
    frozen: false,
  };
}

describe("energy origin client snapshot (F5)", () => {
  it("restores mixed origin from GET /game/state payload", () => {
    const v3Roots = {
      enabled: true as const,
      dailyCapSeconds: 20,
      dayKey: "2026-09-02",
      roots: {
        water: emptyKind(),
        sun: {
          ...emptyKind(),
          seconds: 20,
          origin: {
            freeSeconds: 19,
            backedSeconds: 1,
            portions: [
              { seconds: 19, sourceK: 0 },
              { seconds: 1, sourceK: 100000 },
            ],
          },
        },
        fertilizer: emptyKind(),
      },
      reserves: {
        water: { seconds: 0, capacitySeconds: 20, playable: false },
        sun: {
          seconds: 20,
          capacitySeconds: 20,
          playable: true,
          origin: {
            freeSeconds: 19,
            backedSeconds: 1,
            portions: [
              { seconds: 19, sourceK: 0 },
              { seconds: 1, sourceK: 100000 },
            ],
          },
        },
        fertilizer: { seconds: 0, capacitySeconds: 20, playable: false },
      },
      careAvailability: {
        water: { reserveSeconds: 0, playable: false, maxPresetSeconds: 0 },
        sun: { reserveSeconds: 20, playable: true, maxPresetSeconds: 20 },
        fertilizer: { reserveSeconds: 0, playable: false, maxPresetSeconds: 0 },
      },
      careSession: {
        active: false,
        activity: null,
        presetSeconds: null,
        startedAt: null,
        finishedAt: null,
        status: null,
        skill: null,
      },
      careCycle: {} as EconomyV3RootsState["careCycle"],
      generation: {} as EconomyV3RootsState["generation"],
      excessGate: {} as EconomyV3RootsState["excessGate"],
      metelkaCycle: {} as EconomyV3RootsState["metelkaCycle"],
    } as EconomyV3RootsState;

    const restored = restoreEnergyOriginAfterReload(v3Roots, "sun");
    expect(energyOriginTotal(restored.reserve)).toBe(20);
    expect(restored.reserve).toEqual({
      freeSeconds: 19,
      backedSeconds: 1,
      portions: [
        { seconds: 19, sourceK: 0 },
        { seconds: 1, sourceK: 100000 },
      ],
    });
    expect(v3Roots.careAvailability.sun.playable).toBe(true);
  });

  it("F5 normalize keeps mixed origin on GET /game/state payload", () => {
    const origin = {
      freeSeconds: 19,
      backedSeconds: 1,
      portions: [
        { seconds: 19, sourceK: 0 },
        { seconds: 1, sourceK: 100000 },
      ],
    };
    const v3Roots = {
      enabled: true as const,
      dailyCapSeconds: 20,
      dayKey: "2026-09-02",
      roots: {
        water: emptyKind(),
        sun: { ...emptyKind(), seconds: 20, origin },
        fertilizer: emptyKind(),
      },
      reserves: {
        water: { seconds: 0, capacitySeconds: 20, playable: false },
        sun: { seconds: 20, capacitySeconds: 20, playable: true, origin },
        fertilizer: { seconds: 0, capacitySeconds: 20, playable: false },
      },
      careAvailability: {
        water: { reserveSeconds: 0, playable: false, maxPresetSeconds: 0 },
        sun: { reserveSeconds: 20, playable: true, maxPresetSeconds: 20 },
        fertilizer: { reserveSeconds: 0, playable: false, maxPresetSeconds: 0 },
      },
      careSession: {
        active: false,
        activity: null,
        presetSeconds: null,
        startedAt: null,
        finishedAt: null,
        status: null,
        skill: null,
      },
      careCycle: {} as EconomyV3RootsState["careCycle"],
      generation: {} as EconomyV3RootsState["generation"],
      excessGate: {} as EconomyV3RootsState["excessGate"],
      metelkaCycle: {} as EconomyV3RootsState["metelkaCycle"],
    };
    const snap = normalizeEconomyV3RootsSnapshot(v3Roots);
    expect(snap).not.toBeNull();
    const restored = restoreEnergyOriginAfterReload(snap!, "sun");
    expect(energyOriginTotal(restored.root)).toBe(20);
    expect(restored.root).toEqual(origin);
    expect(restored.reserve).toEqual(origin);
    expect(formatEnergyOriginLedgerLines(restored.root)).toEqual([
      "19 сек @ sourceK=0",
      "1 сек @ sourceK=100000",
    ]);
  });
});
