import { afterEach, describe, expect, it } from "vitest";
import {
  freezeTutorialTreeClock,
  markTutorialTreeBuilt,
  markTutorialTreeCapital,
  resetTutorialTreeClock,
  tutorialTreeCountdownLabel,
  unfreezeTutorialTreeClock,
} from "./tutorialTreeClock";

describe("tutorial apple-tree clock", () => {
  afterEach(() => {
    resetTutorialTreeClock();
  });

  it("keeps the red cycle running from the moment the tree is built", () => {
    const builtAt = 1_000_000;
    markTutorialTreeBuilt(builtAt);
    expect(tutorialTreeCountdownLabel(0, builtAt)).toBe("60:00");
    expect(tutorialTreeCountdownLabel(0, builtAt + 30_000)).toBe("59:30");
    expect(tutorialTreeCountdownLabel(0, builtAt + 90_000)).toBe("58:30");
  });

  it("keeps the gold cycle running from the capital transfer", () => {
    const builtAt = 1_000_000;
    const transferredAt = builtAt + 120_000;
    markTutorialTreeBuilt(builtAt);
    markTutorialTreeCapital(10_000, transferredAt);
    expect(tutorialTreeCountdownLabel(10_000, transferredAt)).toBe("12:00");
    expect(tutorialTreeCountdownLabel(10_000, transferredAt + 30_000)).toBe(
      "11:30",
    );
    expect(tutorialTreeCountdownLabel(0, transferredAt + 30_000)).toBe("57:30");
  });

  it("freezes a full tutorial cell row at 11:59", () => {
    const transferredAt = 1_000_000;
    markTutorialTreeCapital(10_000, transferredAt);
    freezeTutorialTreeClock(transferredAt + 27_000);
    expect(tutorialTreeCountdownLabel(10_000, transferredAt + 90_000)).toBe(
      "11:59",
    );
    unfreezeTutorialTreeClock();
    expect(tutorialTreeCountdownLabel(10_000, transferredAt + 30_000)).toBe(
      "11:30",
    );
  });
});
