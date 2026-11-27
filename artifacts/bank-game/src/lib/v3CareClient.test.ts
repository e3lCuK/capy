import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import type { EconomyV3RootsState } from "./api";
import { normalizeEconomyV3RootsSnapshot } from "./v3Roots";
import {
  CARE_BLOCKED_BY_METELKA_HINT,
  canStartV3CareActivity,
  careBlockedByMetelka,
  formatV3CareError,
  isV3CareSessionBlocking,
  isV3RootCollectionIncomplete,
  minigameScoreToV3Skill,
  coerceMinigameSkillScore,
  computeV3ActivityXp,
  resolveV3ProductionActivityXp,
  careActivityResultHasVisibleReward,
  parseV3CareActivityResult,
  resolveV3CareRecovery,
  resolveV3CareStartPresetSeconds,
  resolveV3CareWindowActivate,
  careCycleRewardQueueKey,
  resolveCareShovelAutoPressKey,
  shouldEnqueueCareCycleReward,
  isTutorialSettledCareCycle,
  stepCareShovelAutoPress,
  IDLE_CARE_SHOVEL_AUTO_PRESS,
  CARE_SHOVEL_AUTO_PRESS_MS,
  V3_CARE_ACK_THIS_HINT,
  V3_CARE_NEED_SECONDS_HINT,
  ROOTS_COLLECTION_INCOMPLETE_HINT,
} from "./v3CareClient";
import { mayStartLegacyCareFromActivityCard } from "./v3ActivityCards";
import { resolveV3CareMinigameDurationSec } from "./tutorialFlow";

const here = dirname(fileURLToPath(import.meta.url));
const pageSrc = readFileSync(join(here, "../pages/GamePage.tsx"), "utf8");
const apiSrc = readFileSync(join(here, "api.ts"), "utf8");
const fallingSrc = readFileSync(
  join(here, "../components/FallingGameWater.tsx"),
  "utf8",
);
const sunSrc = readFileSync(join(here, "../components/ClickGameSun.tsx"), "utf8");
const fertSrc = readFileSync(
  join(here, "../components/FertilizerMatchGame.tsx"),
  "utf8",
);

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
      water: { seconds: 12, capacitySeconds: 20, playable: true },
      sun: { seconds: 8, capacitySeconds: 20, playable: true },
      fertilizer: { seconds: 15, capacitySeconds: 20, playable: true },
    },
    careAvailability: {
      water: { reserveSeconds: 12, playable: true, maxPresetSeconds: 12 },
      sun: { reserveSeconds: 8, playable: true, maxPresetSeconds: 8 },
      fertilizer: { reserveSeconds: 15, playable: true, maxPresetSeconds: 15 },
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
      accumulating: true,
    },
    ...overrides,
  };
  const snap = normalizeEconomyV3RootsSnapshot(raw);
  if (!snap) throw new Error("expected snap");
  return snap;
}

