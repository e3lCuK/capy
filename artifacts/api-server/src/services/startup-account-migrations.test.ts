import { describe, expect, it } from "vitest";
import {
  MARK_EXISTING_PLAYERS_TUTORIAL_DONE_SQL,
  PLANT_SPROUT_FOR_LIVE_ACCOUNTS_SQL,
  reconcileStartupAccounts,
  REPARK_MID_TUTORIAL_CAPITAL_SQL,
  STARTUP_ACCOUNT_RECONCILE_SQL,
  startupMoneyTotal,
  type StartupAccountRow,
  type StartupGameRow,
} from "./startup-account-migrations";

const played: StartupGameRow = {
  userId: "played",
  tutorialDone: false,
  lastSessionTime: 1_700_000_000_001,
  sproutPlanted: false,
};
const fresh: StartupGameRow = {
  userId: "fresh",
  tutorialDone: false,
  lastSessionTime: null,
  sproutPlanted: false,
};
const live: StartupGameRow = {
  userId: "live",
  tutorialDone: true,
  lastSessionTime: 1_700_000_000_000,
  sproutPlanted: true,
};

const accounts: StartupAccountRow[] = [
  { userId: "played", activeBalance: 80, vaultBalance: 0 },
  { userId: "fresh", activeBalance: 250, vaultBalance: 0 },
  { userId: "live", activeBalance: 140, vaultBalance: 0 },
];

describe("startup tutorial reconcile", () => {
  it("classifies played accounts before planting the sprout or parking the vault", () => {
    expect(STARTUP_ACCOUNT_RECONCILE_SQL[0]).toBe(
      MARK_EXISTING_PLAYERS_TUTORIAL_DONE_SQL,
    );
    expect(STARTUP_ACCOUNT_RECONCILE_SQL[1]).toBe(
      PLANT_SPROUT_FOR_LIVE_ACCOUNTS_SQL,
    );
    expect(STARTUP_ACCOUNT_RECONCILE_SQL[2]).toBe(
      REPARK_MID_TUTORIAL_CAPITAL_SQL,
    );
    expect(MARK_EXISTING_PLAYERS_TUTORIAL_DONE_SQL).toContain(
      "last_session_time IS NOT NULL",
    );
  });

  it("reaches the final rows on the first pass and does not move money again", () => {
    const beforeTotals = Object.fromEntries(
      accounts.map((row) => [row.userId, startupMoneyTotal(row)]),
    );
    const first = reconcileStartupAccounts([played, fresh, live], accounts);
    const second = reconcileStartupAccounts(first.games, first.accounts);

    expect(second).toEqual(first);

    const byUser = Object.fromEntries(
      first.games.map((row) => [row.userId, row]),
    );
    const money = Object.fromEntries(
      first.accounts.map((row) => [row.userId, row]),
    );

    expect(byUser.played).toMatchObject({
      tutorialDone: true,
      sproutPlanted: true,
    });
    expect(money.played).toEqual({
      userId: "played",
      activeBalance: 80,
      vaultBalance: 0,
    });

    expect(byUser.fresh).toMatchObject({
      tutorialDone: false,
      sproutPlanted: false,
    });
    expect(money.fresh).toEqual({
      userId: "fresh",
      activeBalance: 0,
      vaultBalance: 250,
    });

    expect(byUser.live).toEqual(live);
    expect(money.live).toEqual({
      userId: "live",
      activeBalance: 140,
      vaultBalance: 0,
    });

    for (const row of first.accounts) {
      expect(startupMoneyTotal(row)).toBe(beforeTotals[row.userId]);
    }
  });
});
