/**
 * Economy v3 full-cycle wait timer — ~12:00 energy-unit countdown (v2 parity).
 * Must not use the 60s transfer insurance window as the main capsule.
 */

import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it } from "vitest";
import type { EconomyV3RootsState } from "./api";
import { secondsPerGameSecondForCapital } from "./metelkaDebugRewardPreview";
import { formatRootTimer } from "./v2Roots";
import { normalizeEconomyV3RootsSnapshot } from "./v3Roots";
import {
  captureV3RootWaitTimer,
  mergeV3RootWaitTimerSnapshot,
  projectV3CycleProgress,
  remainingV3InsuranceSeconds,
  remainingV3RootWaitSeconds,
  resolveGoldFlaskExcessFreeze,
  resolveV3RootWaitTimerDisplay,
  shouldFreezeV3FlaskClock,
  shouldPinCapacityFullFlaskDisplay,
  shouldPinGoldFlaskExcessFreeze,
  shouldShowV3RootWaitTimer,
  V3_ROOT_WAIT_HANDOFF_PROTECT_MS,
  v3RootWaitTimerClockKey,
} from "./v3RootWaitTimer";
import {
  clearV3RootWaitClocks,
  loadV3RootWaitClocks,
  persistV3RootWaitClocks,
} from "./v3RootWaitTimerClockStorage";

const here = dirname(fileURLToPath(import.meta.url));
const pageSrc = readFileSync(join(here, "../pages/GamePage.tsx"), "utf8");
const cssSrc = readFileSync(join(here, "../bank.css"), "utf8");
const compSrc = readFileSync(
  join(here, "../components/v2/V3RootWaitTimer.tsx"),
  "utf8",
);
const libSrc = readFileSync(join(here, "v3RootWaitTimer.ts"), "utf8");
const apiRootsSrc = readFileSync(
  join(here, "../../../api-server/src/services/economy-v3-roots.ts"),
  "utf8",
);

