/**
 * Tutorial v3: collect a root, then that activity can start.
 * Welcome / plant / capital still lock the activity row.
 */

import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import type { EconomyV3RootsState } from "./api";
import { normalizeEconomyV3RootsSnapshot } from "./v3Roots";
import {
  isV3ActivityButtonVisuallyLocked,
  resolveV3ActivityCard,
  shouldThemeV3ActivityButton,
} from "./v3ActivityCards";
import {
  isV3TutorialActivitiesInteractionLocked,
  V3_TUTORIAL_FARMER_SPEECH,
  v3TutorialOverlayConfig,
} from "./tutorialFlow";

const here = dirname(fileURLToPath(import.meta.url));
const pageSrc = readFileSync(join(here, "../pages/GamePage.tsx"), "utf8");
const cssSrc = readFileSync(join(here, "../bank.css"), "utf8");

function sampleV3(
  overrides: Record<string, unknown> = {},
): EconomyV3RootsState {
  const raw = {
    enabled: true,
    dailyCapSeconds: 20,
    dayKey: "2026-07-25",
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

function transferredRoot(
  kind: "water" | "sun" | "fertilizer",
  list: Array<"water" | "sun" | "fertilizer">,
): Record<string, unknown> {
  const base = sampleV3();
  const reserves = { ...base.reserves };
  const availability = { ...base.careAvailability };
  const roots = { ...base.roots };
  for (const k of list) {
    reserves[k] = { seconds: 5, capacitySeconds: 20, playable: true };
    availability[k] = {
      reserveSeconds: 5,
      playable: true,
      maxPresetSeconds: 5,
    };
    roots[k] = {
      ...base.roots[k],
      seconds: 0,
      fullSegments: 0,
      fillFraction: 0,
      playableFromRoot: false,
      transferred: true,
      frozen: true,
    };
  }
  return {
    reserves,
    careAvailability: availability,
    roots,
    generation: {
      ...base.generation,
      firstTransferredRoot: list[0] ?? kind,
      transferredRoots: list,
      frozenAt: "t",
      insuranceDeadlineAt: "t2",
    },
  };
}

describe("tutorial plant step and live activity cards", () => {
  it("locks Care until finishV3FarmTutorial", () => {
    expect(isV3TutorialActivitiesInteractionLocked("plant-sprout", false)).toBe(
      true,
    );
    expect(isV3TutorialActivitiesInteractionLocked("plant-sprout", true)).toBe(
      false,
    );
    expect(isV3TutorialActivitiesInteractionLocked(null, false)).toBe(false);
    const flowSrc = readFileSync(join(here, "tutorialFlow.ts"), "utf8");
    expect(flowSrc).not.toContain("areV3TutorialAllReservesReady");
    expect(flowSrc).not.toContain("resolveV3TutorialStepFromServer");
    expect(flowSrc).not.toContain("nextV3TutorialStepAfterRootTransfer");
    expect(pageSrc).toContain("isV3TutorialActivitiesInteractionLocked");
  });

  it("collected reserves still theme the live activity card", () => {
    const afterWater = sampleV3(transferredRoot("water", ["water"]));
    expect(
      shouldThemeV3ActivityButton(resolveV3ActivityCard("water", afterWater)),
    ).toBe(true);
    expect(
      isV3ActivityButtonVisuallyLocked(
        resolveV3ActivityCard("water", afterWater),
        false,
      ),
    ).toBe(false);

    const afterAll = sampleV3(
      transferredRoot("fertilizer", ["water", "sun", "fertilizer"]),
    );
    for (const kind of ["water", "sun", "fertilizer"] as const) {
      const card = resolveV3ActivityCard(kind, afterAll);
      expect(card.playable).toBe(true);
      expect(shouldThemeV3ActivityButton(card)).toBe(true);
      expect(isV3ActivityButtonVisuallyLocked(card, false)).toBe(false);
    }
  });

  it("plant overlay is Max's first line", () => {
    expect(v3TutorialOverlayConfig("plant-sprout")).toEqual(
      V3_TUTORIAL_FARMER_SPEECH[0],
    );
    expect(v3TutorialOverlayConfig(null)).toBeNull();
    expect(pageSrc).toContain("pulse is recommendation only");
  });
});
