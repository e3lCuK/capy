import { Brush, Shovel } from "lucide-react";
import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import type { EconomyV2ExcessState, EconomyV3RootsState } from "@/lib/api";
import { isExcessCleaningMode } from "@/lib/excessCleaningCountdown";
import { isExcessResultAvailable } from "@/lib/excessResultUi";
import { metelkaFillProgress, metelkaReserveFillProgress, metelkaVisualPresetSeconds } from "@/lib/metelkaFillProgress";
import { V3_METELKA_RIM, V3_METELKA_WASH } from "@/lib/v3ActivityColors";
import { shouldShowMetelkaCardWithV3Gate } from "@/lib/v3MetelkaUi";
import ExcessCleaningResultCard from "./ExcessCleaningResultCard";

export type MetelkaActionCardProps = {
  excess?: EconomyV2ExcessState | null;
  /** When enabled, Metelka card uses metelkaCycle / rootsFull (not reserves). */
  v3Roots?: EconomyV3RootsState | null;
  onClick?: () => void;
  disabled?: boolean;
  /**
   * Force Metelka card even when excess is below the 5s gate (yard view stub).
   * Start is still disabled via `disabled`.
   */
  forceVisible?: boolean;
  /**
   * Energy already collected from the grey column.
   * Default true keeps isolated card tests; yard passes false until transfer.
   */
  filled?: boolean;
  /**
   * After cleaning: this card is «Уход» until pressed (then XP / coin).
   */
  shovelMode?: boolean;
  /**
   * Seconds sitting on the Metelka button after column collects.
   * When set, fill/label follow this pool (1…4 s then T_excess), not live ledger T.
   */
  reserveSeconds?: number;
};

/**
 * Clickable Metelka card — only while excess is available and session is inactive.
 * Hidden while cleaning or while a legacy finish result is pending.
 * With v3 enabled, also requires roots-full Metelka cycle (not bank=60).
 */
export function shouldShowMetelkaCard(
  excess?: EconomyV2ExcessState | null,
  v3Roots?: EconomyV3RootsState | null,
): boolean {
  return shouldShowMetelkaCardWithV3Gate({ excess, v3Roots });
}

export { shouldShowMetelkaCard as showMetelkaFromExcess };
export { isExcessCleaningMode };

/**
 * Preset for Metelka duration + icon fill on the main screen:
 * lock to session.presetSeconds while active, otherwise live excessPresetSeconds.
 * Never floor(excessSeconds) — ledger is unlimited; T comes from n.
 */
export function resolveMetelkaPresetSeconds(
  excess?: EconomyV2ExcessState | null,
): number | null {
  if (!excess) return null;
  if (excess.session?.active === true) {
    const locked = Number(excess.session.presetSeconds);
    if (Number.isFinite(locked) && locked > 0) return locked;
  }
  const live = Number(excess.excessPresetSeconds);
  return Number.isFinite(live) && live > 0 ? live : null;
}

/** Live excess ledger game-seconds (unlimited). Not the Metelka duration. */
export function resolveMetelkaExcessSeconds(
  excess?: EconomyV2ExcessState | null,
): number {
  if (!excess) return 0;
  const n = Number(excess.excessSeconds);
  if (!Number.isFinite(n) || n <= 0) return 0;
  return n;
}

type CareActionsRowProps = {
  excess?: EconomyV2ExcessState | null;
  /** Live v3 snapshot — gates Metelka card via excessGate when enabled. */
  v3Roots?: EconomyV3RootsState | null;
  /** Apply activities-disabled only when care trio is shown (not Metelka). */
  careActivitiesLocked?: boolean;
  /**
   * Ordinary Care mid-cycle / awaiting «Уход» / unclaimed Care pending.
   * Excess alone must not replace the Care row in that case.
   */
  careBlocksMetelka?: boolean;
  /** Yard view: Metelka lives here instead of the Care trio. */
  dvorishcheMode?: boolean;
  /** Warehouse: fertilizer activity only (centered like Metelka). */
  warehouseMode?: boolean;
  /** Factory: water activity only (centered like Metelka). */
  factoryMode?: boolean;
  metelkaDisabled?: boolean;
  /** After column → Metelka collect. Default true for isolated row tests. */
  metelkaFilled?: boolean;
  /** Seconds already on the Metelka button (yard collect pool). */
  metelkaReserveSeconds?: number;
  /** After Metelka minigame: show «Уход» instead of the start card / coin. */
  metelkaShovelPending?: boolean;
  onMetelkaClick?: () => void;
  onMetelkaShovelClick?: () => void;
  resultContinueBusy?: boolean;
  onResultContinue?: () => void;
  /** Water / Sun / Fertilizer buttons — omitted from DOM when Metelka shows. */
  children: ReactNode;
};

