import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { describe, expect, it } from "vitest";
import type { EconomyV2ExcessState } from "@/lib/api";
import DvorishcheExcessColumn, {
  dvorishcheColumnLiveSeconds,
  dvorishcheColumnRemainingSeconds,
  dvorishcheExcessColumnFillRatio,
} from "@/components/v2/DvorishcheExcessColumn";
import {
  V3_SEGMENT_COUNT,
  v3SegmentFillFromRatio,
} from "@/components/v2/EconomyV3RootSystem";
import {
  deriveExcessPresetSeconds,
  minExcessSecondsForPreset,
} from "@/lib/excessEconomyDerive";

const pageSrc = readFileSync(
  resolve(__dirname, "../../pages/GamePage.tsx"),
  "utf8",
);

const idle: EconomyV2ExcessState = {
  excessSeconds: 0,
  excessCycle: 0,
  excessAvailable: false,
  excessPresetSeconds: 5,
  excessRate: 0.015,
  session: {
    active: false,
    startedAt: null,
    sourceSeconds: null,
    presetSeconds: null,
    rate: null,
  },
};

function withLedger(seconds: number): EconomyV2ExcessState {
  const T = deriveExcessPresetSeconds(seconds);
  return {
    ...idle,
    excessSeconds: seconds,
    excessCycle: seconds / 60,
    excessAvailable: seconds >= 5,
    excessPresetSeconds: T,
  };
}

describe("dvorishche column seconds", () => {
  it("1…4 ledger seconds are live on the stem (not the T=5 floor)", () => {
    expect(dvorishcheColumnLiveSeconds(null)).toBe(0);
    expect(dvorishcheColumnLiveSeconds(idle)).toBe(0);
    expect(dvorishcheColumnLiveSeconds(withLedger(0.9))).toBe(0);
    expect(dvorishcheColumnLiveSeconds(withLedger(1))).toBe(1);
    expect(dvorishcheColumnLiveSeconds(withLedger(3))).toBe(3);
    expect(dvorishcheColumnLiveSeconds(withLedger(4.9))).toBe(4);
  });

  it("financial elapsed fills the stem when excessSeconds is still 0", () => {
    const elapsedMs = (2 * 3600 + 45 * 60) * 1000;
    expect(dvorishcheColumnLiveSeconds(idle, elapsedMs)).toBe(5);
    expect(dvorishcheColumnLiveSeconds(idle)).toBe(0);
    expect(
      dvorishcheColumnRemainingSeconds(idle, 0, elapsedMs),
    ).toBe(5);
  });

  it("from 5s ledger live seconds are T_excess, not the unlimited ledger", () => {
    expect(dvorishcheColumnLiveSeconds(withLedger(5))).toBe(5);
    expect(deriveExcessPresetSeconds(25)).toBe(5);
    expect(dvorishcheColumnLiveSeconds(withLedger(25))).toBe(5);
    expect(
      dvorishcheColumnLiveSeconds(withLedger(minExcessSecondsForPreset(25))),
    ).toBe(25);
  });

  it("remaining is live minus Metelka reserve; 0 during a session", () => {
    expect(dvorishcheColumnRemainingSeconds(withLedger(3), 0)).toBe(3);
    expect(dvorishcheColumnRemainingSeconds(withLedger(3), 1)).toBe(2);
    expect(dvorishcheColumnRemainingSeconds(withLedger(3), 3)).toBe(0);
    const cleaning: EconomyV2ExcessState = {
      ...withLedger(5),
      session: {
        active: true,
        startedAt: 1,
        sourceSeconds: 5,
        presetSeconds: 5,
        rate: 0.014,
      },
    };
    expect(dvorishcheColumnRemainingSeconds(cleaning, 0)).toBe(0);
  });
});

describe("dvorishcheExcessColumnFillRatio", () => {
  it("1s ledger fills 1/25; empty below 1s", () => {
    expect(dvorishcheExcessColumnFillRatio(null)).toBe(0);
    expect(dvorishcheExcessColumnFillRatio(idle)).toBe(0);
    expect(dvorishcheExcessColumnFillRatio(withLedger(1))).toBeCloseTo(
      1 / 25,
      10,
    );
    expect(dvorishcheExcessColumnFillRatio(withLedger(3))).toBeCloseTo(
      3 / 25,
      10,
    );
  });

  it("T=5 at the gate fills one 5s segment (5/25)", () => {
    expect(dvorishcheExcessColumnFillRatio(withLedger(5))).toBeCloseTo(
      5 / 25,
      10,
    );
    expect(v3SegmentFillFromRatio(0, 5 / 25)).toBe(1);
    expect(v3SegmentFillFromRatio(1, 5 / 25)).toBe(0);
  });

  it("does not treat the unlimited ledger as visual seconds", () => {
    expect(dvorishcheExcessColumnFillRatio(withLedger(25))).toBeCloseTo(
      5 / 25,
      10,
    );
    expect(dvorishcheExcessColumnFillRatio(withLedger(25))).toBeLessThan(1);
  });

  it("T=25 fills the whole 25s scale", () => {
    const ledger = minExcessSecondsForPreset(25);
    expect(dvorishcheExcessColumnFillRatio(withLedger(ledger))).toBe(1);
  });

  it("reserve subtracts from the stem; hold keeps fill during flight", () => {
    expect(
      dvorishcheExcessColumnFillRatio(withLedger(3), { reserveSeconds: 3 }),
    ).toBe(0);
    expect(
      dvorishcheExcessColumnFillRatio(withLedger(3), { holdSeconds: 3 }),
    ).toBeCloseTo(3 / 25, 10);
  });
});

