/**
 * Factory sky panel. Same frame, cards, energy cells, and activate
 * button as the warehouse and apple windows. Callers pass juice capital,
 * the water root, juice progress, and warehouse apples.
 */

import { useEffect, useRef, useState, type ReactNode } from "react";
import ProductionProgressGain from "@/components/v2/ProductionProgressGain";
import CycleDurationDeltaCaption from "@/components/v2/CycleDurationDeltaCaption";
import { formatFactoryCharge } from "@/lib/juiceProduction";
import { planFactoryChargePaint } from "@/lib/factoryChargeReveal";
import {
  resolveEnergyGuide,
  resolveTutorialActivateFrame,
} from "@/lib/tutorialHighlight";
import { motion } from "framer-motion";
import factoryArtUrl from "@/assets/factory-field.webp";
import coinArtUrl from "@/assets/farm-capital-coins.webp";
import lightningGoldUrl from "@/assets/warehouse-lightning.webp";
import lightningRedUrl from "@/assets/energy-lightning-red.webp";
import hourglassGoldUrl from "@/assets/warehouse-hourglass-gold.webp";
import hourglassRedUrl from "@/assets/warehouse-hourglass-red.webp";
import tutorialRocketUrl from "@/assets/tutorial-rocket.webp";
import stopwatchArtUrl from "@/assets/warehouse-stopwatch.webp";
import appleArtUrl from "@/assets/warehouse-apple.webp";
import chargeAppleArtUrl from "@/assets/factory-charge-apple.webp";
import juiceArtUrl from "@/assets/factory-juice-icon.webp";
import juiceCreditArtUrl from "@/assets/factory-juice-collect.webp";
import activateJuiceArtUrl from "@/assets/factory-activate-juice.webp";
import SecondsCreditFlash, {
  useSecondsCreditBurst,
} from "@/components/v2/SecondsCreditFlash";
import WarehouseActivateHint from "@/components/v2/WarehouseActivateHint";
import {
  V3_SEGMENT_SECONDS,
  V3_VISUAL_SCALE_SECONDS,
} from "@/components/v2/EconomyV3RootSystem";
import { V3_CARE_PLAYABLE_MIN_SECONDS } from "@/lib/v3CareClient";
import { WAREHOUSE_FULL_WARNING } from "@/lib/warehouseOverflow";
import { formatPlainCredit, REWARD_CREDIT_FLOAT } from "@/lib/warehouse";
import {
  armWarehouseEnergyCollectGuard,
  emptyWarehouseEnergyCells,
  idleWarehouseEnergyCollectGuard,
  packWarehouseEnergyCells,
  reconcileWarehouseEnergyCells,
  sumWarehouseEnergyCells,
  type WarehouseEnergyCollectGuard,
} from "@/lib/warehouseEnergyCells";
import {
  freezeTutorialFactoryClock,
  tutorialFactoryCountdownLabel,
  unfreezeTutorialFactoryClock,
} from "@/lib/tutorialFactoryClock";

function smoothFactoryBoostSlots(seconds: number): number[] {
  const slots = emptyWarehouseEnergyCells();
  let remaining = Math.max(0, Math.min(V3_VISUAL_SCALE_SECONDS, seconds));
  for (let i = 0; i < slots.length && remaining > 0; i += 1) {
    const take = Math.min(V3_SEGMENT_SECONDS, remaining);
    slots[i] = take;
    remaining -= take;
  }
  return slots;
}

