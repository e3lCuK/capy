import { afterEach, describe, expect, it } from "vitest";
import {
  freezeTutorialWarehouseClock,
  markTutorialWarehouseBuilt,
  markTutorialWarehouseCapital,
  resetTutorialWarehouseClock,
  resumeTutorialWarehouseClock,
  tutorialWarehouseCountdownLabel,
} from "./tutorialWarehouseClock";

describe("tutorial warehouse clock", () => {
  afterEach(() => {
    resetTutorialWarehouseClock();
  });

  it("keeps the red cycle running from the moment the warehouse is built", () => {
    const builtAt = 1_000_000;
    markTutorialWarehouseBuilt(builtAt);
    expect(tutorialWarehouseCountdownLabel(0, builtAt)).toBe("60:00");
    expect(tutorialWarehouseCountdownLabel(0, builtAt + 30_000)).toBe("59:30");
    expect(tutorialWarehouseCountdownLabel(0, builtAt + 90_000)).toBe("58:30");
  });

  it("keeps the gold cycle running from the capital transfer", () => {
    const builtAt = 1_000_000;
    const transferredAt = builtAt + 120_000;
    markTutorialWarehouseBuilt(builtAt);
    markTutorialWarehouseCapital(10_000, transferredAt);
    expect(tutorialWarehouseCountdownLabel(10_000, transferredAt)).toBe("12:00");
    expect(tutorialWarehouseCountdownLabel(10_000, transferredAt + 30_000)).toBe(
      "11:30",
    );
    expect(tutorialWarehouseCountdownLabel(0, transferredAt + 30_000)).toBe("57:30");
  });

  it("freezes a full tutorial cell row at 11:59", () => {
    const transferredAt = 1_000_000;
    markTutorialWarehouseCapital(10_000, transferredAt);
    freezeTutorialWarehouseClock(transferredAt + 27_000);
    expect(tutorialWarehouseCountdownLabel(10_000, transferredAt + 27_000)).toBe(
      "11:59",
    );
    expect(tutorialWarehouseCountdownLabel(10_000, transferredAt + 90_000)).toBe(
      "11:59",
    );
  });

  it("resumes the gold cycle at 11:59 after the gear minigame", () => {
    const transferredAt = 1_000_000;
    markTutorialWarehouseCapital(10_000, transferredAt);
    freezeTutorialWarehouseClock(transferredAt + 27_000);
    const resumedAt = transferredAt + 90_000;
    resumeTutorialWarehouseClock(10_000, resumedAt);
    expect(tutorialWarehouseCountdownLabel(10_000, resumedAt)).toBe("11:59");
    expect(tutorialWarehouseCountdownLabel(10_000, resumedAt + 1_000)).toBe(
      "11:58",
    );
    freezeTutorialWarehouseClock(resumedAt + 2_000);
    expect(tutorialWarehouseCountdownLabel(10_000, resumedAt + 2_000)).toBe(
      "11:57",
    );
  });
});
