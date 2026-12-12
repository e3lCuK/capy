import type { GameStateResponse } from "@/lib/api";
import type { UserState } from "@/lib/engine";
import { applyEconomyV3FromServerGame } from "@/lib/v3Roots";

/** Page Visibility: only the foreground tab counts as a visit. */
export function isVisitTabVisible(visibilityState: string): boolean {
  return visibilityState === "visible";
}

/**
 * Whether to send a visit registration now.
 * Hidden, prerender, and a date already recorded or in flight do not send.
 */
export function shouldSendVisibleVisit(input: {
  visibilityState: string;
  localDate: string;
  recordedDate: string | null;
  inFlightDate: string | null;
}): boolean {
  if (!isVisitTabVisible(input.visibilityState)) return false;
  if (!input.localDate) return false;
  if (input.recordedDate === input.localDate) return false;
  if (input.inFlightDate === input.localDate) return false;
  return true;
}

/** Delay until the next local midnight. At least 250 ms so a retry cannot spin. */
export function msUntilNextLocalDay(now: Date): number {
  const next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  return Math.max(250, next.getTime() - now.getTime());
}

/**
 * While the tab stays visible, wait until the next local day.
 * While a visible registration is still missing, retry sooner.
 */
export function msUntilNextVisibleVisitCheck(
  now: Date,
  recordedDate: string | null,
  localDate: string,
): number {
  if (recordedDate === localDate) return msUntilNextLocalDay(now);
  return 5_000;
}

/** Copy the recorded series and the roots snapshot that carries the daily bonus. */
export function applyVisibleVisitToState(
  state: UserState,
  data: GameStateResponse,
): UserState {
  if (!data.game) return state;
  const streakDays =
    typeof data.game.streakDays === "number" && Number.isFinite(data.game.streakDays)
      ? data.game.streakDays
      : state.game.streakDays;
  const withStreak: UserState = {
    ...state,
    game: {
      ...state.game,
      streakDays,
    },
  };
  return applyEconomyV3FromServerGame(withStreak, data.game);
}