type Props = {
  title: string;
  investedLabel: string;
  onClose: () => void;
  /** Water root seconds still waiting to be transferred. */
  rootSeconds?: number;
  /** Spendable water reserve seconds already moved into «Накоплено». */
  reserveSeconds: number;
  /** Juice leftover, 0–100, from the live factory progress. */
  juiceProgress: number;
  /** Last water action's awarded share of one juice. 0 hides the gain. */
  progressGain?: number;
  /** True while the juice bar eases to the awarded fill. */
  juicePulse?: boolean;
  /** Whole juice just awarded; the existing +N popup. */
  juiceGain?: number;
  /** Server stored/lost lines. Replaces the plain +N when present. */
  juiceRewardLines?: string[];
  /** Coin and juice carton on the header icon. */
  rewards?: ReactNode;
  warehouseApples: number;
  loadedApples: number;
  maxLoad: number;
  cellCapacity: number;
  cells: [number, number, number];
  fillDisabled?: boolean;
  onFill: () => void;
  activateDisabled?: boolean;
  /** start = «Произвести»; acknowledge = «Уход» for this activity's completed session. */
  activateAction?: "start" | "acknowledge";
  /** Why start is unavailable. Empty when the button can be pressed. */
  activateHint?: string | null;
  onActivate: () => void;
  /** Factory capital. Zero paints the energy cells red; any amount paints them gold. */
  investedAmount?: number;
  /** Last confirmed change of this object's full cycle, whole seconds. */
  cycleDurationDeltaSeconds?: number | null;
  /** Tutorial factory: red hourglass from construction, gold after capital. */
  tutorialCycle?: boolean;
  /** Tutorial rocket on the hourglass. Fills the cell row, then the player produces juice. */
  tutorialBoost?: "ready" | "used" | null;
  onTutorialBoost?: () => Promise<void> | void;
  /** White pulse on the close button. Off unless closing is the next step. */
  highlightClose?: boolean;
  /** White pulse on «Произвести» once the button can be pressed. */
  highlightActivate?: boolean;
  /** Rocket speech: card while the rocket is offered, then tappable cells. */
  highlightEnergy?: boolean;
  /** White pulse around the raw cells and «Заполнить» after energy is collected. */
  highlightCharge?: boolean;
  /** Increments only after a successful fill. The cells then ease to `cells`. */
  chargeReveal?: number;
  /** Collect one cell: server moves that cell's seconds into the water reserve. */
  onCollectCell?: (seconds: number) => Promise<void> | void;
  /** Server warehouse used >= capacity. Does not disable the button. */
  warehouseFull?: boolean;
};

function readLiveFlask(): string {
  if (typeof document === "undefined") return "—:—";
  const time = document.querySelector(
    "[data-v3-root-wait-timer] [data-timer-label]",
  );
  const fromAttr = time?.getAttribute("data-timer-label")?.trim();
  if (fromAttr) return fromAttr;
  return time?.textContent?.trim() || "—:—";
}

