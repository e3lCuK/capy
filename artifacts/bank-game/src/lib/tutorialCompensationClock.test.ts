import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { beforeEach, describe, expect, it } from "vitest";
import {
  clearTutorialCompensationClock,
  TUTORIAL_COMPENSATION_CLOCK_STORAGE_KEY,
} from "./tutorialCompensationClock";

const here = dirname(fileURLToPath(import.meta.url));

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

describe("tutorialCompensationClock", () => {
  beforeEach(() => {
    installSessionStorage();
    clearTutorialCompensationClock();
  });

  it("account wipe can still remove the retired compensation key", () => {
    const storage = installSessionStorage();
    storage.setItem(
      TUTORIAL_COMPENSATION_CLOCK_STORAGE_KEY,
      "{\"startedAtMs\":1}",
    );
    clearTutorialCompensationClock();
    expect(storage.getItem(TUTORIAL_COMPENSATION_CLOCK_STORAGE_KEY)).toBeNull();
    const src = readFileSync(join(here, "tutorialCompensationClock.ts"), "utf8");
    const clocks = readFileSync(join(here, "persistedEconomyClocks.ts"), "utf8");
    expect(src).not.toContain("markTutorialCompensationStarted");
    expect(src).not.toContain("loadTutorialCompensationClock");
    expect(clocks).toContain("clearTutorialCompensationClock()");
  });
});
