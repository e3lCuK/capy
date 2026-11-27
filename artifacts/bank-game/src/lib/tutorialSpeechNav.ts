import type { TutorialBuildObjectId } from "@/lib/tutorialBuildProgress";
import type { TutorialPlacePhase } from "@/lib/tutorialPlace";

/**
 * One step of Max's 23 lines. Informational lines are flipped by the arrows.
 * A required action advances itself once it is confirmed. Going back never
 * crosses a finished build or a finished minigame.
 */
export type TutorialNavSnapshot = {
  farmerSpeechIndex: number;
  vaultPlaced: boolean;
  stage4VaultClosed: boolean;
  warehousePlaced: boolean;
  warehouseTourPhase: TutorialPlacePhase;
  warehouseTourIndex: number;
  redistributeSpeechIndex: number;
  stage7CapitalMoved: boolean;
  warehouseRocketUsed: boolean;
  /** Seconds still sitting in the fertilizer cells, before a tap. */
  fertilizerRootSeconds: number;
  /** Seconds already moved into the warehouse reserve by collecting a cell. */
  fertilizerReserveSeconds: number;
  sproutPlanted: boolean;
  tutorialTreeBuilt: boolean;
  appleSpeechIndex: number;
  stage8CapitalMoved: boolean;
  stage8TreeOpened: boolean;
  factorySpeechIndex: number;
  factoryBuildStep: boolean;
  stage9FactoryFunded: boolean;
  dvorishcheSpeechIndex: number;
  dvorishcheBuildStep: boolean;
  /** Coins, gears or juice still on screen. */
  rewardsOpen: boolean;
  metelkaClaimBlocked: boolean;
  /** The line the player stepped back to. Its old action must not yank them. */
  navHoldSpeech: number | null;
  /** Hammer bar or the building fade is still playing. */
  buildingId: TutorialBuildObjectId | null;
};

export type TutorialNavMove =
  | { kind: "farmer"; index: number }
  | { kind: "tour"; index: number }
  | { kind: "tour-start" }
  | { kind: "redistribute"; index: number }
  | { kind: "redistribute-from-tour" }
  | { kind: "tour-from-redistribute" }
  | { kind: "apple"; index: number }
  | { kind: "phase-done" }
  | { kind: "factory"; index: number }
  | { kind: "yard"; index: number }
  | { kind: "finish" }
  | { kind: "start-gears" };

const INFORMATIONAL = new Set([1, 2, 6, 7, 9, 20, 21]);

/** Lines whose arrow never starts the minigame. The activity itself advances. */
const ACTIVITY_LOCKED = new Set([15, 18, 22]);

export function tutorialSpeechNumber(s: TutorialNavSnapshot): number {
  if (
    s.dvorishcheSpeechIndex >= 0 &&
    s.warehouseTourPhase === "done" &&
    s.tutorialTreeBuilt
  ) {
    return 19 + Math.min(s.dvorishcheSpeechIndex, 4);
  }
  if (
    s.factorySpeechIndex >= 0 &&
    s.factorySpeechIndex < 3 &&
    s.dvorishcheSpeechIndex < 0 &&
    s.warehouseTourPhase === "done" &&
    s.tutorialTreeBuilt
  ) {
    return 16 + s.factorySpeechIndex;
  }
  if (
    s.warehouseTourPhase === "done" &&
    s.tutorialTreeBuilt &&
    s.factorySpeechIndex < 0
  ) {
    return 13 + Math.min(s.appleSpeechIndex, 2);
  }
  if (s.warehouseTourPhase === "redistribute") {
    return 8 + Math.min(s.redistributeSpeechIndex, 4);
  }
  if (s.warehouseTourPhase === "ready") {
    return 6 + Math.min(s.warehouseTourIndex, 1);
  }
  return 1 + Math.min(Math.max(s.farmerSpeechIndex, 0), 4);
}

function building(s: TutorialNavSnapshot, id: TutorialBuildObjectId): boolean {
  return s.buildingId === id;
}

