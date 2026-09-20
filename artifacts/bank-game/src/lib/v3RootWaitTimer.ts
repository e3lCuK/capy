/**
 * Economy v3 full-cycle wait countdown (user-facing).
 *
 * Source of truth = server full energy-unit cycle (same as v2 RootEnergyLayer):
 *   secondsUntilNextWholeSecond ≡ v2 secondsUntilNextSection ≡ (1-progress)*T(K)
 * Absolute deadline: generation.nextWholeSecondAt (or derived from remaining).
 *
 * Does NOT use the 60s transfer insurance window — that is a separate pause and
 * must not replace the ~12:00 cycle timer on the main screen.
 */

import type { EconomyV3RootsState } from "@/lib/api";
import { secondsPerGameSecondForCapital } from "@/lib/metelkaDebugRewardPreview";
import {
  formatRootTimer,
  resolveCountdownProgress,
  shouldPulseRootTimerBar,
  type RootTimerDisplay,
} from "@/lib/v2Roots";

export type V3RootWaitTimerSource = "cycle" | "none";

/**
 * After tutorial dismiss the live flask may briefly see a republished ~12:00.
 * Protect the remaining tutorial deadline only for this window — not until
 * the leftover 10:xx actually expires (that froze gold at 10:00 instead of T(K)).
 */
export const V3_ROOT_WAIT_HANDOFF_PROTECT_MS = 5_000;

/** Stable flask clock across field switches (tree T(K) ≠ factory T(0)). */
export function v3RootWaitTimerClockKey(input: {
  financialMode?: boolean;
  capital: number;
}): string {
  if (input.financialMode === true) return "financial";
  const k = Number(input.capital);
  if (Number.isFinite(k) && k > 0) return `backed:${Math.round(k)}`;
  return "free";
}

/**
 * Advance a saved cycle fraction by wall time since `anchorAt`.
 * After a live settle, anchor ≈ now so this is a no-op (no double-count).
 * After a server-off absence the last snapshot is stale — this is the catch-up.
 */
export function projectV3CycleProgress(input: {
  progress: number;
  anchorAt?: string | null;
  nowMs: number;
  cycleSeconds: number;
}): number {
  const base =
    Number.isFinite(input.progress) && input.progress >= 0 && input.progress < 1
      ? input.progress
      : 0;
  const cycle = Number(input.cycleSeconds);
  if (!(cycle > 0) || !Number.isFinite(cycle)) return base;
  const anchorMs = input.anchorAt ? Date.parse(input.anchorAt) : Number.NaN;
  if (!Number.isFinite(anchorMs) || anchorMs > input.nowMs) return base;
  const elapsedCycles = (input.nowMs - anchorMs) / (cycle * 1000);
  if (!(elapsedCycles > 0) || !Number.isFinite(elapsedCycles)) return base;
  const total = base + elapsedCycles;
  return total - Math.floor(total);
}

export type V3RootWaitTimerSnapshot = {
  source: V3RootWaitTimerSource;
  /** Absolute wall-clock deadline for the current full cycle. */
  deadlineAtMs: number;
  /** Full cycle length (progress bar); from server cycleDurationSeconds when present. */
  totalSeconds: number;
  capturedAtMs: number;
};

/** Insurance-only remaining — never wired to the main cycle capsule. */
export function remainingV3InsuranceSeconds(
  v3Roots: EconomyV3RootsState | null | undefined,
  nowMs: number,
): number | null {
  const gen = v3Roots?.generation;
  if (!gen?.frozenAt || !gen.insuranceDeadlineAt) return null;
  const deadline = Date.parse(gen.insuranceDeadlineAt);
  if (!Number.isFinite(deadline)) return null;
  return Math.max(0, (deadline - nowMs) / 1000);
}

/**
 * Capture full-cycle wait from object T(K).
 * Transfer freeze/insurance must not hide the continuous generation clock.
 * Never substitutes the 60s insurance window for this capsule.
 */
