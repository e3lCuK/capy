/**
 * Economy v3 full-cycle wait countdown — tall hourglass on the capital chest.
 * Uses absolute nextWholeSecondAt / secondsUntilNextWholeSecond (~12:00 cycle).
 * Always visible (idle empty glass when no active countdown).
 *
 * Excess / grey flask: countdown to the next excess T (12 min per ledger
 * second through T=5, then T_excess stretch). Transfer onto Metelka does
 * not reset this clock. Seconds 1…5: label is 12:00 − financial elapsed
 * (same clock as debug). It only holds while Metelka is in play.
 * When excess IS minting, the gold flask holds at 11:59 (yard round-trip
 * must not restart the gold wait).
 */

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { EconomyV3RootsState } from "@/lib/api";
import { secondsPerGameSecondForCapital } from "@/lib/metelkaDebugRewardPreview";
import { resolveV3ExcessTFlaskDisplay } from "@/lib/v3ExcessTFlask";
import {
  adoptGreyFlaskElapsedOrigin,
  projectGreyFlaskElapsedMs,
} from "@/lib/v3FinancialFlask";
import {
  captureV3RootWaitTimer,
  mergeV3RootWaitTimerSnapshot,
  resolveGoldFlaskExcessFreeze,
  resolveV3RootWaitTimerDisplay,
  shouldPinCapacityFullFlaskDisplay,
  V3_ROOT_WAIT_HANDOFF_PROTECT_MS,
  v3RootWaitTimerClockKey,
  type V3RootWaitTimerSnapshot,
} from "@/lib/v3RootWaitTimer";
import {
  loadV3RootWaitClocks,
  persistV3RootWaitClocks,
} from "@/lib/v3RootWaitTimerClockStorage";
import V3WaitTimerHourglass from "./V3WaitTimerHourglass";

type Props = {
  v3Roots: EconomyV3RootsState | null | undefined;
  capital: number;
  /** Tree, warehouse or factory. The clock is this object, not the capital. */
  objectKind?: "water" | "sun" | "fertilizer" | null;
  tutorialDone: boolean;
  nowMs: number;
  frozen?: boolean;
  /**
   * Excess-phase (stone grey): countdown to the next T from ledger + Metelka
   * reserve, never from the gold generation wait-clock.
   */
  financialMode?: boolean;
  /** Production excess ledger (game-seconds). */
  excessSeconds?: number;
  /** Seconds already collected onto the Metelka button. */
  metelkaReserveSeconds?: number;
  /** Production excessElapsedMs (server); live-projected while minting. */
  excessElapsedMs?: number;
  /** When true, project financial elapsed between polls. */
  financialMinting?: boolean;
  handoffDeadlineAtMs?: number | null;
  handoffTotalSeconds?: number;
  onRefreshState: () => void | Promise<void>;
  /** Unused. Upper-bulb help was removed; the left column opens the modal. */
  onHelpClick?: () => void;
};

type FrozenHold = {
  timeLabel: string;
  barProgress: number;
};

const IDLE_TIMER = {
  kind: "countdown" as const,
  timeLabel: "—:—",
  barProgress: 0,
  pulse: false,
  seconds: 0,
};