/** The required action is confirmed and the build animation has finished. */
export function tutorialActionReady(s: TutorialNavSnapshot): boolean {
  const n = tutorialSpeechNumber(s);
  switch (n) {
    case 3:
      return s.vaultPlaced && !building(s, "vault");
    case 4:
      return s.stage4VaultClosed;
    case 5:
      return s.warehousePlaced && !building(s, "warehouse");
    case 8:
      return s.stage7CapitalMoved;
    case 12:
      return (
        s.sproutPlanted &&
        s.tutorialTreeBuilt &&
        !building(s, "tree") &&
        !s.rewardsOpen
      );
    case 13:
      return s.stage8CapitalMoved;
    case 14:
      return s.stage8TreeOpened;
    case 16:
      return s.factoryBuildStep && !building(s, "factory") && !s.rewardsOpen;
    case 17:
      return s.stage9FactoryFunded;
    case 19:
      return s.dvorishcheBuildStep && !building(s, "dvorishche") && !s.rewardsOpen;
    default:
      return false;
  }
}

function autoMoveFor(n: number): TutorialNavMove | null {
  switch (n) {
    case 3:
      return { kind: "farmer", index: 3 };
    case 4:
      return { kind: "farmer", index: 4 };
    case 5:
      return { kind: "tour-start" };
    case 8:
      return { kind: "redistribute", index: 1 };
    case 12:
      return { kind: "phase-done" };
    case 13:
      return { kind: "apple", index: 1 };
    case 14:
      return { kind: "apple", index: 2 };
    case 16:
      return { kind: "factory", index: 1 };
    case 17:
      return { kind: "factory", index: 2 };
    case 19:
      return { kind: "yard", index: 1 };
    default:
      return null;
  }
}

/**
 * One confirmed action, one step. Speech 10 stays until «Создать»: that
 * button opens the gear explanation. Speech 11 starts the game from its
 * arrow. Speeches 15, 18 and 22 advance from the reward itself.
 */
const CAPITAL_CLOSE_SPEECHES = new Set([8, 13, 17]);

/**
 * Speeches 8, 13 and 17 have already moved the capital. The next line waits
 * until the vault window closes, so the close button can be the next action.
 */
export function tutorialVaultCloseHoldsSpeech(
  speech: number,
  vaultOpen: boolean,
): boolean {
  return vaultOpen && CAPITAL_CLOSE_SPEECHES.has(speech);
}

export function tutorialAutoMove(
  s: TutorialNavSnapshot,
  autoSuppressed = false,
): TutorialNavMove | null {
  const n = tutorialSpeechNumber(s);
  if (s.navHoldSpeech === n || autoSuppressed) return null;
  if (!tutorialActionReady(s)) return null;
  return autoMoveFor(n);
}

export function tutorialBackAllowed(s: TutorialNavSnapshot): boolean {
  const n = tutorialSpeechNumber(s);
  if (n <= 1 || n === 4 || n === 5 || n === 11 || n === 12 || n === 16 || n === 19 || n === 23) {
    return false;
  }
  if ((n === 2 || n === 3) && s.vaultPlaced) return false;
  if (n === 6 && s.warehousePlaced) return false;
  if (n === 13 && s.tutorialTreeBuilt) return false;
  if (n === 17 && s.factoryBuildStep) return false;
  if (n === 20 && s.dvorishcheBuildStep) return false;
  return true;
}

export function tutorialForwardLocked(
  s: TutorialNavSnapshot,
  autoSuppressed = false,
): boolean {
  const n = tutorialSpeechNumber(s);
  if (n === 11) return false;
  if (n === 23) return s.metelkaClaimBlocked;
  if (INFORMATIONAL.has(n)) return false;
  if (ACTIVITY_LOCKED.has(n)) return true;
  const ready = tutorialActionReady(s);
  if (!ready) return true;
  if (s.navHoldSpeech === n || autoSuppressed) return false;
  return true;
}

