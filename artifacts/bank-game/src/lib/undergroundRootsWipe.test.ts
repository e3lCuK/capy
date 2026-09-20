import { describe, expect, it } from "vitest";
import {
  UNDERGROUND_ROOTS_WIPE_MS,
  UNDERGROUND_ROOTS_WIPE_TRANSITION,
  undergroundRootsWipeAnimate,
  undergroundWrapRootsWipeAnimate,
  SKY_HUD_CLOSE_MS,
  SKY_HUD_CLOSE_TRANSITION,
  skyHudCloseAnimate,
} from "./undergroundRootsWipe";

describe("undergroundRootsWipe", () => {
  it("uses a 2s Framer transition", () => {
    expect(UNDERGROUND_ROOTS_WIPE_MS).toBe(2000);
    expect(UNDERGROUND_ROOTS_WIPE_TRANSITION.duration).toBe(2);
  });

  it("wipes from bottom via clip-path inset; unmasked does not clip overflow", () => {
    expect(undergroundRootsWipeAnimate(false)).toEqual({
      opacity: 1,
      clipPath: "none",
    });
    expect(undergroundRootsWipeAnimate(true)).toEqual({
      opacity: 0,
      clipPath: "inset(0% 0% 100% 0%)",
    });
  });

  it("wrap roots wipe with opacity only (keeps stump collar overflow)", () => {
    expect(undergroundWrapRootsWipeAnimate(false)).toEqual({
      opacity: 1,
      clipPath: "none",
    });
    expect(undergroundWrapRootsWipeAnimate(true)).toEqual({
      opacity: 0,
      clipPath: "none",
    });
  });

  it("sky HUD fades with the cloud; open state never clips overflow", () => {
    expect(SKY_HUD_CLOSE_MS).toBe(420);
    expect(SKY_HUD_CLOSE_TRANSITION.duration).toBe(0.42);
    expect(skyHudCloseAnimate(false)).toEqual({
      opacity: 1,
      scale: 1,
      clipPath: "none",
    });
    expect(skyHudCloseAnimate(true)).toEqual({
      opacity: 0,
      scale: 0.96,
      clipPath: "none",
    });
  });
});
