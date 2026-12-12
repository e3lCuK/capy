/**
 * Apple-tree sky panel. Same frame, cards, energy cells, and activate
 * button as the warehouse window. No resource tabs. Callers pass the
 * tree's own capital, sun-root seconds, and apple progress.
 */

import { useEffect, useRef, useState, type ReactNode } from "react";
import ProductionProgressGain from "@/components/v2/ProductionProgressGain";
import {
  resolveEnergyGuide,
  resolveTutorialActivateFrame,
} from "@/lib/tutorialHighlight";
import treeArtUrl from "@/assets/apple-tree-stage1-bare.webp";
import coinArtUrl from "@/assets/farm-capital-coins.webp";
import lightningGoldUrl from "@/assets/warehouse-lightning.webp";
import lightningRedUrl from "@/assets/energy-lightning-red.webp";
import hourglassGoldUrl from "@/assets/warehouse-hourglass-gold.webp";
import hourglassRedUrl from "@/assets/warehouse-hourglass-red.webp";
import tutorialRocketUrl from "@/assets/tutorial-rocket.webp";
import stopwatchArtUrl from "@/assets/warehouse-stopwatch.webp";
import appleArtUrl from "@/assets/warehouse-apple.webp";
import activateAppleArtUrl from "@/assets/apple-activate-icon.webp";
import {
  freezeTutorialTreeClock,
  tutorialTreeCountdownLabel,
  unfreezeTutorialTreeClock,
} from "@/lib/tutorialTreeClock";
import SecondsCreditFlash, {
  useSecondsCreditBurst,
} from "@/components/v2/SecondsCreditFlash";
import CycleDurationDeltaCaption from "@/components/v2/CycleDurationDeltaCaption";
import WarehouseActivateHint from "@/components/v2/WarehouseActivateHint";
import {
  V3_SEGMENT_SECONDS,
  V3_VISUAL_SCALE_SECONDS,
} from "@/components/v2/EconomyV3RootSystem";
import { V3_CARE_PLAYABLE_MIN_SECONDS } from "@/lib/v3CareClient";
import { WAREHOUSE_FULL_WARNING } from "@/lib/warehouseOverflow";
import {
  armWarehouseEnergyCollectGuard,
  emptyWarehouseEnergyCells,
  idleWarehouseEnergyCollectGuard,
  packWarehouseEnergyCells,
  reconcileWarehouseEnergyCells,
  sumWarehouseEnergyCells,
  type WarehouseEnergyCollectGuard,
} from "@/lib/warehouseEnergyCells";

