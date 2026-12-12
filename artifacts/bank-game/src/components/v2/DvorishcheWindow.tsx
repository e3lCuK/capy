/**
 * Yard sky panel. Same frame as the apple and factory cards, without an
 * invested row or an object-progress row. Callers pass the live excess column
 * and the seconds already sitting on Metelka.
 */

import { useEffect, useRef, useState } from "react";
import {
  resolveEnergyGuide,
  resolveTutorialActivateFrame,
} from "@/lib/tutorialHighlight";
import yardArtUrl from "@/assets/dvorishche-field.webp";
import lightningArtUrl from "@/assets/energy-lightning-gray.webp";
import hourglassArtUrl from "@/assets/warehouse-energy-hourglass.webp";
import tutorialRocketUrl from "@/assets/tutorial-rocket.webp";
import stopwatchArtUrl from "@/assets/warehouse-stopwatch.webp";
import broomArtUrl from "@/assets/dvorishche-activate-broom.webp";
import ExcessCleaningResultCard from "@/components/v2/ExcessCleaningResultCard";
import SecondsCreditFlash from "@/components/v2/SecondsCreditFlash";
import {
  V3_SEGMENT_SECONDS,
  V3_VISUAL_SCALE_SECONDS,
} from "@/components/v2/EconomyV3RootSystem";
import type {
  EconomyV2ExcessResultState,
  EconomyV2ExcessState,
} from "@/lib/api";
import { dvorishcheColumnRemainingSeconds } from "@/components/v2/DvorishcheExcessColumn";
import { V3_CARE_PLAYABLE_MIN_SECONDS } from "@/lib/v3CareClient";
import {
  addWarehouseEnergySeconds,
  emptyWarehouseEnergyCells,
  packWarehouseEnergyCells,
  sumWarehouseEnergyCells,
  trimWarehouseEnergyCells,
} from "@/lib/warehouseEnergyCells";

type Props = {
  onClose: () => void;
  excess?: EconomyV2ExcessState | null;
  /** Seconds already moved onto the Metelka button. */
  reserveSeconds: number;
  /** Debug seconds sitting in the cells until the player collects them. */
  stagedCellSeconds?: number;
  /** Seconds shown in «Накоплено». Cleaning passes 0, matching the old button. */
  accumulatedSeconds: number;
  elapsedMs?: number;
  transferring?: boolean;
  holdSeconds?: number;
  transferEnabled?: boolean;
  /** Moves only the clicked cell's seconds onto Metelka. */
  onCollectCell: (seconds: number) => boolean;
  cleaning?: boolean;
  activateDisabled?: boolean;
  onActivate: () => void;
  shovelPending?: boolean;
  onShovel: () => void;
  result?: EconomyV2ExcessResultState | null;
  resultBusy?: boolean;
  onResultContinue: () => void;
  /** Tutorial rocket. Fills only this yard row. */
  tutorialBoost?: "ready" | "used" | null;
  onTutorialBoost?: () => void;
  /** Seconds the tutorial rocket put in this row. null keeps the live excess column. */
  tutorialCellSeconds?: number | null;
  /** White pulse on the close button. Off unless closing is the next step. */
  highlightClose?: boolean;
  /** White pulse on the broom once cleaning can start. */
  highlightActivate?: boolean;
  /** Rocket speech: card while the rocket is offered, then tappable cells. */
  highlightEnergy?: boolean;
};

function smoothYardBoostSlots(seconds: number): number[] {
  const slots = emptyWarehouseEnergyCells();
  let left = Math.max(0, Math.min(V3_VISUAL_SCALE_SECONDS, seconds));
  for (let i = 0; i < slots.length && left > 0; i += 1) {
    const take = Math.min(V3_SEGMENT_SECONDS, left);
    slots[i] = take;
    left -= take;
  }
  return slots;
}

