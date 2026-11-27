import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import type { EconomyV3RootsState } from "./api";
import { normalizeEconomyV3RootsSnapshot } from "./v3Roots";
import {
  growthMmFromV3CareCycle,
  resolveV3CareCycleRecovery,
  resolveV3CareShovelAction,
  applesFromV3CareScores,
  appleFractionalAwardPoints,
  resolveCareAppleSpriteCount,
  sunCareSpriteCount,
  sessionScoresFromV3Claim,
  sessionScoresFromV3RewardPreview,
  shouldAcknowledgeV3CareCycle,
  shouldShowV3CareShovel,
  shouldShowV3RewardPreview,
  shouldRenderV3SunAsShovel,
  shouldRenderV3ActivityAsShovel,
  shouldAutoAckV3CareActivity,
} from "./v3CareClient";
import { computeEconomyV3TreeGrowth } from "./v3TreeGrowth";
import { mayStartLegacyCareFromActivityCard } from "./v3ActivityCards";

const here = dirname(fileURLToPath(import.meta.url));
const pageSrc = readFileSync(join(here, "../pages/GamePage.tsx"), "utf8");
const apiSrc = readFileSync(join(here, "api.ts"), "utf8");
const clientSrc = readFileSync(join(here, "v3CareClient.ts"), "utf8");

function baseV3(
  overrides: Record<string, unknown> = {},
): EconomyV3RootsState {
  const raw = {
    enabled: true,
    dailyCapSeconds: 20,
    dayKey: "2026-07-23",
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
      startedAt: "2026-07-23T10:00:00.000Z",
      completedAt: "2026-07-23T10:05:00.000Z",
      finishedAt: null,
      status: "ready",
      allCompleted: true,
      readyToFinish: true,
      totalPresetSeconds: 30,
      averageSkill: 0.7,
      activities: {
        water: { completed: true, presetSeconds: 10, skill: 0.7 },
        sun: { completed: true, presetSeconds: 10, skill: 0.7 },
        fertilizer: { completed: true, presetSeconds: 10, skill: 0.7 },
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
      accumulating: true,
    },
    ...overrides,
  };
  const snap = normalizeEconomyV3RootsSnapshot(raw);
  if (!snap) throw new Error("expected snap");
  return snap;
}

