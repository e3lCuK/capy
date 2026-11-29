import { beforeEach, describe, expect, it } from "vitest";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { readSource } from "@/test/readSource";
import { blankTutorialPlace, saveTutorialPlace } from "@/lib/tutorialPlace";
import {
  prepareTutorialResume,
  resolveTutorialResume,
  type TutorialResumeFacts,
} from "@/lib/tutorialResume";

function facts(patch: Partial<TutorialResumeFacts> = {}): TutorialResumeFacts {
  return {
    tutorialDone: false,
    sproutPlanted: false,
    storageCapital: 0,
    treeCapital: 0,
    juiceCapital: 0,
    cleanerCapital: 0,
    gearCount: 0,
    warehouseCapacity: 10,
    totalApples: 0,
    warehouseJuice: 0,
    factoryLifetimeJuice: 0,
    ...patch,
  };
}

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

  it("keeps a stale saved speech and does not rewind", () => {
    const saved = {
      ...blankTutorialPlace(),
      farmerSpeechIndex: 4,
      vaultPlaced: true,
    };
    const decision = resolveTutorialResume(
      saved,
      facts({
        sproutPlanted: true,
        treeCapital: 5000,
        totalApples: 0,
        warehouseJuice: 1,
      }),
    );
    expect(decision.rewind).toBe(false);
    expect(decision.gatherCapital).toBe(false);
    expect(decision.chapter).toBe("saved");
    expect(decision.place).toBe(saved);
  });

  it("continues every server stage when the browser has no speech", () => {
    const start = blankTutorialPlace();
    expect(resolveTutorialResume(start, facts()).chapter).toBe("greeting");
    expect(
      resolveTutorialResume(start, facts({ storageCapital: 1000 })).chapter,
    ).toBe("warehouse");
    expect(
      resolveTutorialResume(start, facts({ gearCount: 1 })).chapter,
    ).toBe("warehouse");
    expect(
      resolveTutorialResume(start, facts({ sproutPlanted: true })).chapter,
    ).toBe("apple");
    expect(
      resolveTutorialResume(
        start,
        facts({ sproutPlanted: true, totalApples: 3 }),
      ).chapter,
    ).toBe("factory");
    const spent = resolveTutorialResume(
      start,
      facts({
        sproutPlanted: true,
        totalApples: 0,
        warehouseJuice: 1,
        factoryLifetimeJuice: 1,
        treeCapital: 4000,
        storageCapital: 2000,
      }),
    );
    expect(spent.chapter).toBe("after-catch");
    expect(spent.rewind).toBe(false);
    expect(spent.gatherCapital).toBe(false);
    expect(spent.place.dvorishcheSpeechIndex).toBe(0);
    expect(spent.place.factoryBuildStep).toBe(true);
  });

  it("writes the derived place and leaves a saved speech in storage", () => {
    saveTutorialPlace({
      ...blankTutorialPlace(),
      warehousePlaced: true,
      warehouseTourPhase: "ready",
    });
    const kept = prepareTutorialResume(
      facts({ sproutPlanted: true, totalApples: 3 }),
    );
    expect(kept.chapter).toBe("saved");
    expect(kept.place.warehouseTourPhase).toBe("ready");

    sessionStorage.clear();
    const derived = prepareTutorialResume(
      facts({ sproutPlanted: true, treeCapital: 1000 }),
    );
    expect(derived.chapter).toBe("apple");
    expect(derived.place.appleSpeechIndex).toBe(1);
    expect(derived.rewind).toBe(false);
  });

  it("does not rewind the tutorial from the game page", () => {
    const page = readSource(
      join(dirname(fileURLToPath(import.meta.url)), "../pages/GamePage.tsx"),
    );
    expect(page).not.toContain("rewindAbandonedTutorial");
    expect(page).toContain("prepareTutorialResume");
  });
});
