/**
 * Visual targets for Max's tutorial. This reads the training state the
 * game already keeps and does not advance it.
 *
 * A field pad is the stone under a built object. A build lot is the
 * unbuilt plot. Only one of those is on screen for a given object.
 */

import { V3_TUTORIAL_YARD_ACTION_INDEX } from "@/lib/tutorialFlow";
export type TutorialFieldId =
  | "vault"
  | "warehouse"
  | "tree"
  | "factory"
  | "dvorishche";

export type TutorialCapitalFocus = "storage" | "tree" | "juice";

export type TutorialHighlightState = {
  tutorialDone: boolean;
  tutorialStep: string | null;
  speechCovered: boolean;
  farmerSpeechIndex: number;
  warehouseTourPhase: string;
  warehouseTourIndex: number;
  redistributeSpeechIndex: number;
  appleSpeechIndex: number;
  factorySpeechIndex: number;
  dvorishcheSpeechIndex: number;
  tutorialTreeBuilt: boolean;
  vaultPlaced: boolean;
  warehousePlaced: boolean;
  factoryBuildStep: boolean;
  dvorishcheBuildStep: boolean;
  sproutPlanted: boolean;
  appleTreeStep: boolean;
  showWarehouseGearToken: boolean;
  showApples: boolean;
  showFactoryJuiceToken: boolean;
  pendingReward: boolean;
  stage4VaultClosed: boolean;
  stage7CapitalMoved: boolean;
  stage7WarehouseOpened: boolean;
  stage8CapitalMoved: boolean;
  stage8TreeOpened: boolean;
  stage9FactoryFunded: boolean;
  /** Factory juice activity already finished. The produce button stays dark. */
  factoryCareDone: boolean;
  viewMode: string;
  /** Object window is slid away. The apple tree stays on the care view. */
  skyClosed: boolean;
  /** Existing rocket speeches. The window still checks live cells. */
  accelWarehouse: boolean;
  accelApple: boolean;
  accelFactory: boolean;
  accelYard: boolean;
  /** Boost has landed. A press that has not been confirmed stays false. */
  warehouseBoostLanded: boolean;
  appleBoostLanded: boolean;
  factoryBoostLanded: boolean;
  yardBoostLanded: boolean;
  /** Factory rocket response has landed. Full cells alone do not count. */
  factoryRocketUsed?: boolean;
  /** Water seconds still sitting in the factory cells. */
  factoryRootSeconds?: number;
  /** Loaded apples already cover the 5 second production minimum. */
  factoryChargeReady?: boolean;
};

export type TutorialHighlightPlan = {
  capitalPlaque: boolean;
  buildVault: boolean;
  buildWarehouse: boolean;
  buildTree: boolean;
  buildFactory: boolean;
  buildYard: boolean;
  fieldPads: TutorialFieldId[];
  /** Outline this vault cell until the player selects it. */
  vaultCell: TutorialCapitalFocus | null;
  /**
   * This speech owns the vault interior sequence. The board then lights
   * the amount, «Перевести», or neither — never from this flag alone.
   */
  vaultConfirm: boolean;
  vaultClose: boolean;
  /** Care / produce / broom. The window waits until the button can be pressed. */
  appleActivate: boolean;
  factoryActivate: boolean;
  /** Raw-material block: three cells and «Заполнить», after energy is collected. */
  factoryCharge: boolean;
  yardActivate: boolean;
  /** «Создать» on the warehouse rocket speech, once the button can be pressed. */
  warehouseActivate: boolean;
  /** Whose energy card the rocket speech is talking about. */
  energyGuide: "warehouse" | "apple" | "factory" | "yard" | null;
  /**
   * Stone pad under the building whose rocket is still the required action.
   * Drawn together with the rocket. Null once that boost has landed.
   */
  rocketPad: TutorialFieldId | null;
};

const EMPTY: TutorialHighlightPlan = {
  capitalPlaque: false,
  buildVault: false,
  buildWarehouse: false,
  buildTree: false,
  buildFactory: false,
  buildYard: false,
  fieldPads: [],
  vaultCell: null,
  vaultConfirm: false,
  vaultClose: false,
  appleActivate: false,
  factoryActivate: false,
  factoryCharge: false,
  yardActivate: false,
  warehouseActivate: false,
  energyGuide: null,
  rocketPad: null,
};

