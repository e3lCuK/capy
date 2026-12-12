import { readFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it } from "vitest";
import {
  peekMetelkaFinancialLiveState,
  adoptMetelkaFinancialLiveMs,
  reloadMetelkaFinancialLive,
  resetMetelkaFinancialLive,
} from "./metelkaFinancialLive";
import { clearPersistedEconomyClocks } from "./persistedEconomyClocks";
import {
  clearV3RootWaitClocks,
  loadV3RootWaitClocks,
  persistV3RootWaitClocks,
} from "./v3RootWaitTimerClockStorage";

const here = dirname(fileURLToPath(import.meta.url));

afterEach(() => {
  clearV3RootWaitClocks();
  resetMetelkaFinancialLive(0);
});

describe("clearPersistedEconomyClocks — debug / new-life wipe", () => {
  it("drops leftover T(0) flask and Metelka financial clocks", () => {
    const now = 1_700_000_000_000;
    persistV3RootWaitClocks(
      new Map([
        [
          "object:water",
          {
            source: "cycle",
            deadlineAtMs: now + 56 * 60 * 1000,
            totalSeconds: 3600,
            capturedAtMs: now,
          },
        ],
      ]),
    );
    adoptMetelkaFinancialLiveMs(5 * 720_000, now, false, { force: true });
    expect(loadV3RootWaitClocks(now).get("object:water")?.totalSeconds).toBe(3600);
    expect(peekMetelkaFinancialLiveState().baseElapsedMs).toBe(5 * 720_000);

    clearPersistedEconomyClocks();

    expect(loadV3RootWaitClocks(now).size).toBe(0);
    expect(peekMetelkaFinancialLiveState().baseElapsedMs).toBe(0);
    reloadMetelkaFinancialLive(now + 1_000);
    expect(peekMetelkaFinancialLiveState().baseElapsedMs).toBe(0);
  });

  it("debug «Сброс туториала» and App new-life paths call the wipe", () => {
    const appSrc = readFileSync(join(here, "../App.tsx"), "utf8");
    expect(appSrc).toContain("clearPersistedEconomyClocks");
    expect(appSrc).toMatch(
      /if\s*\(\s*!data\.exists\s*\)[\s\S]*?clearPersistedEconomyClocks/,
    );
    expect(appSrc).toMatch(
      /handleOnboardingComplete[\s\S]*?clearPersistedEconomyClocks[\s\S]*?initAccount/,
    );

  });

  it.skipIf(!existsSync(join(here, "../local/debug-panel.tsx")))(
    "debug panel reset-tutorial wipes persisted clocks",
    () => {
      const panelSrc = readFileSync(join(here, "../local/debug-panel.tsx"), "utf8");
      expect(panelSrc).toContain("clearPersistedEconomyClocks");
      expect(panelSrc).toMatch(
        /clearStaleWaitClockBeforeAccountWipe[\s\S]*?clearPersistedEconomyClocks/,
      );
      expect(panelSrc).toMatch(
        /clearStaleWaitClockBeforeAccountWipe[\s\S]*?reset-tutorial/,
      );
    },
  );
});
