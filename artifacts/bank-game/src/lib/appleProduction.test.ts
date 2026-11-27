import { describe, expect, it } from "vitest";
import {
  computeAppleProgress,
  computeSessionAppleAward,
  displayAppleProgressPercent,
  reconcilePolledAppleProgress,
  resolveClaimAppleProgress,
  resolvePersistedTreeStage,
  treeStageToVisualIndex,
} from "./appleProduction";

describe("apple production client mirror", () => {
  it("maps Stage I–V onto the five existing SVG indices", () => {
    expect(treeStageToVisualIndex(1)).toBe(0);
    expect(treeStageToVisualIndex(5)).toBe(4);
  });

  it("25s + 90% uses the warehouse scale; Skill 0 is zero; 5s ≠ 25s", () => {
    expect(computeAppleProgress({ T: 25, skill: 0.9, stage: 3 }).awardedPercent).toBe(
      150,
    );
    expect(computeAppleProgress({ T: 25, skill: 1, stage: 3 }).awardedPercent).toBeCloseTo(
      100 * (1 / 0.9) * 1.5,
      8,
    );
    expect(computeAppleProgress({ T: 25, skill: 0, stage: 3 }).awardedPercent).toBe(
      0,
    );
    expect(
      computeAppleProgress({ T: 5, skill: 0.9, stage: 1 }).awardedPercent,
    ).toBeCloseTo(20, 8);
  });

  it("session award splits whole apples from leftover percent", () => {
    const award = computeSessionAppleAward({
      T: 25,
      skill: 0.9,
      stage: 2,
      currentProgress: 40,
    });
    expect(award.wholeApples).toBe(1);
    expect(award.nextProgress).toBeCloseTo(65, 8);
    expect(displayAppleProgressPercent(award.nextProgress)).toBe(65);
  });

  it("claim leftover uses formula when server omits or zeros appleProgress", () => {
    expect(
      resolveClaimAppleProgress({
        claimedProgress: undefined,
        T: 10,
        skill: 0.57,
        stage: 1,
        currentProgress: 0,
      }),
    ).toBeCloseTo(25.333, 2);
    expect(
      resolveClaimAppleProgress({
        claimedProgress: 0,
        T: 10,
        skill: 0.57,
        stage: 1,
        currentProgress: 0,
      }),
    ).toBeCloseTo(25.333, 2);
    expect(
      resolveClaimAppleProgress({
        claimedProgress: 40,
        T: 10,
        skill: 0.57,
        stage: 1,
        currentProgress: 0,
      }),
    ).toBe(40);
  });

  it("poll keeps a just-claimed leftover instead of a stale 0", () => {
    const now = 1_700_000_000_000;
    expect(
      reconcilePolledAppleProgress({
        serverProgress: 0,
        localProgress: 25,
        holdProgress: 25,
        holdUntilMs: now + 10_000,
        nowMs: now,
      }),
    ).toBe(25);
    expect(
      reconcilePolledAppleProgress({
        serverProgress: 40,
        localProgress: 25,
        holdProgress: 25,
        holdUntilMs: now + 10_000,
        nowMs: now,
      }),
    ).toBe(40);
    expect(
      reconcilePolledAppleProgress({
        serverProgress: 0,
        localProgress: 25,
        holdProgress: 25,
        holdUntilMs: now - 1,
        nowMs: now,
      }),
    ).toBe(0);
  });

  it("live stage follows accumulated mm", () => {
    expect(
      resolvePersistedTreeStage({ treeStage: 1, treeGrowthMm: 900 }),
    ).toBe(5);
    expect(
      resolvePersistedTreeStage({ treeStage: 4, treeGrowthMm: 40 }),
    ).toBe(1);
  });
});