function pushPad(pads: TutorialFieldId[], id: TutorialFieldId) {
  if (!pads.includes(id)) pads.push(id);
}

/**
 * Capital speech that still needs a transfer. Null once the amount has moved
 * or the vault is not the open window's concern.
 */
function pendingCapitalFocus(
  state: TutorialHighlightState,
): TutorialCapitalFocus | null {
  if (
    state.warehouseTourPhase === "redistribute" &&
    state.redistributeSpeechIndex === 0 &&
    !state.stage7CapitalMoved
  ) {
    return "storage";
  }
  if (
    state.warehouseTourPhase === "done" &&
    state.tutorialTreeBuilt &&
    state.factorySpeechIndex < 0 &&
    state.appleSpeechIndex === 0 &&
    !state.stage8CapitalMoved
  ) {
    return "tree";
  }
  if (
    state.warehouseTourPhase === "done" &&
    state.factorySpeechIndex === 1 &&
    !state.stage9FactoryFunded
  ) {
    return "juice";
  }
  return null;
}

export function resolveTutorialHighlights(
  state: TutorialHighlightState,
): TutorialHighlightPlan {
  const live =
    !state.tutorialDone && state.tutorialStep === "plant-sprout";
  if (!live) return EMPTY;

  const idle = state.warehouseTourPhase === "idle";
  const fieldPads: TutorialFieldId[] = [];

  const capitalPlaque =
    state.farmerSpeechIndex === 1 &&
    idle &&
    !state.speechCovered;

  const buildVault = state.farmerSpeechIndex >= 2 && !state.vaultPlaced;
  const buildWarehouse =
    state.farmerSpeechIndex === 4 && !state.warehousePlaced;
  const buildTree =
    state.appleTreeStep &&
    !state.sproutPlanted &&
    !state.showWarehouseGearToken &&
    !state.showApples;
  const buildFactory =
    state.warehouseTourPhase === "done" &&
    state.tutorialTreeBuilt &&
    state.factorySpeechIndex === 0 &&
    !state.factoryBuildStep &&
    !state.showApples;
  const buildYard =
    state.warehouseTourPhase === "done" &&
    state.tutorialTreeBuilt &&
    state.dvorishcheSpeechIndex === 0 &&
    !state.dvorishcheBuildStep &&
    !state.showApples &&
    !state.showFactoryJuiceToken &&
    !state.pendingReward;

  if (
    state.farmerSpeechIndex === 3 &&
    idle &&
    !state.speechCovered &&
    !state.stage4VaultClosed
  ) {
    pushPad(fieldPads, "vault");
  }
  if (
    state.warehouseTourPhase === "ready" &&
    state.warehouseTourIndex === 0 &&
    !state.speechCovered
  ) {
    pushPad(fieldPads, "warehouse");
  }
  if (
    state.warehouseTourPhase === "redistribute" &&
    state.redistributeSpeechIndex === 1 &&
    !state.stage7WarehouseOpened &&
    state.viewMode !== "warehouse"
  ) {
    pushPad(fieldPads, "warehouse");
  }
  if (
    state.warehouseTourPhase === "done" &&
    state.tutorialTreeBuilt &&
    state.factorySpeechIndex < 0 &&
    state.appleSpeechIndex === 1 &&
    !state.stage8TreeOpened &&
    (state.skyClosed || state.viewMode !== "care")
  ) {
    pushPad(fieldPads, "tree");
  }

  const focus = pendingCapitalFocus(state);
  if (focus && state.viewMode !== "vault") pushPad(fieldPads, "vault");

  const vaultOpen = state.viewMode === "vault";
  const vaultCell = focus && vaultOpen ? focus : null;
  const transferDoneClose =
    vaultOpen &&
    ((state.warehouseTourPhase === "redistribute" &&
      state.redistributeSpeechIndex === 0 &&
      state.stage7CapitalMoved) ||
      (state.warehouseTourPhase === "done" &&
        state.tutorialTreeBuilt &&
        state.factorySpeechIndex < 0 &&
        state.appleSpeechIndex === 0 &&
        state.stage8CapitalMoved) ||
      (state.warehouseTourPhase === "done" &&
        state.factorySpeechIndex === 1 &&
        state.stage9FactoryFunded));
  const vaultClose =
    (state.farmerSpeechIndex === 3 && idle && !state.stage4VaultClosed) ||
    transferDoneClose;

  // Factory speech index stays on the rocket line after that speech, so a
  // later yard rocket must win, and the factory pad only while the yard
  // speeches have not started. A landed boost drops the pad even though the
  // speech itself is still the rocket line.
  const rocketPad: TutorialFieldId | null = state.accelWarehouse &&
    !state.warehouseBoostLanded
    ? "warehouse"
    : state.accelApple && !state.appleBoostLanded
      ? "tree"
      : state.accelYard && !state.yardBoostLanded
        ? "dvorishche"
        : state.accelFactory &&
            state.dvorishcheSpeechIndex < 0 &&
            !state.factoryBoostLanded
          ? "factory"
          : null;

  return {
    capitalPlaque,
    buildVault,
    buildWarehouse,
    buildTree,
    buildFactory,
    buildYard,
    fieldPads,
    vaultCell,
    vaultConfirm: vaultCell != null,
    vaultClose,
    appleActivate:
      state.warehouseTourPhase === "done" &&
      state.tutorialTreeBuilt &&
      state.factorySpeechIndex < 0 &&
      state.appleSpeechIndex === 2,
    factoryActivate:
      state.warehouseTourPhase === "done" &&
      state.factoryBuildStep &&
      state.factorySpeechIndex === 2 &&
      state.dvorishcheSpeechIndex < 0 &&
      !state.factoryCareDone,
    factoryCharge:
      state.accelFactory &&
      state.dvorishcheSpeechIndex < 0 &&
      state.factoryRocketUsed === true &&
      (state.factoryRootSeconds ?? 0) < 1 &&
      state.factoryChargeReady !== true &&
      !state.factoryCareDone,
    yardActivate:
      state.warehouseTourPhase === "done" &&
      state.dvorishcheBuildStep &&
      state.dvorishcheSpeechIndex === V3_TUTORIAL_YARD_ACTION_INDEX,
    warehouseActivate: state.accelWarehouse,
    // Factory speech index stays at the rocket line after that speech, so a
    // later yard rocket must win, and the factory card only while the yard
    // speeches have not started.
    energyGuide: state.accelWarehouse
      ? "warehouse"
      : state.accelApple
        ? "apple"
        : state.accelYard
          ? "yard"
          : state.accelFactory && state.dvorishcheSpeechIndex < 0
            ? "factory"
            : null,
    rocketPad,
  };
}

