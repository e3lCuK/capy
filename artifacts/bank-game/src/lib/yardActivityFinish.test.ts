import { describe, expect, it } from "vitest";
import { readSource } from "@/test/readSource";
import { resolve } from "node:path";
import {
  resolveYardActivitySurface,
  yardActivateLabel,
  yardResultClearedCount,
  yardResultPanelClick,
  type YardActivitySurface,
} from "./yardActivityFinish";
import { resolveMetelkaPendingAfterSnapshot } from "./metelkaPendingRewardUi";
import type { MetelkaPendingRewardUi } from "./metelkaPendingRewardUi";

function pending(clearedCount: number): MetelkaPendingRewardUi {
  return {
    active: true,
    baseAmount: 1,
    bonusAmount: 0,
    totalAmount: 1,
    xpAmount: 2,
    createdAt: 1,
    claimToken: "tok-yard",
    claimedAt: null,
    clearedCount,
  };
}

function surface(input: {
  sessionActive?: boolean;
  yardWindowRequested?: boolean;
  pendingClaimable?: boolean;
}): YardActivitySurface {
  return resolveYardActivitySurface({
    sessionActive: input.sessionActive === true,
    yardWindowRequested: input.yardWindowRequested === true,
    pendingClaimable: input.pendingClaimable === true,
  });
}

describe("yard activity finish sequence", () => {
  it("opens the yard, then the activity, then the result panel, then the field", () => {
    expect(yardActivateLabel()).toBe("Убраться");
    expect(surface({ yardWindowRequested: true })).toBe("yard-window");
    expect(
      surface({ sessionActive: true, yardWindowRequested: true }),
    ).toBe("activity");
    expect(
      surface({
        yardWindowRequested: true,
        pendingClaimable: true,
      }),
    ).toBe("result-panel");
    expect(
      resolveYardActivitySurface({
        sessionActive: false,
        yardWindowRequested: false,
        pendingClaimable: true,
        resultPanelDismissed: true,
      }),
    ).toBe("field");
    expect(surface({})).toBe("field");
  });

  it("shows the collected count for a partial, a full, and a zero result", () => {
    expect(
      yardResultClearedCount({ pendingCleared: null, sessionCleared: 3 }),
    ).toBe(3);
    expect(
      yardResultClearedCount({ pendingCleared: 3, sessionCleared: 0 }),
    ).toBe(3);
    expect(
      yardResultClearedCount({ pendingCleared: 12, sessionCleared: 0 }),
    ).toBe(12);
    expect(
      yardResultClearedCount({ pendingCleared: 0, sessionCleared: 4 }),
    ).toBe(0);
  });

  it("claims only from a click on the result panel", () => {
    expect(
      yardResultPanelClick({ surface: "result-panel", claimBusy: false }),
    ).toBe("claim");
    expect(
      yardResultPanelClick({ surface: "activity", claimBusy: false }),
    ).toBe("ignore");
    expect(
      yardResultPanelClick({ surface: "yard-window", claimBusy: false }),
    ).toBe("ignore");
    expect(yardResultPanelClick({ surface: "field", claimBusy: false })).toBe(
      "ignore",
    );
    expect(
      yardResultPanelClick({ surface: "result-panel", claimBusy: true }),
    ).toBe("ignore");
  });

  it("keeps the panel through a late snapshot and a claim in flight", () => {
    const local = pending(5);
    expect(
      resolveMetelkaPendingAfterSnapshot({
        local,
        server: undefined,
        adoptSnapshot: true,
        claimBusy: true,
        claimedToken: null,
      })?.clearedCount,
    ).toBe(5);
    expect(
      resolveMetelkaPendingAfterSnapshot({
        local,
        server: { ...local, clearedCount: 5 },
        adoptSnapshot: true,
        claimBusy: false,
        claimedToken: null,
      })?.active,
    ).toBe(true);
  });

  it("restores the panel and the stored count after a reload before the claim", () => {
    const restored = resolveMetelkaPendingAfterSnapshot({
      local: undefined,
      server: pending(7),
      adoptSnapshot: true,
      claimBusy: false,
      claimedToken: null,
    });
    expect(restored?.active).toBe(true);
    expect(
      surface({ pendingClaimable: restored?.active === true }),
    ).toBe("result-panel");
    expect(
      yardResultClearedCount({
        pendingCleared: restored?.clearedCount,
        sessionCleared: 0,
      }),
    ).toBe(7);
  });

  it("stays on the field after the claim, even if a late snapshot still has the token", () => {
    const claimed = { ...pending(7), active: false, claimedAt: 2 };
    const stale = resolveMetelkaPendingAfterSnapshot({
      local: claimed,
      server: pending(7),
      adoptSnapshot: true,
      claimBusy: false,
      claimedToken: "tok-yard",
    });
    expect(stale?.active).toBe(false);
    expect(
      surface({
        yardWindowRequested: true,
        pendingClaimable: stale?.active === true,
      }),
    ).toBe("yard-window");
    expect(surface({ pendingClaimable: false })).toBe("field");
  });

  it("does not put a «Уход» button on the yard window or claim from the timer", () => {
    const page = readSource(resolve(__dirname, "../pages/GamePage.tsx"));
    const windowSrc = readSource(
      resolve(__dirname, "../components/v2/DvorishcheWindow.tsx"),
    );
    expect(windowSrc).toContain("Убраться");
    expect(windowSrc).not.toContain("Уход");
    expect(windowSrc).not.toContain("shovelPending");
    expect(page).toContain("metelkaShovelPending={false}");
    expect(page).not.toContain("shovelPending=");
    const click = page.slice(
      page.indexOf("if (metelkaFinishPanelOpen) {"),
      page.indexOf("revealTutorialFarmCompleteSpeech();\n            dismissMetelkaResult();"),
    );
    expect(click).toContain("yardResultPanelClick");
    expect(click).toContain("setSkyHudClosed(true)");
    expect(click).toContain("setYardResultPanelDismissed(true)");
    expect(click).toContain("revealMetelkaRewardCoin()");
    expect(click).not.toContain("void handleClaimMetelkaPendingReward()");
  });
});
