/**
 * Excess energy column in the yard — same 5-segment stem as Care roots.
 * Below 5s ledger the stem holds floor(ledger) seconds; from 5s it holds T_excess.
 * Click moves remaining seconds onto Metelka (`+X с` flight).
 */

import { useEffect, useRef, type CSSProperties } from "react";
import type { EconomyV2ExcessState } from "@/lib/api";
import {
  V2_EXCESS_MIN_AVAILABLE_SECONDS,
  deriveExcessPresetSeconds,
} from "@/lib/excessEconomyDerive";
import { excessDisplayLedgerSeconds } from "@/lib/v3ExcessTFlask";
import {
  V3_ROOT_METELKA_LOCKED_FILL,
  V3_SEGMENT_COUNT,
  V3_TRANSFER_ANIM_MS,
  V3_TRANSFER_FLIGHT_MS,
  V3_VISUAL_SCALE_SECONDS,
  v3SegmentFillFromRatio,
} from "@/components/v2/EconomyV3RootSystem";
import RootCellGlyph from "@/components/v2/RootCellGlyph";
import V3TransferFlight from "@/components/v2/V3TransferFlight";

const WASH = "rgba(138, 132, 124, 0.38)";

export const DVORISHCHE_TRANSFER_MIN_SECONDS = 1;

export type DvorishcheExcessColumnVisual = {
  /** Seconds already on the Metelka button. */
  reserveSeconds?: number;
  /** Keep this many seconds filled while `+X с` flies. */
  holdSeconds?: number;
  /** Live financial elapsed — same clock as the grey flask. */
  elapsedMs?: number;
};

function ledgerSeconds(excess: EconomyV2ExcessState): number {
  const n = Number(excess.excessSeconds);
  if (!Number.isFinite(n) || n <= 0) return 0;
  return n;
}

function clampFill(raw: number): number {
  if (!Number.isFinite(raw)) return 0;
  return Math.min(1, Math.max(0, raw));
}

/**
 * Energy currently sitting in the column (before subtracting Metelka reserve).
 * 1…4 ledger seconds stay 1…4; from the 5s gate this is T_excess [5, 25].
 */
export function dvorishcheColumnLiveSeconds(
  excess?: EconomyV2ExcessState | null,
  elapsedMs: number = 0,
): number {
  if (!excess) return 0;
  if (excess.session?.active === true) {
    const locked = Number(excess.session.presetSeconds);
    if (Number.isFinite(locked) && locked > 0) return Math.round(locked);
  }
  const stored = ledgerSeconds(excess);
  const fromState =
    Number.isFinite(Number(excess.excessElapsedMs)) &&
    Number(excess.excessElapsedMs) > 0
      ? Number(excess.excessElapsedMs)
      : 0;
  const ledger = excessDisplayLedgerSeconds(
    stored,
    Math.max(fromState, Number(elapsedMs) || 0),
  );
  if (ledger < DVORISHCHE_TRANSFER_MIN_SECONDS) return 0;
  if (ledger < V2_EXCESS_MIN_AVAILABLE_SECONDS) return Math.floor(ledger);
  return deriveExcessPresetSeconds(ledger);
}

/** Seconds still on the stem (live − already collected). 0 during Metelka. */
export function dvorishcheColumnRemainingSeconds(
  excess?: EconomyV2ExcessState | null,
  reserveSeconds: number = 0,
  elapsedMs: number = 0,
): number {
  if (excess?.session?.active === true) return 0;
  const reserve = Math.max(0, Math.floor(Number(reserveSeconds) || 0));
  return Math.max(0, dvorishcheColumnLiveSeconds(excess, elapsedMs) - reserve);
}

/**
 * Visual fill 0…1 on the Care 25s scale from remaining (or hold) seconds.
 */
export function dvorishcheExcessColumnFillRatio(
  excess?: EconomyV2ExcessState | null,
  visual: DvorishcheExcessColumnVisual = {},
): number {
  const hold = Number(visual.holdSeconds);
  if (Number.isFinite(hold) && hold > 0) {
    return clampFill(hold / V3_VISUAL_SCALE_SECONDS);
  }
  const remaining = dvorishcheColumnRemainingSeconds(
    excess,
    visual.reserveSeconds ?? 0,
    visual.elapsedMs,
  );
  return clampFill(remaining / V3_VISUAL_SCALE_SECONDS);
}

/** Whole seconds for the `+X с` collect cue. */
export function dvorishcheExcessTransferSeconds(
  excess?: EconomyV2ExcessState | null,
  reserveSeconds: number = 0,
  elapsedMs: number = 0,
): number {
  return Math.floor(
    dvorishcheColumnRemainingSeconds(excess, reserveSeconds, elapsedMs),
  );
}

type Props = {
  excess?: EconomyV2ExcessState | null;
  reserveSeconds?: number;
  holdSeconds?: number;
  transferring?: boolean;
  transferEnabled?: boolean;
  /** Live financial elapsed — same clock as the grey flask. */
  elapsedMs?: number;
  /** Debug seconds waiting in the cells, not yet on the progress bar. */
  stagedCellSeconds?: number;
  onTransfer?: () => void;
  onTransferComplete?: () => void;
};

