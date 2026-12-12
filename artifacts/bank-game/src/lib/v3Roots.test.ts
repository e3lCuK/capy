import { describe, expect, it } from "vitest";
import type { UserState } from "./engine";
import type { EconomyV3RootsState } from "./api";
import {
  applyEconomyV3FromServerGame,
  applyEconomyV3RootsToState,
  clampV3DailyCap,
  clampV3ReserveSeconds,
  clampV3RootSeconds,
  economyV3DebugReadout,
  isV3CapitalBackedExcessReady,
  isV3CareCycleHoldingExcess,
  isV3KindSharedPoolFull,
  isV3SharedPoolEnergyAtMaximum,
  normalizeEconomyV3RootsSnapshot,
  recommendedV3RootToCollect,
  shouldGreyV3ExcessFlask,
  V3_ROOT_COLLECT_PULSE_MIN_SECONDS,
} from "./v3Roots";

function sampleServerV3(overrides: Record<string, unknown> = {}): unknown {
  return {
    enabled: true,
    dailyCapSeconds: 20,
    dayKey: "2026-07-23",
    roots: {
      water: {
        seconds: 7,
        fullSegments: 1,
        partialSegmentSeconds: 2,
        capacitySeconds: 25,
        fillFraction: 0.28,
        playableFromRoot: true,
        transferred: false,
        frozen: false,
      },
      sun: {
        seconds: 3,
        fullSegments: 0,
        partialSegmentSeconds: 3,
        capacitySeconds: 25,
        fillFraction: 0.12,
        playableFromRoot: true,
        transferred: false,
        frozen: false,
      },
      fertilizer: {
        seconds: 0,
        fullSegments: 0,
        partialSegmentSeconds: 0,
        capacitySeconds: 25,
        fillFraction: 0,
        playableFromRoot: false,
        transferred: false,
        frozen: false,
      },
    },
    reserves: {
      water: { seconds: 5, capacitySeconds: 20, playable: true },
      sun: { seconds: 0, capacitySeconds: 20, playable: false },
      fertilizer: { seconds: 12, capacitySeconds: 20, playable: true },
    },
    careAvailability: {
      water: { reserveSeconds: 5, playable: true, maxPresetSeconds: 5 },
      sun: { reserveSeconds: 0, playable: false, maxPresetSeconds: 0 },
      fertilizer: { reserveSeconds: 12, playable: true, maxPresetSeconds: 12 },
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
    careCycle: {
      startedAt: null,
      completedAt: null,
      finishedAt: null,
      status: null,
      allCompleted: false,
      readyToFinish: false,
      totalPresetSeconds: null,
      averageSkill: null,
      activities: {
        water: { completed: true, presetSeconds: 5, skill: 0.5 },
        sun: { completed: false, presetSeconds: null, skill: null },
        fertilizer: { completed: false, presetSeconds: null, skill: null },
      },
      rewardPreview: {
        available: false,
        xp: 0,
        apples: 0,
        treeGrowth: 0,
        income: { base: 0, bonus: 0, total: 0 },
      },
      claim: {
        claimed: false,
        claimedAt: null,
        xp: 0,
        treeGrowth: 0,
        income: { base: 0, bonus: 0, total: 0 },
      },
    },
    generation: {
      anchorAt: "2026-07-23T00:00:00.000Z",
      progress: 0.4,
      frozenAt: null,
      insuranceDeadlineAt: null,
      firstTransferredRoot: null,
      transferredRoots: [],
      secondsUntilNextWholeSecond: 100,
      accumulating: true,
    },
    ...overrides,
  };
}

function snapshotAt(
  revision: number,
  waterSeconds: number,
  anchorAt = "2026-07-23T00:00:02.000Z",
): EconomyV3RootsState {
  const sample = sampleServerV3() as {
    generation: Record<string, unknown>;
    roots: { water: Record<string, unknown> };
  };
  return normalizeEconomyV3RootsSnapshot(
    sampleServerV3({
      stateRevision: revision,
      generation: { ...sample.generation, anchorAt },
      roots: {
        ...(sampleServerV3() as { roots: object }).roots,
        water: {
          ...sample.roots.water,
          seconds: waterSeconds,
          partialSegmentSeconds: waterSeconds,
          playableFromRoot: waterSeconds > 0,
        },
      },
    }),
  ) as EconomyV3RootsState;
}

function baseState(): UserState {
  return {
    balances: {
      balance: 100_000,
      earned: 0,
      totalDaysEarned: 0,
      startDate: 1,
    },
    game: {
      lastSessionTime: null,
      sessionInProgress: false,
      water: false,
      sun: false,
      fertilizer: false,
      streakDays: 0,
      missedSessions: 0,
      pendingBaseReward: 0,
      pendingBonusReward: 0,
      pendingStoredSessions: 1,
      treeGrowthMM: 0,
      treeGrowthRemainder: 0,
      playerXP: 0,
      playerLevel: 1,
      xpHistory: [],
      totalApples: 0,
      purchasedItems: [],
      tutorialDone: true,
      v2EnergySeconds: 10,
      v2Roots: null,
      v2Excess: null,
      v3Roots: null,
    },
    history: [],
  };
}

describe("normalizeEconomyV3RootsSnapshot", () => {
  it("absent / disabled snapshot → null (old UI path)", () => {
    expect(normalizeEconomyV3RootsSnapshot(undefined)).toBeNull();
    expect(normalizeEconomyV3RootsSnapshot(null)).toBeNull();
    expect(normalizeEconomyV3RootsSnapshot({ enabled: false })).toBeNull();
    expect(normalizeEconomyV3RootsSnapshot({})).toBeNull();
  });

  it("normalizes three roots and three reserves separately", () => {
    const snap = normalizeEconomyV3RootsSnapshot(sampleServerV3());
    expect(snap).not.toBeNull();
    if (!snap) return;
    expect(snap.enabled).toBe(true);
    expect(snap.roots.water.seconds).toBe(7);
    expect(snap.roots.sun.seconds).toBe(3);
    expect(snap.roots.fertilizer.seconds).toBe(0);
    expect(snap.reserves.water.seconds).toBe(5);
    expect(snap.reserves.sun.seconds).toBe(0);
    expect(snap.reserves.fertilizer.seconds).toBe(12);
    expect(snap.careCycle.status).toBeNull();
    expect(snap.careCycle.rewardPreview.available).toBe(false);
    expect(snap.careCycle.claim.claimed).toBe(false);
    expect(snap.stateRevision).toBe(0);
  });

  it("clamps invalid root / reserve / dailyCap values", () => {
    expect(clampV3RootSeconds(99)).toBe(25);
    expect(clampV3RootSeconds(99, 25)).toBe(25);
    expect(clampV3RootSeconds(-3)).toBe(0);
    expect(clampV3DailyCap(2)).toBe(5);
    expect(clampV3DailyCap(40)).toBe(25);
    expect(clampV3DailyCap("x")).toBe(20);
    expect(clampV3ReserveSeconds(99, 20)).toBe(20);

    const snap = normalizeEconomyV3RootsSnapshot(
      sampleServerV3({
        dailyCapSeconds: 100,
        roots: {
          water: { seconds: 999, fillFraction: 2 },
          sun: { seconds: -1 },
          fertilizer: {},
        },
        reserves: {
          water: { seconds: 50 },
          sun: { seconds: "nope" },
          fertilizer: { seconds: 3 },
        },
      }),
    );
    expect(snap?.dailyCapSeconds).toBe(25);
    expect(snap?.effectivePresetSeconds).toBe(20);
    // Root without server capacitySeconds falls back to absolute max 25.
    expect(snap?.roots.water.seconds).toBe(25);
    expect(snap?.roots.sun.seconds).toBe(0);
    expect(snap?.reserves.water.seconds).toBe(20);
    expect(snap?.roots.water.fillFraction).toBe(1);
  });

  it("does not invent reward math — keeps server rewardPreview numbers", () => {
    const snap = normalizeEconomyV3RootsSnapshot(
      sampleServerV3({
        careCycle: {
          status: "finished",
          allCompleted: true,
          readyToFinish: false,
          activities: {
            water: { completed: true, presetSeconds: 5, skill: 1 },
            sun: { completed: true, presetSeconds: 5, skill: 1 },
            fertilizer: { completed: true, presetSeconds: 5, skill: 1 },
          },
          rewardPreview: {
            available: true,
            xp: 42,
            apples: 0,
            treeGrowth: 3,
            income: { base: 1.1, bonus: 0.2, total: 1.3 },
          },
          claim: {
            claimed: true,
            claimedAt: "2026-07-23T12:00:00.000Z",
            xp: 42,
            treeGrowth: 3,
            income: { base: 1.1, bonus: 0.2, total: 1.3 },
          },
        },
      }),
    );
    expect(snap?.careCycle.rewardPreview).toEqual({
      available: true,
      xp: 42,
      apples: 0,
      treeGrowth: 3,
      income: { base: 1.1, bonus: 0.2, total: 1.3 },
    });
    expect(snap?.careCycle.claim.claimed).toBe(true);
  });
});

describe("applyEconomyV3* / commitState path", () => {
  it("commit-style apply updates v3 snapshot without touching v2 bank", () => {
    const normalized = normalizeEconomyV3RootsSnapshot(
      sampleServerV3(),
    ) as EconomyV3RootsState;
    const next = applyEconomyV3RootsToState(baseState(), normalized, null);
    expect(next.game.v2EnergySeconds).toBe(10);
    expect(next.game.v3Roots?.roots.water.seconds).toBe(7);
    expect(next.game.v3AutoTransfer).toBeNull();
  });

  it("applyEconomyV3FromServerGame merges getState payload", () => {
    const next = applyEconomyV3FromServerGame(baseState(), {
      v3Roots: sampleServerV3() as EconomyV3RootsState,
      v3AutoTransfer: {
        applied: true,
        at: "2026-07-23T01:00:00.000Z",
        roots: ["water"],
        acceptedByRoot: { water: 5 },
        discardedByRoot: {},
      },
    });
    expect(next.game.v3Roots?.enabled).toBe(true);
    expect(next.game.v3AutoTransfer?.applied).toBe(true);
    expect(next.game.v3AutoTransfer?.roots).toEqual(["water"]);
  });

  it("missing v3Roots leaves previous snapshot when key absent", () => {
    const withV3 = applyEconomyV3RootsToState(
      baseState(),
      normalizeEconomyV3RootsSnapshot(sampleServerV3()),
    );
    const same = applyEconomyV3FromServerGame(withV3, {
      // no v3Roots key — partial update
    } as { v2Excess?: unknown });
    expect(same.game.v3Roots?.roots.water.seconds).toBe(7);
  });

  it("drops two older snapshots after a collect has been accepted", () => {
    const accepted = applyEconomyV3RootsToState(
      baseState(),
      snapshotAt(4, 10),
    );
    const firstStale = applyEconomyV3RootsToState(
      accepted,
      snapshotAt(3, 15),
    );
    const secondStale = applyEconomyV3RootsToState(
      firstStale,
      snapshotAt(3, 15),
    );
    expect(firstStale).toBe(accepted);
    expect(secondStale).toBe(accepted);
    expect(accepted.game.v3Roots?.roots.water.seconds).toBe(10);
  });

  it("keeps the newer lower total when an older reply arrives afterwards", () => {
    const newer = applyEconomyV3RootsToState(baseState(), snapshotAt(5, 5));
    const older = applyEconomyV3RootsToState(newer, snapshotAt(4, 10));
    expect(older).toBe(newer);
    expect(older.game.v3Roots?.roots.water.seconds).toBe(5);
  });

  it("accepts a later snapshot that returns to an earlier total", () => {
    const collected = applyEconomyV3RootsToState(baseState(), snapshotAt(4, 10));
    const refilled = applyEconomyV3RootsToState(collected, snapshotAt(6, 15));
    expect(refilled.game.v3Roots?.roots.water.seconds).toBe(15);
  });

  it("does not replace a snapshot with the same revision, during or after tutorial", () => {
    const sameAnchor = "2026-07-23T00:00:02.000Z";
    for (const tutorialDone of [true, false]) {
      const current = baseState();
      current.game.tutorialDone = tutorialDone;
      const accepted = applyEconomyV3RootsToState(
        current,
        snapshotAt(4, 10, sameAnchor),
      );
      const repeated = applyEconomyV3RootsToState(
        accepted,
        snapshotAt(4, 15, sameAnchor),
      );
      expect(repeated).toBe(accepted);
      expect(repeated.game.v3Roots?.roots.water.seconds).toBe(10);
      expect(repeated.game.v3Roots?.generation.anchorAt).toBe(sameAnchor);
    }
  });

  it("applies a newer revision that keeps the generation anchor", () => {
    const sameAnchor = "2026-07-23T00:00:02.000Z";
    for (const tutorialDone of [true, false]) {
      const current = baseState();
      current.game.tutorialDone = tutorialDone;
      const accepted = applyEconomyV3RootsToState(
        current,
        snapshotAt(4, 10, sameAnchor),
      );
      const poured = applyEconomyV3RootsToState(
        accepted,
        snapshotAt(5, 15, sameAnchor),
      );
      expect(poured.game.v3Roots?.roots.water.seconds).toBe(15);
      expect(poured.game.v3Roots?.generation.anchorAt).toBe(sameAnchor);
      expect(poured.game.v3Roots?.stateRevision).toBe(5);
    }
  });

  it("applies activity finish and «Уход» without changing stored energy", () => {
    const sameAnchor = "2026-07-23T00:00:02.000Z";
    const started = applyEconomyV3RootsToState(
      baseState(),
      snapshotAt(4, 10, sameAnchor),
    );
    const playing = snapshotAt(4, 10, sameAnchor);
    const finished = applyEconomyV3RootsToState(started, {
      ...playing,
      stateRevision: 5,
      careSession: {
        ...playing.careSession,
        active: false,
        activity: "sun",
        status: "completed",
      },
    });
    expect(finished.game.v3Roots?.roots.water.seconds).toBe(10);
    expect(finished.game.v3Roots?.careSession.status).toBe("completed");
    expect(finished.game.v3Roots?.generation.anchorAt).toBe(sameAnchor);
    const left = applyEconomyV3RootsToState(finished, {
      ...playing,
      stateRevision: 6,
      careSession: {
        ...playing.careSession,
        active: false,
        activity: null,
        status: null,
      },
    });
    expect(left.game.v3Roots?.roots.water.seconds).toBe(10);
    expect(left.game.v3Roots?.careSession.status).toBeNull();
    expect(left.game.v3Roots?.generation.anchorAt).toBe(sameAnchor);
    const replay = applyEconomyV3RootsToState(left, snapshotAt(5, 10, sameAnchor));
    expect(replay).toBe(left);
    expect(replay.game.v3Roots?.roots.water.seconds).toBe(10);
  });

  it("does not take auto-transfer from an older snapshot", () => {
    const accepted = applyEconomyV3FromServerGame(baseState(), {
      v3Roots: snapshotAt(4, 10),
    });
    const stale = applyEconomyV3FromServerGame(accepted, {
      v3Roots: snapshotAt(3, 15),
      v3AutoTransfer: {
        applied: true,
        at: "2026-07-23T00:00:01.000Z",
        roots: ["water"],
        acceptedByRoot: { water: 5 },
        discardedByRoot: {},
      },
    });
    expect(stale.game.v3Roots?.roots.water.seconds).toBe(10);
    expect(stale.game.v3AutoTransfer ?? null).toBeNull();
  });

  it("keeps a newer cycle-duration caption when an older snapshot arrives", () => {
    const fresh = applyEconomyV3FromServerGame(baseState(), {
      v3Roots: {
        ...snapshotAt(6, 10),
        cycleDurationDeltas: { tree: -2880, storage: null, juice: 120 },
      },
    });
    expect(fresh.game.v3Roots?.cycleDurationDeltas).toEqual({
      tree: -2880,
      storage: null,
      juice: 120,
    });
    const late = applyEconomyV3FromServerGame(fresh, {
      v3Roots: {
        ...snapshotAt(4, 3),
        cycleDurationDeltas: { tree: 2880, storage: -60, juice: null },
      },
    });
    expect(late.game.v3Roots?.cycleDurationDeltas).toEqual({
      tree: -2880,
      storage: null,
      juice: 120,
    });
    expect(late.game.v3Roots?.stateRevision).toBe(6);
  });
});

describe("recommendedV3RootToCollect — collect pulse L→R", () => {
  it("pulses leftmost root with ≥5s; skips <5s and transferred", () => {
    expect(V3_ROOT_COLLECT_PULSE_MIN_SECONDS).toBe(5);
    const bothReady = normalizeEconomyV3RootsSnapshot(
      sampleServerV3({
        roots: {
          water: {
            seconds: 5,
            capacitySeconds: 25,
            playableFromRoot: true,
            transferred: false,
            frozen: false,
          },
          sun: {
            seconds: 12,
            capacitySeconds: 25,
            playableFromRoot: true,
            transferred: false,
            frozen: false,
          },
          fertilizer: {
            seconds: 8,
            capacitySeconds: 25,
            playableFromRoot: true,
            transferred: false,
            frozen: false,
          },
        },
      }),
    );
    expect(recommendedV3RootToCollect(bothReady)).toBe("water");

    const waterTaken = normalizeEconomyV3RootsSnapshot(
      sampleServerV3({
        roots: {
          water: {
            seconds: 0,
            capacitySeconds: 25,
            playableFromRoot: false,
            transferred: true,
            frozen: false,
          },
          sun: {
            seconds: 12,
            capacitySeconds: 25,
            playableFromRoot: true,
            transferred: false,
            frozen: false,
          },
          fertilizer: {
            seconds: 8,
            capacitySeconds: 25,
            playableFromRoot: true,
            transferred: false,
            frozen: false,
          },
        },
      }),
    );
    expect(recommendedV3RootToCollect(waterTaken)).toBe("sun");

    const onlyUnderMin = normalizeEconomyV3RootsSnapshot(
      sampleServerV3({
        roots: {
          water: {
            seconds: 4,
            capacitySeconds: 25,
            playableFromRoot: true,
            transferred: false,
            frozen: false,
          },
          sun: {
            seconds: 3,
            capacitySeconds: 25,
            playableFromRoot: true,
            transferred: false,
            frozen: false,
          },
          fertilizer: {
            seconds: 0,
            capacitySeconds: 25,
            playableFromRoot: false,
            transferred: false,
            frozen: false,
          },
        },
      }),
    );
    expect(recommendedV3RootToCollect(onlyUnderMin)).toBeNull();
  });
});

describe("economyV3DebugReadout", () => {
  it("null when snapshot absent; populated when enabled", () => {
    expect(economyV3DebugReadout(null)).toBeNull();
    const snap = normalizeEconomyV3RootsSnapshot(sampleServerV3());
    const r = economyV3DebugReadout(snap);
    expect(r).toEqual({
      enabled: true,
      effectivePresetSeconds: 20,
      currentVisitDay: 1,
      activeDailyBonusSeconds: 0,
      basePresetSeconds: 20,
      waterRootSeconds: 7,
      sunRootSeconds: 3,
      fertilizerRootSeconds: 0,
      waterReserveSeconds: 5,
      sunReserveSeconds: 0,
      fertilizerReserveSeconds: 12,
      frozen: false,
      accumulating: true,
      careCycleStatus: null,
      ordinaryFull: false,
      rootsFull: false,
      generatingExcess: false,
      excessAvailable: false,
      metelkaRequired: false,
      metelkaPhase: "roots_accumulating",
      farmK: { water: 0, sun: 0, fertilizer: 0 },
      origins: {
        water: {
          freeSeconds: 7,
          backedSeconds: 0,
          portions: [{ seconds: 7, sourceK: 0 }],
        },
        sun: {
          freeSeconds: 3,
          backedSeconds: 0,
          portions: [{ seconds: 3, sourceK: 0 }],
        },
        fertilizer: { freeSeconds: 0, backedSeconds: 0, portions: [] },
      },
    });
    expect(
      economyV3DebugReadout(snap, { excessAvailable: true })?.excessAvailable,
    ).toBe(true);
  });

  it("preserves mixed origin through F5 normalize", () => {
    const origin = {
      freeSeconds: 1,
      backedSeconds: 2,
      portions: [
        { seconds: 1, sourceK: 0 },
        { seconds: 2, sourceK: 50000 },
      ],
    };
    const snap = normalizeEconomyV3RootsSnapshot(
      sampleServerV3({
        roots: {
          water: { seconds: 3, origin },
          sun: { seconds: 0 },
          fertilizer: { seconds: 0 },
        },
      }),
    );
    expect(snap?.roots.water.origin).toEqual(origin);
    expect(snap?.roots.water.seconds).toBe(3);
  });
});

describe("shared-pool max → grey flask (roots or buttons)", () => {
  it("water on button + sun/fert roots at cap → max; greys without generatingExcess", () => {
    const snap = normalizeEconomyV3RootsSnapshot(
      sampleServerV3({
        effectivePresetSeconds: 21,
        dailyCapSeconds: 20,
        roots: {
          water: {
            seconds: 0,
            capacitySeconds: 21,
            playableFromRoot: false,
            transferred: true,
            frozen: true,
          },
          sun: {
            seconds: 21,
            capacitySeconds: 21,
            playableFromRoot: true,
            transferred: false,
            frozen: true,
          },
          fertilizer: {
            seconds: 21,
            capacitySeconds: 21,
            playableFromRoot: true,
            transferred: false,
            frozen: true,
          },
        },
        reserves: {
          water: { seconds: 21, capacitySeconds: 21, playable: true },
          sun: { seconds: 0, capacitySeconds: 21, playable: false },
          fertilizer: { seconds: 0, capacitySeconds: 21, playable: false },
        },
        excessGate: {
          ordinaryFull: false,
          rootsFull: false,
          reservesFull: { water: true, sun: false, fertilizer: false },
          generatingExcess: false,
        },
      }),
    );
    expect(isV3SharedPoolEnergyAtMaximum(snap)).toBe(true);
    expect(isV3KindSharedPoolFull(snap, "water")).toBe(true);
    expect(
      shouldGreyV3ExcessFlask({
        v3Roots: snap,
        excessCleaning: false,
        excessAvailable: false,
      }),
    ).toBe(true);
  });

  it("fertilizer not at cap → not max; flask stays gold", () => {
    const snap = normalizeEconomyV3RootsSnapshot(
      sampleServerV3({
        effectivePresetSeconds: 21,
        roots: {
          water: {
            seconds: 0,
            capacitySeconds: 21,
            playableFromRoot: false,
            transferred: true,
            frozen: true,
          },
          sun: {
            seconds: 21,
            capacitySeconds: 21,
            playableFromRoot: true,
            transferred: false,
            frozen: true,
          },
          fertilizer: {
            seconds: 0,
            capacitySeconds: 21,
            playableFromRoot: false,
            transferred: false,
            frozen: true,
          },
        },
        reserves: {
          water: { seconds: 21, capacitySeconds: 21, playable: true },
          sun: { seconds: 0, capacitySeconds: 21, playable: false },
          fertilizer: { seconds: 0, capacitySeconds: 21, playable: false },
        },
        excessGate: {
          ordinaryFull: false,
          rootsFull: false,
          reservesFull: { water: true, sun: false, fertilizer: false },
          generatingExcess: false,
        },
      }),
    );
    expect(isV3SharedPoolEnergyAtMaximum(snap)).toBe(false);
    expect(
      shouldGreyV3ExcessFlask({
        v3Roots: snap,
        excessCleaning: false,
        excessAvailable: false,
      }),
    ).toBe(false);
  });

  it("Care in_progress keeps grey flask only when holdExcess latched", () => {
    const snap = normalizeEconomyV3RootsSnapshot(
      sampleServerV3({
        effectivePresetSeconds: 21,
        careCycle: {
          status: "in_progress",
          holdExcess: false,
          activities: {
            water: { completed: true },
            sun: { completed: false },
            fertilizer: { completed: false },
          },
        },
        roots: {
          water: {
            seconds: 0,
            capacitySeconds: 21,
            playableFromRoot: false,
            transferred: true,
            frozen: true,
          },
          sun: {
            seconds: 0,
            capacitySeconds: 21,
            playableFromRoot: false,
            transferred: true,
            frozen: true,
          },
          fertilizer: {
            seconds: 0,
            capacitySeconds: 21,
            playableFromRoot: false,
            transferred: true,
            frozen: true,
          },
        },
        reserves: {
          water: { seconds: 5, capacitySeconds: 21, playable: true },
          sun: { seconds: 5, capacitySeconds: 21, playable: true },
          fertilizer: { seconds: 5, capacitySeconds: 21, playable: true },
        },
        excessGate: {
          ordinaryFull: false,
          rootsFull: false,
          reservesFull: { water: false, sun: false, fertilizer: false },
          generatingExcess: false,
        },
      }),
    );
    expect(isV3SharedPoolEnergyAtMaximum(snap)).toBe(false);
    expect(isV3CareCycleHoldingExcess(snap, true)).toBe(false);
    expect(
      shouldGreyV3ExcessFlask({
        v3Roots: snap,
        excessCleaning: false,
        excessAvailable: false,
        tutorialDone: true,
      }),
    ).toBe(false);

    const held = normalizeEconomyV3RootsSnapshot(
      sampleServerV3({
        effectivePresetSeconds: 21,
        careCycle: {
          status: "in_progress",
          holdExcess: true,
          activities: {
            water: { completed: true },
            sun: { completed: false },
            fertilizer: { completed: false },
          },
        },
        roots: {
          water: {
            seconds: 0,
            capacitySeconds: 21,
            playableFromRoot: false,
            transferred: true,
            frozen: true,
          },
          sun: {
            seconds: 0,
            capacitySeconds: 21,
            playableFromRoot: false,
            transferred: true,
            frozen: true,
          },
          fertilizer: {
            seconds: 0,
            capacitySeconds: 21,
            playableFromRoot: false,
            transferred: true,
            frozen: true,
          },
        },
        reserves: {
          water: { seconds: 5, capacitySeconds: 21, playable: true },
          sun: { seconds: 5, capacitySeconds: 21, playable: true },
          fertilizer: { seconds: 5, capacitySeconds: 21, playable: true },
        },
        excessGate: {
          ordinaryFull: false,
          rootsFull: false,
          reservesFull: { water: false, sun: false, fertilizer: false },
          generatingExcess: false,
        },
      }),
    );
    expect(isV3CareCycleHoldingExcess(held, true)).toBe(true);
    expect(isV3CareCycleHoldingExcess(held, false)).toBe(false);
    expect(
      shouldGreyV3ExcessFlask({
        v3Roots: held,
        excessCleaning: false,
        excessAvailable: false,
        tutorialDone: true,
      }),
    ).toBe(true);
    expect(
      shouldGreyV3ExcessFlask({
        v3Roots: held,
        excessCleaning: false,
        excessAvailable: false,
        tutorialDone: false,
      }),
    ).toBe(false);
  });
});

describe("Kapitsa v0.4 capital-backed Excess UI gate", () => {
  function treeFullSnap(): EconomyV3RootsState {
    return normalizeEconomyV3RootsSnapshot(
      sampleServerV3({
        effectivePresetSeconds: 25,
        dailyCapSeconds: 25,
        roots: {
          water: {
            seconds: 0,
            capacitySeconds: 25,
            playableFromRoot: false,
            transferred: false,
            frozen: false,
          },
          sun: {
            seconds: 25,
            capacitySeconds: 25,
            playableFromRoot: true,
            transferred: false,
            frozen: false,
          },
          fertilizer: {
            seconds: 0,
            capacitySeconds: 25,
            playableFromRoot: false,
            transferred: false,
            frozen: false,
          },
        },
        reserves: {
          water: { seconds: 25, capacitySeconds: 25, playable: true },
          sun: { seconds: 0, capacitySeconds: 25, playable: false },
          fertilizer: { seconds: 25, capacitySeconds: 25, playable: true },
        },
        excessGate: {
          ordinaryFull: false,
          rootsFull: false,
          reservesFull: { water: true, sun: false, fertilizer: false },
          generatingExcess: false,
        },
      }),
    );
  }

  it("tree-only capital + tree full → Excess UI ready (K=0 free energy ignored)", () => {
    const snap = treeFullSnap();
    const farm = {
      safe: 0,
      tree: 100_000,
      storage: 0,
      juice: 0,
      total: 100_000,
    };
    expect(isV3CapitalBackedExcessReady(snap, farm)).toBe(true);
    expect(
      shouldGreyV3ExcessFlask({
        v3Roots: snap,
        excessCleaning: false,
        excessAvailable: false,
        farmCapital: farm,
      }),
    ).toBe(true);
  });

  it("tree-only capital + tree not full → Excess UI not ready", () => {
    const snap = treeFullSnap();
    snap.roots.sun.seconds = 20;
    const farm = {
      tree: 100_000,
      storage: 0,
      juice: 0,
      total: 100_000,
    };
    expect(isV3CapitalBackedExcessReady(snap, farm)).toBe(false);
    expect(
      shouldGreyV3ExcessFlask({
        v3Roots: snap,
        excessCleaning: false,
        excessAvailable: false,
        farmCapital: farm,
      }),
    ).toBe(false);
  });

  it("K_total=0 → Excess UI not ready even when columns are full", () => {
    const snap = treeFullSnap();
    expect(
      isV3CapitalBackedExcessReady(snap, {
        tree: 0,
        storage: 0,
        juice: 0,
        total: 0,
      }),
    ).toBe(false);
  });
});
