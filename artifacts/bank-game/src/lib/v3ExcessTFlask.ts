/**
 * Grey flask in the yard — countdown to the next excess T second.
 *
 * Ledger still mints 1 game-second per 12 min flask cycle (not capital).
 * Visible T on the column + Metelka button:
 *   1…5  — one flask cycle each (first five = 60 min)
 *   6…25 — T_excess(n), n = ledger/60
 *
 * Transfer onto Metelka does not reset the flask: owned T = max(live, reserve).
 */

import { resolveCountdownProgress } from "@/lib/v2Roots";
import {
  remainingMsInFinancialCycle,
  remainingWholeSecondsInFinancialCycle,
} from "@/lib/v3FinancialFlask";
import {
  V2_EXCESS_MIN_AVAILABLE_SECONDS,
  V2_EXCESS_PRESET_MAX,
  deriveExcessPresetSeconds,
  minExcessSecondsForPreset,
  normalizeExcessSeconds,
} from "@/lib/excessEconomyDerive";
import { V2_SECONDS_PER_ENERGY_AT_REFERENCE } from "@/lib/metelkaDebugRewardPreview";

/** Wall-clock seconds for +1 excess ledger second (grey flask cycle). */
export const EXCESS_LEDGER_WALL_SECONDS = V2_SECONDS_PER_ENERGY_AT_REFERENCE;

export type V3ExcessTFlaskDisplay = {
  kind: "excess-t";
  remainingSeconds: number;
  timeLabel: string;
  barProgress: number;
  cycleDurationSeconds: number;
  currentT: number;
  targetLedger: number | null;
};

function liveTFromLedger(ledger: number): number {
  if (ledger < 1) return 0;
  if (ledger < V2_EXCESS_MIN_AVAILABLE_SECONDS) return Math.floor(ledger);
  return deriveExcessPresetSeconds(ledger);
}

/** Seconds the player already holds (column leftover + Metelka reserve). */
export function excessFlaskOwnedSeconds(
  excessSeconds: number,
  reserveSeconds: number = 0,
): number {
  const ledger = normalizeExcessSeconds(excessSeconds);
  const live = liveTFromLedger(ledger);
  const reserve = Math.max(0, Math.floor(Number(reserveSeconds) || 0));
  return Math.max(live, reserve);
}

/**
 * Ledger needed for the next visible T (or next 1…5 second).
 * Owned T includes Metelka reserve so transfer does not restart the flask.
 * null when T is already 25.
 */
export function nextExcessTTargetLedger(
  excessSeconds: number,
  reserveSeconds: number = 0,
): number | null {
  const ledger = normalizeExcessSeconds(excessSeconds);
  const owned = excessFlaskOwnedSeconds(ledger, reserveSeconds);
  if (owned >= V2_EXCESS_PRESET_MAX) return null;
  if (owned < V2_EXCESS_MIN_AVAILABLE_SECONDS) {
    return owned + 1;
  }
  return minExcessSecondsForPreset(owned + 1);
}

/**
 * Ledger the grey flask already uses: stored seconds, or financial elapsed
 * when the seconds column lagged at 0 (2h45m t_excess → ~14s).
 */
export function excessDisplayLedgerSeconds(
  excessSeconds: number,
  elapsedMs: number = 0,
): number {
  const stored = normalizeExcessSeconds(excessSeconds);
  const fromTime =
    Math.max(0, Number(elapsedMs) || 0) / (EXCESS_LEDGER_WALL_SECONDS * 1000);
  if (stored >= 1) return Math.max(stored, fromTime);
  return Math.max(0, fromTime);
}

function bandStartLedger(
  excessSeconds: number,
  reserveSeconds: number = 0,
): number {
  const ledger = normalizeExcessSeconds(excessSeconds);
  const owned = excessFlaskOwnedSeconds(ledger, reserveSeconds);
  if (owned < V2_EXCESS_MIN_AVAILABLE_SECONDS) return owned;
  return minExcessSecondsForPreset(owned);
}

/** H:MM:SS from 1h up; days when ≥24h; M:SS below (same family as gold 12:00). */
export function formatExcessTCountdown(remainingSeconds: number): string {
  const s = Math.max(0, Math.floor(remainingSeconds));
  const hh = Math.floor(s / 3600);
  const mm = Math.floor((s % 3600) / 60);
  const ss = s % 60;
  if (hh >= 24) {
    const days = Math.floor(hh / 24);
    const h = hh % 24;
    return `${days}д ${String(h).padStart(2, "0")}:${String(mm).padStart(2, "0")}`;
  }
  if (hh > 0) {
    return `${hh}:${String(mm).padStart(2, "0")}:${String(ss).padStart(2, "0")}`;
  }
  return `${mm}:${String(ss).padStart(2, "0")}`;
}

