import { describe, expect, it } from "vitest";
import {
  applyTutorialRewardMigrations,
  TUTORIAL_REWARD_COLUMN_SQL,
} from "./economy-v3-tutorial-reward-migration";
import {
  canArmTutorialSunCatch,
  classifyUnmatchedTutorialUpdate,
  canArmTutorialWaterReward,
  decideTutorialSunGrant,
  decideTutorialWarehouseGrant,
  decideTutorialWaterGrant,
} from "./economy-v3-tutorial-reward";

describe("tutorial reward decisions", () => {
  it("pays the warehouse lesson once and does not read a client flag", () => {
    expect(
      decideTutorialWarehouseGrant({
        alreadyCompleted: false,
        tutorialDone: false,
        lessonAt: null,
      }),
    ).toBe("grant");
    expect(
      decideTutorialWarehouseGrant({
        alreadyCompleted: false,
        tutorialDone: false,
        lessonAt: "2026-11-29T00:00:00.000Z",
      }),
    ).toBe("already_granted");
    expect(
      decideTutorialWarehouseGrant({
        alreadyCompleted: true,
        tutorialDone: false,
        lessonAt: null,
      }),
    ).toBe("replay");
    expect(
      decideTutorialWarehouseGrant({
        alreadyCompleted: false,
        tutorialDone: true,
        lessonAt: null,
      }),
    ).toBe("no_right");
    expect(
      decideTutorialWarehouseGrant({
        alreadyCompleted: false,
        tutorialDone: null,
        lessonAt: null,
      }),
    ).toBe("no_right");
  });

  it("pays the apple catch only when the server has opened it", () => {
    expect(
      decideTutorialSunGrant({
        alreadyCompleted: false,
        tutorialDone: false,
        readyAt: "2026-11-29T00:00:00.000Z",
        rewardAt: null,
      }),
    ).toBe("grant");
    expect(
      decideTutorialSunGrant({
        alreadyCompleted: false,
        tutorialDone: false,
        readyAt: null,
        rewardAt: null,
      }),
    ).toBe("no_right");
    expect(
      decideTutorialSunGrant({
        alreadyCompleted: false,
        tutorialDone: false,
        readyAt: "2026-11-29T00:00:00.000Z",
        rewardAt: "2026-11-29T00:01:00.000Z",
      }),
    ).toBe("already_granted");
    expect(
      decideTutorialSunGrant({
        alreadyCompleted: true,
        tutorialDone: false,
        readyAt: "2026-11-29T00:00:00.000Z",
        rewardAt: null,
      }),
    ).toBe("replay");
    expect(
      decideTutorialSunGrant({
        alreadyCompleted: false,
        tutorialDone: true,
        readyAt: "2026-11-29T00:00:00.000Z",
        rewardAt: null,
      }),
    ).toBe("no_right");
  });

  it("does not treat a zero-row update as a parallel payout", () => {
    expect(
      classifyUnmatchedTutorialUpdate({
        tutorialDone: false,
        grantAt: "2026-11-29T00:00:00.000Z",
      }),
    ).toBe("already_granted");
    expect(
      classifyUnmatchedTutorialUpdate({
        tutorialDone: true,
        grantAt: null,
      }),
    ).toBe("no_right");
    expect(
      classifyUnmatchedTutorialUpdate({
        tutorialDone: false,
        grantAt: null,
      }),
    ).toBe("not_parallel");
  });

  it("pays tutorial water only after the factory boost, once", () => {
    expect(
      decideTutorialWaterGrant({
        alreadyCompleted: false,
        tutorialDone: false,
        readyAt: "2026-11-29T00:00:00.000Z",
        rewardAt: null,
      }),
    ).toBe("grant");
    expect(
      decideTutorialWaterGrant({
        alreadyCompleted: false,
        tutorialDone: false,
        readyAt: null,
        rewardAt: null,
      }),
    ).toBe("no_right");
    expect(
      decideTutorialWaterGrant({
        alreadyCompleted: false,
        tutorialDone: false,
        readyAt: "2026-11-29T00:00:00.000Z",
        rewardAt: "2026-11-29T00:01:00.000Z",
      }),
    ).toBe("already_granted");
    expect(
      decideTutorialWaterGrant({
        alreadyCompleted: true,
        tutorialDone: false,
        readyAt: "2026-11-29T00:00:00.000Z",
        rewardAt: null,
      }),
    ).toBe("replay");
    expect(
      decideTutorialWaterGrant({
        alreadyCompleted: false,
        tutorialDone: true,
        readyAt: "2026-11-29T00:00:00.000Z",
        rewardAt: null,
      }),
    ).toBe("no_right");
  });

  it("opens the water lesson from the factory boost only after the apple catch is paid", () => {
    const base = {
      tutorialDone: false,
      sunRewardAt: "2026-11-29T00:00:00.000Z",
      readyAt: null,
      rewardAt: null,
    };
    expect(canArmTutorialWaterReward(base)).toBe(true);
    expect(canArmTutorialWaterReward({ ...base, sunRewardAt: null })).toBe(false);
    expect(
      canArmTutorialWaterReward({ ...base, readyAt: "2026-11-29T00:02:00.000Z" }),
    ).toBe(false);
    expect(
      canArmTutorialWaterReward({ ...base, rewardAt: "2026-11-29T00:03:00.000Z" }),
    ).toBe(false);
    expect(canArmTutorialWaterReward({ ...base, tutorialDone: true })).toBe(false);
  });

  it("opens the catch only after the warehouse lesson and the planted tree", () => {
    const base = {
      tutorialDone: false,
      sproutPlanted: true,
      lessonAt: "2026-11-29T00:00:00.000Z",
      readyAt: null,
      rewardAt: null,
    };
    expect(canArmTutorialSunCatch(base)).toBe(true);
    expect(canArmTutorialSunCatch({ ...base, lessonAt: null })).toBe(false);
    expect(canArmTutorialSunCatch({ ...base, sproutPlanted: false })).toBe(false);
    expect(
      canArmTutorialSunCatch({ ...base, rewardAt: "2026-11-29T00:01:00.000Z" }),
    ).toBe(false);
    expect(canArmTutorialSunCatch({ ...base, tutorialDone: true })).toBe(false);
  });
});

describe("tutorial reward columns are idempotent", () => {
  it("adds the reward marks and does not update rows", async () => {
    const joined = TUTORIAL_REWARD_COLUMN_SQL.join("\n");
    expect(joined).toContain("tutorial_warehouse_lesson_at");
    expect(joined).toContain("tutorial_sun_catch_ready_at");
    expect(joined).toContain("tutorial_sun_reward_at");
    expect(joined).toContain("tutorial_water_reward_ready_at");
    expect(joined).toContain("tutorial_water_reward_at");
    expect(joined).not.toContain("tutorial_legacy_open");
    expect(joined).not.toContain("UPDATE");
    const statements: string[] = [];
    const client = {
      async query(text: string) {
        statements.push(text);
        return { rows: [] };
      },
    };

    await applyTutorialRewardMigrations(client);
    await applyTutorialRewardMigrations(client);
    expect(statements).toEqual([
      ...TUTORIAL_REWARD_COLUMN_SQL,
      ...TUTORIAL_REWARD_COLUMN_SQL,
    ]);
  });
});