function sampleV3(
  gen: Partial<EconomyV3RootsState["generation"]> = {},
  stateRevision?: number,
): EconomyV3RootsState {
  const now = Date.parse("2026-07-25T10:00:00.000Z");
  const until =
    gen.secondsUntilNextWholeSecond !== undefined
      ? gen.secondsUntilNextWholeSecond
      : 720;
  const snap = normalizeEconomyV3RootsSnapshot({
    enabled: true,
    dailyCapSeconds: 20,
    dayKey: "2026-07-25",
    roots: {
      water: {
        seconds: 0,
        fullSegments: 0,
        partialSegmentSeconds: 0,
        capacitySeconds: 25,
        fillFraction: 0,
        playableFromRoot: false,
        transferred: false,
        frozen: false,
      },
      sun: {
        seconds: 0,
        fullSegments: 0,
        partialSegmentSeconds: 0,
        capacitySeconds: 25,
        fillFraction: 0,
        playableFromRoot: false,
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
      water: { seconds: 0, capacitySeconds: 20, playable: false },
      sun: { seconds: 0, capacitySeconds: 20, playable: false },
      fertilizer: { seconds: 0, capacitySeconds: 20, playable: false },
    },
    careAvailability: {
      water: { reserveSeconds: 0, playable: false, maxPresetSeconds: 0 },
      sun: { reserveSeconds: 0, playable: false, maxPresetSeconds: 0 },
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
        water: { completed: false, presetSeconds: null, skill: null },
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
      anchorAt: "2026-07-25T10:00:00.000Z",
      progress: 0,
      frozenAt: null,
      insuranceDeadlineAt: null,
      firstTransferredRoot: null,
      transferredRoots: [],
      secondsUntilNextWholeSecond: until,
      nextWholeSecondAt:
        until != null
          ? new Date(now + Number(until) * 1000).toISOString()
          : null,
      cycleDurationSeconds: until != null ? 720 : null,
      accumulating: true,
      ...gen,
    },
    excessGate: {
      ordinaryFull: false,
      rootsFull: false,
      reservesFull: { water: false, sun: false, fertilizer: false },
      generatingExcess: false,
    },
  });
  if (!snap) throw new Error("snap");
  if (stateRevision != null) snap.stateRevision = stateRevision;
  return snap;
}

describe("v3 root wait timer — full cycle semantics", () => {
  afterEach(() => {
    clearV3RootWaitClocks();
  });
  it("1. new cycle starts near 720s / 12:00", () => {
    const now = Date.parse("2026-07-25T10:00:00.000Z");
    const snap = captureV3RootWaitTimer({
      v3Roots: sampleV3({
        accumulating: true,
        progress: 0,
        secondsUntilNextWholeSecond: 720,
        nextWholeSecondAt: new Date(now + 720_000).toISOString(),
        cycleDurationSeconds: 720,
      }),
      capital: 10_000,
      nowMs: now,
      tutorialDone: true,
    });
    expect(snap?.source).toBe("cycle");
    expect(remainingV3RootWaitSeconds(snap, now)).toBeCloseTo(720, 5);
    expect(
      resolveV3RootWaitTimerDisplay({ snapshot: snap, nowMs: now }),
    ).toMatchObject({ kind: "countdown", timeLabel: "12:00" });
  });

  it("fresh cycle with float remaining > 720 still labels 12:00 (not 12:01)", () => {
    const now = Date.parse("2026-07-25T10:00:00.000Z");
    const display = resolveV3RootWaitTimerDisplay({
      snapshot: {
        source: "cycle",
        deadlineAtMs: now + 720_500,
        totalSeconds: 720,
        capturedAtMs: now,
      },
      nowMs: now,
    });
    expect(display).toMatchObject({
      kind: "countdown",
      timeLabel: "12:00",
      seconds: 720,
    });
  });

  it("2–4. after 60s / 70s still visible near 660 / 650 — does not hide", () => {
    const t0 = Date.parse("2026-07-25T10:00:00.000Z");
    const snap = captureV3RootWaitTimer({
      v3Roots: sampleV3({
        accumulating: true,
        progress: 0,
        secondsUntilNextWholeSecond: 720,
        nextWholeSecondAt: new Date(t0 + 720_000).toISOString(),
        cycleDurationSeconds: 720,
      }),
      capital: 10_000,
      nowMs: t0,
      tutorialDone: true,
    });
    expect(remainingV3RootWaitSeconds(snap, t0 + 60_000)).toBeCloseTo(660, 5);
    expect(remainingV3RootWaitSeconds(snap, t0 + 70_000)).toBeCloseTo(650, 5);
    expect(
      resolveV3RootWaitTimerDisplay({ snapshot: snap, nowMs: t0 + 70_000 }),
    ).toMatchObject({ kind: "countdown", timeLabel: "10:50" });
    expect(
      shouldShowV3RootWaitTimer({
        v3Roots: sampleV3({
          accumulating: true,
          secondsUntilNextWholeSecond: 650,
          nextWholeSecondAt: new Date(t0 + 720_000).toISOString(),
          cycleDurationSeconds: 720,
        }),
        capital: 10_000,
        tutorialDone: true,
        nowMs: t0 + 70_000,
      }),
    ).toBe(true);
  });

  it("5. merge does not restart on small whole-second progress sync", () => {
    const t0 = 1_000_000;
    const prev = captureV3RootWaitTimer({
      v3Roots: sampleV3({
        secondsUntilNextWholeSecond: 700,
        nextWholeSecondAt: new Date(t0 + 700_000).toISOString(),
        cycleDurationSeconds: 720,
        progress: 20 / 720,
      }),
      capital: 10_000,
      nowMs: t0,
      tutorialDone: true,
    });
    const next = captureV3RootWaitTimer({
      v3Roots: sampleV3({
        secondsUntilNextWholeSecond: 698,
        nextWholeSecondAt: new Date(t0 + 1000 + 698_000).toISOString(),
        cycleDurationSeconds: 720,
        progress: 22 / 720,
      }),
      capital: 10_000,
      nowMs: t0 + 1000,
      tutorialDone: true,
    });
    const merged = mergeV3RootWaitTimerSnapshot({
      prev,
      next,
      nowMs: t0 + 1000,
    });
    expect(merged?.deadlineAtMs).toBe(prev?.deadlineAtMs);
  });

  it("5a2. merge keeps handoff prev when next capture is null (no idle flash)", () => {
    const t0 = 2_500_000;
    const prev = {
      source: "cycle" as const,
      deadlineAtMs: t0 + 400_000,
      totalSeconds: 720,
      capturedAtMs: t0,
    };
    const merged = mergeV3RootWaitTimerSnapshot({
      prev,
      next: null,
      nowMs: t0 + 1000,
      protectTutorialHandoff: true,
    });
    expect(merged).toEqual(prev);
    expect(
      resolveV3RootWaitTimerDisplay({ snapshot: merged, nowMs: t0 + 1000 })
        .kind,
    ).toBe("countdown");
  });

  it("5b. merge rejects poll that slides deadline later (~5s reset)", () => {
    const t0 = 2_000_000;
    const prev = captureV3RootWaitTimer({
      v3Roots: sampleV3({
        secondsUntilNextWholeSecond: 717,
        nextWholeSecondAt: new Date(t0 + 717_000).toISOString(),
        cycleDurationSeconds: 720,
      }),
      capital: 10_000,
      nowMs: t0,
      tutorialDone: true,
    });
    // Classic bug: frozen progress republishes remaining≈720 at now+5s.
    const slid = captureV3RootWaitTimer({
      v3Roots: sampleV3({
        secondsUntilNextWholeSecond: 720,
        nextWholeSecondAt: new Date(t0 + 5000 + 720_000).toISOString(),
        cycleDurationSeconds: 720,
      }),
      capital: 10_000,
      nowMs: t0 + 5000,
      tutorialDone: true,
    });
    const merged = mergeV3RootWaitTimerSnapshot({
      prev,
      next: slid,
      nowMs: t0 + 5000,
    });
    expect(merged?.deadlineAtMs).toBe(prev?.deadlineAtMs);
    const rem = remainingV3RootWaitSeconds(merged, t0 + 5000);
    expect(rem).toBeCloseTo(715, 5);
    expect(rem).toBeLessThan(720);
  });

  it("adopts a longer remainder when a newer stateRevision commits it", () => {
    const t0 = 2_100_000;
    const prev = captureV3RootWaitTimer({
      v3Roots: sampleV3(
        {
          secondsUntilNextWholeSecond: 27 * 60,
          nextWholeSecondAt: new Date(t0 + 27 * 60_000).toISOString(),
          cycleDurationSeconds: 3600,
          progress: 1 - (27 * 60) / 3600,
        },
        4,
      ),
      capital: 0,
      nowMs: t0,
      tutorialDone: true,
      objectKind: "water",
    });
    const committed = captureV3RootWaitTimer({
      v3Roots: sampleV3(
        {
          secondsUntilNextWholeSecond: 45 * 60,
          nextWholeSecondAt: new Date(t0 + 45 * 60_000).toISOString(),
          cycleDurationSeconds: 3600,
          progress: 1 - (45 * 60) / 3600,
        },
        5,
      ),
      capital: 0,
      nowMs: t0,
      tutorialDone: true,
      objectKind: "water",
    });
    const merged = mergeV3RootWaitTimerSnapshot({
      prev,
      next: committed,
      nowMs: t0,
    });
    expect(merged?.deadlineAtMs).toBe(committed?.deadlineAtMs);
    expect(merged?.stateRevision).toBe(5);
  });

  it("keeps the ticking deadline when a newer revision only drifts by lag", () => {
    const t0 = 2_200_000;
    const prev = captureV3RootWaitTimer({
      v3Roots: sampleV3(
        {
          secondsUntilNextWholeSecond: 700,
          nextWholeSecondAt: new Date(t0 + 700_000).toISOString(),
          cycleDurationSeconds: 720,
        },
        8,
      ),
      capital: 10_000,
      nowMs: t0,
      tutorialDone: true,
    });
    const lagged = captureV3RootWaitTimer({
      v3Roots: sampleV3(
        {
          secondsUntilNextWholeSecond: 706,
          nextWholeSecondAt: new Date(t0 + 4000 + 706_000).toISOString(),
          cycleDurationSeconds: 720,
        },
        9,
      ),
      capital: 10_000,
      nowMs: t0 + 4000,
      tutorialDone: true,
    });
    const merged = mergeV3RootWaitTimerSnapshot({
      prev,
      next: lagged,
      nowMs: t0 + 4000,
    });
    expect(merged?.deadlineAtMs).toBe(prev?.deadlineAtMs);
    expect(merged?.stateRevision).toBe(9);
  });

  it("ignores a delayed snapshot with an older stateRevision", () => {
    const t0 = 2_300_000;
    const prev = captureV3RootWaitTimer({
      v3Roots: sampleV3(
        {
          secondsUntilNextWholeSecond: 400,
          nextWholeSecondAt: new Date(t0 + 400_000).toISOString(),
          cycleDurationSeconds: 720,
        },
        12,
      ),
      capital: 10_000,
      nowMs: t0,
      tutorialDone: true,
    });
    const stale = captureV3RootWaitTimer({
      v3Roots: sampleV3(
        {
          secondsUntilNextWholeSecond: 700,
          nextWholeSecondAt: new Date(t0 + 700_000).toISOString(),
          cycleDurationSeconds: 3600,
        },
        11,
      ),
      capital: 0,
      nowMs: t0,
      tutorialDone: true,
    });
    const merged = mergeV3RootWaitTimerSnapshot({
      prev,
      next: stale,
      nowMs: t0,
    });
    expect(merged?.deadlineAtMs).toBe(prev?.deadlineAtMs);
    expect(merged?.stateRevision).toBe(12);
  });

  it("5c-handoff. merge keeps tutorial remaining when server resets to ~12:00", () => {
    const t0 = 3_500_000;
    const prev = captureV3RootWaitTimer({
      v3Roots: sampleV3({
        secondsUntilNextWholeSecond: 594,
        nextWholeSecondAt: new Date(t0 + 594_000).toISOString(),
        cycleDurationSeconds: 720,
      }),
      capital: 10_000,
      nowMs: t0,
      tutorialDone: true,
    });
    const reset = captureV3RootWaitTimer({
      v3Roots: sampleV3({
        secondsUntilNextWholeSecond: 720,
        nextWholeSecondAt: new Date(t0 + 720_000).toISOString(),
        cycleDurationSeconds: 720,
      }),
      capital: 10_000,
      nowMs: t0,
      tutorialDone: true,
    });
    const merged = mergeV3RootWaitTimerSnapshot({
      prev,
      next: reset,
      nowMs: t0,
      protectTutorialHandoff: true,
    });
    expect(merged?.deadlineAtMs).toBe(prev?.deadlineAtMs);
  });

  it("5c-handoff. leftover vs full recapture keeps the ticking deadline (F5 / poll)", () => {
    expect(V3_ROOT_WAIT_HANDOFF_PROTECT_MS).toBe(5_000);
    expect(compSrc).toContain("V3_ROOT_WAIT_HANDOFF_PROTECT_MS");
    expect(compSrc).toContain("handoffProtectUntilMsRef");
    expect(pageSrc).toContain("V3_ROOT_WAIT_HANDOFF_PROTECT_MS");
    const t0 = 3_600_000;
    const leftover = captureV3RootWaitTimer({
      v3Roots: sampleV3({
        progress: 1 - 600 / 720,
        secondsUntilNextWholeSecond: 600,
        nextWholeSecondAt: new Date(t0 + 600_000).toISOString(),
        cycleDurationSeconds: 720,
      }),
      capital: 10_000,
      nowMs: t0,
      tutorialDone: true,
    });
    const fresh = captureV3RootWaitTimer({
      v3Roots: sampleV3({
        progress: 0,
        secondsUntilNextWholeSecond: 720,
        nextWholeSecondAt: new Date(t0 + 720_000).toISOString(),
        cycleDurationSeconds: 720,
      }),
      capital: 10_000,
      nowMs: t0,
      tutorialDone: true,
    });
    const afterProtect = mergeV3RootWaitTimerSnapshot({
      prev: leftover,
      next: fresh,
      nowMs: t0,
      protectTutorialHandoff: false,
    });
    expect(afterProtect?.deadlineAtMs).toBe(leftover?.deadlineAtMs);
    expect(remainingV3RootWaitSeconds(afterProtect, t0)).toBeCloseTo(600, 5);
  });

  it("field switch keeps each object's clock; GamePage does not remount the flask", () => {
    expect(
      v3RootWaitTimerClockKey({ capital: 10_000, objectKind: "sun" }),
    ).toBe("object:sun");
    expect(
      v3RootWaitTimerClockKey({ capital: 10_000, objectKind: "fertilizer" }),
    ).toBe("object:fertilizer");
    expect(
      v3RootWaitTimerClockKey({ capital: 0, objectKind: "water" }),
    ).toBe("object:water");
    expect(v3RootWaitTimerClockKey({ capital: 0 })).toBe("object:unknown");
    expect(
      v3RootWaitTimerClockKey({ financialMode: true, capital: 100_000 }),
    ).toBe("financial");
    expect(compSrc).toContain("clocksByKeyRef");
    expect(compSrc).toContain("v3RootWaitTimerClockKey");
    expect(compSrc).toContain("protectClockRestore");
    expect(compSrc).toContain("loadV3RootWaitClocks");
    expect(compSrc).toContain("persistV3RootWaitClocks");
    expect(compSrc).toContain("pinCapacityLabel");
    expect(pageSrc).not.toMatch(/<V3RootWaitTimer[\s\S]*?key=\{viewMode\}/);
    expect(pageSrc).toContain("objectKind={viewActivityKind");
    const t0 = 4_000_000;
    const leftover = captureV3RootWaitTimer({
      v3Roots: sampleV3({
        progress: 1 - 480 / 720,
        secondsUntilNextWholeSecond: 480,
        nextWholeSecondAt: new Date(t0 + 480_000).toISOString(),
        cycleDurationSeconds: 720,
      }),
      capital: 10_000,
      nowMs: t0,
      tutorialDone: true,
    });
    const recaptureFull = captureV3RootWaitTimer({
      v3Roots: sampleV3({
        progress: 0,
        secondsUntilNextWholeSecond: 720,
        nextWholeSecondAt: new Date(t0 + 5000 + 720_000).toISOString(),
        cycleDurationSeconds: 720,
      }),
      capital: 10_000,
      nowMs: t0 + 5000,
      tutorialDone: true,
    });
    const restored = mergeV3RootWaitTimerSnapshot({
      prev: leftover,
      next: recaptureFull,
      nowMs: t0 + 5000,
      protectTutorialHandoff: true,
    });
    expect(restored?.deadlineAtMs).toBe(leftover?.deadlineAtMs);
    expect(remainingV3RootWaitSeconds(restored, t0 + 5000)).toBeCloseTo(475, 0);
  });

  it("5c. merge accepts new cycle when remaining jumps up", () => {
    const t0 = 3_000_000;
    const prev = captureV3RootWaitTimer({
      v3Roots: sampleV3({
        progress: 1 - 2 / 720,
        secondsUntilNextWholeSecond: 2,
        nextWholeSecondAt: new Date(t0 + 2000).toISOString(),
        cycleDurationSeconds: 720,
      }),
      capital: 10_000,
      nowMs: t0,
      tutorialDone: true,
    });
    const fresh = captureV3RootWaitTimer({
      v3Roots: sampleV3({
        progress: 0,
        secondsUntilNextWholeSecond: 720,
        nextWholeSecondAt: new Date(t0 + 3000 + 720_000).toISOString(),
        cycleDurationSeconds: 720,
      }),
      capital: 10_000,
      nowMs: t0 + 3000,
      tutorialDone: true,
    });
    const merged = mergeV3RootWaitTimerSnapshot({
      prev,
      next: fresh,
      nowMs: t0 + 3000,
    });
    expect(merged?.deadlineAtMs).toBe(fresh?.deadlineAtMs);
  });

  it("remaps the gold cycle to the open object's T(K)", () => {
    const now = Date.parse("2026-07-25T10:00:00.000Z");
    const snap = captureV3RootWaitTimer({
      v3Roots: sampleV3({
        accumulating: true,
        progress: 0,
        secondsUntilNextWholeSecond: 3600,
        nextWholeSecondAt: new Date(now + 3_600_000).toISOString(),
        cycleDurationSeconds: 3600,
      }),
      capital: 10_000,
      nowMs: now,
      tutorialDone: true,
    });
    expect(snap?.totalSeconds).toBe(720);
    expect(remainingV3RootWaitSeconds(snap, now)).toBeCloseTo(720, 5);
    expect(
      resolveV3RootWaitTimerDisplay({ snapshot: snap, nowMs: now }),
    ).toMatchObject({ kind: "countdown", timeLabel: "12:00" });
  });

  it("object capital uses T(K), not the server tree cycle", () => {
    const now = Date.parse("2026-07-25T10:00:00.000Z");
    const objectT = 3600 / (1 + 4 * (25_000 / 10_000) ** 0.15);
    const snap = captureV3RootWaitTimer({
      v3Roots: sampleV3({
        accumulating: true,
        progress: 0,
        secondsUntilNextWholeSecond: 720,
        nextWholeSecondAt: new Date(now + 720_000).toISOString(),
        cycleDurationSeconds: 720,
      }),
      capital: 25_000,
      nowMs: now,
      tutorialDone: true,
    });
    expect(snap?.totalSeconds).toBeCloseTo(objectT, 5);
    expect(remainingV3RootWaitSeconds(snap, now)).toBeCloseTo(objectT, 5);
  });

  it("K=0 merge keeps leftover when a projected recapture is almost 60:00", () => {
    const t0 = Date.parse("2026-07-25T10:00:00.000Z");
    const leftover = captureV3RootWaitTimer({
      v3Roots: sampleV3({
        accumulating: true,
        progress: 0,
        freeProgress: 1 - 2400 / 3600,
        anchorAt: new Date(t0).toISOString(),
      }),
      capital: 0,
      nowMs: t0,
      tutorialDone: true,
    });
    expect(remainingV3RootWaitSeconds(leftover, t0)).toBeCloseTo(2400, 5);
    const later = t0 + 10_000;
    const recapture = captureV3RootWaitTimer({
      v3Roots: sampleV3({
        accumulating: true,
        progress: 0,
        freeProgress: 0,
        anchorAt: new Date(t0).toISOString(),
      }),
      capital: 0,
      nowMs: later,
      tutorialDone: true,
    });
    expect(remainingV3RootWaitSeconds(recapture, later)).toBeCloseTo(3590, 5);
    const merged = mergeV3RootWaitTimerSnapshot({
      prev: leftover,
      next: recapture,
      nowMs: later,
    });
    expect(merged?.deadlineAtMs).toBe(leftover?.deadlineAtMs);
    expect(remainingV3RootWaitSeconds(merged, later)).toBeCloseTo(2390, 5);
  });

  it("K=0 projects leftover from a stale anchor after the server was off", () => {
    const t0 = Date.parse("2026-07-25T10:00:00.000Z");
    expect(
      projectV3CycleProgress({
        progress: 0.25,
        anchorAt: new Date(t0).toISOString(),
        nowMs: t0 + 30 * 60 * 1000,
        cycleSeconds: 3600,
      }),
    ).toBeCloseTo(0.75, 8);
    const snap = captureV3RootWaitTimer({
      v3Roots: sampleV3({
        accumulating: true,
        progress: 0,
        freeProgress: 0.25,
        anchorAt: new Date(t0).toISOString(),
      }),
      capital: 0,
      nowMs: t0 + 30 * 60 * 1000,
      tutorialDone: true,
    });
    expect(remainingV3RootWaitSeconds(snap, t0 + 30 * 60 * 1000)).toBeCloseTo(
      900,
      5,
    );
    expect(
      resolveV3RootWaitTimerDisplay({
        snapshot: snap,
        nowMs: t0 + 30 * 60 * 1000,
      }),
    ).toMatchObject({ kind: "countdown", timeLabel: "15:00" });
  });

  it("K=0 keeps ticking while gold accumulating is paused", () => {
    const now = Date.parse("2026-07-25T10:00:00.000Z");
    const snap = captureV3RootWaitTimer({
      v3Roots: sampleV3({
        accumulating: false,
        progress: 0,
        freeProgress: 0.5,
        transferredRoots: ["water", "sun", "fertilizer"],
      }),
      capital: 0,
      nowMs: now,
      tutorialDone: true,
    });
    expect(snap?.totalSeconds).toBe(3600);
    expect(remainingV3RootWaitSeconds(snap, now)).toBeCloseTo(1800, 5);
  });

  it("K=0 still shows the base 60:00 cycle", () => {
    const now = Date.parse("2026-07-25T10:00:00.000Z");
    const snap = captureV3RootWaitTimer({
      v3Roots: sampleV3({
        accumulating: true,
        progress: 0,
        secondsUntilNextWholeSecond: 720,
        nextWholeSecondAt: new Date(now + 720_000).toISOString(),
        cycleDurationSeconds: 720,
      }),
      capital: 0,
      nowMs: now,
      tutorialDone: true,
    });
    expect(snap?.totalSeconds).toBe(3600);
    expect(remainingV3RootWaitSeconds(snap, now)).toBeCloseTo(3600, 5);
    expect(
      resolveV3RootWaitTimerDisplay({ snapshot: snap, nowMs: now }),
    ).toMatchObject({ kind: "countdown", timeLabel: "60:00" });
    expect(
      shouldShowV3RootWaitTimer({
        v3Roots: sampleV3({ accumulating: true }),
        capital: 0,
        tutorialDone: true,
        nowMs: now,
      }),
    ).toBe(true);
  });

  it("merge adopts a new cycle when object T(K) changes", () => {
    const t0 = Date.parse("2026-07-25T10:00:00.000Z");
    const prev = captureV3RootWaitTimer({
      v3Roots: sampleV3({
        accumulating: true,
        progress: 0,
        secondsUntilNextWholeSecond: 3600,
        nextWholeSecondAt: new Date(t0 + 3_600_000).toISOString(),
        cycleDurationSeconds: 3600,
      }),
      capital: 0,
      nowMs: t0,
      tutorialDone: true,
    });
    expect(prev?.totalSeconds).toBe(3600);
    const next = captureV3RootWaitTimer({
      v3Roots: sampleV3({
        accumulating: true,
        progress: 0,
        secondsUntilNextWholeSecond: 3600,
        nextWholeSecondAt: new Date(t0 + 3_600_000).toISOString(),
        cycleDurationSeconds: 3600,
      }),
      capital: 10_000,
      nowMs: t0,
      tutorialDone: true,
    });
    const treePrev = {
      source: "cycle" as const,
      deadlineAtMs: t0 + 3_600_000,
      totalSeconds: 3600,
      capturedAtMs: t0,
    };
    const merged = mergeV3RootWaitTimerSnapshot({
      prev: treePrev,
      next,
      nowMs: t0,
    });
    expect(merged?.totalSeconds).toBe(720);
    expect(merged?.deadlineAtMs).toBe(next?.deadlineAtMs);
  });

  it("6. F5 / remount keeps remaining via absolute deadline", () => {
    const t0 = Date.parse("2026-07-25T10:00:00.000Z");
    const deadline = t0 + 720_000;
    const afterF5 = captureV3RootWaitTimer({
      v3Roots: sampleV3({
        secondsUntilNextWholeSecond: 660,
        nextWholeSecondAt: new Date(deadline).toISOString(),
        cycleDurationSeconds: 720,
        progress: 60 / 720,
      }),
      capital: 10_000,
      nowMs: t0 + 60_000,
      tutorialDone: true,
    });
    expect(remainingV3RootWaitSeconds(afterF5, t0 + 60_000)).toBeCloseTo(
      660,
      5,
    );
    expect(afterF5?.deadlineAtMs).toBe(deadline);
  });

  it("6b. F5 with progress 0 restores leftover clocks instead of a fresh cycle", () => {
    const t0 = Date.parse("2026-07-25T10:00:00.000Z");
    const leftover = {
      source: "cycle" as const,
      deadlineAtMs: t0 + 480_000,
      totalSeconds: 720,
      capturedAtMs: t0,
    };
    persistV3RootWaitClocks(
      new Map([
        ["object:sun", leftover],
        [
          "object:water",
          {
            source: "cycle" as const,
            deadlineAtMs: t0 + 2_400_000,
            totalSeconds: 3600,
            capturedAtMs: t0,
          },
        ],
      ]),
    );
    const loaded = loadV3RootWaitClocks(t0 + 60_000);
    expect(loaded.get("object:sun")?.deadlineAtMs).toBe(leftover.deadlineAtMs);
    expect(remainingV3RootWaitSeconds(loaded.get("object:water") ?? null, t0 + 60_000)).toBeCloseTo(
      2340,
      5,
    );
    const recapture = captureV3RootWaitTimer({
      v3Roots: sampleV3({
        progress: 0,
        secondsUntilNextWholeSecond: 720,
        nextWholeSecondAt: new Date(t0 + 60_000 + 720_000).toISOString(),
        cycleDurationSeconds: 720,
      }),
      capital: 10_000,
      nowMs: t0 + 60_000,
      tutorialDone: true,
    });
    const merged = mergeV3RootWaitTimerSnapshot({
      prev: loaded.get("object:sun") ?? null,
      next: recapture,
      nowMs: t0 + 60_000,
    });
    expect(merged?.deadlineAtMs).toBe(leftover.deadlineAtMs);
    expect(remainingV3RootWaitSeconds(merged, t0 + 60_000)).toBeCloseTo(420, 5);
  });

  it("7. background/resume recomputes from deadline (not React interval)", () => {
    const t0 = 5_000_000;
    const snap = captureV3RootWaitTimer({
      v3Roots: sampleV3({
        secondsUntilNextWholeSecond: 720,
        nextWholeSecondAt: new Date(t0 + 720_000).toISOString(),
        cycleDurationSeconds: 720,
      }),
      capital: 10_000,
      nowMs: t0,
      tutorialDone: true,
    });
    // Tab hidden 120s — wall clock only
    expect(remainingV3RootWaitSeconds(snap, t0 + 120_000)).toBeCloseTo(600, 5);
    expect(libSrc).toContain("deadlineAtMs");
    expect(compSrc).toContain("nowMs");
    expect(compSrc).toContain("useMemo");
    expect(compSrc).toContain("mergeV3RootWaitTimerSnapshot");
  });

  it("8. freeze keeps cycle timer; insurance never replaces the capsule", () => {
    expect(apiRootsSrc).toMatch(/V3_TRANSFER_INSURANCE_MS\s*=\s*60_000/);
    expect(libSrc).toMatch(/freeze\/insurance must not hide/i);
    const now = Date.parse("2026-07-25T10:00:00.000Z");
    const frozen = sampleV3({
      accumulating: true,
      frozenAt: "2026-07-25T10:00:00.000Z",
      insuranceDeadlineAt: "2026-07-25T10:01:00.000Z",
      secondsUntilNextWholeSecond: 360,
      nextWholeSecondAt: new Date(now + 360_000).toISOString(),
      cycleDurationSeconds: 720,
      progress: 0.5,
    });
    const snap = captureV3RootWaitTimer({
      v3Roots: frozen,
      capital: 10_000,
      nowMs: now,
      tutorialDone: true,
    });
    expect(snap).not.toBeNull();
    expect(remainingV3RootWaitSeconds(snap, now)).toBeCloseTo(360, 0);
    // Insurance helper still sees 60s — capsule uses cycle remaining only
    expect(remainingV3InsuranceSeconds(frozen, now)).toBe(60);
    expect(compSrc).not.toContain("insuranceDeadlineAt");
  });

  it("9. at 00:00 component triggers syncRootsFromServer", () => {
    expect(compSrc).toContain("onRefreshState");
    expect(compSrc).toContain("display.seconds > 0");
    expect(compSrc).toContain("financialTimer.remainingSeconds > 1");
    expect(pageSrc).toContain("syncRootsFromServer");
    const late = resolveV3RootWaitTimerDisplay({
      snapshot: {
        source: "cycle",
        deadlineAtMs: 0,
        totalSeconds: 720,
        capturedAtMs: 0,
      },
      nowMs: 0,
    });
    expect(late).toMatchObject({
      kind: "countdown",
      seconds: 0,
      timeLabel: "0:00",
    });
  });

  it("9b. product: timer=0 syncs roots settle; collect is separate transfer", () => {
    // Generation lands in roots via GET settle — not directly into activity buttons.
    expect(pageSrc).toContain("onRefreshState={syncRootsFromServer}");
    expect(pageSrc).toContain("<EconomyV3RootSystem");
    expect(pageSrc).toContain("transferEnabled");
    expect(compSrc).not.toContain("transferV3Root");
    const rootsSrc = readFileSync(
      join(here, "../components/v2/EconomyV3RootSystem.tsx"),
      "utf8",
    );
    expect(rootsSrc).toContain("api.transferV3Root");
    expect(rootsSrc).toContain("/game/v3/roots/transfer");
  });

  it("10. host CSS keeps flask and chest as stack siblings (≤430 / ≤360)", () => {
    expect(cssSrc).toContain("--v3-stack-gap");
    expect(cssSrc).toMatch(
      /\.game-area--v3-roots \.v3-underground-stack\s*\{[\s\S]*?gap:\s*var\(--v3-stack-gap\)/,
    );
    expect(cssSrc).toMatch(
      /\.game-area--v3-roots \.v3-sky-row\s*\{[\s\S]*?gap:\s*var\(--v3-stack-gap\)/,
    );
    expect(cssSrc).toMatch(
      /\.v3-underground-wipe-layer\s*\{[\s\S]*?gap:\s*var\(--v3-stack-gap\)/,
    );
    expect(cssSrc).toContain("v3-capital-hourglass-slot");
    expect(cssSrc).toMatch(
      /\.game-area--v3-roots \.v3-capital-hourglass-slot\s*\{[\s\S]*?z-index:\s*3/,
    );
    expect(cssSrc).toMatch(
      /\.game-area--v3-roots \.v3-root-wait-timer\s*\{[\s\S]*?opacity:\s*1/,
    );
    expect(cssSrc).toMatch(
      /\.game-area--v3-roots\s*\{[\s\S]*?--v3-roots-depth:\s*var\(--action-btn-size\)/,
    );
    expect(pageSrc).toContain("v3-underground-stack");
    expect(pageSrc).toContain("v3-capital-flask-host");
    expect(pageSrc).not.toContain("v3-capital-chest-host--with-hourglass");
    expect(pageSrc).toContain("<CapitalChestUnderRoots");
  });

  it("Metelka cleaning freezes timer (grey, non-ticking) instead of hiding it", () => {
    expect(compSrc).toContain("frozen = false");
    expect(compSrc).toContain("v3-root-wait-timer--frozen");
    expect(compSrc).toContain("if (!financialMode || !financialMinting || holdFrozen) return");
    expect(compSrc).toContain("setInterval(() => setGreyTickMs(Date.now()), 250)");
    expect(compSrc).toContain("projectGreyFlaskElapsedMs");
    expect(compSrc).toContain("adoptGreyFlaskElapsedOrigin");
    expect(compSrc).toContain('data-timer-frozen={holdFrozen ? "true" : "false"}');
    expect(pageSrc).toContain("frozen={flaskFrozen}");
    expect(pageSrc).toContain("shouldFreezeV3FlaskClock");
    expect(pageSrc).toMatch(
      /shouldFreezeV3FlaskClock\(\{[\s\S]*?excessCleaning/,
    );
    expect(pageSrc).toMatch(
      /shouldFreezeV3FlaskClock\(\{[\s\S]*?viewCapital/,
    );
    expect(pageSrc).toContain("viewSharedPoolFull");
    expect(pageSrc).toContain("isV3KindSharedPoolFull");
    expect(compSrc).toContain("shouldPinCapacityFullFlaskDisplay");
    expect(pageSrc).toContain("v3-capital-flask-host--metelka-frozen");
    expect(cssSrc).toContain(".v3-root-wait-timer--frozen");
    expect(cssSrc).toContain(".v3-capital-flask-host--metelka-frozen");
    expect(cssSrc).toContain(
      ".v3-root-wait-timer--frozen .v3-root-wait-timer-hourglass__shell",
    );
    expect(cssSrc).toMatch(
      /\.v3-root-wait-timer--frozen \.v3-root-wait-timer-hourglass__shell[\s\S]*?fill:\s*#fff8ec/,
    );
  });

  it("gold flask freezes at 11:59 while excess mints; yard round-trip keeps the hold", () => {
    expect(shouldFreezeV3FlaskClock({ flaskGrey: false, financialMintingLive: true })).toBe(
      true,
    );
    expect(
      shouldFreezeV3FlaskClock({
        flaskGrey: false,
        financialMintingLive: true,
        viewCapital: 0,
      }),
    ).toBe(false);
    expect(
      shouldFreezeV3FlaskClock({
        flaskGrey: false,
        financialMintingLive: false,
        viewCapital: 0,
        viewSharedPoolFull: true,
      }),
    ).toBe(true);
    expect(
      shouldFreezeV3FlaskClock({
        flaskGrey: false,
        financialMintingLive: true,
        viewCapital: 100_000,
      }),
    ).toBe(true);
    expect(shouldFreezeV3FlaskClock({ flaskGrey: true, financialMintingLive: true })).toBe(
      false,
    );
    expect(shouldFreezeV3FlaskClock({ flaskGrey: true, financialMintingLive: false })).toBe(
      false,
    );
    expect(shouldFreezeV3FlaskClock({ flaskGrey: false, financialMintingLive: false })).toBe(
      false,
    );
    expect(
      shouldFreezeV3FlaskClock({
        flaskGrey: true,
        financialMintingLive: true,
        excessCleaning: true,
      }),
    ).toBe(true);
    expect(
      shouldFreezeV3FlaskClock({
        flaskGrey: true,
        financialMintingLive: true,
        excessCleaning: false,
      }),
    ).toBe(false);
    expect(resolveGoldFlaskExcessFreeze({ cycleDurationSeconds: 720 }).timeLabel).toBe(
      "11:59",
    );
    expect(resolveGoldFlaskExcessFreeze({ cycleDurationSeconds: 3600 }).timeLabel).toBe(
      "59:59",
    );
    const observedRemainder = (1 - 611 / 3600) * 3600;
    expect(formatRootTimer(observedRemainder, 3600)).toBe("49:49");
    expect(
      shouldPinCapacityFullFlaskDisplay({ financialMode: false, capital: 0 }),
    ).toBe(true);
    expect(
      shouldPinCapacityFullFlaskDisplay({
        financialMode: false,
        capital: 10_000,
      }),
    ).toBe(true);
    expect(
      shouldPinCapacityFullFlaskDisplay({
        financialMode: false,
        capital: 10_000,
        careHoldExcess: true,
      }),
    ).toBe(false);
    expect(
      shouldPinCapacityFullFlaskDisplay({ financialMode: true, capital: 0 }),
    ).toBe(false);
    for (const capital of [0, 10_000, 100_000]) {
      const pinned = resolveGoldFlaskExcessFreeze({
        cycleDurationSeconds: secondsPerGameSecondForCapital(capital),
      });
      expect(pinned.timeLabel).not.toBe("49:49");
      expect(pinned.timeLabel).not.toBe(
        formatRootTimer(secondsPerGameSecondForCapital(capital)),
      );
    }
    expect(shouldPinGoldFlaskExcessFreeze({ careHoldExcess: false })).toBe(true);
    expect(shouldPinGoldFlaskExcessFreeze({})).toBe(true);
    expect(shouldPinGoldFlaskExcessFreeze({ careHoldExcess: true })).toBe(false);
    expect(compSrc).toContain("goldHoldRef");
    expect(compSrc).toContain("resolveGoldFlaskExcessFreeze");
    expect(compSrc).toContain("pinCapacityLabel");
    expect(compSrc).toContain("shouldPinCapacityFullFlaskDisplay");
    expect(libSrc).toContain("shouldPinGoldFlaskExcessFreeze");
    expect(compSrc).toContain("v3-root-wait-timer--clock-held");
    expect(compSrc).toContain("holdFrozen && financialMode");
    expect(cssSrc).toContain(".v3-root-wait-timer--clock-held");
    expect(cssSrc).toMatch(
      /\.v3-root-wait-timer--clock-held[\s\S]*?\.v3-root-wait-timer-capsule__fill\s*\{[\s\S]*?transition:\s*none/,
    );
  });

  it("excess grey flask follows T-band remaining, not gold wait remaining", () => {
    expect(compSrc).toContain("financialMode");
    expect(compSrc).toContain("resolveV3ExcessTFlaskDisplay");
    expect(compSrc).toContain("metelkaReserveSeconds");
    expect(compSrc).toContain('data-timer-kind=');
    expect(compSrc).toContain('"financial"');
    expect(pageSrc).toContain("financialMode={flaskGrey}");
    expect(pageSrc).toContain("!flaskGrey");
    expect(pageSrc).toContain("excessSeconds=");
    expect(pageSrc).toContain("metelkaReserveSeconds={metelkaReserveSeconds}");
    expect(pageSrc).toContain("excessElapsedMs={excessLiveElapsedMs}");
    expect(pageSrc).toContain("dvorishcheGreyFlaskMinting");
    expect(pageSrc).toContain("flaskGrey && financialMintingLive");
    expect(compSrc).toContain("greyOriginElapsedMs");
    expect(pageSrc).toContain("financialMinting=");
    expect(pageSrc).not.toContain("financialMode={financialFlask}");
  });

  it("capsule is laid capital-hourglass; fill left→right", () => {
    expect(cssSrc).toContain("--care-control-size: 46px");
    expect(cssSrc).toMatch(/--v3-timer-size:\s*var\(--v3-hourglass-height\)/);
    expect(cssSrc).toContain("--v3-hourglass-width");
    expect(cssSrc).toContain("--v3-chest-top");
    expect(cssSrc).toContain("--v3-stack-gap: 3px");
    expect(cssSrc).toMatch(
      /\.game-area--v3-roots \.v3-underground-stack\s*\{[\s\S]*?flex-direction:\s*row/,
    );
    expect(cssSrc).toContain("v3-root-wait-timer-hourglass");
    expect(cssSrc).toContain("v3-capital-badge");
    // Default fallback gold; rim/ink/fill follow the activity button on .v3-sky-row.
    expect(cssSrc).toContain("--v3-flask-capital: #c9920a");
    expect(cssSrc).toContain(
      "--v3-flask-fill: color-mix(in srgb, var(--v3-flask-rim) 42%, transparent)",
    );
    expect(cssSrc).toMatch(
      /\.v3-root-wait-timer-hourglass__rim[\s\S]*?stroke:\s*var\(--v3-flask-rim/,
    );
    expect(cssSrc).toMatch(
      /\.v3-root-wait-timer-capsule__fill\s*\{[\s\S]*?fill:\s*var\(--v3-flask-fill/,
    );
    expect(compSrc).toContain("V3WaitTimerHourglass");
    expect(compSrc).toContain("barProgress={timer.barProgress}");
    expect(compSrc).toContain('testId="v3-root-wait-timer-capsule"');
    expect(compSrc).toContain("IDLE_TIMER");
    expect(compSrc).not.toContain("width: `${timer.barProgress * 100}%`");
  });

  it("same capital does not share a flask, and a stale snapshot does not copy a neighbour", () => {
    const t0 = Date.parse("2026-07-25T10:00:00.000Z");
    const roots = sampleV3({
      anchorAt: "2026-07-25T10:00:00.000Z",
      objectProgress: { water: 0.1, sun: 0.5, fertilizer: 0.2 },
    });
    const tree = captureV3RootWaitTimer({
      v3Roots: roots,
      capital: 10_000,
      objectKind: "sun",
      nowMs: t0,
      tutorialDone: true,
    });
    const warehouse = captureV3RootWaitTimer({
      v3Roots: roots,
      capital: 10_000,
      objectKind: "fertilizer",
      nowMs: t0,
      tutorialDone: true,
    });
    expect(remainingV3RootWaitSeconds(tree, t0)).toBeCloseTo(0.5 * 720, 5);
    expect(remainingV3RootWaitSeconds(warehouse, t0)).toBeCloseTo(0.8 * 720, 5);
    const stale = captureV3RootWaitTimer({
      v3Roots: sampleV3({
        progress: 0.5,
        freeProgress: 0.25,
        anchorAt: "2026-07-25T10:00:00.000Z",
      }),
      capital: 10_000,
      objectKind: "fertilizer",
      nowMs: t0,
      tutorialDone: true,
    });
    expect(remainingV3RootWaitSeconds(stale, t0)).toBeCloseTo(0.5 * 720, 5);
    expect(remainingV3RootWaitSeconds(stale, t0)).not.toBeCloseTo(0.2 * 720, 5);
  });

  it("server exposes nextWholeSecondAt + cycleDurationSeconds (v2 section parity)", () => {
    expect(apiRootsSrc).toContain("nextWholeSecondAt");
    expect(apiRootsSrc).toContain("cycleDurationSeconds");
    expect(apiRootsSrc).toContain("T(K)=3600/(1+4·(K/10000)^0.15)");
    expect(libSrc).toContain("nextWholeSecondAt");
  });
});
