/**
 * Economy v3 tutorial Care activities — free order (product A).
 */

import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import type { EconomyV3RootsState } from "./api";
import { normalizeEconomyV3RootsSnapshot } from "./v3Roots";
import { canStartV3CareActivity } from "./v3CareClient";
import {
  getV3CareActivitiesCompleted,
  tutorialRecommendedV3Activity,
} from "./tutorialFlow";

const here = dirname(fileURLToPath(import.meta.url));
const pageSrc = readFileSync(join(here, "../pages/GamePage.tsx"), "utf8");
const flowSrc = readFileSync(join(here, "tutorialFlow.ts"), "utf8");

type Kind = "water" | "sun" | "fertilizer";

function sampleV3(
  overrides: Record<string, unknown> = {},
): EconomyV3RootsState {
  const raw = {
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
        transferred: true,
        frozen: true,
      },
      sun: {
        seconds: 0,
        fullSegments: 0,
        partialSegmentSeconds: 0,
        capacitySeconds: 25,
        fillFraction: 0,
        playableFromRoot: false,
        transferred: true,
        frozen: true,
      },
      fertilizer: {
        seconds: 0,
        fullSegments: 0,
        partialSegmentSeconds: 0,
        capacitySeconds: 25,
        fillFraction: 0,
        playableFromRoot: false,
        transferred: true,
        frozen: true,
      },
    },
    reserves: {
      water: { seconds: 5, capacitySeconds: 20, playable: true },
      sun: { seconds: 5, capacitySeconds: 20, playable: true },
      fertilizer: { seconds: 5, capacitySeconds: 20, playable: true },
    },
    careAvailability: {
      water: { reserveSeconds: 5, playable: true, maxPresetSeconds: 5 },
      sun: { reserveSeconds: 5, playable: true, maxPresetSeconds: 5 },
      fertilizer: { reserveSeconds: 5, playable: true, maxPresetSeconds: 5 },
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
      anchorAt: null,
      progress: 0,
      // Post-trio: freeze markers cleared after the 3rd transfer.
      frozenAt: null,
      insuranceDeadlineAt: null,
      firstTransferredRoot: null,
      transferredRoots: [],
      secondsUntilNextWholeSecond: null,
      accumulating: false,
    },
    excessGate: {
      ordinaryFull: false,
      rootsFull: false,
      reservesFull: { water: false, sun: false, fertilizer: false },
      generatingExcess: false,
    },
    ...overrides,
  };
  const snap = normalizeEconomyV3RootsSnapshot(raw);
  if (!snap) throw new Error("bad sample");
  return snap;
}

function afterCompleted(done: Kind[]): EconomyV3RootsState {
  const base = sampleV3();
  const reserves = { ...base.reserves };
  const avail = { ...base.careAvailability };
  const activities = {
    water: { ...base.careCycle.activities.water },
    sun: { ...base.careCycle.activities.sun },
    fertilizer: { ...base.careCycle.activities.fertilizer },
  };
  for (const k of done) {
    reserves[k] = { seconds: 0, capacitySeconds: 20, playable: false };
    avail[k] = {
      reserveSeconds: 0,
      playable: false,
      maxPresetSeconds: 0,
    };
    activities[k] = {
      completed: true,
      presetSeconds: 5,
      skill: 0.7,
    };
  }
  return sampleV3({
    reserves,
    careAvailability: avail,
    careCycle: {
      ...base.careCycle,
      startedAt: "2026-07-25T12:00:00.000Z",
      status: done.length === 3 ? "ready" : "in_progress",
      allCompleted: done.length === 3,
      readyToFinish: done.length === 3,
      activities,
    },
  });
}

function remainingPlayable(snap: EconomyV3RootsState): Kind[] {
  return (["water", "sun", "fertilizer"] as const).filter((k) =>
    canStartV3CareActivity({
      activity: k,
      v3Roots: snap,
      busy: false,
      factoryLoadedApples: 3,
      factoryStage: 1,
    }),
  );
}

describe("v3 care stays free-order after the old tutorial machine", () => {
  it("recommends the first unfinished activity", () => {
    expect(
      tutorialRecommendedV3Activity(
        getV3CareActivitiesCompleted(afterCompleted([])),
      ),
    ).toBe("water");
    expect(
      tutorialRecommendedV3Activity(
        getV3CareActivitiesCompleted(afterCompleted(["sun"])),
      ),
    ).toBe("water");
    expect(
      tutorialRecommendedV3Activity(
        getV3CareActivitiesCompleted(afterCompleted(["water"])),
      ),
    ).toBe("sun");
    expect(
      tutorialRecommendedV3Activity(
        getV3CareActivitiesCompleted(afterCompleted(["water", "sun"])),
      ),
    ).toBe("fertilizer");
    expect(
      tutorialRecommendedV3Activity(
        getV3CareActivitiesCompleted(
          afterCompleted(["water", "sun", "fertilizer"]),
        ),
      ),
    ).toBeNull();
  });

  it("remaining activities stay startable in any order", () => {
    expect(remainingPlayable(afterCompleted(["sun"])).sort()).toEqual([
      "fertilizer",
      "water",
    ]);
    expect(remainingPlayable(afterCompleted(["fertilizer"])).sort()).toEqual([
      "sun",
      "water",
    ]);
    expect(
      remainingPlayable(afterCompleted(["water", "sun", "fertilizer"])),
    ).toEqual([]);
  });

  it("GamePage pulse is recommendation only and the old step machine is gone", () => {
    expect(pageSrc).toContain("pulse is recommendation only");
    expect(pageSrc).toContain("tutorialRecommendedV3Activity");
    expect(pageSrc).toContain("handleStartV3CareActivity");
    expect(pageSrc).not.toContain("nextV3TutorialStepFromCompletedActivities");
    expect(pageSrc).not.toContain("resolveV3TutorialStepFromServer");
    expect(flowSrc).not.toContain("nextV3TutorialStepFromCompletedActivities");
    expect(flowSrc).not.toContain("resolveV3TutorialStepFromServer");
    expect(flowSrc).toContain('"plant-sprout"');
    expect(flowSrc).not.toContain('"capital-transfer"');
    expect(flowSrc).not.toContain('"v3-activities-intro"');
  });
});