export default function FactoryWindow({
  title,
  investedLabel,
  onClose,
  rootSeconds,
  reserveSeconds,
  juiceProgress,
  progressGain = 0,
  juicePulse = false,
  juiceGain = 0,
  juiceRewardLines,
  rewards,
  cellCapacity,
  cells,
  fillDisabled,
  onFill,
  activateDisabled,
  activateAction = "start",
  activateHint = null,
  onActivate,
  onCollectCell,
  investedAmount = 1,
  cycleDurationDeltaSeconds = null,
  tutorialCycle = false,
  tutorialBoost = null,
  onTutorialBoost,
  highlightClose = false,
  highlightActivate = false,
  highlightEnergy = false,
  highlightCharge = false,
  chargeReveal = 0,
  warehouseFull = false,
}: Props) {
  const energyTone = investedAmount > 0 ? "gold" : "red";
  const cycleCapital = Math.max(0, Number(investedAmount) || 0);
  const lightningArtUrl = energyTone === "red" ? lightningRedUrl : lightningGoldUrl;
  const hourglassArtUrl = energyTone === "red" ? hourglassRedUrl : hourglassGoldUrl;
  const [flaskLabel, setFlaskLabel] = useState(() =>
    tutorialCycle ? tutorialFactoryCountdownLabel(cycleCapital) : readLiveFlask(),
  );
  const credit = useSecondsCreditBurst();
  const [collectingIndex, setCollectingIndex] = useState<number | null>(null);
  const cellSeconds = Math.max(0, Number(rootSeconds ?? 0) || 0);
  const [paintedCells, setPaintedCells] = useState(cells);
  const [chargeMotion, setChargeMotion] = useState(false);
  const paintedCellsRef = useRef(cells);
  const chargeRevealSeen = useRef(chargeReveal);
  paintedCellsRef.current = paintedCells;
  const cellSecondsRef = useRef(cellSeconds);
  cellSecondsRef.current = cellSeconds;
  const slotsRef = useRef<number[] | null>(null);
  const holesRef = useRef<boolean[] | null>(null);
  const serverSeenRef = useRef<number | null>(null);
  const collectGuardRef = useRef<WarehouseEnergyCollectGuard>(
    idleWarehouseEnergyCollectGuard(),
  );
  if (slotsRef.current == null || holesRef.current == null) {
    const seeded = Math.max(0, Math.floor(cellSeconds));
    slotsRef.current = packWarehouseEnergyCells(seeded);
    serverSeenRef.current = seeded;
    holesRef.current = emptyWarehouseEnergyCells().map(() => false);
  }
  const [energySlots, setEnergySlots] = useState(slotsRef.current);
  const [boostPending, setBoostPending] = useState(false);
  const [boostPlaying, setBoostPlaying] = useState(false);
  const [rocketLeaving, setRocketLeaving] = useState(false);
  const [rocketHidden, setRocketHidden] = useState(false);
  const boostLockRef = useRef(false);
  const collectLockRef = useRef(false);
  const boostPlayingRef = useRef(false);
  const boostFrameRef = useRef<number | null>(null);
  const rocketLeaveTimerRef = useRef<number | null>(null);
  const boostGenerationRef = useRef(0);
  const arrivedFullRef = useRef(cellSeconds >= V3_VISUAL_SCALE_SECONDS);
  useEffect(() => {
    return () => {
      if (boostFrameRef.current != null) cancelAnimationFrame(boostFrameRef.current);
      if (rocketLeaveTimerRef.current != null) {
        window.clearTimeout(rocketLeaveTimerRef.current);
      }
    };
  }, []);
  useEffect(() => {
    const tick = () =>
      setFlaskLabel(
        tutorialCycle
          ? tutorialFactoryCountdownLabel(cycleCapital)
          : readLiveFlask(),
      );
    tick();
    const id = window.setInterval(tick, 250);
    return () => window.clearInterval(id);
  }, [tutorialCycle, cycleCapital]);
  useEffect(() => {
    if (!tutorialCycle || boostPlayingRef.current) return;
    if (cellSeconds < V3_VISUAL_SCALE_SECONDS) return;
    freezeTutorialFactoryClock();
    setFlaskLabel(tutorialFactoryCountdownLabel(cycleCapital));
  }, [tutorialCycle, cycleCapital, cellSeconds]);
  useEffect(() => {
    const reveal = chargeReveal !== chargeRevealSeen.current;
    const plan = planFactoryChargePaint({
      shown: paintedCellsRef.current,
      incoming: cells,
      reveal,
    });
    if (!plan.animate) {
      chargeRevealSeen.current = chargeReveal;
      setChargeMotion(false);
      setPaintedCells(plan.to);
      return;
    }
    chargeRevealSeen.current = chargeReveal;
    setChargeMotion(false);
    setPaintedCells(plan.from);
    let follow = 0;
    const frame = requestAnimationFrame(() => {
      setChargeMotion(true);
      follow = requestAnimationFrame(() => {
        setPaintedCells(plan.to);
      });
    });
    return () => {
      cancelAnimationFrame(frame);
      cancelAnimationFrame(follow);
    };
  }, [cells, chargeReveal]);
  useEffect(() => {
    if (boostPlayingRef.current) return;
    const server = Math.max(0, Math.floor(cellSeconds));
    // The pour can finish before the server echo. Don't wipe that row on 0.
    if (server === 0 && (serverSeenRef.current ?? 0) === 0) return;
    const current = slotsRef.current ?? emptyWarehouseEnergyCells();
    const holes = holesRef.current ?? current.map(() => false);
    const previousGuard = collectGuardRef.current;
    const reconciled = reconcileWarehouseEnergyCells(
      current,
      server,
      holes,
      serverSeenRef.current,
      previousGuard,
    );
    slotsRef.current = reconciled.slots;
    holesRef.current = holes;
    serverSeenRef.current = reconciled.acknowledgedServer;
    collectGuardRef.current = reconciled.guard;
    setEnergySlots(reconciled.slots);
  }, [cellSeconds]);
  const accumulated = Math.min(
    V3_VISUAL_SCALE_SECONDS,
    Math.floor(Math.max(0, Number(reserveSeconds) || 0)),
  );
  const accumulatedPct = (accumulated / V3_VISUAL_SCALE_SECONDS) * 100;
  const juicePct = Math.min(100, Math.max(0, Number(juiceProgress) || 0));
  const juiceShown = Math.round(juicePct);
  const cellCap = Math.max(1, Math.floor(Number(cellCapacity) || 1));
  const acknowledging = activateAction === "acknowledge";
  const activateReady = acknowledging
    ? activateDisabled !== true
    : activateDisabled !== true && accumulated >= V3_CARE_PLAYABLE_MIN_SECONDS;
  const showRocket =
    !rocketHidden && (tutorialBoost === "ready" || rocketLeaving);
  const rocketPulsing = showRocket && !boostPlaying && !rocketLeaving;
  const collectableCount = energySlots.reduce((count, slot) => {
    const seconds = Math.floor(Math.max(0, slot));
    return count + (!boostPlaying && seconds >= 1 && onCollectCell != null ? 1 : 0);
  }, 0);
  const showActivateFrame = resolveTutorialActivateFrame({
    stage: highlightActivate,
    buttonEnabled: activateDisabled !== true,
    rocketVisible: showRocket,
  });
  const energyGuide = resolveEnergyGuide({
    active: highlightEnergy || showRocket || boostPlaying,
    rocketOffered: showRocket || boostPlaying,
    collectableCount,
  });
  const juiceAward = formatPlainCredit(juiceGain);

  return (
    <section
      className="warehouse-window factory-window"
      data-factory-object-window="true"
    >
      <svg width="0" height="0" aria-hidden="true" style={{ position: "absolute" }}>
        <filter
          id="farm-capital-coin-outline"
          x="-40%"
          y="-40%"
          width="180%"
          height="180%"
          colorInterpolationFilters="sRGB"
        >
          <feMorphology in="SourceAlpha" operator="dilate" radius="1" result="dilated" />
          <feFlood floodColor="#8c241c" result="color" />
          <feComposite in="color" in2="dilated" operator="in" result="outline" />
          <feMerge>
            <feMergeNode in="outline" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </svg>
      <header className="warehouse-window-head">
        <img
          className="warehouse-window-art"
          src={factoryArtUrl}
          alt=""
          draggable={false}
          data-factory-art="true"
        />
        {rewards ? (
          <div
            className="factory-window-reward-slot"
            data-factory-window-reward-slot="true"
          >
            {rewards}
          </div>
        ) : null}
        <h2 className="warehouse-window-title">{title}</h2>
        <button
          type="button"
          className="warehouse-window-close"
          data-factory-close="true"
          aria-label="Скрыть облако активности"
          onClick={onClose}
        >
          {highlightClose ? (
            <span
              className="farm-capital-close-hint"
              data-tutorial-close-hint="true"
              aria-hidden="true"
            />
          ) : null}
        </button>
      </header>
      <div className="warehouse-window-body">
        <div className="warehouse-window-panels">
          <div className="warehouse-window-panel" data-factory-panel="true">
            <article className="warehouse-window-card" data-warehouse-invested="true">
              <img
                className="warehouse-window-coins"
                src={coinArtUrl}
                alt=""
                draggable={false}
              />
              <div className="warehouse-window-card-copy">
                <p className="warehouse-window-card-label">Вложено</p>
                <p className="warehouse-window-card-value">{investedLabel}</p>
              </div>
            </article>
            <article
              className="warehouse-window-card warehouse-window-card--energy"
              data-tutorial-energy-card={energyGuide === "card" ? "true" : undefined}
            >
              <div
                className="warehouse-hourglass"
                data-warehouse-hourglass="true"
                data-hourglass-tone={energyTone}
              >
                <div className="warehouse-hourglass-art-wrap">
                  <img
                    className="warehouse-hourglass-art"
                    src={hourglassArtUrl}
                    alt=""
                    draggable={false}
                  />
                  {showRocket ? (
                    <button
                      type="button"
                      className={`warehouse-tutorial-rocket${
                        rocketPulsing ? " warehouse-tutorial-rocket--pulse" : ""
                      }${rocketLeaving ? " warehouse-tutorial-rocket--leave" : ""}`}
                      data-factory-tutorial-rocket="true"
                      data-factory-tutorial-rocket-state={
                        rocketPulsing ? "ready" : "used"
                      }
                      aria-label="Ускоритель"
                      disabled={boostPlaying || rocketLeaving || boostPending}
                      onPointerDown={(event) => {
                        event.stopPropagation();
                        if (
                          boostPlaying ||
                          rocketLeaving ||
                          boostPending ||
                          boostLockRef.current ||
                          !onTutorialBoost
                        ) {
                          return;
                        }
                        boostLockRef.current = true;
                        const generation = boostGenerationRef.current + 1;
                        boostGenerationRef.current = generation;
                        const prevSlots = slotsRef.current;
                        const prevHoles = holesRef.current;
                        const prevSeen = serverSeenRef.current;
                        const prevGuard = collectGuardRef.current;
                        boostPlayingRef.current = true;
                        setBoostPlaying(true);
                        setBoostPending(true);
                        setRocketLeaving(true);
                        rocketLeaveTimerRef.current = window.setTimeout(() => {
                          if (boostGenerationRef.current !== generation) return;
                          setRocketHidden(true);
                        }, 280);
                        const started = performance.now();
                        const startSeconds = sumWarehouseEnergyCells(prevSlots ?? []);
                        const paint = (now: number) => {
                          if (boostGenerationRef.current !== generation) return;
                          const progress = Math.min(1, (now - started) / 2200);
                          const seconds =
                            startSeconds +
                            (V3_VISUAL_SCALE_SECONDS - startSeconds) * progress;
                          const filled = smoothFactoryBoostSlots(seconds);
                          slotsRef.current = filled;
                          holesRef.current = filled.map(() => false);
                          setEnergySlots(filled);
                          if (progress < 1) {
                            boostFrameRef.current = requestAnimationFrame(paint);
                            return;
                          }
                          boostFrameRef.current = null;
                          boostPlayingRef.current = false;
                          setBoostPlaying(false);
                          arrivedFullRef.current = true;
                          if (tutorialCycle) {
                            freezeTutorialFactoryClock();
                            setFlaskLabel(tutorialFactoryCountdownLabel(cycleCapital));
                          }
                          const serverNow = Math.max(
                            0,
                            Math.floor(cellSecondsRef.current),
                          );
                          if (serverNow > 0) {
                            const holes =
                              holesRef.current ??
                              emptyWarehouseEnergyCells().map(() => false);
                            const synced = reconcileWarehouseEnergyCells(
                              slotsRef.current ?? emptyWarehouseEnergyCells(),
                              serverNow,
                              holes,
                              serverSeenRef.current,
                              collectGuardRef.current,
                            );
                            slotsRef.current = synced.slots;
                            holesRef.current = holes;
                            serverSeenRef.current = synced.acknowledgedServer;
                            collectGuardRef.current = synced.guard;
                            setEnergySlots(synced.slots);
                          }
                        };
                        boostFrameRef.current = requestAnimationFrame(paint);
                        void Promise.resolve(onTutorialBoost())
                          .catch(() => {
                            boostGenerationRef.current += 1;
                            boostPlayingRef.current = false;
                            boostLockRef.current = false;
                            if (boostFrameRef.current != null) {
                              cancelAnimationFrame(boostFrameRef.current);
                              boostFrameRef.current = null;
                            }
                            if (rocketLeaveTimerRef.current != null) {
                              window.clearTimeout(rocketLeaveTimerRef.current);
                              rocketLeaveTimerRef.current = null;
                            }
                            slotsRef.current = prevSlots;
                            holesRef.current = prevHoles;
                            serverSeenRef.current = prevSeen;
                            collectGuardRef.current = prevGuard;
                            setEnergySlots(prevSlots ?? emptyWarehouseEnergyCells());
                            arrivedFullRef.current = false;
                            if (tutorialCycle) {
                              unfreezeTutorialFactoryClock();
                              setFlaskLabel(tutorialFactoryCountdownLabel(cycleCapital));
                            }
                            setBoostPlaying(false);
                            setRocketLeaving(false);
                            setRocketHidden(false);
                          })
                          .finally(() => setBoostPending(false));
                      }}
                    >
                      <img
                        className="warehouse-tutorial-rocket-art"
                        src={tutorialRocketUrl}
                        alt=""
                        draggable={false}
                      />
                    </button>
                  ) : null}
                </div>
                <div className="warehouse-hourglass-readout">
                  <span
                    className="warehouse-hourglass-time"
                    data-warehouse-hourglass-time="true"
                  >
                    {flaskLabel}
                  </span>
                  <CycleDurationDeltaCaption
                    seconds={cycleDurationDeltaSeconds}
                  />
                </div>
              </div>
              <div className="warehouse-window-energy-copy">
                <p className="warehouse-window-card-label">Накопление энергии</p>
                <div
                  className={`warehouse-energy-cells${
                    boostPlaying ? " warehouse-energy-cells--filling" : ""
                  }`}
                  data-warehouse-energy-cells="true"
                  data-energy-tone={energyTone}
                >
                  {energySlots.map((slotSeconds, i) => {
                    const raw = Math.max(0, slotSeconds);
                    const seconds = Math.floor(raw);
                    const fill = Math.min(1, raw / V3_SEGMENT_SECONDS);
                    const state =
                      fill >= 1 ? "full" : fill > 0 ? "partial" : "empty";
                    const pulse = seconds >= 1;
                    const collectable =
                      !boostPlaying && seconds >= 1 && onCollectCell != null;
                    const stage = Math.min(V3_SEGMENT_SECONDS, seconds);
                    const body = (
                      <>
                        <span className="warehouse-energy-cell-well" aria-hidden="true">
                          <span
                            className="warehouse-energy-cell-fill"
                            data-warehouse-energy-stage-fill={stage}
                            style={{ height: `${fill * 100}%` }}
                          />
                        </span>
                        <img
                          className="warehouse-energy-cell-icon"
                          src={lightningArtUrl}
                          alt=""
                          draggable={false}
                        />
                      </>
                    );
                    if (!collectable) {
                      return (
                        <span
                          key={i}
                          className={`warehouse-energy-cell warehouse-energy-cell--${state}${
                            pulse ? " warehouse-energy-cell--pulse" : ""
                          }`}
                          data-warehouse-energy-cell={i}
                          data-warehouse-energy-fill={fill.toFixed(2)}
                          data-warehouse-energy-stage={stage}
                        >
                          {body}
                        </span>
                      );
                    }
                    return (
                      <button
                        key={i}
                        type="button"
                        className={`warehouse-energy-cell warehouse-energy-cell--${state}${
                          pulse && energyGuide !== "cells"
                            ? " warehouse-energy-cell--pulse"
                            : ""
                        }`}
                        data-warehouse-energy-cell={i}
                        data-warehouse-energy-fill={fill.toFixed(2)}
                        data-warehouse-energy-stage={stage}
                        aria-label={`Собрать ${seconds} секунд`}
                        disabled={collectingIndex === i}
                        onClick={() => {
                          if (
                            collectLockRef.current ||
                            collectingIndex != null ||
                            !onCollectCell
                          ) {
                            return;
                          }
                          const previous = (slotsRef.current ?? energySlots).slice();
                          const collected = Math.floor(previous[i] ?? 0);
                          if (collected < 1) return;
                          collectLockRef.current = true;
                          const prevSeen = serverSeenRef.current;
                          const prevGuard = collectGuardRef.current;
                          const next = previous.slice();
                          next[i] = 0;
                          if (holesRef.current) holesRef.current[i] = true;
                          slotsRef.current = next;
                          collectGuardRef.current = armWarehouseEnergyCollectGuard(
                            prevGuard,
                            prevSeen,
                            collected,
                          );
                          setEnergySlots(next);
                          setCollectingIndex(i);
                          credit.push(collected);
                          void Promise.resolve(onCollectCell(collected))
                            .then(() => {
                              credit.settle(true, collected);
                            })
                            .catch(() => {
                              credit.settle(false, collected);
                              if (holesRef.current) holesRef.current[i] = false;
                              slotsRef.current = previous;
                              serverSeenRef.current = prevSeen;
                              collectGuardRef.current = prevGuard;
                              setEnergySlots(previous);
                            })
                            .finally(() => {
                              collectLockRef.current = false;
                              setCollectingIndex(null);
                            });
                        }}
                      >
                        {energyGuide === "cells" ? (
                          <span
                            className="tutorial-energy-cell-frame"
                            data-tutorial-energy-cell="true"
                            aria-hidden="true"
                          />
                        ) : null}
                        {body}
                      </button>
                    );
                  })}
                </div>
              </div>
              {energyGuide === "card" ? (
                <span className="tutorial-energy-card-frame" aria-hidden="true" />
              ) : null}
            </article>
            <article
              className="warehouse-window-card"
              data-warehouse-accumulated="true"
            >
              <img
                className="warehouse-window-stopwatch"
                src={stopwatchArtUrl}
                alt=""
                draggable={false}
                data-warehouse-stopwatch="true"
              />
              <div className="warehouse-window-accumulated-copy">
                <div className="warehouse-window-accumulated-head">
                  <p className="warehouse-window-card-label">Накоплено</p>
                  <SecondsCreditFlash amount={credit.amount} burstKey={credit.burstKey} />
                </div>
                <div
                  className="warehouse-window-bar"
                  data-warehouse-accumulated-bar="true"
                  role="progressbar"
                  aria-valuemin={0}
                  aria-valuemax={V3_VISUAL_SCALE_SECONDS}
                  aria-valuenow={accumulated}
                  aria-label={`Накоплено ${accumulated} с из ${V3_VISUAL_SCALE_SECONDS} с`}
                >
                  <span
                    className="warehouse-window-bar-fill warehouse-window-bar-fill--green warehouse-window-bar-fill--accumulated"
                    style={{ width: `${accumulatedPct}%` }}
                  />
                </div>
                <p
                  className="warehouse-window-bar-label"
                  data-warehouse-accumulated-label="true"
                >
                  {accumulated} / {V3_VISUAL_SCALE_SECONDS} с
                </p>
              </div>
            </article>
            <article
              className="warehouse-window-card"
              data-warehouse-gear-progress="true"
              data-factory-apples="true"
            >
              <span className="factory-charge-crate-slot">
                <img
                  className="factory-charge-crate"
                  src={chargeAppleArtUrl}
                  alt=""
                  draggable={false}
                  data-factory-apples-icon="true"
                />
              </span>
              <div
                className="warehouse-window-gear-copy"
                data-factory-charge-guide={highlightCharge ? "true" : "false"}
              >
                <p className="warehouse-window-card-label">Сырьё</p>
                <div
                  className="factory-charge-cells"
                  data-factory-charge-cells="true"
                  data-factory-charge-reveal={chargeMotion ? "true" : "false"}
                >
                  {paintedCells.map((filled, index) => {
                    const amount = Math.max(0, Number(filled) || 0);
                    const pct = Math.min(100, (amount / cellCap) * 100);
                    const state =
                      pct >= 100 ? "full" : pct > 0 ? "partial" : "empty";
                    const shownPct = Math.round(pct);
                    return (
                      <span
                        key={index}
                        className={`factory-charge-cell factory-charge-cell--${state}`}
                        data-factory-charge-cell={index}
                        data-factory-charge-state={state}
                        data-factory-charge-fill={pct.toFixed(2)}
                        role="progressbar"
                        aria-valuemin={0}
                        aria-valuemax={cellCap}
                        aria-valuenow={amount}
                        aria-label={`Ячейка ${index + 1}: ${formatFactoryCharge(amount)} из ${cellCap}`}
                      >
                        <span className="factory-charge-cell-well" aria-hidden="true">
                          <span
                            className="factory-charge-cell-fill"
                            style={{ height: `${pct}%` }}
                          />
                        </span>
                        {shownPct > 0 ? (
                          <span className="factory-charge-cell-pct" aria-hidden="true">
                            {shownPct}%
                          </span>
                        ) : null}
                        <img
                          className="factory-charge-cell-icon"
                          src={appleArtUrl}
                          alt=""
                          draggable={false}
                        />
                      </span>
                    );
                  })}
                </div>
                <div className="factory-fill-all-slot">
                <button
                  type="button"
                  className="factory-fill-all"
                  data-factory-fill-all="true"
                  disabled={fillDisabled === true}
                  onClick={() => {
                    if (fillDisabled) return;
                    onFill();
                  }}
                >
                  <img
                    className="factory-fill-all-apple"
                    src={appleArtUrl}
                    alt=""
                    draggable={false}
                  />
                  <span className="factory-fill-all-label">Заполнить</span>
                  </button>
                </div>
                {highlightCharge ? (
                  <span
                    className="tutorial-energy-card-frame"
                    data-tutorial-factory-charge="true"
                    aria-hidden="true"
                  />
                ) : null}
                </div>
              </article>
            <article
              className="warehouse-window-card"
              data-warehouse-gear-progress="true"
              data-factory-juice-progress="true"
            >
              <img
                className="warehouse-window-progress-gear"
                src={juiceArtUrl}
                alt=""
                draggable={false}
                data-factory-juice-icon="true"
              />
              <div className="warehouse-window-gear-copy">
                <p className="warehouse-window-card-label">
                  Прогресс до следующего сока
                </p>
                <div
                  className={`warehouse-window-bar${
                    juicePulse ? " warehouse-window-bar--pulse" : ""
                  }`}
                  role="progressbar"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={juiceShown}
                  aria-label={`Прогресс следующего сока ${juiceShown} из 100`}
                >
                  <span
                    className="warehouse-window-bar-fill warehouse-window-bar-fill--gold warehouse-window-bar-fill--animate"
                    style={{ width: `${juicePct}%` }}
                  />
                </div>
                <p
                  className="warehouse-window-bar-label production-progress-readout"
                  data-factory-juice-progress-label="true"
                >
                  <span>{juiceShown} / 100</span>
                  <ProductionProgressGain fraction={progressGain} />
                </p>
                {juiceRewardLines && juiceRewardLines.length > 0 ? (
                  <motion.span
                    className="apple-basket-popup v3-sky-warehouse-capacity-gain reward-credit-plain reward-credit-plain--juice"
                    data-v3-sky-factory-juice-gain="true"
                    initial={REWARD_CREDIT_FLOAT.initial}
                    animate={REWARD_CREDIT_FLOAT.animate}
                    exit={REWARD_CREDIT_FLOAT.exit}
                    transition={REWARD_CREDIT_FLOAT.transition}
                  >
                    <span className="apple-popup-label reward-credit-gear-label warehouse-resource-credit">
                      {juiceRewardLines.map((line) => (
                        <span key={line}>{line}</span>
                      ))}
                    </span>
                  </motion.span>
                ) : juiceAward ? (
                  <motion.span
                    className="apple-basket-popup v3-sky-warehouse-capacity-gain reward-credit-plain reward-credit-plain--juice"
                    data-v3-sky-factory-juice-gain="true"
                    initial={REWARD_CREDIT_FLOAT.initial}
                    animate={REWARD_CREDIT_FLOAT.animate}
                    exit={REWARD_CREDIT_FLOAT.exit}
                    transition={REWARD_CREDIT_FLOAT.transition}
                  >
                    <span className="apple-popup-label reward-credit-gear-label">
                      <img
                        className="reward-credit-juice-icon"
                        src={juiceCreditArtUrl}
                        alt=""
                        draggable={false}
                      />
                      {juiceAward}
                    </span>
                  </motion.span>
                ) : null}
              </div>
            </article>
            <span className="tutorial-action-host">
            {warehouseFull ? (
              <span
                className="warehouse-full-warning"
                data-warehouse-full-warning="true"
                role="status"
              >
                {WAREHOUSE_FULL_WARNING}
              </span>
            ) : null}
            <WarehouseActivateHint hint={activateHint ?? null} />
            <button
              type="button"
              className={`warehouse-window-activate${
                activateReady ? " warehouse-window-activate--ready" : ""
              }`}
              data-warehouse-activate="true"
              data-warehouse-activate-action={activateAction}
              data-warehouse-activate-ready={activateReady ? "true" : "false"}
              disabled={activateDisabled === true}
              title={activateHint ?? undefined}
              onClick={() => {
                if (activateDisabled) return;
                onActivate();
              }}
            >
              <img
                className="warehouse-window-activate-gear"
                src={activateJuiceArtUrl}
                alt=""
                draggable={false}
                data-factory-activate-icon="true"
              />
              {acknowledging ? "Уход" : "Произвести"}
            </button>
            {showActivateFrame ? (
              <span
                className="tutorial-vault-line tutorial-inset-frame"
                data-tutorial-activate-hint="true"
                aria-hidden="true"
              />
            ) : null}
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
