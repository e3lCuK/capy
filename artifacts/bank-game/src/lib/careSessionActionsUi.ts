import type { EconomyV2ExcessState, EconomyV3RootsState } from "@/lib/api";
import { isExcessCleaningMode } from "@/lib/excessCleaningCountdown";
import { isExcessResultAvailable } from "@/lib/excessResultUi";

export type CareActivityCompletedFlags = {
  water: boolean;
  sun: boolean;
  fertilizer: boolean;
};

/** True when Полив + Солнце + Удобрение are all done. */
export function allActivitiesDone(
  completed: CareActivityCompletedFlags | null | undefined,
): boolean {
  if (!completed) return false;
  return !!(completed.water && completed.sun && completed.fertilizer);
}

/**
 * Post-activities Care phase: trio finished, shovel «Уход» should appear
 * (or is animating in). Independent of Metelka / excess.
 */
export function isWaitingForCareShovel(input: {
  allActivitiesDone: boolean;
  showCompletionStage: boolean;
  showCareButton: boolean;
  showActivityGhost: boolean;
}): boolean {
  if (input.showCareButton || input.showCompletionStage || input.showActivityGhost) {
    return true;
  }
  return input.allActivitiesDone;
}

/** When the shovel «Уход» itself should render (after merge animation). */
export function shouldShowCareShovelButton(input: {
  showCareButton: boolean;
  showRewards: boolean;
}): boolean {
  return input.showCareButton && !input.showRewards;
}

/**
 * Active ordinary Care cycle (including all-done awaiting shovel) must beat Metelka.
 * Accumulated excess alone must not interrupt this cycle.
 */
export function careCycleBlocksMetelka(input: {
  careInProgress: boolean;
  allActivitiesDone: boolean;
  showCompletionStage: boolean;
  showCareButton: boolean;
  showActivityGhost: boolean;
  /** Unclaimed Care pending — claim via «Уход», not Metelka. */
  hasUnclaimedPending: boolean;
}): boolean {
  if (input.careInProgress || input.allActivitiesDone) return true;
  if (
    input.showCompletionStage ||
    input.showCareButton ||
    input.showActivityGhost
  ) {
    return true;
  }
  if (input.hasUnclaimedPending) return true;
  return false;
}

export type CareReadyRowMode =
  | "care"
  | "metelka"
  | "cleaning"
  | "result";

/**
 * Ready-row (`CareActionsRow`) vs post-care ghost / shovel.
 * Yard view never mounts the Care trio — Metelka stays even during income flash.
 */
export function shouldMountCareReadyRow(input: {
  dvorishcheMode: boolean;
  warehouseMode?: boolean;
  factoryMode?: boolean;
  vaultMode?: boolean;
  sessionUiActive: boolean;
  showCompletionStage: boolean;
  showRewards: boolean;
  showSpentActivityGhost: boolean;
  showCareShovelUi: boolean;
  v3ServerWantsCareShovel: boolean;
  tutorialCompleteStep: boolean;
  /**
   * v3: «Уход» is the sun slot on the Care field (only sun after tutorial).
   * Keep this row through claim/rewards — never swap to the legacy shovel→trio
   * split (that would flash water + fertilizer on the tree field).
   */
  keepV3ActivityRowForShovel?: boolean;
}): boolean {
  if (input.vaultMode) return false;
  if (input.dvorishcheMode || input.warehouseMode || input.factoryMode) {
    return true;
  }
  if (input.keepV3ActivityRowForShovel) {
    return !input.sessionUiActive;
  }
  return (
    !input.sessionUiActive &&
    !input.showCompletionStage &&
    !input.showRewards &&
    !input.showSpentActivityGhost &&
    !input.showCareShovelUi &&
    !input.v3ServerWantsCareShovel &&
    !input.tutorialCompleteStep
  );
}

/** Ready-row (`CareActionsRow`) mode. Metelka in the yard; Care otherwise. */
export function resolveCareReadyRowMode(input: {
  excess?: EconomyV2ExcessState | null;
  careBlocksMetelka: boolean;
  v3Roots?: EconomyV3RootsState | null;
  dvorishcheMode?: boolean;
}): CareReadyRowMode {
  const { excess, dvorishcheMode } = input;
  if (isExcessResultAvailable(excess)) return "result";
  if (isExcessCleaningMode(excess)) return "cleaning";
  if (dvorishcheMode) return "metelka";
  return "care";
}

/**
 * Leave post-care chrome only after the rewards flow started (`showRewards`),
 * once pending is cleared. Do NOT exit merely because pending is 0 when
 * `showCompletionStage` opens (short income window can yield 0₽) — that was
 * wiping «Уход» and letting Metelka steal the row.
 *
 * Also wait until the capital +₽ flash finishes — exiting while
 * `showIncomePopup` is up unmounts muted activity cubes and they blink active.
 */
export function shouldExitPostCareUi(input: {
  tutorialDone: boolean;
  pendingBase: number;
  pendingBonus: number;
  showCompletionStage: boolean;
  showActivityGhost: boolean;
  showCareButton: boolean;
  showRewards: boolean;
  /** Keep spent/muted cubes mounted for the income flash beat. */
  showIncomePopup?: boolean;
}): boolean {
  if (!input.tutorialDone) return false;
  if (input.pendingBase !== 0 || input.pendingBonus !== 0) return false;
  if (!input.showRewards) return false;
  if (input.showIncomePopup) return false;
  return (
    input.showCompletionStage ||
    input.showActivityGhost ||
    input.showCareButton ||
    input.showRewards
  );
}

/** F5: restore shovel path whenever the cycle is fully done (even if 0 pending). */
export function shouldRestoreCareShovelOnRecovery(input: {
  allCompleted: boolean;
  hasUnclaimedPending: boolean;
}): boolean {
  return input.allCompleted || input.hasUnclaimedPending;
}

/**
 * Last tree token is an income coin only when Care actually paid ₽.
 * Free energy (K=0 / debug add without capital) must not spawn a coin.
 */
export function careRewardIncomeCoinSlots(
  base: number,
  bonus: number = 0,
): number {
  const money =
    Math.max(0, Number(base) || 0) + Math.max(0, Number(bonus) || 0);
  return money > 0 ? 1 : 0;
}
