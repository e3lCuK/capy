import { describe, expect, it } from "vitest";
import {
  parseRootTransferBody,
  rootSecondsAfterTutorialPreserve,
  EconomyV3RootsTransferError,
} from "./economy-v3-roots-transfer-request";

describe("parseRootTransferBody", () => {
  it("accepts one cell and keeps both preserve flags as booleans", () => {
    expect(
      parseRootTransferBody({
        root: "sun",
        segment: true,
        seconds: "5",
        preserveSunRow: true,
        preserveFertilizerRow: 1,
      }),
    ).toEqual({
      root: "sun",
      options: {
        segment: true,
        seconds: 5,
        preserveFertilizerRow: false,
        preserveSunRow: true,
      },
    });
  });

  it("rejects a segment outside 1–5", () => {
    expect(() =>
      parseRootTransferBody({ root: "water", segment: true, seconds: 25 }),
    ).toThrow(EconomyV3RootsTransferError);
    try {
      parseRootTransferBody({ root: "water", segment: true, seconds: 0 });
    } catch (err) {
      expect(err).toMatchObject({ status: 400, code: "invalid_segment" });
    }
  });
});

describe("rootSecondsAfterTutorialPreserve", () => {
  const before = { water: 25, sun: 25, fertilizer: 25 };
  const after = { water: 20, sun: 18, fertilizer: 10 };

  it("keeps the tutorial fertilizer row and ignores the sun flag on that collect", () => {
    expect(
      rootSecondsAfterTutorialPreserve({
        tutorialActive: true,
        segment: true,
        root: "fertilizer",
        preserveFertilizerRow: true,
        preserveSunRow: true,
        before,
        after,
      }),
    ).toEqual({ water: 20, sun: 18, fertilizer: 25 });
  });

  it("keeps the tutorial sun row", () => {
    expect(
      rootSecondsAfterTutorialPreserve({
        tutorialActive: true,
        segment: true,
        root: "sun",
        preserveFertilizerRow: true,
        preserveSunRow: true,
        before,
        after,
      }),
    ).toEqual({ water: 20, sun: 25, fertilizer: 10 });
  });

  it("does not let a finished player freeze a refilled row", () => {
    expect(
      rootSecondsAfterTutorialPreserve({
        tutorialActive: false,
        segment: true,
        root: "fertilizer",
        preserveFertilizerRow: true,
        preserveSunRow: true,
        before,
        after,
      }),
    ).toEqual(after);
  });
});