describe("DvorishcheExcessColumn", () => {
  it("GamePage wires excess collect onto Metelka", () => {
    expect(pageSrc).toContain("DvorishcheExcessColumn");
    expect(pageSrc).toContain("excess={game.v2Excess}");
    expect(pageSrc).toContain("canTransferDvorishcheExcess");
    expect(pageSrc).toContain("setMetelkaReserveSeconds");
    expect(pageSrc).toContain("metelkaDisplaySeconds");
    expect(pageSrc).toContain("setMetelkaDisplaySeconds");
    expect(pageSrc).toContain("pulseMetelkaReceive");
    expect(pageSrc).toContain("onTransferComplete");
    expect(pageSrc).toContain("setExcessTransferring(true)");
    expect(pageSrc).toContain("elapsedMs={excessLiveElapsedMs}");
    expect(pageSrc).not.toContain("shouldAnimateV3Transfer");
  });

  it("flies +X с to Metelka and reports complete", () => {
    const colSrc = readFileSync(
      resolve(__dirname, "DvorishcheExcessColumn.tsx"),
      "utf8",
    );
    expect(colSrc).toContain("V3TransferFlight");
    expect(colSrc).toContain("onComplete={finishTransfer}");
    expect(colSrc).toContain("kind=\"excess\"");
  });

  it("paints T=5 from financial elapsed even when ledger seconds are 0", () => {
    const elapsedMs = (2 * 3600 + 45 * 60) * 1000;
    const html = renderToStaticMarkup(
      createElement(DvorishcheExcessColumn, {
        excess: idle,
        elapsedMs,
      }),
    );
    expect(html).toContain('data-dvorishche-excess-fill="0.2000"');
    expect(html).toContain('data-v3-segment-state="full"');
  });

  it("paints T=5 as one full grey segment, not a full stub", () => {
    const html = renderToStaticMarkup(
      createElement(DvorishcheExcessColumn, { excess: withLedger(5) }),
    );
    expect(html).toContain('data-dvorishche-excess-column="true"');
    expect(html).toContain('data-dvorishche-excess-fill="0.2000"');
    expect(html).toContain('data-v3-segment-state="full"');
    expect(html).toContain('data-v3-segment-state="empty"');
    expect((html.match(/data-dvorishche-excess-segment=/g) ?? []).length).toBe(
      V3_SEGMENT_COUNT,
    );
  });

  it("staged debug seconds fill the stem after the live total was already collected", () => {
    const html = renderToStaticMarkup(
      createElement(DvorishcheExcessColumn, {
        excess: withLedger(5),
        reserveSeconds: 5,
        stagedCellSeconds: 5,
        transferEnabled: true,
      }),
    );
    expect(html).toContain('data-dvorishche-excess-remaining="5"');
    expect(html).toContain('data-dvorishche-excess-fill="0.2000"');
    expect(html).toContain('data-v3-segment-state="full"');
    expect(html).toContain('data-v3-segment-state="empty"');
  });

  it("1s ledger is clickable; collected stem is empty until more energy arrives", () => {
    const ready = renderToStaticMarkup(
      createElement(DvorishcheExcessColumn, {
        excess: withLedger(1),
        transferEnabled: true,
      }),
    );
    expect(ready).toContain('data-dvorishche-excess-clickable="true"');
    expect(ready).toContain("v3-root--clickable");
    expect(ready).toContain('data-dvorishche-excess-remaining="1"');

    const drained = renderToStaticMarkup(
      createElement(DvorishcheExcessColumn, {
        excess: withLedger(1),
        reserveSeconds: 1,
        transferEnabled: true,
      }),
    );
    expect(drained).toContain('data-dvorishche-excess-fill="0.0000"');
    expect(drained).toContain('data-dvorishche-excess-clickable="false"');
    expect(drained).not.toContain("v3-root-system--metelka-locked");
    expect(drained).toContain("v3-root--accumulating");
  });
});
