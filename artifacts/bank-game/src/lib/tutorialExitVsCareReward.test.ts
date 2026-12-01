/**
 * Farm tutorial finishes only through finishV3FarmTutorial.
 * The old dismiss path must not call POST /game/tutorial/complete.
 * Regular Care claim (tutorialDone) must still call handleGoToRewards once.
 */

import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { tutorialLevelHudVisible } from "./tutorialFlow";

const here = dirname(fileURLToPath(import.meta.url));
const pageSrc = readFileSync(join(here, "../pages/GamePage.tsx"), "utf8");

function claimFnSrc(): string {
  return (
    pageSrc.match(
      /async function claimV3CareCycleOnce\([\s\S]*?\n  async function handleV3CareShovelClick/,
    )?.[0] ?? ""
  );
}

describe("tutorial exit vs Care reward animation", () => {
  it("1–4. farm tutorial finishes without the old complete or reward queue", () => {
    expect(pageSrc).toContain("async function finishV3FarmTutorial()");
    expect(pageSrc).toContain("await api.completeV3FarmTutorial()");
    expect(pageSrc).not.toContain("function handleTutorialDismiss()");
    expect(pageSrc).not.toContain("await api.tutorialComplete(");
    expect(pageSrc).not.toContain("handleVaultCapitalTransfer");
    expect(pageSrc).not.toContain("transferTutorialCapitalVault");
    expect(pageSrc).not.toContain("armTutorialV3Wait");
    const finishFn =
      pageSrc.match(
        /async function finishV3FarmTutorial\(\) \{[\s\S]*?\n  \}/,
      )?.[0] ?? "";
    expect(finishFn).toContain("setTutorialDone(true)");
    expect(finishFn).not.toContain("handleGoToRewards");
    expect(finishFn).not.toContain("claimV3CareCycle");
    expect(finishFn).not.toContain("handleV3CareShovelClick");
    expect(finishFn).not.toContain("active_balance");
    expect(finishFn).not.toContain("income_history");
  });

  it("5–11. tutorial claim runs XP + demo reward beat (no claimAll / handleGoToRewards)", () => {
    const claimFn = claimFnSrc();
    expect(claimFn).toContain("if (!tutorialDone)");
    expect(claimFn).toContain("Tutorial claim must not replay the live reward queue");
    expect(claimFn).not.toContain("await handleClaimAll(0)");
    expect(claimFn).not.toContain("handleClaimAll(");
    expect(claimFn).not.toContain("handleTutorialCareRewards");
    const tutBranch =
      claimFn.match(
        /if \(!tutorialDone\) \{[\s\S]*?return "ok"; \/\/ claim applied even if ack/,
      )?.[0] ?? "";
    expect(tutBranch.length).toBeGreaterThan(40);
    expect(tutBranch).not.toContain("handleGoToRewards");
    expect(tutBranch).not.toContain("handleClaimAll");
    expect(tutBranch).not.toContain("api.tutorialComplete");
    expect(pageSrc).toContain("setTutorialShowLevelBadge(true)");
    expect(pageSrc).toContain("tutorialShowLevelBadge");
    expect(pageSrc).toContain("scheduleTreeRewardAutoCollect");
    expect(pageSrc).toContain("playCoinIncomeFeedback");
    expect(pageSrc).toContain("field-income-popup");
    const appleClick =
      pageSrc.match(
        /function handleAppleClick\(appleIdx: number\) \{[\s\S]*?\n  \}/,
      )?.[0] ?? "";
    expect(appleClick).not.toContain("computeTutorialCompensation");
    expect(appleClick).not.toContain("balance: cur.balances.balance + amount");
    expect(appleClick).toContain("requestAnimationFrame");
    expect(pageSrc).toContain("setShowGrowthAnim(false)");
    expect(pageSrc).toContain("setShowXpPopup(false)");
    expect(pageSrc).toContain("setShowApples(false)");
    expect(pageSrc).toContain("setShowIncomePopup(false)");
    expect(pageSrc).toContain("pendingXpRef.current = null");
    expect(pageSrc).toContain("beginCareShovelDiverge()");
    expect(pageSrc).toContain("never split to trio.");
    expect(pageSrc).toContain("tutorialActivitiesExhausted");
    expect(pageSrc).toContain("showSpentActivityGhost");
  });



  it("tutorial chrome: gear stays available; sky close / apple / mm / level badges gated", () => {
    expect(pageSrc).toContain("v3-sky-hud-close-btn");
    expect(pageSrc).toContain(
      "Account buttons: first tutorial step and the main game.",
    );
    expect(pageSrc).toContain('data-field-settings="true"');
    const accountHost = pageSrc.indexOf('className="field-account-host"');
    expect(accountHost).toBeGreaterThan(-1);
    const accountBefore = pageSrc.slice(Math.max(0, accountHost - 600), accountHost);
    expect(accountBefore).not.toContain("tutorialDone || tutorialLeave");
    expect(pageSrc).toContain("showDailyReward={tutorialDone}");
    expect(pageSrc).toContain("dailyAvailable={visitRewardNotice}");
    const settingsSrc = readFileSync(
      join(here, "../components/SettingsWidget.tsx"),
      "utf8",
    );
    expect(settingsSrc).toContain("notice={dailyAvailable}");
    expect(pageSrc).toContain("tutorialDone || tutorialShowAppleBadge");
    expect(pageSrc).toContain("data-field-level-host=\"true\"");
    expect(pageSrc).toContain('data-vault-field-host="true"');
    expect(pageSrc).toContain("tutorialLevelHudVisible({");
    expect(pageSrc).toContain("playerXp: game.playerXP");
    expect(pageSrc).toContain("<LevelWidget");
    expect(pageSrc).toContain("VaultWidget");
    expect(pageSrc).toContain("setTutorialShowLevelBadge(true)");
  });

  it("12–16. regular Care claim still starts handleGoToRewards once", () => {
    const claimFn = claimFnSrc();
    expect(claimFn).toContain(
      "handleGoToRewards({ ...scoresForQueue, visualApples: appleSprites })",
    );
    expect(claimFn).toContain("Existing project sequence:");
    // Rewards must not be gated on acknowledge success.
    expect(claimFn).not.toContain("if (!acked)");
    expect(pageSrc).toContain("if (!tutorialDone) return;");
    expect(pageSrc).toContain("setShowXpPopup(true)");
    expect(pageSrc).toContain("setShowGrowthAnim(true)");
    expect(pageSrc).toContain("setShowMmPopup(true)");
    expect(pageSrc).toContain("setShowApples(true)");
    expect(pageSrc).toContain("claimApplesAndIncome");
    // Single call site for the queue after claim (not from tutorial exit).
    const goCalls =
      claimFn.split(
        "handleGoToRewards({ ...scoresForQueue, visualApples: appleSprites })",
      ).length - 1;
    expect(goCalls).toBe(1);
  });

  it("17. Farm finish and Care shovel use different handlers", () => {
    expect(pageSrc).toContain("finishV3FarmTutorial");
    expect(pageSrc).not.toContain("handleTutorialDismiss");
    expect(pageSrc).toContain("handleV3CareShovelClick");
    expect(pageSrc).not.toContain("handleTutorialCareRewards");
    // Shovel wiring: v3 always uses Care shovel handler (no silent tutorial-finish fallback).
    expect(pageSrc).toContain("void handleV3CareShovelClick()");
    expect(pageSrc).toContain("shouldRenderV3ActivityAsShovel");
    expect(pageSrc).toContain("confirmMetelkaShovel()");
    const pressFn =
      pageSrc.match(
        /pressCareShovelRef\.current = \(\) => \{[\s\S]*?handleGoToRewards\(\);\s*\}/,
      )?.[0] ?? "";
    expect(pressFn).toContain("if (useV3)");
    expect(pressFn).toContain("void handleV3CareShovelClick()");
    expect(pressFn).toContain('shouldRenderV3ActivityAsShovel("water"');
    expect(pressFn).toContain('shouldRenderV3ActivityAsShovel("fertilizer"');
    expect(pressFn).toContain("confirmMetelkaShovel()");
  });

  it("18. farm finish sets tutorialDone without rewriting capital", () => {
    const finishFn =
      pageSrc.match(
        /async function finishV3FarmTutorial\(\) \{[\s\S]*?\n  \}/,
      )?.[0] ?? "";
    expect(finishFn).toContain("await api.completeV3FarmTutorial()");
    expect(finishFn).toContain("setTutorialDone(true)");
    expect(finishFn).toContain("checkPendingAchievements()");
    expect(finishFn).not.toContain("api.tutorialComplete");
    expect(finishFn).not.toContain("setShowIncomePopup(true)");
    expect(finishFn).not.toContain("setShowGrowthAnim(true)");
    const doneIdx = finishFn.indexOf("setTutorialDone(true)");
    const completeIdx = finishFn.indexOf("await api.completeV3FarmTutorial()");
    expect(completeIdx).toBeGreaterThan(-1);
    expect(doneIdx).toBeGreaterThan(completeIdx);
  });
});

describe("tutorial level HUD restores from saved XP", () => {
  it("stays hidden before any XP, including level 1", () => {
    expect(
      tutorialLevelHudVisible({
        tutorialDone: false,
        sessionReveal: false,
        playerXp: 0,
      }),
    ).toBe(false);
    expect(
      tutorialLevelHudVisible({
        tutorialDone: false,
        sessionReveal: false,
        playerXp: "0",
      }),
    ).toBe(false);
  });

  it("returns after F5 once XP is stored, without a new session flag", () => {
    expect(
      tutorialLevelHudVisible({
        tutorialDone: false,
        sessionReveal: false,
        playerXp: 24,
      }),
    ).toBe(true);
  });

  it("stays up for the reward that is still playing and after the lesson", () => {
    expect(
      tutorialLevelHudVisible({
        tutorialDone: false,
        sessionReveal: true,
        playerXp: 0,
      }),
    ).toBe(true);
    expect(
      tutorialLevelHudVisible({
        tutorialDone: true,
        sessionReveal: false,
        playerXp: 0,
      }),
    ).toBe(true);
  });
});
