import { describe, expect, it } from "vitest";
import {
  isVisitTabVisible,
  msUntilNextLocalDay,
  msUntilNextVisibleVisitCheck,
  shouldSendVisibleVisit,
} from "./visibleVisit";

describe("visible visit registration", () => {
  it("counts only a visible tab", () => {
    expect(isVisitTabVisible("visible")).toBe(true);
    expect(isVisitTabVisible("hidden")).toBe(false);
    expect(isVisitTabVisible("prerender")).toBe(false);
  });

  it("sends on a visible load that has not recorded today", () => {
    expect(
      shouldSendVisibleVisit({
        visibilityState: "visible",
        localDate: "2026-12-08",
        recordedDate: null,
        inFlightDate: null,
      }),
    ).toBe(true);
  });

  it("does not send from a hidden or prerender tab", () => {
    for (const visibilityState of ["hidden", "prerender"]) {
      expect(
        shouldSendVisibleVisit({
          visibilityState,
          localDate: "2026-12-08",
          recordedDate: null,
          inFlightDate: null,
        }),
      ).toBe(false);
    }
  });

  it("does not send again the same day", () => {
    expect(
      shouldSendVisibleVisit({
        visibilityState: "visible",
        localDate: "2026-12-08",
        recordedDate: "2026-12-08",
        inFlightDate: null,
      }),
    ).toBe(false);
  });

  it("sends when the visible tab crosses into the next local day", () => {
    expect(
      shouldSendVisibleVisit({
        visibilityState: "visible",
        localDate: "2026-12-09",
        recordedDate: "2026-12-08",
        inFlightDate: null,
      }),
    ).toBe(true);
  });

  it("does not send a new day while the tab is hidden", () => {
    expect(
      shouldSendVisibleVisit({
        visibilityState: "hidden",
        localDate: "2026-12-09",
        recordedDate: "2026-12-08",
        inFlightDate: null,
      }),
    ).toBe(false);
  });

  it("does not start a second request for the date already in flight", () => {
    expect(
      shouldSendVisibleVisit({
        visibilityState: "visible",
        localDate: "2026-12-08",
        recordedDate: null,
        inFlightDate: "2026-12-08",
      }),
    ).toBe(false);
  });

  it("waits until the next local midnight after today is recorded", () => {
    const now = new Date(2026, 11, 8, 23, 59, 0);
    const wait = msUntilNextLocalDay(now);
    expect(wait).toBe(60_000);
    expect(msUntilNextVisibleVisitCheck(now, "2026-12-08", "2026-12-08")).toBe(
      wait,
    );
  });

  it("retries soon when the visible tab has not recorded the day", () => {
    const now = new Date(2026, 11, 8, 12, 0, 0);
    expect(msUntilNextVisibleVisitCheck(now, null, "2026-12-08")).toBe(5_000);
    expect(msUntilNextVisibleVisitCheck(now, "2026-12-07", "2026-12-08")).toBe(
      5_000,
    );
  });
});
