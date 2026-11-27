/**
 * One accrual float at a time. The latest start replaces the previous
 * visual; a stale completion cannot hide the animation that replaced it.
 * Granting the reward stays outside this playback.
 */
export type RewardCreditKind = "coin" | "gear" | "apple" | "juice";

export type RewardCreditPlayback = {
  generation: number;
  kind: RewardCreditKind | null;
};

export const INITIAL_REWARD_CREDIT: RewardCreditPlayback = {
  generation: 0,
  kind: null,
};

export function startRewardCreditPlayback(
  current: RewardCreditPlayback,
  kind: RewardCreditKind,
): RewardCreditPlayback {
  return { generation: current.generation + 1, kind };
}

/** Natural end. Ignored when a newer animation already owns the slot. */
export function completeRewardCreditPlayback(
  current: RewardCreditPlayback,
  generation: number,
): RewardCreditPlayback {
  if (current.generation !== generation) return current;
  if (current.kind == null) return current;
  return { generation: current.generation, kind: null };
}

/** Leave the screen: drop the visual and invalidate in-flight timers. */
export function stopRewardCreditPlayback(
  current: RewardCreditPlayback,
): RewardCreditPlayback {
  return { generation: current.generation + 1, kind: null };
}

export function rewardCreditVisible(
  current: RewardCreditPlayback,
  kind: RewardCreditKind,
): boolean {
  return current.kind === kind;
}
