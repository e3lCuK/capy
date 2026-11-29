import { describe, expect, it } from "vitest";
import {
  applyTutorialRewardMigrations,
  MARK_TUTORIAL_LEGACY_OPEN_SQL,
} from "./economy-v3-tutorial-reward-migration";
import {
  canArmTutorialSunCatch,
  classifyUnmatchedTutorialUpdate,
  decideTutorialSunGrant,
  decideTutorialWarehouseGrant,
  TUTORIAL_REWARD_LEGACY_MIGRATION_ID,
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

  it("opens the catch after the warehouse lesson or for one legacy account", () => {
    const base = {
      tutorialDone: false,
      sproutPlanted: true,
      legacyOpen: false,
      lessonAt: "2026-11-29T00:00:00.000Z",
      readyAt: null,
      rewardAt: null,
    };
    expect(canArmTutorialSunCatch(base)).toBe(true);
    expect(canArmTutorialSunCatch({ ...base, lessonAt: null })).toBe(false);
    expect(
      canArmTutorialSunCatch({ ...base, lessonAt: null, legacyOpen: true }),
    ).toBe(true);
    expect(canArmTutorialSunCatch({ ...base, sproutPlanted: false })).toBe(false);
    expect(
      canArmTutorialSunCatch({ ...base, rewardAt: "2026-11-29T00:01:00.000Z" }),
    ).toBe(false);
    expect(canArmTutorialSunCatch({ ...base, tutorialDone: true })).toBe(false);
  });
});

describe("tutorial legacy migration runs once", () => {
  it("marks only the first boot and leaves the mark SQL limited to tutorial_done = false", async () => {
    expect(MARK_TUTORIAL_LEGACY_OPEN_SQL).toContain("tutorial_done = FALSE");
    expect(MARK_TUTORIAL_LEGACY_OPEN_SQL).not.toContain("total_apples");
    expect(MARK_TUTORIAL_LEGACY_OPEN_SQL).not.toContain("active_balance");
    const statements: string[] = [];
    let legacyIdPresent = false;
    const client = {
      async query(text: string, params?: unknown[]) {
        statements.push(text);
        if (text.includes("INSERT INTO schema_migration_once")) {
          if (params?.[0] !== TUTORIAL_REWARD_LEGACY_MIGRATION_ID) {
            throw new Error("unexpected migration id");
          }
          if (legacyIdPresent) return { rows: [] };
          legacyIdPresent = true;
          return { rows: [{ id: params[0] }] };
        }
        return { rows: [] };
      },
    };

    const first = await applyTutorialRewardMigrations(client);
    const second = await applyTutorialRewardMigrations(client);
    expect(first.legacyMarked).toBe(true);
    expect(second.legacyMarked).toBe(false);
    const marks = statements.filter((sql) => sql.includes("tutorial_legacy_open = TRUE"));
    expect(marks).toHaveLength(1);
  });
});