export default function V3RootWaitTimer({
  v3Roots,
  capital,
  objectKind = null,
  tutorialDone,
  nowMs,
  frozen = false,
  financialMode = false,
  excessSeconds = 0,
  metelkaReserveSeconds = 0,
  excessElapsedMs = 0,
  financialMinting = false,
  handoffDeadlineAtMs = null,
  handoffTotalSeconds = 12 * 60,
  onRefreshState,
}: Props) {
  const refreshingRef = useRef(false);
  const prevSnapshotRef = useRef<V3RootWaitTimerSnapshot | null>(null);
  const clocksByKeyRef = useRef<Map<string, V3RootWaitTimerSnapshot | null>>(
    loadV3RootWaitClocks(Date.now()),
  );
  const clockKeyRef = useRef<string | null>(null);
  const handoffSeededRef = useRef(false);
  const handoffProtectUntilMsRef = useRef<number | null>(null);
  const [frozenNowMs, setFrozenNowMs] = useState<number | null>(null);
  const [frozenHold, setFrozenHold] = useState<FrozenHold | null>(null);
  const greyOriginRef = useRef({ elapsedMs: 0, atMs: 0 });
  const [greyTickMs, setGreyTickMs] = useState(0);
  const lastExcessSecondsRef = useRef(excessSeconds);

  // Freeze when parent says so — grey peek, Metelka session, or gold 11:59.
  // Live minting in the yard (not playing) passes frozen=false (grey ticks).
  // During Metelka the label holds; financial elapsed still projects for the jump.
  const holdFrozen = frozen === true;
  const goldHoldRef = useRef<FrozenHold | null>(null);

  useEffect(() => {
    if (holdFrozen) {
      const pinAt = Date.now();
      greyOriginRef.current = {
        elapsedMs: projectGreyFlaskElapsedMs(
          greyOriginRef.current,
          pinAt,
          false,
        ),
        atMs: pinAt,
      };
      setFrozenNowMs((prev) => prev ?? nowMs);
      return;
    }
    setFrozenNowMs(null);
    setFrozenHold(null);
    if (!financialMode) {
      goldHoldRef.current = null;
    }
  }, [holdFrozen, financialMode, nowMs]);

  // Grey flask ticks only while excess is minting. Opening the yard must
  // not start the countdown before capital-backed presets are full.
  const greyClockRunning =
    financialMode && financialMinting === true && !holdFrozen;
  useEffect(() => {
    if (!financialMode || !financialMinting || holdFrozen) return;
    setGreyTickMs(Date.now());
    const id = window.setInterval(() => setGreyTickMs(Date.now()), 250);
    return () => window.clearInterval(id);
  }, [financialMode, financialMinting, holdFrozen]);

  useEffect(() => {
    if (financialMode) return;
    greyOriginRef.current = { elapsedMs: 0, atMs: 0 };
    setGreyTickMs(0);
  }, [financialMode]);

  // Excess phase: stash gold clocks in clocksByKeyRef; do not wipe them when
  // the flask goes grey (yard) or the player switches objects.
  useLayoutEffect(() => {
    if (financialMode && prevSnapshotRef.current) {
      const goldKey = v3RootWaitTimerClockKey({
        financialMode: false,
        capital,
        objectKind,
      });
      clocksByKeyRef.current.set(goldKey, prevSnapshotRef.current);
      persistV3RootWaitClocks(clocksByKeyRef.current);
    }
  }, [financialMode, capital, objectKind]);

  const displayNowMs = holdFrozen && frozenNowMs != null ? frozenNowMs : nowMs;
  const financialNowMs =
    financialMode && !holdFrozen && greyTickMs > 0 ? greyTickMs : displayNowMs;

  const clockKey = v3RootWaitTimerClockKey({
    financialMode,
    capital,
    objectKind,
  });
  let protectClockRestore = false;
  if (clockKeyRef.current !== clockKey) {
    if (
      clockKeyRef.current != null &&
      prevSnapshotRef.current?.source === "cycle"
    ) {
      clocksByKeyRef.current.set(clockKeyRef.current, prevSnapshotRef.current);
      persistV3RootWaitClocks(clocksByKeyRef.current);
    }
    prevSnapshotRef.current = clocksByKeyRef.current.get(clockKey) ?? null;
    clockKeyRef.current = clockKey;
    goldHoldRef.current = null;
    protectClockRestore =
      prevSnapshotRef.current != null &&
      prevSnapshotRef.current.deadlineAtMs > displayNowMs + 2000;
  }

  if (
    !financialMode &&
    tutorialDone &&
    !handoffSeededRef.current &&
    handoffDeadlineAtMs != null &&
    Number.isFinite(handoffDeadlineAtMs)
  ) {
    handoffSeededRef.current = true;
    handoffProtectUntilMsRef.current =
      displayNowMs + V3_ROOT_WAIT_HANDOFF_PROTECT_MS;
    prevSnapshotRef.current = {
      source: "cycle",
      deadlineAtMs: Math.trunc(handoffDeadlineAtMs),
      totalSeconds:
        Number.isFinite(handoffTotalSeconds) && handoffTotalSeconds > 0
          ? handoffTotalSeconds
          : 12 * 60,
      capturedAtMs: displayNowMs,
    };
  }

  const protectHandoff =
    handoffProtectUntilMsRef.current != null &&
    displayNowMs < handoffProtectUntilMsRef.current;

  const financialLiveMs = financialMode
    ? (() => {
        if (lastExcessSecondsRef.current !== excessSeconds) {
          lastExcessSecondsRef.current = excessSeconds;
          const pinAt = financialNowMs > 0 ? financialNowMs : Date.now();
          greyOriginRef.current = {
            elapsedMs: projectGreyFlaskElapsedMs(
              greyOriginRef.current,
              pinAt,
              !financialMinting,
            ),
            atMs: pinAt,
          };
        }
        greyOriginRef.current = adoptGreyFlaskElapsedOrigin(
          greyOriginRef.current,
          excessElapsedMs,
          financialNowMs,
        );
        if (!financialMinting) {
          const pinAt = financialNowMs > 0 ? financialNowMs : Date.now();
          const pinned = projectGreyFlaskElapsedMs(
            greyOriginRef.current,
            pinAt,
            true,
          );
          greyOriginRef.current = { elapsedMs: pinned, atMs: pinAt };
          return pinned;
        }
        // Keep projecting while grey even if cleaning freezes the label.
        return projectGreyFlaskElapsedMs(
          greyOriginRef.current,
          financialNowMs,
          holdFrozen,
        );
      })()
    : 0;
  const greyOriginElapsedMs = financialMode
    ? greyOriginRef.current.elapsedMs
    : 0;

  const financialTimer = useMemo(() => {
    if (!financialMode) return null;
    return resolveV3ExcessTFlaskDisplay({
      excessSeconds,
      reserveSeconds: metelkaReserveSeconds,
      excessElapsedMs: financialLiveMs,
      // Origin snapshot — not the live parent value — so T≥5 burns wall
      // seconds between 5s polls instead of jumping 5s at a time.
      serverElapsedMs: greyOriginElapsedMs,
    });
  }, [
    financialMode,
    excessSeconds,
    metelkaReserveSeconds,
    financialLiveMs,
    greyOriginElapsedMs,
  ]);

  const snapshot = useMemo(() => {
    if (financialMode) return null;
    if (!tutorialDone) return null;
    const captured = captureV3RootWaitTimer({
      v3Roots,
      capital,
      nowMs: displayNowMs,
      tutorialDone,
      objectKind,
    });
    return mergeV3RootWaitTimerSnapshot({
      prev: prevSnapshotRef.current,
      next: captured,
      nowMs: displayNowMs,
      protectTutorialHandoff: protectHandoff || protectClockRestore,
    });
  }, [
    financialMode,
    tutorialDone,
    capital,
    clockKey,
    displayNowMs,
    protectHandoff,
    protectClockRestore,
    v3Roots,
    v3Roots?.enabled,
    v3Roots?.generation?.accumulating,
    v3Roots?.generation?.nextWholeSecondAt,
    v3Roots?.generation?.secondsUntilNextWholeSecond,
    v3Roots?.generation?.cycleDurationSeconds,
    v3Roots?.generation?.progress,
    v3Roots?.generation?.freeProgress,
    v3Roots?.generation?.objectProgress?.water,
    v3Roots?.generation?.objectProgress?.sun,
    v3Roots?.generation?.objectProgress?.fertilizer,
    v3Roots?.stateRevision,
    objectKind,
  ]);

  const careHoldExcess =
    v3Roots?.careCycle?.status === "in_progress" &&
    v3Roots?.careCycle?.holdExcess === true;
  // K=0 full pool uses the same opening label. The saved cycle stays on the
  // server; drop only the local deadline so unfreeze reads that fraction.
  const pinCapacityLabel =
    holdFrozen &&
    shouldPinCapacityFullFlaskDisplay({
      financialMode,
      capital,
      careHoldExcess,
    });

  useLayoutEffect(() => {
    if (financialMode) return;
    // Capacity freeze (T(K)−1): drop the local deadline so F5 / unfreeze
    // read the server cycle. Care-hold keeps the mid-cycle save.
    if (holdFrozen && pinCapacityLabel) {
      clocksByKeyRef.current.delete(clockKey);
      persistV3RootWaitClocks(clocksByKeyRef.current);
      prevSnapshotRef.current = null;
      return;
    }
    // Never wipe a seeded tutorial handoff with a null capture gap —
    // that flashed idle "—:—" for a frame after dismiss.
    if (snapshot != null) {
      prevSnapshotRef.current = snapshot;
      clocksByKeyRef.current.set(clockKey, snapshot);
      persistV3RootWaitClocks(clocksByKeyRef.current);
    }
  }, [snapshot, financialMode, holdFrozen, pinCapacityLabel, clockKey]);

  const liveTimer = financialTimer
    ? {
        kind: "countdown" as const,
        timeLabel: financialTimer.timeLabel,
        barProgress: financialTimer.barProgress,
        pulse: false,
        seconds: financialTimer.remainingSeconds,
      }
    : resolveV3RootWaitTimerDisplay({
        snapshot,
        nowMs: displayNowMs,
      });

  const objectCycleSeconds = secondsPerGameSecondForCapital(capital);
  const freezeCycleSeconds =
    Number.isFinite(objectCycleSeconds) && objectCycleSeconds >= 2
      ? objectCycleSeconds
      : v3Roots?.generation?.cycleDurationSeconds;

  useEffect(() => {
    if (!holdFrozen) return;

    if (financialMode) {
      const leftoverGold = goldHoldRef.current != null;
      goldHoldRef.current = null;
      if (frozenHold != null && !leftoverGold) return;
      if (liveTimer.kind !== "countdown") return;
      setFrozenHold({
        timeLabel: liveTimer.timeLabel,
        barProgress: liveTimer.barProgress,
      });
      return;
    }

    // Full pool: pin T(K)−1s (K=0 → 59:59, 10k → 11:59), never the leftover
    // of the cycle that filled the cell (that leftover read 49:49 at K=0).
    if (pinCapacityLabel) {
      const pinned = resolveGoldFlaskExcessFreeze({
        cycleDurationSeconds: freezeCycleSeconds,
      });
      goldHoldRef.current = pinned;
      if (
        frozenHold?.timeLabel !== pinned.timeLabel ||
        frozenHold?.barProgress !== pinned.barProgress
      ) {
        setFrozenHold(pinned);
      }
      return;
    }

    if (goldHoldRef.current) {
      if (frozenHold !== goldHoldRef.current) {
        setFrozenHold(goldHoldRef.current);
      }
      return;
    }
    const progress = Number(v3Roots?.generation?.progress);
    const resetCycle = !Number.isFinite(progress) || progress < 0.002;
    if (resetCycle) {
      const pinned = resolveGoldFlaskExcessFreeze({
        cycleDurationSeconds: freezeCycleSeconds,
      });
      goldHoldRef.current = pinned;
      setFrozenHold(pinned);
      return;
    }
    if (frozenHold != null) {
      goldHoldRef.current = frozenHold;
      return;
    }
    if (liveTimer.kind !== "countdown") return;
    const hold = {
      timeLabel: liveTimer.timeLabel,
      barProgress: liveTimer.barProgress,
    };
    goldHoldRef.current = hold;
    setFrozenHold(hold);
  }, [
    holdFrozen,
    financialMode,
    frozenHold,
    liveTimer,
    pinCapacityLabel,
    freezeCycleSeconds,
    v3Roots?.generation?.progress,
    v3Roots?.generation?.cycleDurationSeconds,
  ]);

  const capacityHold = pinCapacityLabel
    ? resolveGoldFlaskExcessFreeze({
        cycleDurationSeconds: freezeCycleSeconds,
      })
    : null;
  const held = capacityHold ?? frozenHold;
  const timer =
    holdFrozen && held
      ? {
          kind: "countdown" as const,
          timeLabel: held.timeLabel,
          barProgress: held.barProgress,
          pulse: false,
          seconds: 0,
        }
      : liveTimer.kind === "countdown"
        ? liveTimer
        : IDLE_TIMER;

  useEffect(() => {
    // Gold wait: deadline 0 → settle roots.
    if (financialMode || !snapshot || holdFrozen || !tutorialDone) return;
    const display = resolveV3RootWaitTimerDisplay({ snapshot, nowMs });
    if (display.kind !== "countdown" || display.seconds > 0) return;
    if (refreshingRef.current) return;
    refreshingRef.current = true;
    void Promise.resolve(onRefreshState())
      .catch(() => {})
      .finally(() => {
        refreshingRef.current = false;
      });
  }, [
    financialMode,
    snapshot,
    nowMs,
    holdFrozen,
    tutorialDone,
    onRefreshState,
  ]);

  useEffect(() => {
    // Grey flask: persist the 12-min tick as remaining hits 0 so the column
    // gains the game-second instead of the label snapping back to 12:00.
    if (!financialMode || !financialMinting || holdFrozen || !tutorialDone) return;
    if (!financialTimer || financialTimer.targetLedger == null) return;
    if (financialTimer.remainingSeconds > 1) return;
    if (refreshingRef.current) return;
    refreshingRef.current = true;
    void Promise.resolve(onRefreshState())
      .catch(() => {})
      .finally(() => {
        refreshingRef.current = false;
      });
  }, [
    financialMode,
    financialMinting,
    holdFrozen,
    tutorialDone,
    financialTimer,
    onRefreshState,
  ]);

  return (
    <div
      className={`v3-root-wait-timer${
        !holdFrozen && "pulse" in timer && timer.pulse
          ? " v3-root-wait-timer--pulse"
          : ""
      }${holdFrozen ? " v3-root-wait-timer--clock-held" : ""}${
        holdFrozen && financialMode ? " v3-root-wait-timer--frozen" : ""
      }`}
      data-v3-root-wait-timer="true"
      data-testid="v3-root-wait-timer"
      data-timer-kind={
        financialMode
          ? "financial"
          : liveTimer.kind === "countdown"
            ? "countdown"
            : "idle"
      }
      data-timer-frozen={holdFrozen ? "true" : "false"}
      data-timer-source={
        financialMode ? "financial" : (snapshot?.source ?? "none")
      }
      data-timer-visible="true"
      aria-live="polite"
    >
      <V3WaitTimerHourglass
        barProgress={timer.barProgress}
        timeLabel={timer.timeLabel}
        ariaLabel={
          holdFrozen
            ? "Накопление приостановлено"
            : financialMode
              ? "Финансовое время избытка"
              : liveTimer.kind === "countdown"
                ? "До следующего накопления"
                : "Ожидание накопления"
        }
        testId="v3-root-wait-timer-capsule"
      />
    </div>
  );
}
