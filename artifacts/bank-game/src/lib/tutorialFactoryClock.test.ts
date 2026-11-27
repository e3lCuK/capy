import { afterEach, describe, expect, it } from "vitest";
import {
  freezeTutorialFactoryClock,
  markTutorialFactoryBuilt,
  markTutorialFactoryCapital,
  resetTutorialFactoryClock,
  tutorialFactoryCountdownLabel,
  unfreezeTutorialFactoryClock,
} from "./tutorialFactoryClock";

describe("tutorial factory clock", () => {
  afterEach(() => {
    resetTutorialFactoryClock();
  });

  it("keeps the red cycle running from the moment the factory is built", () => {
    const builtAt = 1_000_000;
    markTutorialFactoryBuilt(builtAt);
    expect(tutorialFactoryCountdownLabel(0, builtAt)).toBe("60:00");
    expect(tutorialFactoryCountdownLabel(0, builtAt + 30_000)).toBe("59:30");
    expect(tutorialFactoryCountdownLabel(0, builtAt + 90_000)).toBe("58:30");
  });

  it("keeps the gold cycle running from the capital transfer", () => {
    const builtAt = 1_000_000;
    const transferredAt = builtAt + 120_000;
    markTutorialFactoryBuilt(builtAt);
    markTutorialFactoryCapital(10_000, transferredAt);
    expect(tutorialFactoryCountdownLabel(10_000, transferredAt)).toBe("12:00");
    expect(tutorialFactoryCountdownLabel(10_000, transferredAt + 30_000)).toBe(
      "11:30",
    );
    expect(tutorialFactoryCountdownLabel(0, transferredAt + 30_000)).toBe("57:30");
  });

  it("stops at 11:59 after the rocket fills the cells", () => {
    const transferredAt = 1_000_000;
    markTutorialFactoryCapital(10_000, transferredAt);
    freezeTutorialFactoryClock(transferredAt + 27_000);
    expect(tutorialFactoryCountdownLabel(10_000, transferredAt + 90_000)).toBe(
      "11:59",
    );
    unfreezeTutorialFactoryClock();
    expect(tutorialFactoryCountdownLabel(10_000, transferredAt + 30_000)).toBe(
      "11:30",
    );
  });
});