describe("v3 Care cycle — shovel / preview / claim helpers", () => {
  it("ready shows «Уход» only when readyToFinish (not bare status ready)", () => {
    expect(shouldShowV3CareShovel(baseV3())).toBe(true);
    expect(shouldRenderV3SunAsShovel(baseV3())).toBe(true);
    expect(
      shouldRenderV3SunAsShovel(
        baseV3({
          careCycle: {
            ...baseV3().careCycle,
            readyToFinish: false,
            status: "in_progress",
            allCompleted: false,
          },
        }),
      ),
    ).toBe(false);
    // status ready + session still pending ack → must NOT hide activity row
    expect(
      shouldShowV3CareShovel(
        baseV3({
          careCycle: {
            ...baseV3().careCycle,
            readyToFinish: false,
            status: "ready",
          },
        }),
      ),
    ).toBe(false);
    expect(
      shouldShowV3CareShovel(
        baseV3({
          careCycle: {
            ...baseV3().careCycle,
            readyToFinish: true,
            status: "in_progress",
          },
        }),
      ),
    ).toBe(true);
    expect(
      shouldShowV3CareShovel(
        baseV3({
          careCycle: {
            ...baseV3().careCycle,
            readyToFinish: false,
            status: "finished",
          },
        }),
      ),
    ).toBe(false);
    // finished must never re-enter finish-cycle even if readyToFinish is stale true
    expect(
      shouldShowV3CareShovel(
        baseV3({
          careCycle: {
            ...baseV3().careCycle,
            readyToFinish: true,
            status: "finished",
            finishedAt: "2026-07-23T10:06:00.000Z",
          },
        }),
      ),
    ).toBe(false);
  });

  it("live water/fertilizer «Уход» waits for shovel; tutorial still auto-acks", () => {
    expect(shouldAutoAckV3CareActivity("sun", true)).toBe(true);
    expect(shouldAutoAckV3CareActivity("sun", false)).toBe(true);
    expect(shouldAutoAckV3CareActivity("water", true)).toBe(false);
    expect(shouldAutoAckV3CareActivity("fertilizer", true)).toBe(false);
    expect(shouldAutoAckV3CareActivity("water", false)).toBe(true);
    expect(shouldAutoAckV3CareActivity("fertilizer", false)).toBe(true);

    const idleCycle = {
      ...baseV3().careCycle,
      readyToFinish: false,
      allCompleted: false,
      status: "in_progress",
      activities: {
        water: { completed: true, presetSeconds: 10, skill: 0.7 },
        sun: { completed: false, presetSeconds: null, skill: null },
        fertilizer: { completed: false, presetSeconds: null, skill: null },
      },
    };
    const waterDone = baseV3({
      careSession: {
        ...baseV3().careSession,
        activity: "water",
        status: "completed",
        active: false,
      },
      careCycle: idleCycle,
    });
    expect(shouldRenderV3ActivityAsShovel("water", waterDone, true)).toBe(true);
    expect(shouldRenderV3ActivityAsShovel("water", waterDone, false)).toBe(
      false,
    );
    expect(shouldRenderV3ActivityAsShovel("sun", waterDone, true)).toBe(false);
    expect(shouldRenderV3ActivityAsShovel("fertilizer", waterDone, true)).toBe(
      false,
    );
  });

  it("resolveV3CareShovelAction orders finish → claim → acknowledge", () => {
    expect(resolveV3CareShovelAction(baseV3())).toBe("finish-cycle");
    expect(
      resolveV3CareShovelAction(
        baseV3({
          careCycle: {
            ...baseV3().careCycle,
            status: "finished",
            finishedAt: "2026-07-23T10:06:00.000Z",
            readyToFinish: false,
            rewardPreview: {
              available: true,
              xp: 10,
              apples: 0,
              treeGrowth: 3,
              income: { base: 2, bonus: 1, total: 3 },
            },
          },
        }),
      ),
    ).toBe("claim-cycle");
    expect(
      resolveV3CareShovelAction(
        baseV3({
          careCycle: {
            ...baseV3().careCycle,
            status: "finished",
            finishedAt: "2026-07-23T10:06:00.000Z",
            readyToFinish: false,
            rewardPreview: {
              available: true,
              xp: 10,
              apples: 0,
              treeGrowth: 3,
              income: { base: 2, bonus: 1, total: 3 },
            },
            claim: {
              claimed: true,
              claimedAt: "2026-07-23T10:07:00.000Z",
              xp: 10,
              treeGrowth: 3,
              income: { base: 2, bonus: 1, total: 3 },
            },
          },
        }),
      ),
    ).toBe("acknowledge-cycle");
  });

  it("rewardPreview is read from server snapshot only", () => {
    const finished = baseV3({
      careCycle: {
        ...baseV3().careCycle,
        status: "finished",
        finishedAt: "2026-07-23T10:06:00.000Z",
        readyToFinish: false,
        rewardPreview: {
          available: true,
          xp: 42,
          apples: 2,
          treeGrowth: 7,
          income: { base: 10.5, bonus: 2.25, total: 12.75 },
        },
      },
    });
    expect(shouldShowV3RewardPreview(finished)).toBe(true);
    expect(sessionScoresFromV3RewardPreview(finished.careCycle.rewardPreview)).toEqual({
      water: 0,
      sun: 0,
      fert: 0,
      xp: 42,
      base: 10.5,
      bonus: 2.25,
      mm: 7,
      apples: 2,
    });
  });

  it("claimed cycle requests acknowledge, not re-claim", () => {
    const claimed = baseV3({
      careCycle: {
        ...baseV3().careCycle,
        status: "finished",
        finishedAt: "2026-07-23T10:06:00.000Z",
        readyToFinish: false,
        rewardPreview: {
          available: true,
          xp: 42,
          apples: 0,
          treeGrowth: 7,
          income: { base: 10, bonus: 2, total: 12 },
        },
        claim: {
          claimed: true,
          claimedAt: "2026-07-23T10:07:00.000Z",
          xp: 42,
          treeGrowth: 7,
          income: { base: 10, bonus: 2, total: 12 },
        },
      },
    });
    expect(shouldShowV3RewardPreview(claimed)).toBe(false);
    expect(shouldAcknowledgeV3CareCycle(claimed)).toBe(true);
    expect(resolveV3CareCycleRecovery(claimed)).toEqual({
      type: "acknowledge-cycle",
    });
  });

  it("F5 recovery: ready → shovel, finished → preview, claimed → ack", () => {
    expect(resolveV3CareCycleRecovery(baseV3())).toEqual({ type: "show-shovel" });
    const finished = baseV3({
      careCycle: {
        ...baseV3().careCycle,
        status: "finished",
        finishedAt: "2026-07-23T10:06:00.000Z",
        readyToFinish: false,
        rewardPreview: {
          available: true,
          xp: 12,
          apples: 0,
          treeGrowth: 3,
          income: { base: 1, bonus: 0, total: 1 },
        },
      },
    });
    expect(resolveV3CareCycleRecovery(finished)).toEqual({
      type: "show-reward-preview",
    });
  });

  it("applesFromV3CareScores prefers claim award after ack wipes preview", () => {
    const preview = {
      available: true,
      apples: 3,
      xp: 1,
      treeGrowth: 0,
      appleProgressAfter: 0,
      treeStage: 1,
      income: { base: 0, bonus: 0, total: 0 },
    };
    expect(applesFromV3CareScores({ apples: 2 }, preview)).toBe(2);
    expect(applesFromV3CareScores({ apples: 0 }, preview)).toBe(0);
    expect(applesFromV3CareScores(null, preview)).toBe(3);
  });

  it("a leftover sun claim prints progress points and a stored apple does not", () => {
    expect(
      appleFractionalAwardPoints({
        progressBefore: 54.44,
        progressAfter: 76.67,
        wholeApples: 0,
      }),
    ).toBeCloseTo(22.23);
    expect(
      appleFractionalAwardPoints({
        progressBefore: 76.67,
        progressAfter: 74.44,
        wholeApples: 1,
      }),
    ).toBe(0);
    expect(
      appleFractionalAwardPoints({
        progressBefore: 10,
        progressAfter: 10,
        wholeApples: 0,
      }),
    ).toBe(0);
  });

  it("sun sprite follows the live delta and does not invent an apple at skill 0", () => {
    expect(
      sunCareSpriteCount({
        storedApples: 0,
        progressBefore: 0,
        progressAfter: 35.47,
        skill: 0.38,
      }),
    ).toBe(1);
    expect(
      sunCareSpriteCount({
        storedApples: 0,
        progressBefore: 35.47,
        progressAfter: 35.47,
        skill: 0,
      }),
    ).toBe(0);
    expect(
      sunCareSpriteCount({
        storedApples: 1,
        progressBefore: 90,
        progressAfter: 11,
        skill: 1,
      }),
    ).toBe(1);
    expect(
      sunCareSpriteCount({
        storedApples: 0,
        progressAfter: 35.47,
        skill: 0.38,
      }),
    ).toBe(1);
    expect(
      sunCareSpriteCount({
        storedApples: 0,
        progressAfter: 35.47,
        skill: 0,
      }),
    ).toBe(0);
  });

  it("leftover-only sun claim still shows one presentation apple", () => {
    expect(
      resolveCareAppleSpriteCount({
        wholeApples: 0,
        progressBefore: 0,
        progressAfter: 25,
      }),
    ).toBe(1);
    expect(
      resolveCareAppleSpriteCount({
        wholeApples: 2,
        progressBefore: 40,
        progressAfter: 40,
      }),
    ).toBe(2);
    expect(
      resolveCareAppleSpriteCount({
        wholeApples: 0,
        progressBefore: 40,
        progressAfter: 40,
      }),
    ).toBe(0);
  });

  it("sessionScoresFromV3Claim maps xp/income; mm from treeGrowth, journal, or absolute delta", () => {
    expect(
      sessionScoresFromV3Claim({
        xp: 15,
        treeGrowth: 4,
        apples: 2,
        income: { base: 3, bonus: 1, total: 4 },
      }),
    ).toEqual({
      water: 0,
      sun: 0,
      fert: 0,
      xp: 15,
      base: 3,
      bonus: 1,
      mm: 4,
      apples: 2,
    });
    expect(
      sessionScoresFromV3Claim({
        xp: 15,
        treeGrowth: 0,
        income: { base: 3, bonus: 1, total: 4 },
        pendingBaseReward: 3,
        pendingBonusReward: 1,
      }),
    ).toMatchObject({ mm: 0, xp: 15 });
    // Second Care cycle: claim.treeGrowth may be 0 while absolute mm advanced.
    expect(
      sessionScoresFromV3Claim(
        {
          xp: 15,
          treeGrowth: 0,
          treeGrowthMm: 68,
          income: { base: 10, bonus: 9, total: 19 },
        },
        null,
        34,
      ),
    ).toMatchObject({ mm: 34 });
    expect(
      sessionScoresFromV3Claim(
        {
          xp: 15,
          treeGrowth: 0,
          income: { base: 10, bonus: 9, total: 19 },
        },
        {
          startedAt: null,
          completedAt: null,
          finishedAt: null,
          status: "finished",
          allCompleted: true,
          readyToFinish: false,
          totalPresetSeconds: 30,
          averageSkill: 1,
          activities: {
            water: { completed: true, presetSeconds: 10, skill: 1 },
            sun: { completed: true, presetSeconds: 10, skill: 1 },
            fertilizer: { completed: true, presetSeconds: 10, skill: 1 },
          },
          rewardPreview: {
            available: true,
            xp: 15,
            apples: 0,
            treeGrowth: 0,
            income: { base: 10, bonus: 9, total: 19 },
          },
          claim: {
            claimed: false,
            claimedAt: null,
            xp: 0,
            treeGrowth: 0,
            income: { base: 0, bonus: 0, total: 0 },
          },
        },
        0,
      ),
    ).toMatchObject({ mm: 11 });
    expect(
      growthMmFromV3CareCycle({
        startedAt: null,
        completedAt: null,
        finishedAt: null,
        status: "finished",
        allCompleted: true,
        readyToFinish: false,
        totalPresetSeconds: 30,
        averageSkill: 0.8,
        activities: {
          water: { completed: true, presetSeconds: 10, skill: null },
          sun: { completed: true, presetSeconds: 10, skill: null },
          fertilizer: { completed: true, presetSeconds: 10, skill: null },
        },
        rewardPreview: {
          available: true,
          xp: 15,
          apples: 0,
          treeGrowth: 0,
          income: { base: 10, bonus: 9, total: 19 },
        },
        claim: {
          claimed: false,
          claimedAt: null,
          xp: 0,
          treeGrowth: 0,
          income: { base: 0, bonus: 0, total: 0 },
        },
      }),
    ).toBe(
      computeEconomyV3TreeGrowth({
        water: { presetSeconds: 10, skill: 0.8 },
        sun: { presetSeconds: 10, skill: 0.8 },
        fertilizer: { presetSeconds: 10, skill: 0.8 },
        longCareCycles: 0,
      }).awardedMm,
    );
  });

  it("v2 flow remains when v3 snapshot is absent", () => {
    expect(
      mayStartLegacyCareFromActivityCard({
        previewEnabled: true,
        v3Roots: null,
      }),
    ).toBe(true);
    expect(shouldShowV3CareShovel(null)).toBe(false);
    expect(resolveV3CareCycleRecovery(null)).toEqual({ type: "none" });
  });
});

