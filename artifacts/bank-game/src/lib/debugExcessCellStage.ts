/**
 * Debug-only staging for "add excess seconds".
 *
 * The ledger and T(n) stay on the server. A small ledger step often does not
 * raise the visible column, so those seconds used to show up only as flask
 * progress while the cells stayed put. This stages the missing seconds into
 * the yard cells. The «Накоплено» bar still moves only when the player
 * collects a cell.
 */

import type { EconomyV2ExcessState } from "@/lib/api";
import { dvorishcheColumnLiveSeconds } from "@/components/v2/DvorishcheExcessColumn";
import { V3_VISUAL_SCALE_SECONDS } from "@/components/v2/EconomyV3RootSystem";

function columnLive(
  seconds: number,
  elapsedMs: number,
): number {
  const excess = {
    excessSeconds: Math.max(0, Number(seconds) || 0),
    excessElapsedMs: Math.max(0, Number(elapsedMs) || 0),
    session: { active: false },
  } as EconomyV2ExcessState;
  return dvorishcheColumnLiveSeconds(excess, elapsedMs);
}

/**
 * Seconds from a debug add that the column did not already gain.
 * 0 when the natural column already moved by the full add (empty ledger → 5).
 */
export function debugExcessSecondsMissingFromCells(input: {
  beforeSeconds: number;
  afterSeconds: number;
  beforeElapsedMs?: number;
  afterElapsedMs?: number;
  addedSeconds: number;
}): number {
  const before = columnLive(input.beforeSeconds, input.beforeElapsedMs ?? 0);
  const after = columnLive(input.afterSeconds, input.afterElapsedMs ?? 0);
  const gained = Math.max(0, after - before);
  const added = Math.max(0, Math.floor(Number(input.addedSeconds) || 0));
  return Math.max(0, added - gained);
}

/** Room left in the 25s row. Full cells accept nothing — the bar is not a sink. */
export function acceptDebugExcessCellSeconds(input: {
  naturalRemaining: number;
  alreadyStaged: number;
  incoming: number;
}): number {
  const natural = Math.max(0, Math.floor(Number(input.naturalRemaining) || 0));
  const staged = Math.max(0, Math.floor(Number(input.alreadyStaged) || 0));
  const room = Math.max(0, V3_VISUAL_SCALE_SECONDS - natural - staged);
  const incoming = Math.max(0, Math.floor(Number(input.incoming) || 0));
  return Math.min(room, incoming);
}

export function yardCellSeconds(input: {
  naturalRemaining: number;
  staged: number;
}): number {
  const natural = Math.max(0, Math.floor(Number(input.naturalRemaining) || 0));
  const staged = Math.max(0, Math.floor(Number(input.staged) || 0));
  return Math.min(V3_VISUAL_SCALE_SECONDS, natural + staged);
}

/**
 * A cell click spends the natural remainder first, then the debug stage.
 * Both parts are what the progress bar receives — and only on this click.
 */
export function splitDebugCellCollect(input: {
  naturalRemaining: number;
  staged: number;
  take: number;
}): { fromNatural: number; fromStaged: number; nextStaged: number } {
  const natural = Math.max(0, Math.floor(Number(input.naturalRemaining) || 0));
  const staged = Math.max(0, Math.floor(Number(input.staged) || 0));
  const take = Math.max(0, Math.floor(Number(input.take) || 0));
  const fromNatural = Math.min(take, natural);
  const fromStaged = Math.min(staged, Math.max(0, take - fromNatural));
  return {
    fromNatural,
    fromStaged,
    nextStaged: staged - fromStaged,
  };
}