export type TutorialVaultInterior = "cell" | "amount" | "confirm" | "close" | "none";

/**
 * One frame inside an open vault. Close wins, and only the caller sets it
 * after a transfer has actually landed. A busy board lights nothing, so a
 * disabled «Перевести» is never the offered target. The amount stays lit
 * until the slider gesture has ended on a draft the confirm handler sends.
 */
export function resolveTutorialVaultInterior(input: {
  focusObject: TutorialCapitalFocus | null;
  highlightClose: boolean;
  selected: string | null;
  focusUnbuilt: boolean;
  dirty: boolean;
  busy: boolean;
  sliderSettled: boolean;
}): TutorialVaultInterior {
  if (input.highlightClose) return "close";
  if (input.focusObject == null || input.focusUnbuilt) return "none";
  if (input.busy) return "none";
  if (input.selected !== input.focusObject) return "cell";
  if (input.sliderSettled && input.dirty) return "confirm";
  return "amount";
}

/**
 * White frame on an activity button. The speech only names the stage.
 * The button must already be pressable, which is the collected-energy
 * check, and the rocket must be off the card.
 */
export function resolveTutorialActivateFrame(input: {
  stage: boolean;
  buttonEnabled: boolean;
  rocketVisible: boolean;
}): boolean {
  return input.stage && input.buttonEnabled && !input.rocketVisible;
}

/**
 * Card while the rocket is still the offered action. Individual cells only
 * after that, and only when the caller counted cells that can actually be
 * tapped. An empty row after the rocket draws neither.
 */
export function resolveEnergyGuide(input: {
  active: boolean;
  rocketOffered: boolean;
  collectableCount: number;
}): "card" | "cells" | "none" {
  if (!input.active) return "none";
  if (input.rocketOffered) return "card";
  if (input.collectableCount > 0) return "cells";
  return "none";
}