function readLiveFlask(): string {
  if (typeof document === "undefined") return "—:—";
  const time = document.querySelector(
    "[data-v3-root-wait-timer] [data-timer-label]",
  );
  const fromAttr = time?.getAttribute("data-timer-label")?.trim();
  if (fromAttr) return fromAttr;
  return time?.textContent?.trim() || "—:—";
}

export default function DvorishcheWindow({
  onClose,
  excess = null,
  reserveSeconds,
  stagedCellSeconds = 0,
  accumulatedSeconds,
  elapsedMs = 0,
  transferring = false,
  holdSeconds = 0,
  transferEnabled = false,
  onCollectCell,
  cleaning = false,
  activateDisabled = false,
  onActivate,
  shovelPending = false,
  onShovel,
  result = null,
  resultBusy = false,
  onResultContinue,
  tutorialBoost = null,
  onTutorialBoost,
  tutorialCellSeconds = null,
  highlightClose = false,
  highlightActivate = false,
  highlightEnergy = false,
}: Props) {
  const tutorialClockFrozen =
    tutorialBoost != null || tutorialCellSeconds != null;
  const [flaskLabel, setFlaskLabel] = useState(() =>
    tutorialClockFrozen ? "11:59" : readLiveFlask(),
  );
  useEffect(() => {
    if (tutorialBoost != null || tutorialCellSeconds != null) {
      setFlaskLabel("11:59");
      return;
    }
    const tick = () => setFlaskLabel(readLiveFlask());
    tick();
    const id = window.setInterval(tick, 250);
    return () => window.clearInterval(id);
  }, [tutorialBoost, tutorialCellSeconds]);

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
  const tutorialCells =
    tutorialCellSeconds == null
      ? null
      : Math.max(
          0,
          Math.min(V3_VISUAL_SCALE_SECONDS, Number(tutorialCellSeconds) || 0),
        );
  const cellSource = tutorialCells == null ? remaining : tutorialCells;
  const slotsRef = useRef<number[] | null>(null);
  const holesRef = useRef<boolean[] | null>(null);
  const serverSeenRef = useRef<number | null>(null);
  const boostLockRef = useRef(false);
  const boostPlayingRef = useRef(false);
  const boostFrameRef = useRef<number | null>(null);
  const rocketLeaveTimerRef = useRef<number | null>(null);
  const boostGenerationRef = useRef(0);
  const [boostPlaying, setBoostPlaying] = useState(false);
  const [boostPending, setBoostPending] = useState(false);
  const [rocketLeaving, setRocketLeaving] = useState(false);
  const [rocketHidden, setRocketHidden] = useState(false);
  if (slotsRef.current == null || holesRef.current == null) {
    const seeded = Math.max(0, Math.floor(cellSource));
    slotsRef.current = packWarehouseEnergyCells(seeded);
    serverSeenRef.current = seeded;
    holesRef.current = emptyWarehouseEnergyCells().map(() => false);
  }
  const [energySlots, setEnergySlots] = useState(slotsRef.current);
  useEffect(() => {
    return () => {
      if (boostFrameRef.current != null) cancelAnimationFrame(boostFrameRef.current);
      if (rocketLeaveTimerRef.current != null) {
        window.clearTimeout(rocketLeaveTimerRef.current);
      }
    };
  }, []);
  useEffect(() => {
    if (boostPlayingRef.current) return;
    const server = Math.max(0, Math.floor(cellSource));
    const holes = holesRef.current ?? emptyWarehouseEnergyCells().map(() => false);
    if (server === 0) {
      const cleared = emptyWarehouseEnergyCells();
      slotsRef.current = cleared;
      serverSeenRef.current = 0;
      holesRef.current = cleared.map(() => false);
      setEnergySlots(cleared);
      return;
    }
    if (serverSeenRef.current == null || slotsRef.current == null) return;
    const seen = serverSeenRef.current;
    if (server === seen) return;
    let next = slotsRef.current.slice();
    if (server > seen) {
      next = addWarehouseEnergySeconds(next, server - seen, holes);
    } else {
      const local = sumWarehouseEnergyCells(next);
      if (local > server) next = trimWarehouseEnergyCells(next, local - server);
      else if (local < server) {
        next = addWarehouseEnergySeconds(next, server - local, holes);
      }
    }
    slotsRef.current = next;
    serverSeenRef.current = server;
    setEnergySlots(next);
  }, [cellSource]);
  const accumulated = Math.min(
    V3_VISUAL_SCALE_SECONDS,
    Math.max(0, Math.floor(Number(accumulatedSeconds) || 0)),
  );
  const accumulatedPct = (accumulated / V3_VISUAL_SCALE_SECONDS) * 100;
  const excessReady = accumulated >= V3_CARE_PLAYABLE_MIN_SECONDS;
  const showResult = result != null && result.available === true;
  const claimReady = shovelPending && !cleaning && !showResult;
  const activateReady = !claimReady && !cleaning && !activateDisabled && excessReady;
  const showRocket = !rocketHidden && (tutorialBoost === "ready" || rocketLeaving);
  const rocketPulsing = showRocket && !boostPlaying && !rocketLeaving;
  const collectableCount = energySlots.reduce((count, slot) => {
    const seconds = Math.floor(Math.max(0, slot));
    return count + (!boostPlaying && seconds >= 1 && transferEnabled ? 1 : 0);
  }, 0);
  const showActivateFrame = resolveTutorialActivateFrame({
    stage: highlightActivate,
    buttonEnabled: !cleaning && activateDisabled !== true && excessReady,
    rocketVisible: showRocket,
  });
  const energyGuide = resolveEnergyGuide({
    active: highlightEnergy || showRocket || boostPlaying,
    rocketOffered: showRocket || boostPlaying,
    collectableCount,
  });

  return (
    <section
      className="warehouse-window dvorishche-window"
      data-dvorishche-object-window="true"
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
          <feFlood floodColor="#4e4034" result="color" />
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
          src={yardArtUrl}
          alt=""
          draggable={false}
          data-dvorishche-art="true"
        />
        <h2 className="warehouse-window-title">Дворище</h2>
        <button
          type="button"
          className="warehouse-window-close"
          data-dvorishche-close="true"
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
          <div className="warehouse-window-panel" data-dvorishche-panel="true">
            <article
              className="warehouse-window-card warehouse-window-card--energy"
              data-tutorial-energy-card={energyGuide === "card" ? "true" : undefined}
            >
              <div className="warehouse-hourglass" data-warehouse-hourglass="true">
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
                      data-dvorishche-tutorial-rocket="true"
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
                        boostPlayingRef.current = true;
                        setBoostPlaying(true);
                        setBoostPending(true);
                        setRocketLeaving(true);
                        rocketLeaveTimerRef.current = window.setTimeout(() => {
                          if (boostGenerationRef.current !== generation) return;
                          setRocketHidden(true);
                        }, 280);
                        const started = performance.now();
                        const startSeconds = sumWarehouseEnergyCells(
                          slotsRef.current ?? [],
                        );
                        const paint = (now: number) => {
                          if (boostGenerationRef.current !== generation) return;
                          const progress = Math.min(1, (now - started) / 2200);
                          const seconds =
                            startSeconds +
                            (V3_VISUAL_SCALE_SECONDS - startSeconds) * progress;
                          const filled = smoothYardBoostSlots(seconds);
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
                          serverSeenRef.current = V3_VISUAL_SCALE_SECONDS;
                        };
                        boostFrameRef.current = requestAnimationFrame(paint);
                        try {
                          onTutorialBoost();
                        } finally {
                          setBoostPending(false);
                        }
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
                <span
                  className="warehouse-hourglass-time"
                  data-warehouse-hourglass-time="true"
                >
                  {flaskLabel}
                </span>
              </div>
              <div className="warehouse-window-energy-copy">
                <p className="warehouse-window-card-label">Накопление энергии</p>
                <div
                  className={`warehouse-energy-cells${
                    boostPlaying ? " warehouse-energy-cells--filling" : ""
                  }`}
                  data-dvorishche-energy-cells="true"
                  data-energy-tone="gray"
                  data-dvorishche-excess-remaining={String(cellSource)}
                >
                  {energySlots.map((slotSeconds, i) => {
                    const raw = Math.max(0, slotSeconds);
                    const seconds = Math.floor(raw);
                    const fill = Math.min(1, raw / V3_SEGMENT_SECONDS);
                    const state =
                      fill >= 1 ? "full" : fill > 0 ? "partial" : "empty";
                    const pulse = seconds >= 1;
                    const collectable =
                      !boostPlaying && seconds >= 1 && transferEnabled;
                    const body = (
                      <>
                        <span className="warehouse-energy-cell-well" aria-hidden="true">
                          <span
                            className="warehouse-energy-cell-fill"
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
                          data-dvorishche-energy-cell={i}
                          data-dvorishche-energy-fill={fill.toFixed(2)}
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
                        data-dvorishche-energy-cell={i}
                        data-dvorishche-energy-fill={fill.toFixed(2)}
                        aria-label={`Собрать ${seconds} секунд`}
                        onClick={() => {
                          const previous = (slotsRef.current ?? energySlots).slice();
                          const collected = Math.floor(previous[i] ?? 0);
                          if (collected < 1) return;
                          const next = previous.slice();
                          next[i] = 0;
                          if (holesRef.current) holesRef.current[i] = true;
                          slotsRef.current = next;
                          serverSeenRef.current = sumWarehouseEnergyCells(next);
                          setEnergySlots(next);
                          if (!onCollectCell(collected)) {
                            if (holesRef.current) holesRef.current[i] = false;
                            slotsRef.current = previous;
                            serverSeenRef.current = sumWarehouseEnergyCells(previous);
                            setEnergySlots(previous);
                          }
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
                  <SecondsCreditFlash
                    amount={
                      transferring && holdSeconds >= 1 ? holdSeconds : null
                    }
                    marker="dvorishche"
                  />
                </div>
                <div
                  className="warehouse-window-bar"
                  data-dvorishche-accumulated-bar="true"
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
                  data-dvorishche-accumulated-label="true"
                >
                  {accumulated} / {V3_VISUAL_SCALE_SECONDS} с
                </p>
              </div>
            </article>
            {showResult && result ? (
              <ExcessCleaningResultCard
                result={result}
                loading={resultBusy}
                onContinue={onResultContinue}
              />
            ) : (
              <span className="tutorial-action-host">
              <button
                type="button"
                className={`warehouse-window-activate${
                  claimReady || activateReady ? " warehouse-window-activate--ready" : ""
                }`}
                data-dvorishche-activate="true"
                data-dvorishche-activate-action={claimReady ? "shovel" : "start"}
                data-dvorishche-cleaning={cleaning ? "true" : "false"}
                disabled={claimReady ? false : cleaning || activateDisabled || !excessReady}
                aria-busy={cleaning ? true : undefined}
                onClick={() => {
                  if (claimReady) {
                    onShovel();
                    return;
                  }
                  if (cleaning || activateDisabled || !excessReady) return;
                  onActivate();
                }}
              >
                <img
                  className="warehouse-window-activate-gear dvorishche-window-broom"
                  src={broomArtUrl}
                  alt=""
                  draggable={false}
                  data-dvorishche-broom="true"
                />
                {claimReady ? "Уход" : "Убраться"}
              </button>
              {showActivateFrame ? (
                <span
                  className="tutorial-vault-line tutorial-inset-frame"
                  data-tutorial-activate-hint="true"
                  aria-hidden="true"
                />
              ) : null}
              </span>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
