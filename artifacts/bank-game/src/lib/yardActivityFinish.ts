/**
 * Yard cleaning ends like the other activities: the play stays up, the
 * existing «Очищено» panel appears, and only a click on that panel claims.
 * The yard window does not open again, and it never grows a «Уход» button.
 */

export type YardActivitySurface =
  | "field"
  | "yard-window"
  | "activity"
  | "result-panel";

export function yardActivateLabel(): "Убраться" {
  return "Убраться";
}

/**
 * One surface at a time.
 * An active session hides the window. A claimable pending reward keeps the
 * result panel up through reload, a late finish, and a poll. The field
 * returns only after that reward is no longer claimable.
 */
export function resolveYardActivitySurface(input: {
  sessionActive: boolean;
  yardWindowRequested: boolean;
  pendingClaimable: boolean;
  /** Player closed the «Очищено» panel — coin drop is on the field until claim. */
  resultPanelDismissed?: boolean;
}): YardActivitySurface {
  if (input.sessionActive) return "activity";
  if (input.pendingClaimable && input.resultPanelDismissed !== true) {
    return "result-panel";
  }
  if (input.yardWindowRequested) return "yard-window";
  return "field";
}

/** Panel count. The server copy wins so a reload shows the same number. */
export function yardResultClearedCount(input: {
  pendingCleared: number | null | undefined;
  sessionCleared: number;
}): number {
  const pending = Number(input.pendingCleared);
  if (input.pendingCleared != null && Number.isFinite(pending) && pending >= 0) {
    return Math.floor(pending);
  }
  const session = Number(input.sessionCleared);
  if (!Number.isFinite(session) || session < 0) return 0;
  return Math.floor(session);
}

/**
 * Clicking the panel dismisses it and opens the field coin. A snapshot or a
 * slow API response must not skip the drop, and a second click while the panel
 * is closing must not run again.
 */
export function yardResultPanelClick(input: {
  surface: YardActivitySurface;
  claimBusy: boolean;
}): "claim" | "ignore" {
  if (input.surface !== "result-panel" || input.claimBusy) return "ignore";
  return "claim";
}
