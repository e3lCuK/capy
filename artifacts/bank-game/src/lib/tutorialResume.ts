/**
 * Where an unfinished tutorial continues after a reload.
 * Server facts choose the screen only when the browser has no saved speech.
 * A saved speech is kept, even when it is older than the server.
 * This never rewinds the tutorial and never gathers capital into the safe.
 */

import {
  V3_TUTORIAL_FACTORY,
  V3_TUTORIAL_GEAR_BRIEF_INDEX,
} from "@/lib/tutorialFlow";
import {
  blankTutorialPlace,
  isTutorialPlaceAtStart,
  loadTutorialPlace,
  saveTutorialPlace,
  type TutorialPlace,
} from "@/lib/tutorialPlace";

export type TutorialResumeFacts = {
  tutorialDone: boolean;
  sproutPlanted: boolean;
  storageCapital: number;
  treeCapital: number;
  juiceCapital: number;
  cleanerCapital: number;
  gearCount: number;
  warehouseCapacity: number;
  totalApples: number;
  warehouseJuice: number;
  factoryLifetimeJuice: number;
};

export type TutorialResumeChapter =
  | "saved"
  | "greeting"
  | "warehouse"
  | "apple"
  | "factory"
  | "after-catch";

export type TutorialResumeDecision = {
  rewind: false;
  gatherCapital: false;
  chapter: TutorialResumeChapter;
  place: TutorialPlace;
};

function finite(value: unknown): number {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
}

export function tutorialResumeFactsFromGame(input: {
  tutorialDone?: boolean;
  sproutPlanted?: boolean;
  totalApples?: number;
  warehouse?: { gearCount?: number; capacity?: number; juice?: number } | null;
  factory?: { lifetimeJuice?: number } | null;
  balances?: {
    farmCapital?: {
      storage?: number;
      tree?: number;
      juice?: number;
      cleaner?: number;
    };
  };
}): TutorialResumeFacts {
  const capital = input.balances?.farmCapital;
  return {
    tutorialDone: input.tutorialDone === false ? false : true,
    sproutPlanted: input.sproutPlanted === true,
    storageCapital: finite(capital?.storage),
    treeCapital: finite(capital?.tree),
    juiceCapital: finite(capital?.juice),
    cleanerCapital: finite(capital?.cleaner),
    gearCount: finite(input.warehouse?.gearCount),
    warehouseCapacity: finite(input.warehouse?.capacity),
    totalApples: finite(input.totalApples),
    warehouseJuice: finite(input.warehouse?.juice),
    factoryLifetimeJuice: finite(input.factory?.lifetimeJuice),
  };
}

function laterChapter(facts: TutorialResumeFacts): boolean {
  return (
    facts.warehouseJuice > 0 ||
    facts.factoryLifetimeJuice > 0 ||
    facts.juiceCapital > 0 ||
    facts.cleanerCapital > 0
  );
}

export function tutorialResumeChapter(
  facts: TutorialResumeFacts,
): Exclude<TutorialResumeChapter, "saved"> {
  if (laterChapter(facts)) return "after-catch";
  if (facts.totalApples > 0) return "factory";
  if (facts.sproutPlanted || facts.treeCapital > 0) return "apple";
  if (
    facts.storageCapital > 0 ||
    facts.gearCount > 0 ||
    facts.warehouseCapacity > 10
  ) {
    return "warehouse";
  }
  return "greeting";
}

function withBuildings(place: TutorialPlace): TutorialPlace {
  return {
    ...place,
    vaultPlaced: true,
    stage4VaultClosed: true,
    warehousePlaced: true,
  };
}

function placeForChapter(
  chapter: Exclude<TutorialResumeChapter, "saved">,
  facts: TutorialResumeFacts,
): TutorialPlace {
  if (chapter === "greeting") return blankTutorialPlace();
  if (chapter === "warehouse") {
    return withBuildings({
      ...blankTutorialPlace(),
      warehouseTourPhase: "redistribute",
      stage7WarehouseOpened: true,
      redistributeSpeechIndex: V3_TUTORIAL_GEAR_BRIEF_INDEX,
    });
  }
  if (chapter === "apple") {
    const funded = facts.treeCapital > 0;
    return withBuildings({
      ...blankTutorialPlace(),
      warehouseTourPhase: "done",
      appleTreeStep: true,
      appleSpeechIndex: funded ? 1 : 0,
      stage8CapitalMoved: funded,
      stage8TreeOpened: false,
    });
  }
  if (chapter === "factory") {
    return withBuildings({
      ...blankTutorialPlace(),
      warehouseTourPhase: "done",
      appleTreeStep: true,
      appleSpeechIndex: 2,
      stage8CapitalMoved: facts.treeCapital > 0,
      stage8TreeOpened: true,
      factorySpeechIndex: 0,
      factoryBuildStep: false,
    });
  }
  return withBuildings({
    ...blankTutorialPlace(),
    warehouseTourPhase: "done",
    appleTreeStep: true,
    appleSpeechIndex: 2,
    stage8CapitalMoved: facts.treeCapital > 0,
    stage8TreeOpened: true,
    factoryBuildStep: true,
    factorySpeechIndex: V3_TUTORIAL_FACTORY.length,
    stage9FactoryFunded: facts.juiceCapital > 0,
    dvorishcheSpeechIndex: 0,
    dvorishcheBuildStep: facts.cleanerCapital > 0,
  });
}

export function resolveTutorialResume(
  saved: TutorialPlace,
  facts: TutorialResumeFacts,
): TutorialResumeDecision {
  if (facts.tutorialDone !== false || !isTutorialPlaceAtStart(saved)) {
    return {
      rewind: false,
      gatherCapital: false,
      chapter: facts.tutorialDone !== false ? "greeting" : "saved",
      place: saved,
    };
  }
  const chapter = tutorialResumeChapter(facts);
  return {
    rewind: false,
    gatherCapital: false,
    chapter,
    place: placeForChapter(chapter, facts),
  };
}

/** Persist a derived place only when the browser has not saved a speech. */
export function prepareTutorialResume(
  facts: TutorialResumeFacts,
): TutorialResumeDecision {
  const saved = loadTutorialPlace();
  const decision = resolveTutorialResume(saved, facts);
  if (
    facts.tutorialDone === false &&
    isTutorialPlaceAtStart(saved) &&
    !isTutorialPlaceAtStart(decision.place)
  ) {
    saveTutorialPlace(decision.place);
  }
  return decision;
}