export function captureV3RootWaitTimer(input: {
  v3Roots: EconomyV3RootsState | null | undefined;
  capital: number;
  nowMs: number;
  tutorialDone: boolean;
}): V3RootWaitTimerSnapshot | null {
  if (!input.tutorialDone) return null;
  const snap = input.v3Roots;
  if (!snap || snap.enabled !== true) return null;
  const gen = snap.generation;
  if (!gen) return null;

  // K=0 still runs at T=60:00 (base wait). Only invalid / negative K hides.
  if (!Number.isFinite(input.capital) || input.capital < 0) return null;
  // Gold pauses when all roots are transferred (Care wait). T(0) must not —
  // factory/storage keep forming free energy while the server is off.
  if (gen.accumulating !== true && !(input.capital <= 0)) return null;

  const fromGold =
    Number.isFinite(gen.progress) && gen.progress >= 0 && gen.progress < 1
      ? Number(gen.progress)
      : 0;
  const freeRaw = Number(gen.freeProgress);
  const hasFree =
    gen.freeProgress != null &&
    Number.isFinite(freeRaw) &&
    freeRaw >= 0 &&
    freeRaw < 1;
  // Always T(K) of the open object — not the server tree cycle.
  const objectCycleSeconds = secondsPerGameSecondForCapital(input.capital);
  if (!(objectCycleSeconds > 0) || !Number.isFinite(objectCycleSeconds)) {
    return null;
  }
  const saved =
    input.capital > 0 ? fromGold : hasFree ? freeRaw : fromGold;
  const progress =
    input.capital > 0
      ? saved
      : projectV3CycleProgress({
          progress: saved,
          anchorAt: gen.anchorAt,
          nowMs: input.nowMs,
          cycleSeconds: objectCycleSeconds,
        });
  const remainingSeconds = Math.max(0, (1 - progress) * objectCycleSeconds);
  return {
    source: "cycle",
    deadlineAtMs: input.nowMs + remainingSeconds * 1000,
    totalSeconds: objectCycleSeconds,
    capturedAtMs: input.nowMs,
  };
}

/**
 * Prefer keeping an existing absolute deadline across polling refreshes.
 *
 * Take the new capture only when:
 * - there was no previous cycle snapshot;
 * - remaining jumped up by a large amount (new generation cycle / ~12:00);
 * - server deadline is significantly earlier (catch-up after lag).
 *
 * Do NOT adopt a deadline that slid later — that is the classic poll reset
 * (frozen progress + nextAt = now + remaining).
 */
export function mergeV3RootWaitTimerSnapshot(input: {
  prev: V3RootWaitTimerSnapshot | null;
  next: V3RootWaitTimerSnapshot | null;
  nowMs: number;
  /**
   * After tutorial dismiss: keep the tutorial 12:00 deadline even if the
   * server briefly republishes a fresh full cycle (legacy complete used "now").
   */
  protectTutorialHandoff?: boolean;
}): V3RootWaitTimerSnapshot | null {
  const { prev, next, nowMs, protectTutorialHandoff } = input;
  // Between tutorial capsule → live timer, server often has no accumulating
  // snapshot yet. Keep the handoff / previous deadline so the flask never
  // flashes idle "—:—".
  if (!next) {
    if (
      prev?.source === "cycle" &&
      prev.deadlineAtMs > nowMs - 2000
    ) {
      return prev;
    }
    return null;
  }
  if (!prev || prev.source !== "cycle") return next;

  if (
    next.totalSeconds > 0 &&
    prev.totalSeconds > 0 &&
    Math.abs(next.totalSeconds - prev.totalSeconds) > 2
  ) {
    return next;
  }

  const prevRem = Math.max(0, (prev.deadlineAtMs - nowMs) / 1000);
  const nextRem = Math.max(0, (next.deadlineAtMs - nowMs) / 1000);

  // Remaining jumped up. Adopt only when the previous cycle actually
  // finished (leftover ≤ ~45s). A near-full recapture (progress 0 +
  // projected 6s → ~59:54) must not wipe a live T(0) leftover.
  if (nextRem > prevRem + 30) {
    const cycleLen =
      next.totalSeconds > 0 ? next.totalSeconds : prev.totalSeconds;
    if (protectTutorialHandoff && prevRem < nextRem) {
      return {
        ...prev,
        totalSeconds: cycleLen > 0 ? cycleLen : prev.totalSeconds,
      };
    }
    if (prevRem > 45) {
      return {
        ...prev,
        totalSeconds: cycleLen > 0 ? cycleLen : prev.totalSeconds,
      };
    }
    return next;
  }

  // Server is ahead of us (deadline earlier) — catch up.
  if (next.deadlineAtMs < prev.deadlineAtMs - 3000) return next;

  // Keep previous absolute deadline (smooth tick across refresh).
  return {
    ...prev,
    totalSeconds: next.totalSeconds > 0 ? next.totalSeconds : prev.totalSeconds,
  };
}

