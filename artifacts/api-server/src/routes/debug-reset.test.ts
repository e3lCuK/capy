import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { calcPlayerLevel } from "../services/economy-v2-care-xp";
import { confirmedTutorialResetAward } from "../services/debug-tutorial-reset-award";

const here = dirname(fileURLToPath(import.meta.url));
const resetSrc = readFileSync(join(here, "debug-reset.ts"), "utf8");

describe("confirmedTutorialResetAward", () => {
  it("1. a fresh tutorial with nothing credited stays at 0 ₽ and 0 XP", () => {
    expect(
      confirmedTutorialResetAward({ activeEarned: 0, playerXp: 0 }),
    ).toEqual({ money: 0, xp: 0 });
    expect(
      confirmedTutorialResetAward({ activeEarned: null, playerXp: null }),
    ).toEqual({ money: 0, xp: 0 });
  });

  it("2–3. an unclaimed coin is not part of the credited balance", () => {
    expect(
      confirmedTutorialResetAward({ activeEarned: "0", playerXp: "0" }),
    ).toEqual({ money: 0, xp: 0 });
  });

  it("4. a claimed minigame reward is the credited balance and XP", () => {
    expect(
      confirmedTutorialResetAward({ activeEarned: "1.00", playerXp: 5 }),
    ).toEqual({ money: 1, xp: 5 });
  });

  it("5. an interrupted attempt that never credited stays at the previous totals", () => {
    expect(
      confirmedTutorialResetAward({ activeEarned: 0, playerXp: 0 }),
    ).toEqual({ money: 0, xp: 0 });
  });

  it("6. several claimed rewards are the stored totals, not a fixed bonus", () => {
    expect(
      confirmedTutorialResetAward({ activeEarned: 3, playerXp: 10 }),
    ).toEqual({ money: 3, xp: 10 });
  });

  it("7. a second reset reads the same credited totals and does not add them again", () => {
    const first = confirmedTutorialResetAward({
      activeEarned: 3,
      playerXp: 10,
    });
    const second = confirmedTutorialResetAward({
      activeEarned: first.money,
      playerXp: first.xp,
    });
    expect(second).toEqual(first);
    expect(calcPlayerLevel(second.xp)).toBe(calcPlayerLevel(10));
  });

  it("drops the old debug ruble that was inserted without any gameplay", () => {
    expect(
      confirmedTutorialResetAward({
        activeEarned: 1,
        playerXp: 0,
        history: [{ amount: 1, type: "tutorial" }],
      }),
    ).toEqual({ money: 0, xp: 0 });
  });

  it("keeps a claimed ruble recorded as a minigame payout", () => {
    expect(
      confirmedTutorialResetAward({
        activeEarned: 1,
        playerXp: 0,
        history: [{ amount: 1, type: "base" }],
      }),
    ).toEqual({ money: 1, xp: 0 });
    expect(
      confirmedTutorialResetAward({
        activeEarned: 1,
        playerXp: 0,
        history: [{ amount: 1, type: "tutorial", kind: "credited" }],
      }),
    ).toEqual({ money: 1, xp: 0 });
  });

  it("8. money without XP, and XP without money, stay independent", () => {
    expect(
      confirmedTutorialResetAward({ activeEarned: 2, playerXp: 0 }),
    ).toEqual({ money: 2, xp: 0 });
    expect(
      confirmedTutorialResetAward({ activeEarned: 0, playerXp: 8 }),
    ).toEqual({ money: 0, xp: 8 });
  });
});

describe("debug reset-tutorial route", () => {
  it("writes the credited totals and does not grant a default ruble", () => {
    const handler = resetSrc.slice(
      resetSrc.indexOf('"/game/debug/reset-tutorial"'),
    );
    expect(handler).toContain("confirmedTutorialResetAward");
    expect(handler).toContain("SELECT active_earned FROM accounts");
    expect(handler).toContain("SELECT player_xp FROM game_state");
    expect(handler).toContain("SELECT amount, type, kind FROM income_history");
    expect(handler).toContain("capital + award.money");
    expect(handler).toContain("award.money");
    expect(handler).toContain("award.xp");
    expect(handler).not.toContain("capital + 1");
    expect(handler).toContain("1, 0, 0, 0");
    expect(handler).not.toContain("1, 0, 1, 0");
    expect(handler).not.toContain("VALUES ($1, 1, 'tutorial'");
    expect(handler).not.toContain("metelka_pending");
    expect(handler).not.toContain("pending_base_reward +");
  });
});
