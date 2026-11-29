import {
  V3_TUTORIAL_APPLE_TREE,
  V3_TUTORIAL_DVORISHCHE,
  V3_TUTORIAL_FACTORY,
  V3_TUTORIAL_FARMER_SPEECH,
  V3_TUTORIAL_VAULT_REDISTRIBUTE,
  V3_TUTORIAL_WAREHOUSE_TOUR,
} from "@/lib/tutorialFlow";

const TUTORIAL_PLACE_KEY = "tutorial-place";
/** v2 drops the warehouse intro line and merges two yard explanations. */
const TUTORIAL_SPEECH_VERSION = 2;

const PHASES = ["idle", "ready", "redistribute", "done"] as const;

export type TutorialPlacePhase = (typeof PHASES)[number];

export type TutorialPlace = {
  farmerSpeechIndex: number;
  vaultPlaced: boolean;
  /** Stage 4: the player has opened the safe and closed that window. */
  stage4VaultClosed: boolean;
  warehousePlaced: boolean;
  warehouseTourPhase: TutorialPlacePhase;
  warehouseTourIndex: number;
  redistributeSpeechIndex: number;
  stage7WarehouseOpened: boolean;
  /** Stage 8: the apple-tree lot is the build step. */
  appleTreeStep: boolean;
  /** Stage 8 speech. 0 is the safe-to-tree transfer. */
  appleSpeechIndex: number;
  /** The player has opened the safe during stage-8 replica 1. */
  stage8TransferArmed: boolean;
  /** Stage-8 replica 1: the apple tree is not left at 0. */
  stage8CapitalMoved: boolean;
  /** Stage-8 replica 2: the player has opened the apple tree. */
  stage8TreeOpened: boolean;
  /** Stage-7 rocket was pressed. It must not return in the warehouse window. */
  warehouseRocketUsed: boolean;
  /**
   * Stage 9 speech. -1 until the apple reward starts.
   * 0, 1 and 2 are the three speeches. `V3_TUTORIAL_FACTORY.length` is ready for a later one.
   */
  factorySpeechIndex: number;
  /** The player has built the factory. Forward on replica 1 stays locked until then. */
  factoryBuildStep: boolean;
  /** Replica 2: the factory is not left at 0. */
  stage9FactoryFunded: boolean;
  /** Replica 2 was closed with the arrow before the factory transfer. */
  stage9SpeechClosed: boolean;
  /** Stage-9 rocket was pressed. It must not return in the factory window. */
  factoryRocketUsed: boolean;
  /**
   * Stage 10 speech. -1 until the factory reward starts.
   * 0 is the yard build. 1 explains the yard, and its forward arrow stays locked.
   */
  dvorishcheSpeechIndex: number;
  /** The player has built the yard. Forward on replica 1 stays locked until then. */
  dvorishcheBuildStep: boolean;
  /**
   * Speech the player opened with Back. A finished action must not
   * push that line forward again until they leave it themselves.
   */
  navHoldSpeech?: number | null;
};

export function blankTutorialPlace(): TutorialPlace {
  return { ...EMPTY_TUTORIAL_PLACE };
}

const EMPTY_TUTORIAL_PLACE: TutorialPlace = {
  farmerSpeechIndex: 0,
  vaultPlaced: false,
  stage4VaultClosed: false,
  warehousePlaced: false,
  warehouseTourPhase: "idle",
  warehouseTourIndex: 0,
  redistributeSpeechIndex: 0,
  stage7WarehouseOpened: false,
  appleTreeStep: false,
  appleSpeechIndex: 0,
  stage8TransferArmed: false,
  stage8CapitalMoved: false,
  stage8TreeOpened: false,
  warehouseRocketUsed: false,
  factorySpeechIndex: -1,
  factoryBuildStep: false,
  stage9FactoryFunded: false,
  stage9SpeechClosed: false,
  factoryRocketUsed: false,
  dvorishcheSpeechIndex: -1,
  dvorishcheBuildStep: false,
  navHoldSpeech: null,
};

function storageGet(): string | null {
  try {
    if (typeof sessionStorage === "undefined") return null;
    return sessionStorage.getItem(TUTORIAL_PLACE_KEY);
  } catch {
    return null;
  }
}

function storageSet(value: string) {
  try {
    if (typeof sessionStorage === "undefined") return;
    sessionStorage.setItem(TUTORIAL_PLACE_KEY, value);
  } catch {
    // Private mode can reject storage. The in-memory page still runs.
  }
}

function storageRemove() {
  try {
    if (typeof sessionStorage === "undefined") return;
    sessionStorage.removeItem(TUTORIAL_PLACE_KEY);
  } catch {
    // ignore
  }
}

function migrateWarehouseTourIndex(value: unknown, version: number): unknown {
  if (version >= TUTORIAL_SPEECH_VERSION) return value;
  const n = Math.floor(Number(value));
  if (!Number.isFinite(n) || n < 0) return value;
  // v1 speeches were intro, capital, energy. The intro line is gone.
  return Math.max(0, Math.min(n, 2) - 1);
}

