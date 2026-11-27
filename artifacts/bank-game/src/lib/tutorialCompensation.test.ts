import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { reconcileMoneyAgainstTutorialRubleFloor } from "./tutorialCompensation";

const here = dirname(fileURLToPath(import.meta.url));
const src = readFileSync(join(here, "tutorialCompensation.ts"), "utf8");
const pageSrc = readFileSync(join(here, "../pages/GamePage.tsx"), "utf8");

describe("reconcileMoneyAgainstTutorialRubleFloor", () => {
  it("snaps a stale 1₽ client floor down to server kopecks", () => {
    expect(reconcileMoneyAgainstTutorialRubleFloor(0.01, 1)).toBe(0.01);
  });

  it("keeps a real 1₽ grant when server agrees", () => {
    expect(reconcileMoneyAgainstTutorialRubleFloor(1, 1)).toBe(1);
  });

  it("does not hide a larger local Care credit", () => {
    expect(reconcileMoneyAgainstTutorialRubleFloor(0.01, 19.01)).toBe(19.01);
  });

  it("keeps the live earned sync and drops the old APR formula", () => {
    expect(pageSrc).toContain("reconcileMoneyAgainstTutorialRubleFloor");
    expect(src).not.toContain("computeTutorialCompensation");
    expect(src).not.toContain("reconcileTutorialHandoffBalances");
    expect(src).not.toContain("TUTORIAL_COMPENSATION_APR");
    expect(pageSrc).not.toContain("computeTutorialCompensation");
  });
});