/**
 * Ready-row slot:
 * - legacy pending result → result card;
 * - available Metelka → card (unless Care cycle blocks it);
 * - active cleaning → one Metelka button (disabled, seconds spent);
 * - otherwise → care activities.
 * Version=2 never enters result mode (finish settles immediately).
 *
 * Active Metelka session stays in cleaning mode even if v3 rootsFull / cycle
 * flags later change.
 */
export function CareActionsRow({
  excess,
  v3Roots = null,
  careActivitiesLocked = false,
  careBlocksMetelka = false,
  dvorishcheMode = false,
  warehouseMode = false,
  factoryMode = false,
  metelkaDisabled = false,
  metelkaFilled = true,
  metelkaReserveSeconds,
  metelkaShovelPending = false,
  onMetelkaClick,
  onMetelkaShovelClick,
  resultContinueBusy = false,
  onResultContinue,
  children,
}: CareActionsRowProps) {
  const cleaning = isExcessCleaningMode(excess);
  const resultPending = isExcessResultAvailable(excess);
  const showMetelkaShovel =
    dvorishcheMode && metelkaShovelPending && !cleaning && !resultPending;
  const showMetelka =
    dvorishcheMode && !cleaning && !resultPending && !showMetelkaShovel;
  const showWarehouseSolo = warehouseMode && !cleaning && !resultPending;
  const showFactorySolo = factoryMode && !cleaning && !resultPending;
  const rowClass = [
    "action-buttons-row",
    showMetelka ||
    showMetelkaShovel ||
    showWarehouseSolo ||
    showFactorySolo ||
    cleaning ||
    resultPending
      ? "action-buttons-row--metelka"
      : "",
    cleaning ? "action-buttons-row--cleaning" : "",
    resultPending ? "action-buttons-row--result" : "",
    !showMetelka && !cleaning && !resultPending && careActivitiesLocked
      ? "activities-disabled"
      : "",
  ]
    .filter(Boolean)
    .join(" ");

  const mode = resultPending
    ? "result"
    : cleaning
      ? "cleaning"
      : showMetelkaShovel
        ? "metelka-shovel"
        : showMetelka
          ? "metelka"
          : showWarehouseSolo
            ? "warehouse"
            : showFactorySolo
              ? "factory"
              : "care";

  return (
    <div className={rowClass} data-care-actions-mode={mode}>
      {resultPending && excess?.result ? (
        <ExcessCleaningResultCard
          result={excess.result}
          loading={resultContinueBusy}
          onContinue={() => onResultContinue?.()}
        />
      ) : cleaning ? (
        <MetelkaActionCard
          excess={excess}
          v3Roots={v3Roots}
          forceVisible
          disabled
          filled={false}
        />
      ) : showMetelkaShovel ? (
        <MetelkaActionCard
          excess={excess}
          v3Roots={v3Roots}
          forceVisible
          shovelMode
          filled={false}
          onClick={onMetelkaShovelClick}
        />
      ) : showMetelka ? (
        <MetelkaActionCard
          excess={excess}
          v3Roots={v3Roots}
          forceVisible={dvorishcheMode}
          disabled={metelkaDisabled}
          filled={
            metelkaReserveSeconds != null
              ? metelkaReserveSeconds >= 1
              : metelkaFilled
          }
          reserveSeconds={metelkaReserveSeconds}
          onClick={onMetelkaClick}
        />
      ) : (
        children
      )}
    </div>
  );
}

