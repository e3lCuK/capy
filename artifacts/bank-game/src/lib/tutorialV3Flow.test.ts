/**
 * Live Max tutorial: plant-sprout speeches, root-fill merge, Care duration,
 * and finish through completeV3FarmTutorial. The old step machine is gone.
 */

import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import type { EconomyV3RootsState } from "./api";
import { normalizeEconomyV3RootsSnapshot } from "./v3Roots";
import {
  clearV3CareUiAfterTutorial,
  isV3TutorialActivitiesInteractionLocked,
  mergeTutorialRootsPreserveFill,
  resolveV3CareMinigameDurationSec,
  shouldClearStaleV3CareUiAfterTutorial,
  TUTORIAL_ACTIVITY_DURATION_SEC,
  TUTORIAL_V3_ROOT_SECONDS,
  tutorialStepAfterWelcome,
  V3_TUTORIAL_APPLE_TREE,
  V3_TUTORIAL_DVORISHCHE,
  V3_TUTORIAL_FACTORY,
  V3_TUTORIAL_FARM_COMPLETE_INDEX,
  V3_TUTORIAL_FARMER_SPEECH,
  V3_TUTORIAL_GEAR_BRIEF_INDEX,
  V3_TUTORIAL_GEAR_REWARD_INDEX,
  V3_TUTORIAL_ROCKET_SPEECH_INDEX,
  V3_TUTORIAL_VAULT_REDISTRIBUTE,
  V3_TUTORIAL_WAREHOUSE_TOUR,
  v3TutorialOverlayConfig,
  withTutorialRootSeconds,
} from "./tutorialFlow";

const here = dirname(fileURLToPath(import.meta.url));
const pageSrc = readFileSync(join(here, "../pages/GamePage.tsx"), "utf8");
const flowSrc = readFileSync(join(here, "tutorialFlow.ts"), "utf8");
const apiSrc = readFileSync(join(here, "api.ts"), "utf8");
const waitSrc = readFileSync(join(here, "tutorialWaitClock.ts"), "utf8");
const compensationSrc = readFileSync(join(here, "tutorialCompensation.ts"), "utf8");

const RETIRED = [
  "resolveV3TutorialStepFromServer",
  "nextV3TutorialFillKind",
  "nextV3TutorialStepFromCompletedActivities",
  "nextV3TutorialStepAfterRootTransfer",
  "mergeStagedTutorialPrepare",
  "shouldApplyResolvedV3TutorialStep",
  "tutorialGrantTargetSeconds",
  "tutorialWaitMsForCapital",
  "TUTORIAL_V3_WAIT_SECONDS",
  "TUTORIAL_V3_FILL_MS",
  "v3TutorialOverlayPresenceKey",
  "prepareTutorialV3",
  "transferTutorialCapitalVault",
  "armTutorialV3Wait",
  "syncTutorialV3WaitEnergy",
  "tutorialComplete:",
  "V3TutorialFillTimer",
];

