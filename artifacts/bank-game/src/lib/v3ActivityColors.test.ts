import { describe, expect, it } from "vitest";
import {
  V3_ACTIVITY_ACCENT_COLORS,
  V3_ACTIVITY_FILL_WASH_COLORS,
  v3ActivityChromeVars,
} from "./v3ActivityColors";

describe("v3ActivityChromeVars", () => {
  it("pairs opaque rim with the matching interior wash", () => {
    expect(v3ActivityChromeVars("water")).toEqual({
      "--ac": V3_ACTIVITY_ACCENT_COLORS.water,
      "--ac-wash": V3_ACTIVITY_FILL_WASH_COLORS.water,
    });
    expect(v3ActivityChromeVars("sun")["--ac-wash"]).toBe(
      V3_ACTIVITY_FILL_WASH_COLORS.sun,
    );
    expect(v3ActivityChromeVars("fertilizer")["--ac"]).toBe(
      V3_ACTIVITY_ACCENT_COLORS.fertilizer,
    );
    expect(V3_ACTIVITY_ACCENT_COLORS.water).toBe("#ef4444");
    expect(v3ActivityChromeVars("water")["--ac-wash"]).toContain("#ef4444");
    expect(v3ActivityChromeVars("water")["--ac-wash"]).toContain("42%");
  });
});