/**
 * Production Metelka card — replaces Water/Sun/Fertilizer while available.
 * Fill tracks derived T_excess (excessPresetSeconds from ledger n), not the ledger itself.
 */
export default function MetelkaActionCard({
  excess,
  v3Roots = null,
  onClick,
  disabled = false,
  filled = true,
  forceVisible = false,
  shovelMode = false,
  reserveSeconds,
}: MetelkaActionCardProps) {
  /** After first paint, enable height transitions (F5 must not tween from 0). */
  const [animateFill, setAnimateFill] = useState(false);

  useEffect(() => {
    const id = window.requestAnimationFrame(() => {
      setAnimateFill(true);
    });
    return () => window.cancelAnimationFrame(id);
  }, []);

  if (!forceVisible && !shouldShowMetelkaCard(excess, v3Roots)) return null;

  const clickable = !disabled;
  const presetSeconds = resolveMetelkaPresetSeconds(excess);
  const fromReserve = reserveSeconds != null;
  const displaySeconds = fromReserve
    ? Math.max(0, Number(reserveSeconds) || 0)
    : filled && presetSeconds != null
      ? presetSeconds
      : 0;
  const showEnergy = fromReserve ? displaySeconds >= 1 : filled === true;
  const visualPreset =
    showEnergy && displaySeconds >= 5
      ? metelkaVisualPresetSeconds(displaySeconds)
      : null;
  const labelSeconds =
    visualPreset != null
      ? visualPreset
      : showEnergy && displaySeconds >= 1
        ? Math.floor(displaySeconds)
        : null;
  const fillRatio = showEnergy
    ? fromReserve
      ? metelkaReserveFillProgress(displaySeconds)
      : presetSeconds != null
        ? metelkaFillProgress(presetSeconds)
        : 0
    : 0;
  const fillPercent = Math.round(fillRatio * 1000) / 10;
  const fillPercentCss = `${fillPercent}%`;
  const ariaLabel = shovelMode
    ? "Уход"
    : labelSeconds != null
      ? `Метёлка, доступно ${labelSeconds} секунд`
      : "Метёлка";

  return (
    <button
      type="button"
      className={`action-btn-bank action-btn-bank--v3-reserve metelka-action-btn${
        shovelMode ? " care-btn" : ""
      }`}
      data-game-metelka="true"
      data-care-shovel={shovelMode ? "true" : undefined}
      data-care-activity={shovelMode ? "metelka" : undefined}
      data-metelka-status={shovelMode ? "shovel" : "available"}
      data-metelka-filled={showEnergy ? "true" : "false"}
      data-metelka-fill={fillRatio.toFixed(3)}
      data-metelka-fill-percent={String(fillPercent)}
      data-metelka-visual-preset={
        visualPreset != null ? String(visualPreset) : ""
      }
      data-metelka-seconds={labelSeconds != null ? String(labelSeconds) : ""}
      style={
        {
          "--ac": V3_METELKA_RIM,
          "--ac-wash": V3_METELKA_WASH,
        } as CSSProperties
      }
      onClick={clickable ? onClick : undefined}
      disabled={!clickable}
      aria-label={ariaLabel}
    >
      <div
        className={[
          "metelka-action-fill",
          animateFill ? "metelka-action-fill--animate" : "",
        ]
          .filter(Boolean)
          .join(" ")}
        data-metelka-btn-fill="true"
        data-metelka-fill-animate={animateFill ? "true" : "false"}
        aria-hidden="true"
        style={{ height: fillPercentCss }}
      />
      <div className="action-btn-content metelka-action-content">
        {shovelMode ? (
          <Shovel size={16} strokeWidth={2.25} aria-hidden="true" />
        ) : (
          <Brush
            className="metelka-icon"
            size={16}
            strokeWidth={2.25}
            data-metelka-icon="brush"
            aria-hidden="true"
          />
        )}
        {!shovelMode && labelSeconds != null ? (
          <span
            className="v3-activity-reserve-seconds"
            data-metelka-seconds-label="true"
            data-metelka-seconds={String(labelSeconds)}
          >
            {labelSeconds} с
          </span>
        ) : null}
      </div>
    </button>
  );
}