function smoothAppleBoostSlots(seconds: number): number[] {
  const slots = emptyWarehouseEnergyCells();
  let remaining = Math.max(0, Math.min(V3_VISUAL_SCALE_SECONDS, seconds));
  for (let i = 0; i < slots.length && remaining > 0; i++) {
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
  /** Sun root seconds still waiting to be transferred. */
  rootSeconds?: number;
  /** Spendable sun reserve seconds already moved into «Накоплено». */
  reserveSeconds: number;
  /** Apple leftover, 0–100, from the live apple-progress state. */
  appleProgress: number;
  /** Last sun action's awarded share of one apple. 0 hides the gain. */
  progressGain?: number;
  /** Brief flash when the fallen apple is collected. */
  applePulse?: boolean;
  activateDisabled?: boolean;
  /** start = «Ухаживать»; acknowledge = «Уход» for this activity's completed session. */
  activateAction?: "start" | "acknowledge";
  /** Why start is unavailable. Empty when the button can be pressed. */
  activateHint?: string | null;
  onActivate: () => void;
  /** Tree capital. Zero paints the energy cells red; any amount paints them gold. */
  investedAmount?: number;
  /** Last confirmed change of this object's full cycle, whole seconds. */
  cycleDurationDeltaSeconds?: number | null;
  /** Collect one cell: server moves that cell's seconds into the sun reserve. */
  onCollectCell?: (seconds: number) => Promise<void> | void;
  /** Apples and the income coin on the header icon after the sun activity. */
  rewards?: ReactNode;
  /** Tutorial apple tree: hourglass runs on T(K) from build or capital. */
  tutorialCycle?: boolean;
  /**
   * Stage-8 accelerator. `ready` pulses until the player fills the cell row.
   * Hidden outside that tutorial beat.
   */
  tutorialBoost?: "ready" | "used" | null;
  onTutorialBoost?: () => Promise<void> | void;
  /** White pulse on the close button. Off unless closing is the next step. */
  highlightClose?: boolean;
  /** White pulse on «Ухаживать» once the button can be pressed. */
  highlightActivate?: boolean;
  /** Rocket speech: card while the rocket is offered, then tappable cells. */
  highlightEnergy?: boolean;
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

export default function AppleTreeWindow({
  title,
  investedLabel,
  onClose,
  rootSeconds,
  reserveSeconds,
  appleProgress,
  progressGain = 0,
  applePulse = false,
  activateDisabled,
  activateAction = "start",
  activateHint = null,
  onActivate,
  onCollectCell,
  investedAmount = 1,
  cycleDurationDeltaSeconds = null,
  rewards,
  tutorialCycle = false,
  tutorialBoost = null,
  onTutorialBoost,
  highlightClose = false,
  highlightActivate = false,
  highlightEnergy = false,
  warehouseFull = false,
}: Props) {
  const energyTone = investedAmount > 0 ? "gold" : "red";
  const lightningArtUrl = energyTone === "red" ? lightningRedUrl : lightningGoldUrl;
  const hourglassArtUrl = energyTone === "red" ? hourglassRedUrl : hourglassGoldUrl;
  const cycleCapital = Math.max(0, Number(investedAmount) || 0);
  const [flaskLabel, setFlaskLabel] = useState(() =>
    tutorialCycle ? tutorialTreeCountdownLabel(cycleCapital) : readLiveFlask(),
  );
  const credit = useSecondsCreditBurst();
  const [collectingIndex, setCollectingIndex] = useState<number | null>(null);
  const [boostPending, setBoostPending] = useState(false);
  const [boostPlaying, setBoostPlaying] = useState(false);
  const [rocketLeaving, setRocketLeaving] = useState(false);
  const [rocketHidden, setRocketHidden] = useState(false);
  const boostLockRef = useRef(false);
  const boostPlayingRef = useRef(false);
  const boostFrameRef = useRef<number | null>(null);
  const rocketLeaveTimerRef = useRef<number | null>(null);
  const boostGenerationRef = useRef(0);
  const cellSecondsRef = useRef(0);
  const cellSeconds = Math.max(0, Number(rootSeconds ?? 0) || 0);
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
  const arrivedFullRef = useRef(cellSeconds >= V3_VISUAL_SCALE_SECONDS);
  useEffect(() => {
    return () => {
      if (boostFrameRef.current != null) {
        cancelAnimationFrame(boostFrameRef.current);
      }
      if (rocketLeaveTimerRef.current != null) {
        window.clearTimeout(rocketLeaveTimerRef.current);
      }
    };
  }, []);
  useEffect(() => {
    const tick = () =>
      setFlaskLabel(
        tutorialCycle ? tutorialTreeCountdownLabel(cycleCapital) : readLiveFlask(),
      );
    tick();
    const id = window.setInterval(tick, 250);
    return () => window.clearInterval(id);
  }, [tutorialCycle, cycleCapital]);
  useEffect(() => {
    if (!tutorialCycle || boostPlayingRef.current) return;
    if (cellSeconds < V3_VISUAL_SCALE_SECONDS) return;
    freezeTutorialTreeClock();
    setFlaskLabel(tutorialTreeCountdownLabel(cycleCapital));
  }, [tutorialCycle, cycleCapital, cellSeconds]);
  useEffect(() => {
    if (boostPlayingRef.current) return;
    const server = Math.max(0, Math.floor(cellSeconds));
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
  const applePct = Math.min(100, Math.max(0, Number(appleProgress) || 0));
  const appleShown = Math.round(applePct);
  const acknowledging = activateAction === "acknowledge";
  const activateReady = acknowledging
    ? activateDisabled !== true
    : activateDisabled !== true && accumulated >= V3_CARE_PLAYABLE_MIN_SECONDS;
  const showRocket =
    tutorialBoost === "ready" && !rocketHidden && !arrivedFullRef.current;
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

  return (
    <section
      className="warehouse-window apple-tree-window"
      data-apple-tree-window="true"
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
          <feFlood floodColor="#187040" result="color" />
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
          src={treeArtUrl}
          alt=""
          draggable={false}
          data-apple-tree-art="true"
        />
        {rewards ? (
          <div
            className="apple-window-reward-slot"
            data-apple-window-reward-slot="true"
          >
            {rewards}
          </div>
        ) : null}
        <h2 className="warehouse-window-title">{title}</h2>
        <button
          type="button"
          className="warehouse-window-close"
          data-apple-tree-close="true"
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
          <div className="warehouse-window-panel" data-apple-tree-panel="true">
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
                      data-apple-tutorial-rocket="true"
                      data-apple-tutorial-rocket-state={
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
                          const filled = smoothAppleBoostSlots(seconds);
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
                          if (tutorialCycle) {
                            freezeTutorialTreeClock();
                            setFlaskLabel(tutorialTreeCountdownLabel(cycleCapital));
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
                            if (tutorialCycle) {
                              unfreezeTutorialTreeClock();
                              setFlaskLabel(tutorialTreeCountdownLabel(cycleCapital));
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
                          if (collectingIndex != null || !onCollectCell) return;
                          const previous = (slotsRef.current ?? energySlots).slice();
                          const collected = Math.floor(previous[i] ?? 0);
                          if (collected < 1) return;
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
                            .finally(() => setCollectingIndex(null));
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
              data-apple-progress="true"
            >
              <img
                className="warehouse-window-progress-gear"
                src={appleArtUrl}
                alt=""
                draggable={false}
                data-apple-progress-icon="true"
              />
              <div className="warehouse-window-gear-copy">
                <p className="warehouse-window-card-label">
                  Прогресс до следующего яблока
                </p>
                <div
                  className={`warehouse-window-bar${
                    applePulse ? " warehouse-window-bar--pulse" : ""
                  }`}
                  role="progressbar"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={appleShown}
                  aria-label={`Прогресс следующего яблока ${appleShown} из 100`}
                >
                  <span
                    className="warehouse-window-bar-fill warehouse-window-bar-fill--gold warehouse-window-bar-fill--animate"
                    style={{ width: `${applePct}%` }}
                  />
                </div>
                <p
                  className="warehouse-window-bar-label production-progress-readout"
                  data-apple-progress-label="true"
                >
                  <span>{appleShown} / 100</span>
                  <ProductionProgressGain fraction={progressGain} />
                </p>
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
                src={activateAppleArtUrl}
                alt=""
                draggable={false}
                data-apple-activate-icon="true"
              />
              {acknowledging ? "Уход" : "Ухаживать"}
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