/** Ledger game-seconds needed to show visible T on the column / Metelka. */
export function ledgerSecondsAtVisibleT(t: number): number {
  const n = Math.max(0, Math.floor(Number(t) || 0));
  if (n <= 0) return 0;
  if (n < V2_EXCESS_MIN_AVAILABLE_SECONDS) return n;
  return minExcessSecondsForPreset(
    Math.min(V2_EXCESS_PRESET_MAX, n),
  );
}

/**
 * Wall-clock seconds to form visible T from the previous T.
 * T=1…5 → 12 min each; T=6…25 → stretched T_excess bands.
 */
export function wallSecondsToFormVisibleT(t: number): number {
  const n = Math.max(
    1,
    Math.min(V2_EXCESS_PRESET_MAX, Math.round(Number(t) || 1)),
  );
  const prev = ledgerSecondsAtVisibleT(n - 1);
  const next = ledgerSecondsAtVisibleT(n);
  return Math.max(0, (next - prev) * EXCESS_LEDGER_WALL_SECONDS);
}

export function resolveV3ExcessTFlaskDisplay(input: {
  excessSeconds: number;
  reserveSeconds?: number;
  /** Projected financial elapsed — advances ledger between polls. */
  excessElapsedMs?: number;
  serverElapsedMs?: number;
}): V3ExcessTFlaskDisplay {
  const cycleSec = EXCESS_LEDGER_WALL_SECONDS;
  const serverElapsed = Math.max(0, Number(input.serverElapsedMs) || 0);
  const liveElapsed = Math.max(
    serverElapsed,
    Number(input.excessElapsedMs) || 0,
  );
  /**
   * 12 min wall = 1 excess game-second. Fractional `excessSeconds` below 1
   * is leftover T(K) minting — ignore it so 6 min elapsed is 6:00 left, not 0:30.
   * Once a whole second is stored, that ledger is SoT (T-bands / T=25).
   */
  const ledger = excessDisplayLedgerSeconds(input.excessSeconds, liveElapsed);

  const reserve = input.reserveSeconds ?? 0;
  const currentT = excessFlaskOwnedSeconds(ledger, reserve);
  const target = nextExcessTTargetLedger(ledger, reserve);
  if (target == null) {
    return {
      kind: "excess-t",
      remainingSeconds: 0,
      timeLabel: "0:00",
      barProgress: 1,
      cycleDurationSeconds: cycleSec,
      currentT,
      targetLedger: null,
    };
  }

  /**
   * Seconds 1…5: flask = 12:00 − (financial elapsed mod 12:00).
   * Same clock as debug «Финансовое время».
   */
  if (currentT < V2_EXCESS_MIN_AVAILABLE_SECONDS) {
    const remainingSeconds = remainingWholeSecondsInFinancialCycle(
      liveElapsed,
      cycleSec,
    );
    const remainingMs = remainingMsInFinancialCycle(liveElapsed, cycleSec);
    return {
      kind: "excess-t",
      remainingSeconds,
      timeLabel: formatExcessTCountdown(remainingSeconds),
      barProgress: resolveCountdownProgress(remainingMs / 1000, cycleSec),
      cycleDurationSeconds: cycleSec,
      currentT,
      targetLedger: target,
    };
  }

  /**
   * Stored ledger (5s poll) is often ahead of financial fromTime. Remaining
   * used to sit still until the next poll, then jump ~5s. Burn wall time
   * between polls so the label ticks every second.
   */
  const stored = normalizeExcessSeconds(input.excessSeconds);
  const fromTime = liveElapsed / (cycleSec * 1000);
  const extraWallSec = Math.max(0, (liveElapsed - serverElapsed) / 1000);
  const remainingGame = Math.max(0, target - Math.max(stored, fromTime));
  const remainingFromLedger = remainingGame * cycleSec;
  const remainingSeconds =
    fromTime >= stored
      ? remainingFromLedger
      : Math.max(0, remainingFromLedger - extraWallSec);
  const start = bandStartLedger(ledger, reserve);
  const bandGame = Math.max(remainingGame, target - start);
  const cycleDurationSeconds = Math.max(cycleSec, bandGame * cycleSec);

  return {
    kind: "excess-t",
    remainingSeconds,
    timeLabel: formatExcessTCountdown(remainingSeconds),
    barProgress: resolveCountdownProgress(
      remainingSeconds,
      cycleDurationSeconds,
    ),
    cycleDurationSeconds,
    currentT,
    targetLedger: target,
  };
}
