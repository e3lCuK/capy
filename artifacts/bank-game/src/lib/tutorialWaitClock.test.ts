import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it } from "vitest";
import {
  clearTutorialFastFillUsed,
  clearTutorialWaitClock,
  TUTORIAL_FAST_FILL_USED_STORAGE_KEY,
  TUTORIAL_WAIT_CLOCK_STORAGE_KEY,
} from "./tutorialWaitClock";

function installSessionStorage(): Storage {
  const store = new Map<string, string>();
  const storage = {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => {
      store.set(key, String(value));
    },
    removeItem: (key: string) => {
      store.delete(key);
    },
    clear: () => store.clear(),
    key: (index: number) => [...store.keys()][index] ?? null,
    get length() {
      return store.size;
    },
  };
  Object.defineProperty(globalThis, "sessionStorage", {
    configurable: true,
    value: storage,
  });
  return storage as Storage;
}

afterEach(() => {
  installSessionStorage();
  clearTutorialWaitClock();
  clearTutorialFastFillUsed();
});

describe("tutorialWaitClock — leftover key cleanup", () => {
  it("clears the retired wait and fast-fill session keys", () => {
    const storage = installSessionStorage();
    storage.setItem(TUTORIAL_WAIT_CLOCK_STORAGE_KEY, "{\"startedAtMs\":1}");
    storage.setItem(TUTORIAL_FAST_FILL_USED_STORAGE_KEY, "1");
    clearTutorialWaitClock();
    clearTutorialFastFillUsed();
    expect(storage.getItem(TUTORIAL_WAIT_CLOCK_STORAGE_KEY)).toBeNull();
    expect(storage.getItem(TUTORIAL_FAST_FILL_USED_STORAGE_KEY)).toBeNull();
  });

  it("does not arm or load the retired 12:00 wait", async () => {
    const { readFileSync } = await import("node:fs");
    const { dirname, join } = await import("node:path");
    const { fileURLToPath } = await import("node:url");
    const here = dirname(fileURLToPath(import.meta.url));
    const clockSrc = readFileSync(join(here, "tutorialWaitClock.ts"), "utf8");
    const pageSrc = readFileSync(join(here, "../pages/GamePage.tsx"), "utf8");
    const flowSrc = readFileSync(join(here, "tutorialFlow.ts"), "utf8");
    expect(clockSrc).not.toContain("armTutorialWaitClock");
    expect(clockSrc).not.toContain("loadTutorialWaitClock");
    expect(clockSrc).not.toContain("persistTutorialFastFillUsed");
    expect(flowSrc).not.toContain("tutorialWaitMsForCapital");
    expect(flowSrc).not.toContain("TUTORIAL_V3_WAIT_MS");
    expect(pageSrc).not.toContain("armTutorialWaitClock");
    expect(pageSrc).not.toContain("loadTutorialWaitClock");
    expect(pageSrc).toContain("clearTutorialWaitClock");
    expect(pageSrc).not.toContain("armTutorialV3Wait");
    expect(pageSrc).not.toContain("syncTutorialV3WaitEnergy");
  });

  it("account reset still clears persisted clocks", async () => {
    const { readFileSync, existsSync } = await import("node:fs");
    const { dirname, join } = await import("node:path");
    const { fileURLToPath } = await import("node:url");
    const here = dirname(fileURLToPath(import.meta.url));
    const appSrc = readFileSync(join(here, "../App.tsx"), "utf8");
    const clocksSrc = readFileSync(
      join(here, "persistedEconomyClocks.ts"),
      "utf8",
    );
    expect(clocksSrc).toContain("clearTutorialWaitClock()");
    expect(clocksSrc).toContain("clearTutorialFastFillUsed()");
    expect(clocksSrc).toContain("clearTutorialCompensationClock()");
    expect(appSrc).toContain("clearPersistedEconomyClocks");
    expect(appSrc).toMatch(
      /if\s*\(\s*!data\.exists\s*\)[\s\S]*?clearPersistedEconomyClocks/,
    );
  });

  it.skipIf(!existsSync(join(dirname(fileURLToPath(import.meta.url)), "../local/debug-panel.tsx")))(
    "debug panel account reset clears persisted clocks",
    async () => {
      const { readFileSync } = await import("node:fs");
      const { dirname, join } = await import("node:path");
      const { fileURLToPath } = await import("node:url");
      const panelSrc = readFileSync(
        join(dirname(fileURLToPath(import.meta.url)), "../local/debug-panel.tsx"),
        "utf8",
      );
      expect(panelSrc).toContain("clearPersistedEconomyClocks");
    },
  );
});
