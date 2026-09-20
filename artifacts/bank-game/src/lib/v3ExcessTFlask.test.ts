import { describe, expect, it } from "vitest";
import {
  deriveExcessPresetSeconds,
  minExcessSecondsForPreset,
} from "./excessEconomyDerive";
import {
  EXCESS_LEDGER_WALL_SECONDS,
  excessDisplayLedgerSeconds,
  excessFlaskOwnedSeconds,
  formatExcessTCountdown,
  nextExcessTTargetLedger,
  resolveV3ExcessTFlaskDisplay,
  wallSecondsToFormVisibleT,
} from "./v3ExcessTFlask";

describe("v3ExcessTFlask — grey flask to next T", () => {
  it("flask cycle is 12 min per ledger second (not capital)", () => {
    expect(EXCESS_LEDGER_WALL_SECONDS).toBe(12 * 60);
  });

  it("first five seconds: each flask is 12:00", () => {
    const zero = resolveV3ExcessTFlaskDisplay({ excessSeconds: 0 });
    expect(zero.timeLabel).toBe("12:00");
    expect(zero.remainingSeconds).toBe(720);
    expect(zero.currentT).toBe(0);

    const three = resolveV3ExcessTFlaskDisplay({ excessSeconds: 3 });
    expect(three.timeLabel).toBe("12:00");
    expect(three.currentT).toBe(3);
    expect(nextExcessTTargetLedger(3)).toBe(4);

    const four = resolveV3ExcessTFlaskDisplay({ excessSeconds: 4 });
    expect(four.currentT).toBe(4);
    expect(nextExcessTTargetLedger(4)).toBe(5);
    expect(four.timeLabel).toBe("12:00");
  });

  it("at 5s owned T, flask counts remaining wall time to T=6 (~4h)", () => {
    const t6 = minExcessSecondsForPreset(6);
    expect(deriveExcessPresetSeconds(t6)).toBe(6);
    const d = resolveV3ExcessTFlaskDisplay({ excessSeconds: 5 });
    expect(d.currentT).toBe(5);
    expect(d.targetLedger).toBe(t6);
    const remainingGame = t6 - 5;
    expect(d.remainingSeconds).toBeCloseTo(remainingGame * 720, 5);
    expect(d.remainingSeconds).toBeGreaterThan(3.5 * 3600);
    expect(d.remainingSeconds).toBeLessThan(5.2 * 3600);
    expect(d.timeLabel).toMatch(/^\d+:\d{2}:\d{2}$/);
  });

  it("Metelka reserve does not reset the flask (5s on the button still waits for T=6)", () => {
    const onColumn = resolveV3ExcessTFlaskDisplay({
      excessSeconds: 5,
      reserveSeconds: 0,
    });
    const onButton = resolveV3ExcessTFlaskDisplay({
      excessSeconds: 5,
      reserveSeconds: 5,
    });
    expect(excessFlaskOwnedSeconds(5, 5)).toBe(5);
    expect(onButton.remainingSeconds).toBeCloseTo(onColumn.remainingSeconds, 5);
    expect(onButton.timeLabel).toBe(onColumn.timeLabel);
  });

  it("formatExcessTCountdown uses hours past 60 min", () => {
    expect(formatExcessTCountdown(720)).toBe("12:00");
    expect(formatExcessTCountdown(5 * 3600)).toBe("5:00:00");
    expect(formatExcessTCountdown(4 * 3600 + 3 * 60 + 50)).toBe("4:03:50");
    expect(formatExcessTCountdown(2 * 86400 + 5 * 3600)).toBe("2д 05:00");
  });

  it("2h 45m financial time with empty ledger still owns T=5", () => {
    const elapsedMs = (2 * 3600 + 45 * 60) * 1000;
    expect(excessDisplayLedgerSeconds(0, elapsedMs)).toBeCloseTo(
      elapsedMs / (EXCESS_LEDGER_WALL_SECONDS * 1000),
      8,
    );
    const d = resolveV3ExcessTFlaskDisplay({
      excessSeconds: 0,
      excessElapsedMs: elapsedMs,
    });
    expect(d.currentT).toBe(5);
    expect(d.timeLabel).toMatch(/^\d+:\d{2}:\d{2}$/);
  });

  it("wallSecondsToFormVisibleT: 1–5 = 12 min, T=6 stretches ~4h", () => {
    expect(wallSecondsToFormVisibleT(1)).toBe(EXCESS_LEDGER_WALL_SECONDS);
    expect(wallSecondsToFormVisibleT(5)).toBe(EXCESS_LEDGER_WALL_SECONDS);
    const t6 = wallSecondsToFormVisibleT(6);
    expect(t6).toBeCloseTo(
      (minExcessSecondsForPreset(6) - 5) * EXCESS_LEDGER_WALL_SECONDS,
      5,
    );
    expect(t6).toBeGreaterThan(3.5 * 3600);
    expect(t6).toBeLessThan(5.2 * 3600);
  });

  it("live elapsed between polls advances the T flask (12 min = 1 ledger s)", () => {
    const baseElapsed = 5 * EXCESS_LEDGER_WALL_SECONDS * 1000;
    const start = resolveV3ExcessTFlaskDisplay({
      excessSeconds: 5,
      serverElapsedMs: baseElapsed,
      excessElapsedMs: baseElapsed,
    });
    const afterCycle = resolveV3ExcessTFlaskDisplay({
      excessSeconds: 5,
      serverElapsedMs: baseElapsed,
      excessElapsedMs: baseElapsed + EXCESS_LEDGER_WALL_SECONDS * 1000,
    });
    expect(afterCycle.remainingSeconds).toBeCloseTo(
      start.remainingSeconds - EXCESS_LEDGER_WALL_SECONDS,
      5,
    );
  });

  it("T=5 flask label drops one second when financial elapsed advances 1s", () => {
    const baseElapsed = 5 * EXCESS_LEDGER_WALL_SECONDS * 1000;
    const start = resolveV3ExcessTFlaskDisplay({
      excessSeconds: 5,
      serverElapsedMs: baseElapsed,
      excessElapsedMs: baseElapsed,
    });
    const oneSec = resolveV3ExcessTFlaskDisplay({
      excessSeconds: 5,
      serverElapsedMs: baseElapsed,
      excessElapsedMs: baseElapsed + 1_000,
    });
    expect(oneSec.remainingSeconds).toBeCloseTo(start.remainingSeconds - 1, 5);
    expect(oneSec.timeLabel).not.toBe(start.timeLabel);
  });

  it("T=5 stored ledger still ticks each wall second between 5s polls", () => {
    const start = resolveV3ExcessTFlaskDisplay({
      excessSeconds: 5,
      serverElapsedMs: 8_000,
      excessElapsedMs: 8_000,
    });
    const oneSec = resolveV3ExcessTFlaskDisplay({
      excessSeconds: 5,
      serverElapsedMs: 8_000,
      excessElapsedMs: 9_000,
    });
    const fiveSec = resolveV3ExcessTFlaskDisplay({
      excessSeconds: 5,
      serverElapsedMs: 8_000,
      excessElapsedMs: 13_000,
    });
    expect(oneSec.remainingSeconds).toBeCloseTo(start.remainingSeconds - 1, 5);
    expect(fiveSec.remainingSeconds).toBeCloseTo(start.remainingSeconds - 5, 5);
    expect(oneSec.timeLabel).not.toBe(start.timeLabel);
    expect(fiveSec.timeLabel).not.toBe(oneSec.timeLabel);
  });

  it("fill bar tracks the T-band, not the old 12-min cycle", () => {
    const firstBand = resolveV3ExcessTFlaskDisplay({ excessSeconds: 3 });
    expect(firstBand.cycleDurationSeconds).toBe(EXCESS_LEDGER_WALL_SECONDS);
    expect(firstBand.remainingSeconds).toBe(EXCESS_LEDGER_WALL_SECONDS);
    expect(firstBand.barProgress).toBe(0);

    const start = resolveV3ExcessTFlaskDisplay({
      excessSeconds: 5,
      serverElapsedMs: 5 * EXCESS_LEDGER_WALL_SECONDS * 1000,
      excessElapsedMs: 5 * EXCESS_LEDGER_WALL_SECONDS * 1000,
    });
    expect(start.cycleDurationSeconds).toBeCloseTo(start.remainingSeconds, 5);
    expect(start.cycleDurationSeconds).toBeGreaterThan(3.5 * 3600);
    expect(start.barProgress).toBeCloseTo(0, 5);

    const sixMin = resolveV3ExcessTFlaskDisplay({
      excessSeconds: 5,
      serverElapsedMs: 5 * EXCESS_LEDGER_WALL_SECONDS * 1000,
      excessElapsedMs:
        5 * EXCESS_LEDGER_WALL_SECONDS * 1000 + 6 * 60 * 1000,
    });
    // Old 12-min flask would be 50% here; T=6 band is ~4h → ~2.5%.
    expect(sixMin.barProgress).toBeGreaterThan(0);
    expect(sixMin.barProgress).toBeLessThan(0.08);
    expect(sixMin.barProgress).toBeCloseTo(
      (6 * 60) / start.cycleDurationSeconds,
      3,
    );

    const t6 = minExcessSecondsForPreset(6);
    const mid = resolveV3ExcessTFlaskDisplay({
      excessSeconds: 5 + (t6 - 5) / 2,
    });
    expect(mid.barProgress).toBeCloseTo(0.5, 2);
  });

  it("T=25 → 0:00 full", () => {
    const ledger = minExcessSecondsForPreset(25);
    const d = resolveV3ExcessTFlaskDisplay({ excessSeconds: ledger });
    expect(d.currentT).toBe(25);
    expect(d.remainingSeconds).toBe(0);
    expect(d.timeLabel).toBe("0:00");
    expect(d.barProgress).toBe(1);
  });

  it("6 min financial into the first second is 6:00 left, not T(K) leftover × 12 min", () => {
    const sixMin = 6 * 60 * 1000;
    const d = resolveV3ExcessTFlaskDisplay({
      excessSeconds: 0.958,
      serverElapsedMs: sixMin,
      excessElapsedMs: sixMin,
    });
    expect(d.currentT).toBe(0);
    expect(d.remainingSeconds).toBeCloseTo(6 * 60, 0);
    expect(d.timeLabel).toBe("6:00");
  });

  it("flask remaining is 12:00 minus financial time (same clock as debug)", () => {
    const elapsedMs = (10 * 60 + 25) * 1000;
    const d = resolveV3ExcessTFlaskDisplay({
      excessSeconds: 0.33,
      serverElapsedMs: elapsedMs,
      excessElapsedMs: elapsedMs,
    });
    expect(d.remainingSeconds).toBe(95);
    expect(d.timeLabel).toBe("1:35");
  });
});
