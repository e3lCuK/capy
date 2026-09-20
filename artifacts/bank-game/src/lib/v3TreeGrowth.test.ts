import { describe, expect, it } from "vitest";
import {
  computeEconomyV3SunApples,
  computeEconomyV3TreeGrowth,
} from "./v3TreeGrowth";

describe("v3TreeGrowth client mirror — sun only", () => {
  it("mm ignores water/fertilizer", () => {
    const a = computeEconomyV3TreeGrowth({
      water: { presetSeconds: 25, skill: 0 },
      sun: { presetSeconds: 10, skill: 1 },
      fertilizer: { presetSeconds: 25, skill: 0 },
      longCareCycles: 0,
    });
    const b = computeEconomyV3TreeGrowth({
      water: { presetSeconds: 5, skill: 1 },
      sun: { presetSeconds: 10, skill: 1 },
      fertilizer: { presetSeconds: 5, skill: 1 },
      longCareCycles: 0,
    });
    expect(a.awardedMm).toBe(b.awardedMm);
    expect(a.awardedMm).toBe(11);
  });

  it("legacy skill-band apples stay for old callers; production uses appleProduction", () => {
    expect(computeEconomyV3SunApples(0.5)).toBe(1);
    expect(computeEconomyV3SunApples(0.7)).toBe(2);
    expect(computeEconomyV3SunApples(0.9)).toBe(3);
  });
});
