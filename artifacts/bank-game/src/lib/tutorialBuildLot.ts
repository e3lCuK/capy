/**
 * The next tutorial build lot stays hidden until the previous activity's
 * reward is confirmed and its existing credit animation has finished.
 * Vault and warehouse are not part of this gate.
 */

export const TUTORIAL_BUILD_LOT_FADE_MS = 700;

export type TutorialNextBuildLot = "tree" | "factory" | "dvorishche";

export function tutorialNextLotBlocked(input: {
  rewardsVisible: boolean;
  rewardAnimating: boolean;
  pendingReward: boolean;
}): boolean {
  return input.rewardsVisible || input.rewardAnimating || input.pendingReward;
}