describe("tree Apple Progress UI", () => {
  it("shows leftover fill as an activity-sized button right of Care", async () => {
    const { readFileSync } = await import("node:fs");
    const { resolve } = await import("node:path");
    const pageSrc = readFileSync(
      resolve(__dirname, "../pages/GamePage.tsx"),
      "utf8",
    );
    const cssSrc = readFileSync(
      resolve(__dirname, "../bank.css"),
      "utf8",
    );
    const actionsIdx = pageSrc.indexOf('data-v3-sky-actions-slot="true"');
    const progressIdx = pageSrc.indexOf("data-v3-sky-apple-progress");
    const closeIdx = pageSrc.indexOf('data-v3-sky-hud-close="true"');
    const treeIdx = pageSrc.indexOf('className={`tree-wrapper');
    const worldIdx = pageSrc.indexOf('data-field-world="true"');
    const hudIdx = pageSrc.indexOf('data-field-hud="true"');
    expect(actionsIdx).toBeGreaterThan(-1);
    expect(progressIdx).toBeGreaterThan(actionsIdx);
    expect(closeIdx).toBeGreaterThan(progressIdx);
    expect(treeIdx).toBeGreaterThan(worldIdx);
    expect(treeIdx).toBeLessThan(hudIdx);
    expect(progressIdx).toBeGreaterThan(hudIdx);
    expect(pageSrc).not.toContain("data-tree-apple-progress");
    expect(pageSrc).toContain('hidden={viewMode !== "care"}');
    expect(pageSrc).toContain('hidden={viewMode !== "warehouse"}');
    expect(pageSrc).toContain("<Apple size={16}");
    expect(pageSrc).toContain("height: `${appleProgress}%`");
    expect(pageSrc).toContain("v3-sky-apple-progress-fill--animate");
    expect(pageSrc).toContain("persistAppleProgress(nextAppleProgress)");
    expect(pageSrc).toContain("if (appleProgress > 0) persistAppleProgress(appleProgress)");
    expect(pageSrc).toContain("function playAppleProgressAward");
    expect(pageSrc).toContain("setAppleProgressAnimate(true)");
    expect(pageSrc).toContain("setGearProgressAnimate(true)");
    expect(pageSrc).toContain("appleProgressUiHoldRef");
    expect(pageSrc).toContain("data-tree-reward-slot");
    expect(pageSrc).toContain('kind: isCoin ? "coin" : "apple"');
    expect(cssSrc).toContain(".tree-reward-coin-slot");
    expect(cssSrc).toMatch(
      /\.v3-sky-apple-progress\s*\{[\s\S]*?width:\s*var\(--action-btn-size/,
    );
    expect(cssSrc).toMatch(
      /\.v3-sky-apple-progress-fill\s*\{[\s\S]*?bottom:\s*0/,
    );
    expect(cssSrc).toMatch(
      /\.v3-sky-apple-progress-fill--animate\s*\{[\s\S]*?transition:\s*height/,
    );
    expect(cssSrc).toContain(".v3-sky-apple-progress[hidden]");
    expect(cssSrc).toMatch(
      /\.v3-sky-apple-progress\s*\{[\s\S]*?solid\s+#ffc107/,
    );
    expect(cssSrc).toContain(
      "color-mix(in srgb, #ffc107 42%, transparent)",
    );
    expect(cssSrc).toContain(".v3-sky-gear-progress-host[hidden]");
    expect(pageSrc).toContain("setTotalApples(claimed.totalApples)");
    expect(pageSrc).toContain("resolveCareAppleSpriteCount");
    expect(pageSrc).toContain("CARE_REWARD_TOKEN_RADIUS = 6");
    expect(pageSrc).toContain("resolveClaimAppleProgress");
    expect(pageSrc).toContain("reconcilePolledAppleProgress");
    expect(pageSrc).not.toContain("computeEconomyV3SunApples");
  });

  it("App hydrates leftover from GET or the F5 cache", async () => {
    const { readFileSync } = await import("node:fs");
    const { resolve } = await import("node:path");
    const appSrc = readFileSync(resolve(__dirname, "../App.tsx"), "utf8");
    expect(appSrc).toContain("hydrateAppleProgress(data.game!.appleProgress)");
  });
});
