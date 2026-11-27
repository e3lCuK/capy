/**
 * Account wipe still removes the retired compensation-window key.
 * The live game does not start or read that window.
 */

export const TUTORIAL_COMPENSATION_CLOCK_STORAGE_KEY =
  "rostok.v3.tutorialCompensationClock";

export function clearTutorialCompensationClock(): void {
  if (typeof sessionStorage === "undefined") return;
  try {
    sessionStorage.removeItem(TUTORIAL_COMPENSATION_CLOCK_STORAGE_KEY);
  } catch {
    /* ignore */
  }
}