/**
 * Gold flask while excess is minting from a reset cycle (progress 0):
 * freeze at 11:59 (full cycle − 1s), not a live gold wait and not leftover
 * remaining from the cycle that just filled the last capital-backed object.
 */
export function resolveGoldFlaskExcessFreeze(input: {
  cycleDurationSeconds?: number | null;
}): { timeLabel: string; barProgress: number } {
  const raw = Number(input.cycleDurationSeconds);
  const total =
    Number.isFinite(raw) && raw >= 2 ? Math.round(raw) : 12 * 60;
  const remaining = total - 1;
  return {
    timeLabel: formatRootTimer(remaining, total),
    barProgress: resolveCountdownProgress(remaining, total),
  };
}

/**
 * Capacity / capital-backed excess pins T(K)−1s.
 * Care-hold (partial fill → activities) keeps leftover remaining.
 */
export function shouldPinGoldFlaskExcessFreeze(input: {
  careHoldExcess?: boolean;
}): boolean {
  return input.careHoldExcess !== true;
}

/**
 * Gold care view freezes while excess is already minting (11:59 hold).
 * Grey flask ticks with financial elapsed (12:00 − elapsed).
 * It only holds while Metelka is in play; after the game the label jumps.
 */
export function shouldFreezeV3FlaskClock(input: {
  flaskGrey: boolean;
  financialMintingLive: boolean;
  excessCleaning?: boolean;
  /**
   * K of the open object. K = 0 flasks keep T(0) ticking while Excess mints
   * from a different capital-backed object — unless this object's shared
   * pool is already at today's cap (no more ordinary seconds to award).
   */
  viewCapital?: number;
  viewSharedPoolFull?: boolean;
}): boolean {
  if (input.flaskGrey) return input.excessCleaning === true;
  if (input.viewSharedPoolFull === true) return true;
  if (input.viewCapital != null && !(input.viewCapital > 0)) return false;
  return input.financialMintingLive === true;
}

/** Live remaining from absolute deadline (F5 / tab-return safe). */
export function remainingV3RootWaitSeconds(
  snap: V3RootWaitTimerSnapshot | null,
  nowMs: number,
): number | null {
  if (!snap) return null;
  return Math.max(0, (snap.deadlineAtMs - nowMs) / 1000);
}

export function resolveV3RootWaitTimerDisplay(input: {
  snapshot: V3RootWaitTimerSnapshot | null;
  nowMs: number;
}): RootTimerDisplay {
  const seconds = remainingV3RootWaitSeconds(input.snapshot, input.nowMs);
  if (seconds == null || !input.snapshot) return { kind: "hidden" };
  const total = input.snapshot.totalSeconds;
  // Cap to whole-second cycle length so a fresh reset never labels as 12:01
  // (ceil of 720.01… from float / deadline skew). Matches grey-flask 12:00 start.
  const cycleCap = Math.max(1, Math.round(Number(total) || 0));
  const remaining = Math.min(Math.max(0, seconds), cycleCap);
  return {
    kind: "countdown",
    seconds: remaining,
    timeLabel: formatRootTimer(remaining, cycleCap),
    barProgress: resolveCountdownProgress(remaining, cycleCap),
    pulse: shouldPulseRootTimerBar({
      remainingSeconds: remaining,
      totalSeconds: cycleCap,
    }),
  };
}

export function shouldShowV3RootWaitTimer(input: {
  v3Roots: EconomyV3RootsState | null | undefined;
  capital: number;
  tutorialDone: boolean;
  hideTimer?: boolean;
  nowMs: number;
}): boolean {
  if (input.hideTimer) return false;
  return (
    captureV3RootWaitTimer({
      v3Roots: input.v3Roots,
      capital: input.capital,
      nowMs: input.nowMs,
      tutorialDone: input.tutorialDone,
    }) != null
  );
}
