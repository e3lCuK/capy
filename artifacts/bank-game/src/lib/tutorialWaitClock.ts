/**
 * Drop leftover tutorial wait / fast-fill session keys.
 * finishV3FarmTutorial and account wipe still call these so an older
 * session cannot resume the retired energy-wait clock.
 */

export const TUTORIAL_WAIT_CLOCK_STORAGE_KEY = "rostok.v3.tutorialWaitClock";

export const TUTORIAL_FAST_FILL_USED_STORAGE_KEY =
  "rostok.v3.tutorialFastFillUsed";

function removeSessionKey(key: string): void {
  if (typeof sessionStorage === "undefined") return;
  try {
    sessionStorage.removeItem(key);
  } catch {
    /* ignore */
  }
}

export function clearTutorialWaitClock(): void {
  removeSessionKey(TUTORIAL_WAIT_CLOCK_STORAGE_KEY);
}

export function clearTutorialFastFillUsed(): void {
  removeSessionKey(TUTORIAL_FAST_FILL_USED_STORAGE_KEY);
}