describe("v3 Care cycle — GamePage / api wiring (7I)", () => {
  it("finish-cycle is wired once via finishV3CareCycleOnce", () => {
    expect(apiSrc).toContain('"/game/v3/care/finish-cycle"');
    expect(apiSrc).toContain("finishV3CareCycle:");
    expect(pageSrc).toContain("finishV3CareCycleOnce");
    expect(pageSrc).toContain("api.finishV3CareCycle()");
    expect(pageSrc.match(/api\.finishV3CareCycle\(\)/g)?.length).toBe(1);
  });

  it("claim-cycle is wired once via claimV3CareCycleOnce", () => {
    expect(apiSrc).toContain('"/game/v3/care/claim-cycle"');
    expect(apiSrc).toContain("claimV3CareCycle:");
    expect(pageSrc).toContain("claimV3CareCycleOnce");
    expect(pageSrc).toContain("api.claimV3CareCycle()");
    expect(pageSrc.match(/api\.claimV3CareCycle\(\)/g)?.length).toBe(1);
  });

  it("acknowledge-cycle clears UI after claim (or defers for reward queue)", () => {
    expect(apiSrc).toContain('"/game/v3/care/acknowledge-cycle"');
    expect(pageSrc).toContain("acknowledgeV3CareCycleOnce");
    expect(pageSrc).toContain("api.acknowledgeV3CareCycle()");
    expect(pageSrc).toContain("exitPostCareUiForNextCycle()");
    expect(pageSrc).toContain("skipUiExit");
    expect(pageSrc).toContain("handleGoToRewards({ ...scoresForQueue, visualApples: appleSprites })");
  });

  it("ready shovel uses handleV3CareShovelClick; rewardPreview from server", () => {
    expect(pageSrc).toContain("handleV3CareShovelClick");
    expect(pageSrc).toContain("shouldShowV3CareShovel");
    expect(pageSrc).toContain("shouldShowV3RewardPreview");
    expect(pageSrc).toContain("sessionScoresFromV3RewardPreview");
    expect(pageSrc).toContain("applyV3RewardPreviewToUi");
    // Status/reward line under «Уход» removed from player UI.
    expect(pageSrc).not.toContain("data-v3-care-reward-preview");
    expect(pageSrc).not.toContain("v3-activity-preview-status");
    // Stale shovel (debug clear) recovers once, then resets chrome — no silent no-op.
    expect(pageSrc).toContain('action === "none"');
    expect(pageSrc).toContain("Цикл ухода не готов");
  });

  it("auto-presses Care shovel after CARE_SHOVEL_AUTO_PRESS_MS if untouched", () => {
    expect(clientSrc).toContain("CARE_SHOVEL_AUTO_PRESS_MS = 60_000");
    expect(pageSrc).toContain("careShovelAutoPressTimerRef");
    expect(pageSrc).toContain("pressCareShovelRef");
    expect(pageSrc).toContain("CARE_SHOVEL_AUTO_PRESS_MS");
    expect(pageSrc).toContain("showCareShovelUi");
  });

  it("pending rewards come from claim response fields", () => {
    expect(pageSrc).toContain("pendingBaseReward: claimed.pendingBaseReward");
    expect(pageSrc).toContain("pendingBonusReward: claimed.pendingBonusReward");
    expect(pageSrc).toContain("playerXP: claimed.playerXp");
  });

  it("reuses existing handleGoToRewards animation queue after claim", () => {
    expect(pageSrc).toContain("handleGoToRewards({ ...scoresForQueue, visualApples: appleSprites })");
    expect(pageSrc).toContain("pendingXpRef.current = {");
    expect(pageSrc).toContain("setShowXpPopup(true)");
    expect(pageSrc).toContain("setShowGrowthAnim(true)");
    expect(pageSrc).toContain("setShowApples(true)");
    expect(pageSrc).toContain("claimApplesAndIncome");
  });

  it("F5 cycle recovery is wired for ready / finished / claimed", () => {
    expect(pageSrc).toContain("resolveV3CareCycleRecovery");
    expect(pageSrc).toContain('"show-shovel"');
    expect(pageSrc).toContain('"show-reward-preview"');
    expect(pageSrc).toContain('"acknowledge-cycle"');
    expect(pageSrc).toContain("enterV3CareShovelUi");
  });

  it("guards against double finish / claim", () => {
    expect(pageSrc).toContain("v3FinishCycleInFlightRef");
    expect(pageSrc).toContain("v3ClaimCycleInFlightRef");
    expect(pageSrc).toContain("v3AckCycleInFlightRef");
    expect(pageSrc).toMatch(
      /if \(v3FinishCycleInFlightRef\.current \|\| v3ClaimCycleInFlightRef\.current\)/,
    );
    expect(pageSrc).toContain("resolveV3CareShovelAction");
  });

  it("shovel finish chains claim in the same gesture", () => {
    expect(pageSrc).toContain('action === "finish-cycle"');
    expect(pageSrc).toContain("await finishV3CareCycleOnce()");
    expect(pageSrc).toContain("await claimV3CareCycleOnce()");
    expect(pageSrc).toContain("shouldShowV3RewardPreview(after)");
  });

  it("does not schedule activity ghost after v3 claim (avoids stuck ghost UI)", () => {
    const claimFn = pageSrc.match(
      /async function claimV3CareCycleOnce\([\s\S]*?\n  async function handleV3CareShovelClick/,
    );
    expect(claimFn?.[0] ?? "").not.toContain("setShowActivityGhost(true)");
  });

  it("shovel slot reserves fixed width so preview status cannot shift «Уход»", () => {
    const cssSrc = readFileSync(join(here, "../bank.css"), "utf8");
    expect(pageSrc).toContain("session-actions-care-shovel-slot");
    expect(pageSrc).toContain('data-care-shovel-slot="true"');
    expect(cssSrc).toContain(".session-actions-care-shovel-slot");
    expect(cssSrc).toMatch(
      /\.session-actions-care-shovel-slot\s*\{[\s\S]*?width:\s*var\(--action-btn-size/,
    );
    expect(cssSrc).toMatch(
      /\.v3-activity-preview-status\s*\{[\s\S]*?position:\s*absolute/,
    );
  });

  it("reward preview UI only applies when shouldShowV3RewardPreview", () => {
    expect(pageSrc).toContain(
      "if (!shouldShowV3RewardPreview(v3Roots))",
    );
    expect(pageSrc).toContain(
      "Happy path continues to claim in the same shovel gesture",
    );
  });

  it("after sun ack, sun slot is «Уход»; water/fertilizer stay (no trio converge)", () => {
    expect(pageSrc).not.toContain("shouldShowV3CareShovel(ack.v3Roots)");
    expect(pageSrc).toContain("shouldShowV3CareShovel");
    expect(pageSrc).toContain("shouldRenderV3SunAsShovel");
    expect(pageSrc).toContain("shouldRenderV3ActivityAsShovel");
    expect(pageSrc).toContain("shouldAutoAckV3CareActivity");
    expect(pageSrc).toContain("${btn.key}-shovel");
    expect(pageSrc).toContain("keepV3ActivityRowForShovel: useV3");
    expect(pageSrc).toContain("handleGoToProductionRewards");
    const finishFn =
      pageSrc.match(
        /async function finishV3CareActivityWithSkill\([\s\S]*?setV3PendingAck\(activity\)/,
      )?.[0] ?? "";
    expect(finishFn).not.toContain("handleGoToProductionRewards()");
    expect(finishFn).not.toContain("setGearProgressPulse");
    expect(finishFn).toContain("gearProgressHoldRef.current = gearMoved");
    const production =
      pageSrc.match(
        /function handleGoToProductionRewards\(\) \{[\s\S]*?growthTimeoutsRef\.current\.push\(coinTimer\)/,
      )?.[0] ?? "";
    expect(production).toContain('productionKind === "water"');
    expect(production).not.toContain("setActiveAnim(productionKind)");
    expect(production).not.toContain(
      'productionKind === "fertilizer" || productionKind === "water"',
    );
    expect(production).toContain("setShowWarehouseGearToken(true)");
    const flashAt = production.indexOf("setXpFlashAmount(payout.xp)");
    const scoresAt = production.indexOf("setSessionScores");
    expect(flashAt).toBeGreaterThan(-1);
    expect(scoresAt).toBeGreaterThan(-1);
    expect(scoresAt).toBeLessThan(flashAt);
    expect(pageSrc).toContain(
      "xpFlashAmount != null && xpFlashAmount > 0",
    );
    expect(pageSrc).not.toContain("sessionScores?.xp ?? xpFlashAmount");
    expect(pageSrc).toContain("handleWarehouseGearCollect");
    expect(pageSrc).toContain("playWarehouseGearProgressAward()");
    expect(pageSrc).toContain("playAppleProgressAward");
    expect(pageSrc).toContain("appleProgressUiHoldRef.current = true");
    expect(pageSrc).toContain("formatWarehouseGearAwardLabel");
    expect(production).toContain(
      'setRewardCoinHost(\n      productionKind === "fertilizer"\n        ? "warehouse"\n        : productionKind === "water"\n          ? "factory"\n          : "tree",\n    )',
    );
    expect(pageSrc).toContain("function playSunRewardAnim");
    const goToRewards =
      pageSrc.match(
        /function handleGoToRewards\([\s\S]*?setCareClicked\(true\)/,
      )?.[0] ?? "";
    expect(goToRewards).toContain("playSunRewardAnim()");
    const minigameDone =
      pageSrc.match(
        /async function handleMinigameComplete\([\s\S]*?const waterScore/,
      )?.[0] ?? "";
    expect(minigameDone).not.toContain("setActiveAnim(type)");
    expect(minigameDone).not.toContain("playSunRewardAnim");
    expect(pageSrc).toContain("function enterV3CareShovelUi");
    expect(pageSrc).toContain("function beginV3CareTrioConverge");
    expect(pageSrc).toContain("never split to trio.");
    expect(pageSrc).toContain("v3PostCareMute");
  });

  it("v3 shovel path does not replace the farm tutorial finish", () => {
    expect(pageSrc).toContain("finishV3FarmTutorial");
    expect(pageSrc).not.toContain("handleTutorialFinish");
    expect(pageSrc).toContain("useV3ActivityCards");
    expect(pageSrc).toContain("handleGoToRewards");
    expect(pageSrc).toContain("void handleV3CareShovelClick()");
  });

  it("Care errors use formatV3CareError + careSyncError (no raw HTTP on scene)", () => {
    expect(pageSrc).toContain("formatV3CareError");
    expect(pageSrc).toContain("setCareSyncError(friendly)");
    expect(pageSrc).toContain("setCareClicked(false)");
    expect(pageSrc).toContain("v2-care-sync-error");
    // Must not format status as "HTTP ${…}" in GamePage Care path.
    expect(pageSrc).not.toMatch(/HTTP \$\{/);
    expect(clientSrc).toContain(
      "Не удалось выполнить уход. Попробуйте ещё раз.",
    );
    expect(clientSrc).not.toMatch(/HTTP \$\{.*status/);
  });

  it("full cycle endpoints are wired: start → finish → ack → finish-cycle → claim → ack-cycle", () => {
    for (const path of [
      "/game/v3/care/start-activity",
      "/game/v3/care/finish-activity",
      "/game/v3/care/acknowledge-activity",
      "/game/v3/care/finish-cycle",
      "/game/v3/care/claim-cycle",
      "/game/v3/care/acknowledge-cycle",
    ]) {
      expect(apiSrc).toContain(`"${path}"`);
    }
    expect(pageSrc).toContain("handleStartV3CareActivity");
    expect(pageSrc).toContain("finishV3CareActivityWithSkill");
    expect(pageSrc).toContain("acknowledgeV3CareActivityOnce");
    expect(pageSrc).toContain("finishV3CareCycleOnce");
    expect(pageSrc).toContain("claimV3CareCycleOnce");
    expect(pageSrc).toContain("acknowledgeV3CareCycleOnce");
    expect(pageSrc).toContain("handleV3CareShovelClick");
  });
});
