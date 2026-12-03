import { afterEach, describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  clampDvorishcheMetelkaReserve,
  clearDvorishcheYardUi,
  DVORISHCHE_YARD_UI_STORAGE_KEY,
  loadDvorishcheYardUi,
  persistDvorishcheYardUi,
  yardViewAfterCollectedSpend,
} from "./dvorishcheYardUi";

const here = dirname(fileURLToPath(import.meta.url));

afterEach(() => {
  clearDvorishcheYardUi();
});

describe("dvorishcheYardUi — Metelka reserve survives F5", () => {
  it("persists reserve + field mode across load", () => {
    persistDvorishcheYardUi({
      reserveSeconds: 5,
      fieldMode: "dvorishche",
    });
    expect(loadDvorishcheYardUi()).toEqual({
      reserveSeconds: 5,
      fieldMode: "dvorishche",
    });
    persistDvorishcheYardUi({
      reserveSeconds: 3,
      fieldMode: "warehouse",
    });
    expect(loadDvorishcheYardUi()).toEqual({
      reserveSeconds: 3,
      fieldMode: "warehouse",
    });
    persistDvorishcheYardUi({
      reserveSeconds: 1,
      fieldMode: "factory",
    });
    expect(loadDvorishcheYardUi()).toEqual({
      reserveSeconds: 1,
      fieldMode: "factory",
    });
    expect(DVORISHCHE_YARD_UI_STORAGE_KEY).toContain("dvorishcheYardUi");
  });

  it("clamp never exceeds live T on the column", () => {
    expect(clampDvorishcheMetelkaReserve(5, 5)).toBe(5);
    expect(clampDvorishcheMetelkaReserve(5, 3)).toBe(3);
    expect(clampDvorishcheMetelkaReserve(0, 5)).toBe(0);
    expect(clampDvorishcheMetelkaReserve(-1, 5)).toBe(0);
  });

  it("GamePage restores yard UI instead of dumping energy back onto the stem", () => {
    const pageSrc = readFileSync(join(here, "../pages/GamePage.tsx"), "utf8");
    expect(pageSrc).toContain("loadDvorishcheYardUi");
    expect(pageSrc).toContain("persistDvorishcheYardUi");
    expect(pageSrc).toContain("clampDvorishcheMetelkaReserve");
    expect(pageSrc).not.toContain("F5 returns energy to the stem");
  });

  it("spent collected seconds leave the bar even when visible T stays put", () => {
    // One paid game often leaves T at 25. The bar must not keep the pile
    // that was already used; a reload previously showed the column only.
    expect(
      yardViewAfterCollectedSpend({
        collectedSeconds: 15,
        liveSecondsAfter: 15,
      }),
    ).toEqual({ collectedSeconds: 0, columnSeconds: 15 });
    expect(
      yardViewAfterCollectedSpend({
        collectedSeconds: 10,
        liveSecondsAfter: 3,
      }),
    ).toEqual({ collectedSeconds: 0, columnSeconds: 3 });
    expect(
      yardViewAfterCollectedSpend({
        collectedSeconds: 0,
        liveSecondsAfter: 8,
      }),
    ).toEqual({ collectedSeconds: 0, columnSeconds: 8 });
    const spent = yardViewAfterCollectedSpend({
      collectedSeconds: 25,
      liveSecondsAfter: 25,
    });
    expect(spent.collectedSeconds).toBeLessThan(5);
  });

  it("GamePage drops the collected bar when the attempt starts and when it finishes", () => {
    const pageSrc = readFileSync(join(here, "../pages/GamePage.tsx"), "utf8");
    const startFn = pageSrc.slice(
      pageSrc.indexOf("async function handleStartMetelka"),
      pageSrc.indexOf("async function handleStartV2Care"),
    );
    const finish = pageSrc.match(
      /const applyFinishSuccess = \([\s\S]*?\n      \};/,
    )?.[0];
    expect(startFn).toContain("clearSpentMetelkaCollectedSeconds()");
    expect(startFn.indexOf("startEconomyV2ExcessSession")).toBeLessThan(
      startFn.lastIndexOf("clearSpentMetelkaCollectedSeconds()"),
    );
    expect(finish).toContain("clearSpentMetelkaCollectedSeconds()");
    expect(pageSrc).toContain("function clearSpentMetelkaCollectedSeconds()");
    expect(pageSrc).toContain("setMetelkaDisplaySeconds(0)");
    expect(pageSrc).toContain("reserveSeconds: 0");
  });
});
