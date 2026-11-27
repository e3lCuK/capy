/**
 * Guards apple basket sync: Care reward credits must update state.game.totalApples
 * (not only React badge state), and claimAll must reconcile from server totalApples.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const pageSrc = readFileSync(
  resolve(__dirname, "../pages/GamePage.tsx"),
  "utf8",
);

describe("apple counter sync (Care reward wave)", () => {
  it("tracks applesCreditedThisWaveRef to avoid double-count", () => {
    expect(pageSrc).toContain("applesCreditedThisWaveRef");
    expect(pageSrc).toContain("applesCreditedThisWaveRef.current = 0");
    expect(pageSrc).toContain(
      "redsInWave - applesCreditedThisWaveRef.current",
    );
  });

  it("live red apple sprites do not change server/client apple balance", () => {
    expect(pageSrc).toContain("applesCreditedThisWaveRef.current += left");
    expect(pageSrc).toContain("applesCreditedThisWaveRef.current < redsInWave");
    const liveClick =
      pageSrc.match(
        /Income only — apples were already credited on sun claim[\s\S]*?if \(next\.length === appleCountRef\.current\)/,
      )?.[0] ?? "";
    expect(liveClick).not.toContain("setTotalApples(nextApples)");
    expect(liveClick).not.toContain("totalApples: nextApples");
    expect(pageSrc).toContain("setTotalApples(claimed.totalApples)");
    expect(pageSrc).toContain("applesFromV3CareScores");
    expect(pageSrc).toContain("resolveCareAppleSpriteCount");
  });

  it("handleClaimAll reconciles absolute totalApples from server", () => {
    const claim =
      pageSrc.match(
        /async function handleClaimAll\(applesCollected = 0\) \{[\s\S]*?\n  \}/,
      )?.[0] ?? "";
    expect(claim).toContain("result.totalApples");
    expect(claim).toContain("totalApples: claimedApples");
    expect(claim).toContain("setTotalApples(claimedApples)");
    expect(claim).toContain("applyObjectIncomeToFarmCapital");
    expect(claim).not.toContain("applyVaultIncomeToFarmCapital");
    expect(claim).not.toContain("(cur.balances.vaultBalance ?? 0) + total");
    // Coin / claimAll must not accrue tree mm (that is +мм accrual only).
    expect(claim).not.toContain("treeGrowthMM:");
    expect(claim).not.toContain("treeGrowthRemainder:");
  });

  it("claimApplesAndIncome credits apples only when creditRemainingApples is set", () => {
    const fn =
      pageSrc.match(
        /function claimApplesAndIncome\([\s\S]*?\n  \}/,
      )?.[0] ?? "";
    expect(fn).toContain("creditRemainingApples");
    expect(fn).toContain("redsToCredit");
    expect(fn).toContain("void handleClaimAll(0)");
    // Coin path must not always credit remaining reds.
    expect(fn).toMatch(
      /const creditRemainingApples = opts\?\.creditRemainingApples === true/,
    );
  });

  it("coin click does not request apple credit", () => {
    expect(pageSrc).toMatch(
      /\/\/ Income only[\s\S]*?claimApplesAndIncome\(\);/,
    );
    expect(pageSrc).not.toContain(
      "claimApplesAndIncome({ creditRemainingApples: true })",
    );
  });

  it("auto-collects remaining apples and coins 60s after they appear", () => {
    expect(pageSrc).toContain("TREE_REWARD_AUTO_COLLECT_MS");
    expect(pageSrc).toContain("scheduleTreeRewardAutoCollect");
    expect(pageSrc).toContain("autoCollectRemainingTreeRewards");
    expect(pageSrc).toContain("handleAppleClick(idx)");
    const showAppleHits = pageSrc.split("setShowApples(true)");
    expect(showAppleHits.length).toBeGreaterThanOrEqual(3);
    expect(pageSrc).toMatch(
      /setShowApples\(true\);\s*scheduleTreeRewardAutoCollect\(\);/,
    );
  });
});