function migrateDvorishcheSpeechIndex(value: unknown, version: number): unknown {
  if (version >= TUTORIAL_SPEECH_VERSION) return value;
  if (value == null || value === "") return value;
  const n = Math.floor(Number(value));
  if (!Number.isFinite(n) || n < 0) return value;
  // v1: build, role, overflow, reminder, broom, complete, and a one-past slot.
  if (n <= 2) return n;
  if (n === 3) return 2;
  if (n >= 6) return 5;
  return n - 1;
}

function clampIndex(value: unknown, max: number): number {
  const n = Math.floor(Number(value));
  if (!Number.isFinite(n) || n < 0) return 0;
  return Math.min(n, Math.max(0, max));
}

/**
 * -1 means stage 9 has not started.
 * A saved index may sit one past the last speech: that slot is ready for the next replica.
 */
function loadDvorishcheSpeechIndex(value: unknown): number {
  if (value == null || value === "") return -1;
  const n = Math.floor(Number(value));
  if (!Number.isFinite(n) || n < 0) return -1;
  return Math.min(n, V3_TUTORIAL_DVORISHCHE.length);
}

function loadFactorySpeechIndex(value: unknown): number {
  if (value == null || value === "") return -1;
  const n = Math.floor(Number(value));
  if (!Number.isFinite(n) || n < 0) return -1;
  return Math.min(n, V3_TUTORIAL_FACTORY.length);
}

function phaseOf(value: unknown): TutorialPlacePhase {
  return PHASES.includes(value as TutorialPlacePhase)
    ? (value as TutorialPlacePhase)
    : "idle";
}

/** Where Max left off. A reload would otherwise open the first greeting. */
export function loadTutorialPlace(): TutorialPlace {
  const raw = storageGet();
  if (!raw) return { ...EMPTY_TUTORIAL_PLACE };
  try {
    const parsed = JSON.parse(raw) as Partial<TutorialPlace> & {
      speechVersion?: number;
    };
    const version = Math.floor(Number(parsed.speechVersion)) || 1;
    return {
      farmerSpeechIndex: clampIndex(
        parsed.farmerSpeechIndex,
        V3_TUTORIAL_FARMER_SPEECH.length - 1,
      ),
      vaultPlaced: parsed.vaultPlaced === true,
      stage4VaultClosed: parsed.stage4VaultClosed === true,
      warehousePlaced: parsed.warehousePlaced === true,
      warehouseTourPhase: phaseOf(parsed.warehouseTourPhase),
      warehouseTourIndex: clampIndex(
        migrateWarehouseTourIndex(parsed.warehouseTourIndex, version),
        V3_TUTORIAL_WAREHOUSE_TOUR.length - 1,
      ),
      redistributeSpeechIndex: clampIndex(
        parsed.redistributeSpeechIndex,
        V3_TUTORIAL_VAULT_REDISTRIBUTE.length - 1,
      ),
      stage7WarehouseOpened: parsed.stage7WarehouseOpened === true,
      appleTreeStep: parsed.appleTreeStep === true,
      appleSpeechIndex: clampIndex(
        parsed.appleSpeechIndex,
        V3_TUTORIAL_APPLE_TREE.length - 1,
      ),
      stage8TransferArmed: parsed.stage8TransferArmed === true,
      stage8CapitalMoved: parsed.stage8CapitalMoved === true,
      stage8TreeOpened: parsed.stage8TreeOpened === true,
      warehouseRocketUsed: parsed.warehouseRocketUsed === true,
      factorySpeechIndex: loadFactorySpeechIndex(parsed.factorySpeechIndex),
      factoryBuildStep: parsed.factoryBuildStep === true,
      stage9FactoryFunded: parsed.stage9FactoryFunded === true,
      stage9SpeechClosed: parsed.stage9SpeechClosed === true,
      factoryRocketUsed: parsed.factoryRocketUsed === true,
      dvorishcheSpeechIndex: loadDvorishcheSpeechIndex(
        migrateDvorishcheSpeechIndex(parsed.dvorishcheSpeechIndex, version),
      ),
      dvorishcheBuildStep: parsed.dvorishcheBuildStep === true,
      navHoldSpeech:
        typeof parsed.navHoldSpeech === "number" &&
        parsed.navHoldSpeech >= 1 &&
        parsed.navHoldSpeech <= 23
          ? parsed.navHoldSpeech
          : null,
    };
  } catch {
    return { ...EMPTY_TUTORIAL_PLACE };
  }
}

/** Nothing past the first greeting. A fresh tab has no saved place. */
export function isTutorialPlaceAtStart(place: TutorialPlace): boolean {
  return (
    place.farmerSpeechIndex === 0 &&
    !place.vaultPlaced &&
    !place.warehousePlaced &&
    place.warehouseTourPhase === "idle" &&
    place.warehouseTourIndex === 0 &&
    place.redistributeSpeechIndex === 0 &&
    !place.appleTreeStep &&
    place.factorySpeechIndex < 0 &&
    !place.factoryBuildStep &&
    place.dvorishcheSpeechIndex < 0 &&
    !place.dvorishcheBuildStep
  );
}

export function saveTutorialPlace(place: TutorialPlace): void {
  storageSet(
    JSON.stringify({ ...place, speechVersion: TUTORIAL_SPEECH_VERSION }),
  );
}

export function clearTutorialPlace(): void {
  storageRemove();
}