function sampleV3(
  overrides: Record<string, unknown> = {},
): EconomyV3RootsState {
  const raw = {
    enabled: true,
    dailyCapSeconds: 20,
    dayKey: "2026-07-23",
    roots: {
      water: {
        seconds: 5,
        fullSegments: 1,
        partialSegmentSeconds: 0,
        capacitySeconds: 25,
        fillFraction: 0.2,
        playableFromRoot: true,
        transferred: false,
        frozen: false,
      },
      sun: {
        seconds: 5,
        fullSegments: 1,
        partialSegmentSeconds: 0,
        capacitySeconds: 25,
        fillFraction: 0.2,
        playableFromRoot: true,
        transferred: false,
        frozen: false,
      },
      fertilizer: {
        seconds: 5,
        fullSegments: 1,
        partialSegmentSeconds: 0,
        capacitySeconds: 25,
        fillFraction: 0.2,
        playableFromRoot: true,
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
      anchorAt: null,
      progress: 0,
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

describe("live Max tutorial", () => {
  it("keeps speech stages and finishes only through the v3 complete call", () => {
    expect(V3_TUTORIAL_FARMER_SPEECH).toHaveLength(5);
    expect(V3_TUTORIAL_WAREHOUSE_TOUR).toHaveLength(2);
    expect(V3_TUTORIAL_VAULT_REDISTRIBUTE).toHaveLength(5);
    expect(V3_TUTORIAL_ROCKET_SPEECH_INDEX).toBe(2);
    expect(V3_TUTORIAL_GEAR_BRIEF_INDEX).toBe(3);
    expect(V3_TUTORIAL_GEAR_REWARD_INDEX).toBe(4);
    expect(V3_TUTORIAL_APPLE_TREE).toHaveLength(3);
    expect(V3_TUTORIAL_FACTORY).toHaveLength(3);
    expect(V3_TUTORIAL_DVORISHCHE).toHaveLength(5);
    expect(
      V3_TUTORIAL_FARMER_SPEECH.length +
        V3_TUTORIAL_WAREHOUSE_TOUR.length +
        V3_TUTORIAL_VAULT_REDISTRIBUTE.length +
        V3_TUTORIAL_APPLE_TREE.length +
        V3_TUTORIAL_FACTORY.length +
        V3_TUTORIAL_DVORISHCHE.length,
    ).toBe(23);
    expect(V3_TUTORIAL_FARM_COMPLETE_INDEX).toBe(
      V3_TUTORIAL_DVORISHCHE.length - 1,
    );
    expect(tutorialStepAfterWelcome(true)).toBe("plant-sprout");
    expect(
      v3TutorialOverlayConfig("plant-sprout", { farmerSpeechIndex: 0 }),
    ).toEqual(V3_TUTORIAL_FARMER_SPEECH[0]);
    expect(
      v3TutorialOverlayConfig("plant-sprout", { farmerSpeechIndex: 99 }),
    ).toEqual(V3_TUTORIAL_FARMER_SPEECH[4]);
    expect(v3TutorialOverlayConfig(null)).toBeNull();
    expect(isV3TutorialActivitiesInteractionLocked("plant-sprout", false)).toBe(
      true,
    );
    expect(isV3TutorialActivitiesInteractionLocked("plant-sprout", true)).toBe(
      false,
    );
    expect(pageSrc).toContain("async function finishV3FarmTutorial()");
    expect(pageSrc).toContain("await api.completeV3FarmTutorial()");
    expect(pageSrc).toContain("clearTutorialWaitClock()");
    expect(apiSrc).toContain("completeV3FarmTutorial");
    expect(apiSrc).toContain("/game/tutorial/v3/complete");
  });

  it("does not keep the old step machine or deleted tutorial API", () => {
    for (const name of RETIRED) {
      expect(flowSrc, name).not.toContain(name);
      expect(pageSrc, name).not.toContain(name);
      expect(apiSrc, name).not.toContain(name);
    }
    expect(flowSrc).not.toContain('"capital-transfer"');
    expect(flowSrc).not.toContain('"v3-root-water"');
    expect(flowSrc).not.toContain('"v3-activities-intro"');
    expect(pageSrc).not.toContain("api.tutorialComplete");
    expect(pageSrc).not.toContain('setTutorialStep(');
    expect(waitSrc).not.toContain("armTutorialWaitClock");
    expect(waitSrc).not.toContain("tutorialWaitMsForCapital");
    expect(compensationSrc).not.toContain("computeTutorialCompensation");
    expect(pageSrc).toContain("reconcileMoneyAgainstTutorialRubleFloor");
    expect(pageSrc).toContain("mergeTutorialRootsPreserveFill");
    expect(pageSrc).toContain("tutorialHighlightRoot={null}");
  });

  it("keeps collected minigame length and the 10s root cell size", () => {
    expect(TUTORIAL_V3_ROOT_SECONDS).toBe(10);
    expect(resolveV3CareMinigameDurationSec(15, false)).toBe(15);
    expect(resolveV3CareMinigameDurationSec(10, false)).toBe(10);
    expect(resolveV3CareMinigameDurationSec(null, false)).toBe(
      TUTORIAL_ACTIVITY_DURATION_SEC,
    );
    expect(resolveV3CareMinigameDurationSec(null, true)).toBe(5);
    expect(pageSrc).toContain("resolveV3CareMinigameDurationSec");
    expect(pageSrc).toContain("v3MinigameDurationSec");
    expect(pageSrc).toContain("void handleV3CareShovelClick()");
    expect(pageSrc).toContain("handleStartV3CareActivity");
  });

  it("keeps rocket rows above 10s and does not resurrect a collected root", () => {
    const empty = sampleV3({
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
    });
    const onlyWater = withTutorialRootSeconds(empty, "water", 10);
    expect(onlyWater.roots.water.seconds).toBe(10);
    expect(onlyWater.roots.water.fullSegments).toBe(2);
    expect(onlyWater.roots.sun.seconds).toBe(0);

    const localTrio = withTutorialRootSeconds(
      withTutorialRootSeconds(
        withTutorialRootSeconds(empty, "water", 10),
        "sun",
        25,
      ),
      "fertilizer",
      10,
    );
    const afterWaterCollect = mergeTutorialRootsPreserveFill(
      localTrio,
      sampleV3({
        roots: {
          water: {
            ...empty.roots.water,
            seconds: 0,
            fullSegments: 0,
            fillFraction: 0,
            playableFromRoot: false,
            transferred: true,
          },
          sun: {
            ...empty.roots.sun,
            seconds: 5,
            fullSegments: 1,
            fillFraction: 0.2,
            playableFromRoot: true,
          },
          fertilizer: {
            ...empty.roots.fertilizer,
            seconds: 5,
            fullSegments: 1,
            fillFraction: 0.2,
            playableFromRoot: true,
          },
        },
        reserves: {
          water: { seconds: 10, capacitySeconds: 20, playable: true },
          sun: { seconds: 0, capacitySeconds: 20, playable: false },
          fertilizer: { seconds: 0, capacitySeconds: 20, playable: false },
        },
        generation: {
          ...empty.generation,
          transferredRoots: ["water"],
          firstTransferredRoot: "water",
        },
      }),
    );
    expect(afterWaterCollect.roots.water.seconds).toBe(0);
    expect(afterWaterCollect.roots.sun.seconds).toBe(25);
    expect(afterWaterCollect.roots.fertilizer.seconds).toBe(5);

    const afterAllCollected = mergeTutorialRootsPreserveFill(
      localTrio,
      sampleV3({
        roots: {
          water: { ...empty.roots.water, seconds: 0, transferred: false },
          sun: { ...empty.roots.sun, seconds: 0, transferred: false },
          fertilizer: {
            ...empty.roots.fertilizer,
            seconds: 0,
            transferred: false,
          },
        },
        reserves: {
          water: { seconds: 10, capacitySeconds: 20, playable: true },
          sun: { seconds: 10, capacitySeconds: 20, playable: true },
          fertilizer: { seconds: 10, capacitySeconds: 20, playable: true },
        },
        generation: {
          ...empty.generation,
          transferredRoots: [],
          firstTransferredRoot: null,
        },
      }),
    );
    expect(afterAllCollected.roots.water.seconds).toBe(0);
    expect(afterAllCollected.roots.sun.seconds).toBe(0);
    expect(afterAllCollected.roots.fertilizer.seconds).toBe(0);
    expect(afterAllCollected.reserves.fertilizer.seconds).toBe(10);
  });

  it("clears stale post-tutorial Care checkmarks and keeps a live cycle", () => {
    const emptyReserves = {
      water: { seconds: 0, capacitySeconds: 20, playable: false },
      sun: { seconds: 0, capacitySeconds: 20, playable: false },
      fertilizer: { seconds: 0, capacitySeconds: 20, playable: false },
    };
    const stale = sampleV3({
      reserves: emptyReserves,
      careCycle: {
        ...sampleV3().careCycle,
        status: null,
        readyToFinish: false,
        allCompleted: false,
        activities: {
          water: { completed: true, presetSeconds: 5, skill: 1 },
          sun: { completed: true, presetSeconds: 5, skill: 1 },
          fertilizer: { completed: true, presetSeconds: 5, skill: 1 },
        },
      },
    });
    expect(shouldClearStaleV3CareUiAfterTutorial(stale)).toBe(true);
    const cleared = clearV3CareUiAfterTutorial(stale);
    expect(cleared?.careCycle.activities.water.completed).toBe(false);
    expect(shouldClearStaleV3CareUiAfterTutorial(cleared)).toBe(false);

    const shovelReady = sampleV3({
      reserves: emptyReserves,
      careCycle: {
        ...sampleV3().careCycle,
        status: "ready",
        readyToFinish: true,
        allCompleted: true,
        activities: {
          water: { completed: true, presetSeconds: 5, skill: 1 },
          sun: { completed: true, presetSeconds: 5, skill: 1 },
          fertilizer: { completed: true, presetSeconds: 5, skill: 1 },
        },
      },
    });
    expect(shouldClearStaleV3CareUiAfterTutorial(shovelReady)).toBe(false);
  });
});
