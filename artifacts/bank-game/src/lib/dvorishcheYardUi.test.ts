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
});
