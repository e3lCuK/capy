import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { formatProductionProgressGain } from "@/components/v2/ProductionProgressGain";
import {
  productionFinishFreshness,
  resolveOpenProductionProgress,
} from "./productionProgressPresentation";

describe("resolveOpenProductionProgress", () => {
  it("publishes a partial apple award and the rounded +15% label", () => {
    const decision = resolveOpenProductionProgress({
      before: 40,
      after: 54.888888,
      stored: 0,
      discarded: 0,
      gainAlreadyShown: false,
    });
    expect(decision.publishRemainder).toBeCloseTo(54.888888, 5);
    expect(decision.showGainNow).toBe(true);
    expect(formatProductionProgressGain(decision.gainFraction)).toBe("+15%");
  });

  it("shows no label when the activity awards nothing", () => {
    const decision = resolveOpenProductionProgress({
      before: 40,
      after: 40,
      stored: 0,
      discarded: 0,
      gainAlreadyShown: false,
    });
    expect(decision.gainFraction).toBe(0);
    expect(decision.showGainNow).toBe(false);
    expect(formatProductionProgressGain(decision.gainFraction)).toBe("");
  });

  it("keeps a stored resource for the token and labels the full wrap", () => {
    const decision = resolveOpenProductionProgress({
      before: 80,
      after: 25,
      stored: 1,
      discarded: 0,
      gainAlreadyShown: false,
    });
    expect(decision.publishRemainder).toBeNull();
    expect(decision.showGainNow).toBe(false);
    expect(formatProductionProgressGain(decision.gainFraction)).toBe("+45%");
  });

  it("counts a produced resource that was lost and publishes the remainder", () => {
    const decision = resolveOpenProductionProgress({
      before: 80,
      after: 25,
      stored: 0,
      discarded: 1,
      gainAlreadyShown: false,
    });
    expect(decision.publishRemainder).toBe(25);
    expect(decision.showGainNow).toBe(true);
    expect(formatProductionProgressGain(decision.gainFraction)).toBe("+45%");
  });

  it("does not show the label again after it was already presented", () => {
    const decision = resolveOpenProductionProgress({
      before: 40,
      after: 54.89,
      stored: 0,
      discarded: 0,
      gainAlreadyShown: true,
    });
    expect(decision.showGainNow).toBe(false);
    expect(decision.publishRemainder).toBeCloseTo(54.89, 5);
  });

  it("labels an award above one full cycle", () => {
    const decision = resolveOpenProductionProgress({
      before: 10,
      after: 30,
      stored: 0,
      discarded: 1,
      gainAlreadyShown: false,
    });
    expect(formatProductionProgressGain(decision.gainFraction)).toBe("+120%");
  });
});

describe("productionFinishFreshness", () => {
  it("drops an older finish so it cannot replay progress or resources", () => {
    expect(productionFinishFreshness(8, 7)).toBe("stale");
    expect(productionFinishFreshness(8, null)).toBe("stale");
  });

  it("treats the same revision as one commit", () => {
    expect(productionFinishFreshness(8, 8)).toBe("same");
  });

  it("accepts a newer finish", () => {
    expect(productionFinishFreshness(8, 9)).toBe("new");
    expect(productionFinishFreshness(null, 1)).toBe("new");
  });
});

describe("GamePage progress wiring", () => {
  const pageSrc = readFileSync(
    resolve(__dirname, "../pages/GamePage.tsx"),
    "utf8",
  );

  it("publishes partial progress in the open window and still holds a stored apple", () => {
    expect(pageSrc).toContain("resolveOpenProductionProgress");
    expect(pageSrc).toContain("productionFinishFreshness");
    expect(pageSrc).toContain('if (finishFreshness === "stale")');
    expect(pageSrc).toContain("showAppleProgressGainOnce");
    expect(pageSrc).toContain("appleProgressUiHoldRef.current = true");
    expect(pageSrc).toContain("gearProgressHoldRef.current = gearMoved");
  });

  it("does not replay the gain from acknowledge", () => {
    const start = pageSrc.indexOf(
      "async function acknowledgeV3CareActivityOnce(",
    );
    const end = pageSrc.indexOf("\n  function ", start + 1);
    const ack = start >= 0 && end > start ? pageSrc.slice(start, end) : "";
    expect(ack.length).toBeGreaterThan(200);
    expect(ack).toContain("acknowledgeV3CareActivity");
    expect(ack).not.toContain("showAppleProgressGain");
    expect(ack).not.toContain("setGearProgressGain");
    expect(ack).not.toContain("setJuiceProgressGain");
  });
});