export default function DvorishcheExcessColumn({
  excess = null,
  reserveSeconds = 0,
  holdSeconds = 0,
  transferring = false,
  transferEnabled = false,
  elapsedMs = 0,
  stagedCellSeconds = 0,
  onTransfer,
  onTransferComplete,
}: Props) {
  const naturalRemaining = dvorishcheColumnRemainingSeconds(
    excess,
    reserveSeconds,
    elapsedMs,
  );
  const staged =
    excess?.session?.active === true
      ? 0
      : Math.max(0, Math.floor(Number(stagedCellSeconds) || 0));
  const remaining = Math.min(
    V3_VISUAL_SCALE_SECONDS,
    naturalRemaining + staged,
  );
  const heldFill = dvorishcheExcessColumnFillRatio(excess, {
    reserveSeconds,
    holdSeconds: transferring ? holdSeconds : 0,
    elapsedMs,
  });
  const fillRatio =
    transferring && Number(holdSeconds) > 0
      ? heldFill
      : Math.min(1, Math.max(0, remaining / V3_VISUAL_SCALE_SECONDS));
  const clickable =
    transferEnabled === true && !transferring && remaining >= 1;
  const stemState = transferring
    ? "transferring"
    : fillRatio >= 1
      ? "full"
      : fillRatio > 0
        ? clickable
          ? "ready"
          : "accumulating"
        : "accumulating";
  const completeRef = useRef(onTransferComplete);
  completeRef.current = onTransferComplete;
  const finishedRef = useRef(false);

  function finishTransfer() {
    if (finishedRef.current) return;
    finishedRef.current = true;
    completeRef.current?.();
  }

  useEffect(() => {
    if (!transferring) {
      finishedRef.current = false;
      return;
    }
    // Fallback if the pill never reports complete (measure/host miss).
    const timer = window.setTimeout(() => {
      finishTransfer();
    }, V3_TRANSFER_ANIM_MS + 120);
    return () => window.clearTimeout(timer);
  }, [transferring]);

  const transferSeconds = transferring
    ? Math.max(0, Math.floor(holdSeconds))
    : dvorishcheExcessTransferSeconds(excess, reserveSeconds, elapsedMs);

  return (
    <div
      className="v3-root-system dvorishche-excess-column"
      data-dvorishche-excess-column="true"
      data-dvorishche-excess-fill={fillRatio.toFixed(4)}
      data-dvorishche-excess-remaining={String(remaining)}
      data-dvorishche-excess-clickable={clickable ? "true" : "false"}
      data-dvorishche-excess-transferring={transferring ? "true" : "false"}
    >
      <div className="v3-root-system-row">
        <button
          type="button"
          className={[
            "v3-root",
            `v3-root--${stemState}`,
            clickable ? "v3-root--clickable" : "v3-root--disabled",
            transferring ? "v3-root--transferring" : "",
          ]
            .filter(Boolean)
            .join(" ")}
          data-dvorishche-excess-stem="true"
          aria-label="Собрать избыток"
          aria-disabled={!clickable}
          disabled={false}
          style={
            { ["--ac" as string]: V3_ROOT_METELKA_LOCKED_FILL } as CSSProperties
          }
          onClick={() => {
            if (!clickable) return;
            onTransfer?.();
          }}
        >
          <div className="v3-root-trajectory">
            <div className="v3-root-segments">
              {Array.from({ length: V3_SEGMENT_COUNT }, (_, i) => {
                const fill = v3SegmentFillFromRatio(i, fillRatio);
                const segState =
                  fill >= 1 ? "full" : fill > 0 ? "partial" : "empty";
                const fillPct = (fill * 100).toFixed(2);
                return (
                  <div
                    key={i}
                    className={`v3-root-segment v3-root-segment--${segState}`}
                    data-dvorishche-excess-segment={i}
                    data-v3-segment={i}
                    data-v3-segment-fill={fill.toFixed(2)}
                    data-v3-segment-state={segState}
                    style={
                      fill > 0
                        ? ({
                            ["--v3-seg-fill" as string]: `${fillPct}%`,
                            ["--v3-seg-color" as string]:
                              V3_ROOT_METELKA_LOCKED_FILL,
                            ["--v3-seg-wash" as string]: WASH,
                          } as CSSProperties)
                        : undefined
                    }
                  >
                    <RootCellGlyph kind="excess" segment={i} size={9} />
                  </div>
                );
              })}
            </div>
          </div>
        </button>
      </div>
      {transferring && transferSeconds >= 1 ? (
        <V3TransferFlight
          kind="excess"
          seconds={transferSeconds}
          durationMs={V3_TRANSFER_FLIGHT_MS}
          onComplete={finishTransfer}
        />
      ) : null}
    </div>
  );
}
