import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  completeRewardCreditPlayback,
  INITIAL_REWARD_CREDIT,
  rewardCreditVisible,
  startRewardCreditPlayback,
  stopRewardCreditPlayback,
  type RewardCreditKind,
  type RewardCreditPlayback,
} from "./rewardCreditPlayback";

const pageSrc = readFileSync(
  join(import.meta.dirname, "../pages/GamePage.tsx"),
  "utf8",
);

function play(
  kinds: RewardCreditKind[],
): RewardCreditPlayback {
  return kinds.reduce(
    (current, kind) => startRewardCreditPlayback(current, kind),
    INITIAL_REWARD_CREDIT,
  );
}

describe("reward credit playback", () => {
  it("plays one reward through and then clears it", () => {
    const started = startRewardCreditPlayback(INITIAL_REWARD_CREDIT, "coin");
    expect(rewardCreditVisible(started, "coin")).toBe(true);
    expect(rewardCreditVisible(started, "gear")).toBe(false);
    const done = completeRewardCreditPlayback(started, started.generation);
    expect(done.kind).toBeNull();
    expect(rewardCreditVisible(done, "coin")).toBe(false);
  });

  it("replaces a coin float with a gear float", () => {
    const coin = startRewardCreditPlayback(INITIAL_REWARD_CREDIT, "coin");
    const gear = startRewardCreditPlayback(coin, "gear");
    expect(gear.generation).toBe(coin.generation + 1);
    expect(rewardCreditVisible(gear, "gear")).toBe(true);
    expect(rewardCreditVisible(gear, "coin")).toBe(false);
  });

  it("replaces a gear float with a coin float", () => {
    const next = play(["gear", "coin"]);
    expect(rewardCreditVisible(next, "coin")).toBe(true);
    expect(rewardCreditVisible(next, "gear")).toBe(false);
  });

  it("keeps only the latest of three rapid rewards", () => {
    const next = play(["coin", "gear", "juice"]);
    expect(next.kind).toBe("juice");
    expect(rewardCreditVisible(next, "coin")).toBe(false);
    expect(rewardCreditVisible(next, "gear")).toBe(false);
    expect(rewardCreditVisible(next, "apple")).toBe(false);
  });

  it("ignores a stale completion after a newer reward starts", () => {
    const coin = startRewardCreditPlayback(INITIAL_REWARD_CREDIT, "coin");
    const gear = startRewardCreditPlayback(coin, "gear");
    const afterStale = completeRewardCreditPlayback(gear, coin.generation);
    expect(afterStale).toEqual(gear);
    expect(rewardCreditVisible(afterStale, "gear")).toBe(true);
    const finished = completeRewardCreditPlayback(gear, gear.generation);
    expect(finished.kind).toBeNull();
  });

  it("invalidates the previous generation when playback stops", () => {
    const coin = startRewardCreditPlayback(INITIAL_REWARD_CREDIT, "coin");
    const stopped = stopRewardCreditPlayback(coin);
    expect(stopped.kind).toBeNull();
    expect(stopped.generation).toBe(coin.generation + 1);
    expect(completeRewardCreditPlayback(stopped, coin.generation)).toEqual(
      stopped,
    );
  });
});

describe("reward credit wiring", () => {
  it("starts the shared playback before each accrual float", () => {
    for (const kind of ["coin", "gear", "apple", "juice"] as const) {
      expect(pageSrc).toContain(`beginRewardCredit("${kind}")`);
    }
    expect(pageSrc).toContain("key={rewardCreditEpoch}");
    expect(pageSrc).toContain("rewardCreditKind === \"coin\"");
    expect(pageSrc).toContain("progressGain={gearProgressGain}");
    expect(pageSrc).toContain("rewardCreditKind === \"apple\"");
    expect(pageSrc).toContain("rewardCreditKind === \"juice\"");
  });

  it("does not let a stale generation hide the current float", () => {
    const guards = pageSrc.match(
      /rewardCreditPlaybackRef\.current\.generation !== generation/g,
    );
    expect(guards?.length ?? 0).toBeGreaterThanOrEqual(4);
  });

  it("credits the coin and the gear before the float timer", () => {
    const claim = pageSrc.slice(
      pageSrc.indexOf("function claimApplesAndIncome"),
      pageSrc.indexOf("const REWARD_COLLECT_PULSE_MS"),
    );
    expect(claim.indexOf("playCoinIncomeFeedback")).toBeGreaterThan(-1);
    expect(claim.indexOf("void handleClaimAll(0)")).toBeGreaterThan(
      claim.indexOf("playCoinIncomeFeedback"),
    );
    const hide = pageSrc.slice(
      pageSrc.indexOf("function scheduleIncomePopupHide"),
      pageSrc.indexOf("function playCoinIncomeFeedback"),
    );
    expect(hide).not.toContain("handleClaimAll");
    const gearFlash = pageSrc.slice(
      pageSrc.indexOf("function flashWarehouseGearAwardPopup"),
      pageSrc.indexOf("function handleWarehouseGearCollect"),
    );
    expect(gearFlash).not.toContain("handleClaimAll");
    expect(gearFlash).not.toContain("commitState");

    const gear = pageSrc.slice(
      pageSrc.indexOf("function handleWarehouseGearCollect"),
      pageSrc.indexOf("function playFactoryJuiceProgressAward"),
    );
    expect(gear.indexOf("warehouseGearCollectedRef.current = true")).toBeLessThan(
      gear.indexOf("flashWarehouseGearAwardPopup"),
    );
    expect(gear).toContain("if (warehouseGearCollectedRef.current) return;");

    const apple = pageSrc.slice(
      pageSrc.indexOf("function handleAppleClick"),
      pageSrc.indexOf("function autoCollectRemainingTreeRewards"),
    );
    expect(apple.indexOf("collectedAppleIndicesRef.current.includes(appleIdx)")).toBeLessThan(
      apple.indexOf("claimApplesAndIncome"),
    );
  });

  it("stops playback when the window closes or the screen goes away", () => {
    expect(pageSrc).toContain("if (!wasClosed && skyHudClosed) stopRewardCredits();");
    expect(pageSrc).toContain("clearRewardCreditTimersRef.current()");
    const enter = pageSrc.slice(
      pageSrc.indexOf("function enterFieldMode"),
      pageSrc.indexOf("const [showDepositInfo"),
    );
    expect(enter).toContain("stopRewardCredits()");
    const clearCare = pageSrc.slice(
      pageSrc.indexOf("function clearCareRewardPresentationState"),
      pageSrc.indexOf("async function recoverCareFromServer"),
    );
    expect(clearCare).toContain("stopRewardCredits()");
  });
});
