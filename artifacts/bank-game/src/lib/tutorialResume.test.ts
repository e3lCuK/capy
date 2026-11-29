import { beforeEach, describe, expect, it } from "vitest";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { readSource } from "@/test/readSource";
import { blankTutorialPlace, loadTutorialPlace, saveTutorialPlace } from "@/lib/tutorialPlace";
import { prepareTutorialResume } from "@/lib/tutorialResume";

function installMemoryStorage(): void {
  const data = new Map<string, string>();
  const storage = {
    get length() {
      return data.size;
    },
    key(index: number) {
      return [...data.keys()][index] ?? null;
    },
    getItem(key: string) {
      return data.has(key) ? data.get(key)! : null;
    },
    setItem(key: string, value: string) {
      data.set(key, String(value));
    },
    removeItem(key: string) {
      data.delete(key);
    },
    clear() {
      data.clear();
    },
  };
  Object.defineProperty(globalThis, "sessionStorage", {
    value: storage,
    configurable: true,
  });
}

describe("tutorial resume", () => {
  beforeEach(() => {
    installMemoryStorage();
  });

  it("keeps the warehouse speech after a refresh", () => {
    saveTutorialPlace({
      ...blankTutorialPlace(),
      vaultPlaced: true,
      warehousePlaced: true,
      stage7WarehouseOpened: true,
      warehouseTourPhase: "redistribute",
    });
    const decision = prepareTutorialResume();
    expect(decision.rewind).toBe(false);
    expect(decision.gatherCapital).toBe(false);
    expect(decision.place.warehouseTourPhase).toBe("redistribute");
    expect(loadTutorialPlace().warehouseTourPhase).toBe("redistribute");
  });

  it("keeps the apple speech after a refresh", () => {
    saveTutorialPlace({
      ...blankTutorialPlace(),
      warehouseTourPhase: "done",
      appleTreeStep: true,
      appleSpeechIndex: 2,
      stage8TreeOpened: true,
    });
    const decision = prepareTutorialResume();
    expect(decision.rewind).toBe(false);
    expect(decision.gatherCapital).toBe(false);
    expect(decision.place.appleSpeechIndex).toBe(2);
    expect(decision.place.appleTreeStep).toBe(true);
  });

  it("does not invent a screen when the browser has no speech", () => {
    const decision = prepareTutorialResume();
    expect(decision.place).toEqual(blankTutorialPlace());
    expect(decision.rewind).toBe(false);
    expect(decision.gatherCapital).toBe(false);
  });

  it("does not rewind the tutorial from the game page", () => {
    const page = readSource(
      join(dirname(fileURLToPath(import.meta.url)), "../pages/GamePage.tsx"),
    );
    expect(page).not.toContain("rewindAbandonedTutorial");
    expect(page).toContain("prepareTutorialResume");
    expect(page).not.toContain("tutorialResumeChapter");
  });
});