export function tutorialManualForward(
  s: TutorialNavSnapshot,
  autoSuppressed = false,
): TutorialNavMove | null {
  if (tutorialForwardLocked(s, autoSuppressed)) return null;
  const n = tutorialSpeechNumber(s);
  switch (n) {
    case 1:
      return { kind: "farmer", index: 1 };
    case 2:
      return { kind: "farmer", index: 2 };
    case 6:
      return { kind: "tour", index: 1 };
    case 7:
      return { kind: "redistribute-from-tour" };
    case 9:
      return { kind: "redistribute", index: 2 };
    case 11:
      return { kind: "start-gears" };
    case 20:
      return { kind: "yard", index: 2 };
    case 21:
      return { kind: "yard", index: 3 };
    case 23:
      return { kind: "finish" };
    default:
      return autoMoveFor(n);
  }
}

export function tutorialSnapshotAfter(
  s: TutorialNavSnapshot,
  move: TutorialNavMove,
): TutorialNavSnapshot {
  switch (move.kind) {
    case "farmer":
      return { ...s, farmerSpeechIndex: move.index, warehouseTourPhase: "idle" };
    case "tour":
      return { ...s, warehouseTourPhase: "ready", warehouseTourIndex: move.index };
    case "tour-start":
      return { ...s, warehouseTourPhase: "ready", warehouseTourIndex: 0 };
    case "redistribute":
      return {
        ...s,
        warehouseTourPhase: "redistribute",
        redistributeSpeechIndex: move.index,
      };
    case "redistribute-from-tour":
      return { ...s, warehouseTourPhase: "redistribute", redistributeSpeechIndex: 0 };
    case "tour-from-redistribute":
      return { ...s, warehouseTourPhase: "ready", warehouseTourIndex: 1 };
    case "apple":
      return {
        ...s,
        warehouseTourPhase: "done",
        appleSpeechIndex: move.index,
        factorySpeechIndex: -1,
      };
    case "phase-done":
      return {
        ...s,
        warehouseTourPhase: "done",
        appleSpeechIndex: 0,
        factorySpeechIndex: -1,
      };
    case "factory":
      return { ...s, factorySpeechIndex: move.index, dvorishcheSpeechIndex: -1 };
    case "yard":
      return { ...s, dvorishcheSpeechIndex: move.index };
    default:
      return s;
  }
}

export function tutorialManualBack(s: TutorialNavSnapshot): TutorialNavMove | null {
  if (!tutorialBackAllowed(s)) return null;
  const n = tutorialSpeechNumber(s);
  switch (n) {
    case 2:
      return { kind: "farmer", index: 0 };
    case 3:
      return { kind: "farmer", index: 1 };
    case 7:
      return { kind: "tour", index: 0 };
    case 8:
      return { kind: "tour-from-redistribute" };
    case 9:
      return { kind: "redistribute", index: 0 };
    case 10:
      return { kind: "redistribute", index: 1 };
    case 14:
      return { kind: "apple", index: 0 };
    case 15:
      return { kind: "apple", index: 1 };
    case 18:
      return { kind: "factory", index: 1 };
    case 21:
      return { kind: "yard", index: 1 };
    case 22:
      return { kind: "yard", index: 2 };
    default:
      return null;
  }
}

export type TutorialJuiceYardGate = "wait" | "show-reward" | "open-yard";

/**
 * Speech 18 stays until the factory actually stored juice and the player
 * has taken that reward. The care-cycle water flag is not written for this
 * tutorial production, so warehouse juice is the confirmed result.
 * Before the server answer juice is still 0, and the yard line stays shut.
 */
export function tutorialJuiceYardGate(input: {
  factorySpeechIndex: number;
  dvorishcheSpeechIndex: number;
  warehouseJuice: number;
  pendingRewards: boolean;
  rewardsVisible: boolean;
  /** Existing +₽ / gear / juice float is still on screen. */
  rewardAnimating?: boolean;
  minigameOpen: boolean;
}): TutorialJuiceYardGate {
  if (input.dvorishcheSpeechIndex >= 0) return "wait";
  if (input.factorySpeechIndex < 2) return "wait";
  if (input.minigameOpen) return "wait";
  if (!(input.warehouseJuice >= 1)) return "wait";
  if (input.pendingRewards || input.rewardsVisible || input.rewardAnimating) {
    return "show-reward";
  }
  return "open-yard";
}