describe("computeV3ActivityXp / resolveV3ProductionActivityXp", () => {
  it("matches server formula round((Skill / 100) × (5 + 95 × T / 25))", () => {
    expect(computeV3ActivityXp(25, 0)).toBe(0);
    expect(computeV3ActivityXp(5, 0.5)).toBe(12);
    expect(computeV3ActivityXp(5, 1)).toBe(24);
    expect(computeV3ActivityXp(10, 1)).toBe(43);
    expect(computeV3ActivityXp(15, 1)).toBe(62);
    expect(computeV3ActivityXp(20, 1)).toBe(81);
    expect(computeV3ActivityXp(25, 1)).toBe(100);
    expect(computeV3ActivityXp(10, 0.5)).toBe(22);
    expect(computeV3ActivityXp(5, 0)).toBe(0);
  });

  it("reads live session skill, then journal; sun is 0", () => {
    const snap = baseV3({
      careSession: {
        active: false,
        activity: "fertilizer",
        presetSeconds: 10,
        startedAt: "2026-07-23T10:00:00.000Z",
        finishedAt: "2026-07-23T10:00:12.000Z",
        status: "completed",
        skill: 0.8,
      },
      careCycle: {
        ...baseV3().careCycle,
        activities: {
          ...baseV3().careCycle.activities,
          fertilizer: { completed: true, presetSeconds: 10, skill: 0.8 },
        },
      },
    });
    expect(
      resolveV3ProductionActivityXp({ activity: "fertilizer", v3Roots: snap }),
    ).toBe(34);
    expect(
      resolveV3ProductionActivityXp({ activity: "sun", v3Roots: snap }),
    ).toBe(0);
    expect(pageSrc).toContain("resolveV3ProductionActivityXp");
    expect(pageSrc).not.toMatch(
      /productionPayoutRef\.current = \{\s*xp:\s*0,/,
    );
    expect(pageSrc).toContain("fillRewardRefsFromCareResult");
    expect(pageSrc).toContain("careSession.result");
    expect(pageSrc).not.toContain(
      "base: Math.max(0, Number(g.pendingBaseReward)",
    );
  });
});

describe("minigameScoreToV3Skill", () => {
  it("maps 0…100 score to skill 0…1", () => {
    expect(minigameScoreToV3Skill(0)).toBe(0);
    expect(minigameScoreToV3Skill(50)).toBe(0.5);
    expect(minigameScoreToV3Skill(100)).toBe(1);
    expect(minigameScoreToV3Skill(83)).toBe(0.83);
    expect(minigameScoreToV3Skill(-5)).toBe(0);
    expect(minigameScoreToV3Skill(140)).toBe(1);
    expect(minigameScoreToV3Skill(NaN)).toBe(0);
    expect(coerceMinigameSkillScore(undefined)).toBe(0);
    expect(coerceMinigameSkillScore("nope")).toBe(0);
  });

  it("does not invent a 40/50 skill default when the minigame score is missing", () => {
    expect(pageSrc).toContain("coerceMinigameSkillScore(skillScore)");
    expect(pageSrc).not.toContain("? skillScore : 40");
    expect(pageSrc).not.toMatch(/recovery\.skill[\s\S]{0,180}: 50;/);
    expect(fallingSrc).not.toContain("timeSkill");
    expect(sunSrc).not.toContain("timeSkill");
    expect(fertSrc).not.toContain("timeSkill");
  });
});

describe("resolveV3CareStartPresetSeconds / canStart", () => {
  it("GamePage allows Care after any single root collect", () => {
    expect(pageSrc).toContain("keepV3ActivityRowForShovel");
    expect(pageSrc).toContain("shouldRenderV3SunAsShovel");
    expect(pageSrc).toContain("shouldRenderV3ActivityAsShovel");
    expect(pageSrc).toContain("shouldAutoAckV3CareActivity");
    expect(pageSrc).not.toContain("rootsCollectionLocked");
    expect(pageSrc).toContain("activitiesInteractionLocked");
    expect(pageSrc).toContain("ROOTS_COLLECTION_INCOMPLETE_HINT");
    expect(pageSrc).toMatch(
      /isV3ActivityButtonVisuallyLocked\(\s*v3Card,\s*false\s*\)/,
    );
    expect(pageSrc).toContain("v3PostCareMute");
    expect(pageSrc).toContain("shouldThemeV3ActivityButton(v3Card)");
  });

  it("uses server maxPresetSeconds — not a local invention", () => {
    const snap = baseV3();
    expect(resolveV3CareStartPresetSeconds("water", snap)).toBe(12);
    expect(resolveV3CareStartPresetSeconds("sun", snap)).toBe(8);
    expect(resolveV3CareStartPresetSeconds("fertilizer", snap)).toBe(15);
  });

  it("a 30s server preset still starts a 25s activity", () => {
    const snap = baseV3({
      reserves: {
        water: { seconds: 30, capacitySeconds: 30, playable: true },
        sun: { seconds: 0, capacitySeconds: 30, playable: false },
        fertilizer: { seconds: 0, capacitySeconds: 30, playable: false },
      },
      careAvailability: {
        water: { reserveSeconds: 30, playable: true, maxPresetSeconds: 30 },
        sun: { reserveSeconds: 0, playable: false, maxPresetSeconds: 0 },
        fertilizer: { reserveSeconds: 0, playable: false, maxPresetSeconds: 0 },
      },
    });
    expect(resolveV3CareStartPresetSeconds("water", snap)).toBe(25);
  });

  it("4s not startable; 5s+ playable is startable after root trio", () => {
    const low = baseV3({
      reserves: {
        water: { seconds: 4, capacitySeconds: 20, playable: false },
        sun: { seconds: 0, capacitySeconds: 20, playable: false },
        fertilizer: { seconds: 0, capacitySeconds: 20, playable: false },
      },
      careAvailability: {
        water: { reserveSeconds: 4, playable: false, maxPresetSeconds: 0 },
        sun: { reserveSeconds: 0, playable: false, maxPresetSeconds: 0 },
        fertilizer: { reserveSeconds: 0, playable: false, maxPresetSeconds: 0 },
      },
    });
    expect(
      canStartV3CareActivity({ activity: "water", v3Roots: low, busy: false }),
    ).toBe(false);

    const ok = baseV3({
      reserves: {
        water: { seconds: 5, capacitySeconds: 20, playable: true },
        sun: { seconds: 0, capacitySeconds: 20, playable: false },
        fertilizer: { seconds: 0, capacitySeconds: 20, playable: false },
      },
      careAvailability: {
        water: { reserveSeconds: 5, playable: true, maxPresetSeconds: 5 },
        sun: { reserveSeconds: 0, playable: false, maxPresetSeconds: 0 },
        fertilizer: { reserveSeconds: 0, playable: false, maxPresetSeconds: 0 },
      },
    });
    expect(isV3RootCollectionIncomplete(ok)).toBe(false);
    expect(
      canStartV3CareActivity({
        activity: "water",
        v3Roots: ok,
        busy: false,
        factoryLoadedApples: 3,
        factoryStage: 1,
      }),
    ).toBe(true);
    expect(
      canStartV3CareActivity({ activity: "water", v3Roots: ok, busy: true }),
    ).toBe(false);
  });

  it("5s reserve starts Care when the playable flag is still false", () => {
    const snap = baseV3({
      reserves: {
        water: { seconds: 0, capacitySeconds: 20, playable: false },
        sun: { seconds: 0, capacitySeconds: 20, playable: false },
        fertilizer: { seconds: 5, capacitySeconds: 20, playable: false },
      },
      careAvailability: {
        water: { reserveSeconds: 0, playable: false, maxPresetSeconds: 0 },
        sun: { reserveSeconds: 0, playable: false, maxPresetSeconds: 0 },
        fertilizer: { reserveSeconds: 5, playable: false, maxPresetSeconds: 0 },
      },
    });
    expect(resolveV3CareStartPresetSeconds("fertilizer", snap)).toBe(5);
    expect(
      canStartV3CareActivity({
        activity: "fertilizer",
        v3Roots: snap,
        busy: false,
      }),
    ).toBe(true);
  });

  it("mid transfer-trio does not block Care when that reserve is playable", () => {
    const mid = baseV3({
      reserves: {
        water: { seconds: 5, capacitySeconds: 20, playable: true },
        sun: { seconds: 0, capacitySeconds: 20, playable: false },
        fertilizer: { seconds: 0, capacitySeconds: 20, playable: false },
      },
      careAvailability: {
        water: { reserveSeconds: 5, playable: true, maxPresetSeconds: 5 },
        sun: { reserveSeconds: 0, playable: false, maxPresetSeconds: 0 },
        fertilizer: { reserveSeconds: 0, playable: false, maxPresetSeconds: 0 },
      },
      generation: {
        ...baseV3().generation,
        frozenAt: "2026-07-23T12:00:00.000Z",
        insuranceDeadlineAt: "2026-07-23T12:01:00.000Z",
        firstTransferredRoot: "water",
        transferredRoots: ["water"],
      },
    });
    expect(isV3RootCollectionIncomplete(mid)).toBe(true);
    expect(
      canStartV3CareActivity({
        activity: "water",
        v3Roots: mid,
        busy: false,
        factoryLoadedApples: 3,
        factoryStage: 1,
      }),
    ).toBe(true);
    expect(formatV3CareError({
      status: 409,
      code: "roots_collection_incomplete",
      message: "Collect energy from all roots before starting Care",
    })).toBe(ROOTS_COLLECTION_INCOMPLETE_HINT);

    // Stale full transfer list without freeze must not keep Care grey.
    const staleFull = baseV3({
      generation: {
        ...baseV3().generation,
        frozenAt: null,
        transferredRoots: ["water", "sun", "fertilizer"],
      },
    });
    expect(isV3RootCollectionIncomplete(staleFull)).toBe(false);
    expect(
      canStartV3CareActivity({
        activity: "water",
        v3Roots: staleFull,
        busy: false,
        factoryLoadedApples: 3,
        factoryStage: 1,
      }),
    ).toBe(true);
  });

  it("busy / active session / completed sun cycle activity blocks start", () => {
    const active = baseV3({
      careSession: {
        active: true,
        activity: "water",
        presetSeconds: 5,
        startedAt: "2026-07-23T12:00:00.000Z",
        finishedAt: null,
        status: "active",
        skill: null,
      },
    });
    expect(isV3CareSessionBlocking(active)).toBe(true);
    expect(
      canStartV3CareActivity({
        activity: "sun",
        v3Roots: active,
        busy: false,
      }),
    ).toBe(false);

    const done = baseV3({
      careCycle: {
        ...baseV3().careCycle,
        activities: {
          water: { completed: true, presetSeconds: 5, skill: 0.5 },
          sun: { completed: true, presetSeconds: 5, skill: 0.5 },
          fertilizer: { completed: false, presetSeconds: null, skill: null },
        },
      },
    });
    expect(
      canStartV3CareActivity({
        activity: "water",
        v3Roots: done,
        busy: false,
        factoryLoadedApples: 3,
        factoryStage: 1,
      }),
    ).toBe(true);
    expect(
      canStartV3CareActivity({
        activity: "sun",
        v3Roots: done,
        busy: false,
      }),
    ).toBe(false);
  });

  it("careBlockedByMetelka: only an active Metelka session blocks Care", () => {
    const snap = baseV3();
    expect(careBlockedByMetelka({ v3Roots: snap })).toBe(false);
    expect(
      careBlockedByMetelka({
        excess: {
          excessSeconds: 12,
          excessAvailable: true,
          excessPresetSeconds: 10,
          excessElapsedMs: 0,
          excessFinanciallyValid: false,
          session: {
            active: false,
            startedAt: null,
            sourceSeconds: null,
            sourceElapsedMs: null,
            capital: null,
            presetSeconds: null,
            rate: null,
            webCount: null,
            layoutSeed: null,
            webs: [],
          },
        } as any,
        v3Roots: snap,
      }),
    ).toBe(false);

    const locked = baseV3({
      metelkaCycle: {
        rootsFull: true,
        required: true,
        completedForCycle: false,
        transferLocked: true,
        careLocked: true,
        phase: "metelka_available",
      },
    });
    expect(careBlockedByMetelka({ v3Roots: locked })).toBe(true);
    expect(
      canStartV3CareActivity({
        activity: "water",
        v3Roots: locked,
        busy: false,
      }),
    ).toBe(false);
  });

  it("factory water needs 5 seconds of charge in tutorial and after it", () => {
    const ok = baseV3();
    expect(
      canStartV3CareActivity({
        activity: "water",
        v3Roots: ok,
        busy: false,
        tutorialDone: true,
        factoryLoadedApples: 0,
        factoryStage: 1,
      }),
    ).toBe(false);
    expect(
      canStartV3CareActivity({
        activity: "water",
        v3Roots: ok,
        busy: false,
        tutorialDone: false,
        factoryLoadedApples: 0,
        factoryStage: 1,
      }),
    ).toBe(false);
    expect(
      canStartV3CareActivity({
        activity: "water",
        v3Roots: ok,
        busy: false,
        tutorialDone: false,
        factoryLoadedApples: 0.4,
        factoryStage: 1,
      }),
    ).toBe(false);
    expect(
      canStartV3CareActivity({
        activity: "water",
        v3Roots: ok,
        busy: false,
        tutorialDone: true,
        factoryLoadedApples: 0.6,
        factoryStage: 1,
      }),
    ).toBe(true);
    expect(
      canStartV3CareActivity({
        activity: "water",
        v3Roots: ok,
        busy: false,
        tutorialDone: false,
        factoryLoadedApples: 3,
        factoryStage: 1,
      }),
    ).toBe(true);
    const shortEnergy = baseV3({
      reserves: {
        water: { seconds: 4, capacitySeconds: 20, playable: false },
        sun: { seconds: 0, capacitySeconds: 20, playable: false },
        fertilizer: { seconds: 0, capacitySeconds: 20, playable: false },
      },
      careAvailability: {
        water: { reserveSeconds: 4, playable: false, maxPresetSeconds: 0 },
        sun: { reserveSeconds: 0, playable: false, maxPresetSeconds: 0 },
        fertilizer: { reserveSeconds: 0, playable: false, maxPresetSeconds: 0 },
      },
    });
    expect(
      canStartV3CareActivity({
        activity: "water",
        v3Roots: shortEnergy,
        busy: false,
        factoryLoadedApples: 3,
        factoryStage: 1,
      }),
    ).toBe(false);
  });

  it("pending Metelka coin alone does not block Care", () => {
    expect(
      careBlockedByMetelka({
        excess: {
          excessAvailable: false,
          session: { active: false },
        } as any,
        v3Roots: baseV3({
          metelkaCycle: {
            rootsFull: true,
            required: false,
            completedForCycle: true,
            transferLocked: true,
            careLocked: false,
            phase: "metelka_pending_result",
          },
        }),
      }),
    ).toBe(false);
  });

  it("formatV3CareError maps metelka_required_before_care", () => {
    expect(
      formatV3CareError({
        status: 409,
        code: "metelka_required_before_care",
        message: "Clear excess",
      }),
    ).toBe(CARE_BLOCKED_BY_METELKA_HINT);
  });
});

describe("resolveV3CareRecovery (F5)", () => {
  it("F5 restores a 25s tutorial session instead of the day-1 preset", () => {
    const snap = baseV3({
      effectivePresetSeconds: 21,
      careSession: {
        active: true,
        activity: "water",
        presetSeconds: 25,
        startedAt: "2026-07-23T12:00:00.000Z",
        finishedAt: null,
        status: "active",
        skill: null,
      },
    });
    const recovery = resolveV3CareRecovery(snap);
    expect(recovery).toEqual({
      type: "open-minigame",
      activity: "water",
      presetSeconds: 25,
    });
    expect(
      resolveV3CareMinigameDurationSec(
        recovery.type === "open-minigame" ? recovery.presetSeconds : 0,
        false,
      ),
    ).toBe(25);
    const effect = pageSrc.slice(
      pageSrc.indexOf("F5 / reload: restore active minigame"),
      pageSrc.indexOf("Stage 7: the gear minigame"),
    );
    expect(effect).toContain("resolveV3CareRecovery");
    expect(effect).not.toContain("if (!tutorialDone) return;");
  });

  it("active session → open minigame with server preset (no re-start)", () => {
    const snap = baseV3({
      careSession: {
        active: true,
        activity: "sun",
        presetSeconds: 8,
        startedAt: "2026-07-23T12:00:00.000Z",
        finishedAt: null,
        status: "active",
        skill: null,
      },
    });
    expect(resolveV3CareRecovery(snap)).toEqual({
      type: "open-minigame",
      activity: "sun",
      presetSeconds: 8,
    });
  });

  it("completed session → await acknowledge (no reserve re-spend)", () => {
    const snap = baseV3({
      careSession: {
        active: false,
        activity: "fertilizer",
        presetSeconds: 10,
        startedAt: "2026-07-23T12:00:00.000Z",
        finishedAt: "2026-07-23T12:00:10.000Z",
        status: "completed",
        skill: 0.7,
      },
    });
    expect(resolveV3CareRecovery(snap)).toEqual({
      type: "await-acknowledge",
      activity: "fertilizer",
      skill: 0.7,
    });
  });

  it("restores a visible snapshot and ignores an empty or broken one", () => {
    const saved = {
      version: 1 as const,
      activity: "water" as const,
      presetSeconds: 7,
      skill: 0.5,
      xp: 24,
      income: { base: 0.02, bonus: 0.01, total: 0.03 },
      produced: { apples: 0, juice: 2, gears: 0 },
      stored: { apples: 0, juice: 1, gears: 0 },
      discarded: { apples: 0, juice: 1, gears: 0 },
      progress: { apple: 0, gear: 0, juice: 0.2 },
      treeGrowthAwarded: 0,
      treeGrowthRemainder: 0,
      playerXp: 24,
      playerLevel: 1,
    };
    expect(parseV3CareActivityResult(saved)?.discarded.juice).toBe(1);
    expect(careActivityResultHasVisibleReward(saved)).toBe(true);
    expect(
      careActivityResultHasVisibleReward(
        parseV3CareActivityResult({ version: 1, activity: "sun" }),
      ),
    ).toBe(false);
    const normalized = normalizeEconomyV3RootsSnapshot({
      enabled: true,
      careSession: {
        active: false,
        activity: "water",
        presetSeconds: 7,
        startedAt: null,
        finishedAt: null,
        status: "completed",
        skill: 0.5,
        result: saved,
      },
    });
    expect(normalized?.careSession.result?.stored.juice).toBe(1);
    expect(normalized?.careSession.result?.income.total).toBeCloseTo(0.03);
  });
});

describe("formatV3CareError (no raw HTTP in scene)", () => {
  it("never surfaces HTTP 500 / Internal server error text", () => {
    const msg = formatV3CareError({
      status: 500,
      message: "Internal server error",
      code: "internal",
    });
    expect(msg).toBe("Не удалось выполнить уход. Попробуйте ещё раз.");
    expect(msg).not.toMatch(/HTTP/i);
    expect(msg).not.toMatch(/500/);
    expect(msg).not.toMatch(/Internal server error/i);
  });

  it("maps common 409 codes to short Russian copy", () => {
    expect(
      formatV3CareError({
        status: 409,
        code: "insufficient_reserve",
        message: "not enough",
      }),
    ).toMatch(/запасе|энерг/i);
    expect(
      formatV3CareError({
        status: 409,
        code: "pending_rewards",
        message: "pending",
      }),
    ).toMatch(/награду/i);
    // Must NOT confuse reward_preview / session_pending with unclaimed money.
    expect(
      formatV3CareError({
        status: 409,
        code: "reward_preview_unavailable",
        message: "reward preview unavailable",
      }),
    ).not.toMatch(/награду/i);
    expect(
      formatV3CareError({
        status: 409,
        code: "activity_session_pending",
        message: "activity session pending",
      }),
    ).not.toMatch(/награду/i);
  });

  it("network / missing status stays neutral", () => {
    expect(formatV3CareError(new Error("Failed to fetch"))).toBe(
      "Не удалось выполнить уход. Попробуйте ещё раз.",
    );
  });
});

describe("GamePage v3 Care wiring (7H)", () => {
  it("Water/Sun/Fertilizer call startV3CareActivity with server preset", () => {
    expect(apiSrc).toContain('"/game/v3/care/start-activity"');
    expect(apiSrc).toContain('"/game/v3/care/finish-activity"');
    expect(apiSrc).toContain('"/game/v3/care/acknowledge-activity"');
    expect(pageSrc).toContain("handleStartV3CareActivity");
    expect(pageSrc).toContain("api.startV3CareActivity");
    expect(pageSrc).toContain("resolveV3CareStartPresetSeconds");
    expect(pageSrc).toContain("api.finishV3CareActivity");
    expect(pageSrc).toContain("api.acknowledgeV3CareActivity");
    expect(pageSrc).toContain("minigameScoreToV3Skill");
  });

  it("v2 start is not used when v3 card path is active", () => {
    expect(
      mayStartLegacyCareFromActivityCard({
        previewEnabled: true,
        v3Roots: baseV3(),
      }),
    ).toBe(false);
    const mapBlock = pageSrc.slice(
      pageSrc.indexOf('label: "Вода"'),
      pageSrc.indexOf("data-v3-activity-can-start"),
    );
    expect(mapBlock).toContain("handleStartV3CareActivity");
    expect(mapBlock).toContain("handleStartSession(btn.key)");
    expect(mapBlock.indexOf("handleStartV3CareActivity")).toBeLessThan(
      mapBlock.indexOf("handleStartSession(btn.key)"),
    );
  });

  it("object window closes on activity start; rewards follow the closed overlay", () => {
    expect(pageSrc).toContain("const closeObjectWindow =");
    expect(pageSrc).toContain("if (closeObjectWindow) setSkyHudClosed(true)");
    expect(pageSrc).toContain(
      "if (tutorialDoneRef.current) setSkyHudClosed(true)",
    );
    const startFn = pageSrc.slice(
      pageSrc.indexOf("async function handleStartV3CareActivity"),
      pageSrc.indexOf("async function finishV3CareActivityWithSkill"),
    );
    const failedStart = startFn.slice(
      startFn.lastIndexOf("} catch"),
      startFn.indexOf("} finally", startFn.lastIndexOf("} catch")),
    );
    expect(failedStart).toContain("if (closeObjectWindow) revealSkyHud()");
    const reveal = pageSrc.slice(
      pageSrc.indexOf("function revealSkyHud()"),
      pageSrc.indexOf("function enterFieldMode"),
    );
    expect(reveal).toContain("setSkyHudClosed(false)");
    const finishTail = pageSrc.slice(
      pageSrc.indexOf("setV3PendingAck(activity);"),
      pageSrc.indexOf("return true;", pageSrc.indexOf("setV3PendingAck(activity);")),
    );
    expect(finishTail).toContain('activity === "water" || activity === "fertilizer"');
    expect(finishTail).not.toContain("!skyHudClosed");
  });

  it("finish success path leads to acknowledge; finish error does not", () => {
    expect(pageSrc).toContain("finishV3CareActivityWithSkill");
    expect(pageSrc).toContain("acknowledgeV3CareActivityOnce");
    expect(pageSrc).toContain("setV3PendingFinish");
    expect(pageSrc).toContain("setV3PendingAck(activity)");
    expect(pageSrc).toContain("setV3PendingAck(null)");
    // On finish error: pending finish kept, ack cleared
    expect(pageSrc).toMatch(
      /setV3PendingFinish\(\{[\s\S]*?setV3PendingAck\(null\)/,
    );
  });

  it("duration comes from careSession.presetSeconds even during tutorial", () => {
    expect(pageSrc).toContain("v3CarePresetSeconds");
    expect(pageSrc).toContain("v3MinigameDurationSec");
    expect(pageSrc).toContain("resolveV3CareMinigameDurationSec");
    expect(pageSrc).toContain("resolveV3CareRecovery");
    expect(pageSrc).toContain('"open-minigame"');
    expect(pageSrc).toContain('"await-acknowledge"');
    const sunDur = pageSrc.slice(
      pageSrc.indexOf("<ClickGameSun"),
      pageSrc.indexOf("<FertilizerMatchGame"),
    );
    expect(sunDur).toContain("useV3");
    expect(sunDur).toContain("v3MinigameDurationSec");
    expect(sunDur).not.toMatch(
      /durationSec=\{\s*!tutorialDone\s*\?\s*TUTORIAL_ACTIVITY_DURATION_SEC/,
    );
  });

  it("without v3 snapshot legacy start remains available", () => {
    expect(
      mayStartLegacyCareFromActivityCard({
        previewEnabled: true,
        v3Roots: null,
      }),
    ).toBe(true);
  });

  it("keeps the «Уход» auto-press timer across roots refresh", () => {
    expect(pageSrc).toContain("resolveCareShovelAutoPressKey");
    const effect = pageSrc.slice(
      pageSrc.indexOf("const careShovelAutoKey"),
      pageSrc.indexOf("Leftover sessions that already reached"),
    );
    expect(effect).toContain("CARE_SHOVEL_AUTO_PRESS_MS");
    expect(effect).toContain(
      "[careShovelAutoKey, careClicked, merging, careDiverging]",
    );
    expect(effect).toContain("resolveCareShovelAutoPressKey");
  });

  it("does not open the object window when a completed session is restored", () => {
    const recovery = pageSrc.slice(
      pageSrc.indexOf("F5 / reload: restore active minigame"),
      pageSrc.indexOf("Stage 7: the gear minigame was already started"),
    );
    expect(recovery).toContain("await-acknowledge");
    expect(recovery).not.toContain("setSkyHudClosed(false)");
    const ack = pageSrc.slice(
      pageSrc.indexOf("async function acknowledgeV3CareActivityOnce"),
      pageSrc.indexOf("function beginV3CareTrioConverge"),
    );
    expect(ack).not.toContain("setShowApples(false)");
    expect(ack).not.toContain("setShowWarehouseGearToken(false)");
    expect(ack).not.toContain("setShowFactoryJuiceToken(false)");
    expect(ack).not.toContain("stopRewardCredits(");
  });
});

describe("care shovel auto-press survives root polls", () => {
  function pendingFertilizer(progress: number) {
    return baseV3({
      generation: {
        ...baseV3().generation,
        progress,
        accumulating: true,
      },
      careSession: {
        active: false,
        activity: "fertilizer",
        presetSeconds: 21,
        startedAt: "2026-11-25T14:10:00.000Z",
        finishedAt: "2026-11-25T14:16:00.257Z",
        status: "completed",
        skill: 0,
        result: null,
      },
    });
  }

  it("root polls every 5s do not postpone the single press", () => {
    const first = pendingFertilizer(0);
    const key = resolveCareShovelAutoPressKey({
      showLegacyShovel: false,
      useV3: true,
      tutorialDone: true,
      v3Roots: first,
      metelkaShovel: false,
    });
    expect(key).toBe("ack:fertilizer:2026-11-25T14:16:00.257Z");

    let clock = IDLE_CARE_SHOVEL_AUTO_PRESS;
    const armed = stepCareShovelAutoPress({ clock, key, nowMs: 0 });
    expect(armed.fire).toBe(false);
    expect(armed.clock.armedAtMs).toBe(0);
    clock = armed.clock;

    for (let poll = 1; poll <= 11; poll += 1) {
      const nextKey = resolveCareShovelAutoPressKey({
        showLegacyShovel: false,
        useV3: true,
        tutorialDone: true,
        v3Roots: pendingFertilizer(poll / 100),
        metelkaShovel: false,
      });
      expect(nextKey).toBe(key);
      const step = stepCareShovelAutoPress({
        clock,
        key: nextKey,
        nowMs: poll * 5_000,
      });
      expect(step.fire).toBe(false);
      expect(step.clock.armedAtMs).toBe(0);
      expect(step.clock.fired).toBe(false);
      clock = step.clock;
    }

    const due = stepCareShovelAutoPress({
      clock,
      key,
      nowMs: CARE_SHOVEL_AUTO_PRESS_MS,
    });
    expect(due.fire).toBe(true);
    expect(due.clock.armedAtMs).toBe(0);
    const later = stepCareShovelAutoPress({
      clock: due.clock,
      key,
      nowMs: CARE_SHOVEL_AUTO_PRESS_MS + 5_000,
    });
    expect(later.fire).toBe(false);
  });

  it("does not arm the lesson sun shovel, and does not reclaim it after the lesson", () => {
    const ready = baseV3({
      careCycle: {
        ...baseV3().careCycle,
        startedAt: "2026-11-27T15:00:00.000Z",
        status: "ready",
        readyToFinish: true,
        allCompleted: true,
        activities: {
          ...baseV3().careCycle.activities,
          sun: { completed: true, presetSeconds: 10, skill: 1 },
        },
      },
    });
    expect(
      resolveCareShovelAutoPressKey({
        showLegacyShovel: false,
        useV3: true,
        tutorialDone: false,
        v3Roots: ready,
        metelkaShovel: false,
      }),
    ).toBe("");
    expect(
      resolveCareShovelAutoPressKey({
        showLegacyShovel: false,
        useV3: true,
        tutorialDone: true,
        v3Roots: ready,
        metelkaShovel: false,
        tutorialSettledCycleStartedAt: "2026-11-27T15:00:00.000Z",
      }),
    ).toBe("");
    expect(
      resolveCareShovelAutoPressKey({
        showLegacyShovel: false,
        useV3: true,
        tutorialDone: true,
        v3Roots: ready,
        metelkaShovel: false,
      }),
    ).toContain("sun:ready:");
    expect(
      isTutorialSettledCareCycle(
        "2026-11-27T15:00:00.000Z",
        "2026-11-27T15:00:00.000Z",
      ),
    ).toBe(true);
    expect(
      isTutorialSettledCareCycle("2026-11-27T16:00:00.000Z", "2026-11-27T15:00:00.000Z"),
    ).toBe(false);
  });
});

function completedSession(
  activity: "water" | "sun" | "fertilizer",
): EconomyV3RootsState["careSession"] {
  return {
    active: false,
    activity,
    presetSeconds: 21,
    startedAt: "2026-11-25T14:10:00.000Z",
    finishedAt: "2026-11-25T14:16:00.000Z",
    status: "completed",
    skill: 0,
    result: null,
  };
}

describe("resolveV3CareWindowActivate after debug collect", () => {
  it("enables apple and warehouse at 21s when no session is pending", () => {
    const collected = baseV3({
      reserves: {
        water: { seconds: 0, capacitySeconds: 25, playable: false },
        sun: { seconds: 21, capacitySeconds: 25, playable: false },
        fertilizer: { seconds: 21, capacitySeconds: 25, playable: false },
      },
      careAvailability: {
        water: { reserveSeconds: 0, playable: false, maxPresetSeconds: 0 },
        sun: { reserveSeconds: 0, playable: false, maxPresetSeconds: 0 },
        fertilizer: { reserveSeconds: 0, playable: false, maxPresetSeconds: 0 },
      },
    });
    for (const activity of ["sun", "fertilizer"] as const) {
      expect(
        canStartV3CareActivity({
          activity,
          v3Roots: collected,
          busy: false,
          tutorialDone: true,
        }),
      ).toBe(true);
      expect(
        resolveV3CareWindowActivate({
          activity,
          v3Roots: collected,
          busy: false,
          tutorialDone: true,
        }),
      ).toEqual({ action: "start", disabled: false, hint: null });
      expect(resolveV3CareStartPresetSeconds(activity, collected)).toBe(21);
    }
  });

  it("keeps start disabled below 5s and names the shortage", () => {
    const short = baseV3({
      reserves: {
        water: { seconds: 0, capacitySeconds: 25, playable: false },
        sun: { seconds: 4, capacitySeconds: 25, playable: false },
        fertilizer: { seconds: 4, capacitySeconds: 25, playable: false },
      },
    });
    for (const activity of ["sun", "fertilizer"] as const) {
      expect(
        resolveV3CareWindowActivate({
          activity,
          v3Roots: short,
          busy: false,
          tutorialDone: true,
        }),
      ).toEqual({
        action: "start",
        disabled: true,
        hint: V3_CARE_NEED_SECONDS_HINT,
      });
    }
  });

  it("turns the finished activity into «Уход» and explains the other window", () => {
    const pending = baseV3({
      reserves: {
        water: { seconds: 0, capacitySeconds: 25, playable: false },
        sun: { seconds: 21, capacitySeconds: 25, playable: true },
        fertilizer: { seconds: 21, capacitySeconds: 25, playable: true },
      },
      careAvailability: {
        water: { reserveSeconds: 0, playable: false, maxPresetSeconds: 0 },
        sun: { reserveSeconds: 21, playable: true, maxPresetSeconds: 21 },
        fertilizer: { reserveSeconds: 21, playable: true, maxPresetSeconds: 21 },
      },
      careSession: completedSession("fertilizer"),
      careCycle: {
        ...baseV3().careCycle,
        status: null,
        startedAt: null,
      },
    });
    expect(
      canStartV3CareActivity({
        activity: "sun",
        v3Roots: pending,
        busy: false,
        tutorialDone: true,
      }),
    ).toBe(false);
    expect(
      resolveV3CareWindowActivate({
        activity: "sun",
        v3Roots: pending,
        busy: false,
        tutorialDone: true,
      }),
    ).toEqual({
      action: "start",
      disabled: true,
      hint: "Сначала нажмите «Уход» на складе.",
    });
    expect(
      resolveV3CareWindowActivate({
        activity: "fertilizer",
        v3Roots: pending,
        busy: false,
        tutorialDone: true,
      }),
    ).toEqual({
      action: "acknowledge",
      disabled: false,
      hint: V3_CARE_ACK_THIS_HINT,
    });

    const cleared = baseV3({
      ...pending,
      careSession: baseV3().careSession,
    });
    expect(
      resolveV3CareWindowActivate({
        activity: "sun",
        v3Roots: cleared,
        busy: false,
        tutorialDone: true,
      }).disabled,
    ).toBe(false);
    expect(
      resolveV3CareWindowActivate({
        activity: "fertilizer",
        v3Roots: cleared,
        busy: false,
        tutorialDone: true,
      }),
    ).toEqual({ action: "start", disabled: false, hint: null });
  });

  it("maps a completed-session start rejection to the «Уход» hint", () => {
    expect(
      formatV3CareError({
        status: 409,
        code: "activity_awaiting_acknowledge",
        message: "Acknowledge the completed Care activity before starting another",
      }),
    ).toBe("Сначала нажмите «Уход».");
  });
});

describe("claim-cycle already paid does not enqueue a reward", () => {
  const stored = {
    claimed: true,
    alreadyClaimed: true,
    xp: 100,
    treeGrowth: 25,
    apples: 1,
  };

  it("does not enqueue a stored award or a rejected claim", () => {
    const seen = new Set<string>();
    expect(
      shouldEnqueueCareCycleReward({
        ...stored,
        cycleKey: "cycle:2026-11-27T15:00:00.000Z",
        seenCycleKeys: seen,
      }),
    ).toBe(false);
    expect(
      shouldEnqueueCareCycleReward({
        claimed: false,
        alreadyClaimed: false,
        cycleKey: "cycle:2026-11-27T15:00:00.000Z",
        seenCycleKeys: seen,
      }),
    ).toBe(false);
    expect(seen.size).toBe(0);
  });

  it("enqueues one fresh cycle and ignores a second copy of the same id", () => {
    const key = careCycleRewardQueueKey({
      startedAt: "2026-11-27T15:00:00.000Z",
      finishedAt: "2026-11-27T15:01:00.000Z",
    });
    expect(key).toBe("cycle:2026-11-27T15:00:00.000Z");
    expect(careCycleRewardQueueKey({ startedAt: null, finishedAt: "later" })).toBe(
      "cycle-finished:later",
    );
    const seen = new Set<string>();
    expect(
      shouldEnqueueCareCycleReward({
        claimed: true,
        alreadyClaimed: false,
        cycleKey: key,
        seenCycleKeys: seen,
      }),
    ).toBe(true);
    seen.add(key);
    expect(
      shouldEnqueueCareCycleReward({
        claimed: true,
        alreadyClaimed: false,
        cycleKey: key,
        seenCycleKeys: seen,
      }),
    ).toBe(false);
    const other = careCycleRewardQueueKey({
      startedAt: "2026-11-27T16:00:00.000Z",
    });
    expect(
      shouldEnqueueCareCycleReward({
        claimed: true,
        alreadyClaimed: false,
        cycleKey: other,
        seenCycleKeys: seen,
      }),
    ).toBe(true);
  });

  it("claim handler returns before the spectacle when the award is not new", () => {
    const claimFn =
      pageSrc.match(
        /async function claimV3CareCycleOnce\([\s\S]*?\n  async function handleV3CareShovelClick/,
      )?.[0] ?? "";
    const gate = claimFn.indexOf("shouldEnqueueCareCycleReward");
    const queue = claimFn.indexOf(
      "handleGoToRewards({ ...scoresForQueue, visualApples: appleSprites })",
    );
    expect(gate).toBeGreaterThan(-1);
    expect(queue).toBeGreaterThan(gate);
    const skip = claimFn.slice(
      claimFn.indexOf("if (!enqueueReward)"),
      claimFn.indexOf("if (cycleKey) presentedCareCycleRewardKeysRef"),
    );
    expect(skip).toContain("return \"ok\"");
    expect(skip).not.toContain("handleGoToRewards");
    expect(skip).not.toContain("setShowXpPopup");
    expect(skip).not.toContain("playerXP:");
    const catchIdx = claimFn.lastIndexOf("} catch (err) {");
    expect(claimFn.slice(catchIdx)).not.toContain("handleGoToRewards");
  });
});
