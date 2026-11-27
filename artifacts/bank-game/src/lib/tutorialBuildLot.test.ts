import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  TUTORIAL_BUILD_LOT_FADE_MS,
  tutorialNextLotBlocked,
} from "@/lib/tutorialBuildLot";

describe("tutorial next build lot", () => {
  it("stays blocked until the reward is confirmed and the credit animation is over", () => {
    expect(
      tutorialNextLotBlocked({
        rewardsVisible: true,
        rewardAnimating: false,
        pendingReward: false,
      }),
    ).toBe(true);
    expect(
      tutorialNextLotBlocked({
        rewardsVisible: false,
        rewardAnimating: true,
        pendingReward: false,
      }),
    ).toBe(true);
    expect(
      tutorialNextLotBlocked({
        rewardsVisible: false,
        rewardAnimating: false,
        pendingReward: true,
      }),
    ).toBe(true);
    expect(
      tutorialNextLotBlocked({
        rewardsVisible: false,
        rewardAnimating: false,
        pendingReward: false,
      }),
    ).toBe(false);
  });

  it("fades the whole stub in without moving it", () => {
    expect(TUTORIAL_BUILD_LOT_FADE_MS).toBeGreaterThanOrEqual(600);
    expect(TUTORIAL_BUILD_LOT_FADE_MS).toBeLessThanOrEqual(800);
    const css = readFileSync(join(import.meta.dirname, "../bank.css"), "utf8");
    const rule = css.slice(
      css.indexOf(".field-stub-host--arrive"),
      css.indexOf(".field-stub-host--arrive") + 700,
    );
    expect(rule).toContain("opacity: 0");
    expect(rule).toContain("700ms ease-in-out");
    expect(rule).toContain("tutorial-build-lot-in");
    const frames = css.slice(
      css.indexOf("@keyframes tutorial-build-lot-in"),
      css.indexOf("@keyframes tutorial-build-lot-in") + 180,
    );
    expect(frames).toContain("opacity: 0");
    expect(frames).toContain("opacity: 1");
    expect(frames).not.toContain("transform");
    expect(frames).not.toContain("scale");
  });
});
