import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import FarmCapitalBoard from "@/components/v2/FarmCapitalBoard";
import FieldIsoTileLayer from "@/components/FieldIsoTileLayer";
import { planFactoryChargePaint } from "./factoryChargeReveal";
import {
  resolveEnergyGuide,
  resolveTutorialActivateFrame,
  resolveTutorialHighlights,
  resolveTutorialVaultInterior,
  type TutorialHighlightPlan,
  type TutorialHighlightState,
} from "./tutorialHighlight";

const here = import.meta.dirname;
const cssSrc = readFileSync(join(here, "../bank.css"), "utf8");
const boardSrc = readFileSync(
  join(here, "../components/v2/FarmCapitalBoard.tsx"),
  "utf8",
);
const appleSrc = readFileSync(
  join(here, "../components/v2/AppleTreeWindow.tsx"),
  "utf8",
);
const factorySrc = readFileSync(
  join(here, "../components/v2/FactoryWindow.tsx"),
  "utf8",
);
const yardSrc = readFileSync(
  join(here, "../components/v2/DvorishcheWindow.tsx"),
  "utf8",
);
const warehouseSrc = readFileSync(
  join(here, "../components/v2/WarehouseWindow.tsx"),
  "utf8",
);
const pageSrc = readFileSync(join(here, "../pages/GamePage.tsx"), "utf8");

function state(
  patch: Partial<TutorialHighlightState>,
): TutorialHighlightState {
  return {
    tutorialDone: false,
    tutorialStep: "plant-sprout",
    speechCovered: false,
    farmerSpeechIndex: 0,
    warehouseTourPhase: "idle",
    warehouseTourIndex: 0,
    redistributeSpeechIndex: 0,
    appleSpeechIndex: 0,
    factorySpeechIndex: -1,
    dvorishcheSpeechIndex: -1,
    tutorialTreeBuilt: false,
    vaultPlaced: false,
    warehousePlaced: false,
    factoryBuildStep: false,
    dvorishcheBuildStep: false,
    sproutPlanted: false,
    appleTreeStep: false,
    showWarehouseGearToken: false,
    showApples: false,
    showFactoryJuiceToken: false,
    pendingReward: false,
    stage4VaultClosed: false,
    stage7CapitalMoved: false,
    stage7WarehouseOpened: false,
    stage8CapitalMoved: false,
    stage8TreeOpened: false,
    stage9FactoryFunded: false,
    factoryCareDone: false,
    viewMode: "care",
    skyClosed: true,
    accelWarehouse: false,
    accelApple: false,
    accelFactory: false,
    accelYard: false,
    warehouseBoostLanded: false,
    appleBoostLanded: false,
    factoryBoostLanded: false,
    yardBoostLanded: false,
    ...patch,
  };
}

function plan(patch: Partial<TutorialHighlightState>): TutorialHighlightPlan {
  return resolveTutorialHighlights(state(patch));
}

const capital = {
  safe: 100_000,
  tree: 0,
  storage: 0,
  juice: 0,
  cleaner: 0,
  total: 100_000,
};

describe("tutorial highlight targets", () => {
  it("leaves informational speeches without a required frame", () => {
    expect(plan({ farmerSpeechIndex: 0 })).toEqual(
      resolveTutorialHighlights(state({ tutorialDone: true })),
    );
    for (const dvorishcheSpeechIndex of [1, 2, 4]) {
      expect(
        plan({
          warehouseTourPhase: "done",
          tutorialTreeBuilt: true,
          factoryBuildStep: true,
          dvorishcheBuildStep: true,
          factorySpeechIndex: 2,
          dvorishcheSpeechIndex,
          appleSpeechIndex: 2,
        }),
      ).toMatchObject({
        fieldPads: [],
        vaultCell: null,
        vaultClose: false,
        appleActivate: false,
        factoryActivate: false,
        yardActivate: false,
        buildYard: false,
      });
    }
  });

  it("keeps the capital plaque, build lots, and the stage-4 vault", () => {
    expect(plan({ farmerSpeechIndex: 1 }).capitalPlaque).toBe(true);
    expect(plan({ farmerSpeechIndex: 1 }).buildVault).toBe(false);
    expect(
      plan({ farmerSpeechIndex: 2, vaultPlaced: false }).buildVault,
    ).toBe(true);
    expect(
      plan({ farmerSpeechIndex: 4, vaultPlaced: true, warehousePlaced: false })
        .buildWarehouse,
    ).toBe(true);
    const meet = plan({
      farmerSpeechIndex: 3,
      vaultPlaced: true,
      viewMode: "care",
    });
    expect(meet.fieldPads).toEqual(["vault"]);
    expect(meet.vaultClose).toBe(true);
    expect(
      plan({
        farmerSpeechIndex: 3,
        vaultPlaced: true,
        speechCovered: true,
        viewMode: "vault",
      }).fieldPads,
    ).toEqual([]);
    expect(
      plan({
        farmerSpeechIndex: 3,
        vaultPlaced: true,
        stage4VaultClosed: true,
      }).fieldPads,
    ).toEqual([]);
  });

  it("drops a highlight when the speech changes", () => {
    expect(plan({ farmerSpeechIndex: 2 }).buildVault).toBe(true);
    expect(plan({ farmerSpeechIndex: 3, vaultPlaced: true }).buildVault).toBe(
      false,
    );
    expect(
      plan({
        warehouseTourPhase: "redistribute",
        redistributeSpeechIndex: 0,
        vaultPlaced: true,
      }).fieldPads,
    ).toEqual(["vault"]);
    expect(
      plan({
        warehouseTourPhase: "redistribute",
        redistributeSpeechIndex: 1,
        vaultPlaced: true,
        warehousePlaced: true,
      }).fieldPads,
    ).toEqual(["warehouse"]);
  });

  it("walks the vault transfer from the pad to the cell, then the close button", () => {
    const closed = plan({
      warehouseTourPhase: "redistribute",
      redistributeSpeechIndex: 0,
      viewMode: "care",
    });
    expect(closed.fieldPads).toEqual(["vault"]);
    expect(closed.vaultCell).toBeNull();
    expect(closed.vaultClose).toBe(false);

    const open = plan({
      warehouseTourPhase: "redistribute",
      redistributeSpeechIndex: 0,
      viewMode: "vault",
    });
    expect(open.fieldPads).toEqual([]);
    expect(open.vaultCell).toBe("storage");
    expect(open.vaultConfirm).toBe(true);
    expect(open.vaultClose).toBe(false);

    const moved = plan({
      warehouseTourPhase: "redistribute",
      redistributeSpeechIndex: 0,
      stage7CapitalMoved: true,
      viewMode: "vault",
    });
    expect(moved.vaultCell).toBeNull();
    expect(moved.vaultClose).toBe(true);

    expect(
      plan({
        warehouseTourPhase: "redistribute",
        redistributeSpeechIndex: 0,
        stage7CapitalMoved: true,
        viewMode: "care",
      }).vaultClose,
    ).toBe(false);

    expect(
      plan({
        warehouseTourPhase: "done",
        tutorialTreeBuilt: true,
        appleSpeechIndex: 0,
        viewMode: "vault",
      }).vaultCell,
    ).toBe("tree");
    const treeMoved = plan({
      warehouseTourPhase: "done",
      tutorialTreeBuilt: true,
      appleSpeechIndex: 0,
      stage8CapitalMoved: true,
      viewMode: "vault",
    });
    expect(treeMoved.vaultCell).toBeNull();
    expect(treeMoved.vaultConfirm).toBe(false);
    expect(treeMoved.vaultClose).toBe(true);
    expect(
      plan({
        warehouseTourPhase: "done",
        tutorialTreeBuilt: true,
        appleSpeechIndex: 0,
        stage8CapitalMoved: true,
        viewMode: "care",
      }).vaultClose,
    ).toBe(false);
    expect(
      plan({
        warehouseTourPhase: "done",
        tutorialTreeBuilt: true,
        appleSpeechIndex: 1,
        stage8CapitalMoved: true,
        viewMode: "vault",
      }).vaultClose,
    ).toBe(false);

    expect(
      plan({
        warehouseTourPhase: "done",
        factorySpeechIndex: 1,
        viewMode: "vault",
      }).vaultCell,
    ).toBe("juice");
    const juiceMoved = plan({
      warehouseTourPhase: "done",
      factorySpeechIndex: 1,
      stage9FactoryFunded: true,
      viewMode: "vault",
    });
    expect(juiceMoved.vaultCell).toBeNull();
    expect(juiceMoved.vaultConfirm).toBe(false);
    expect(juiceMoved.vaultClose).toBe(true);
    expect(
      plan({
        warehouseTourPhase: "done",
        factorySpeechIndex: 1,
        stage9FactoryFunded: true,
        viewMode: "care",
      }).vaultClose,
    ).toBe(false);
    expect(
      plan({
        warehouseTourPhase: "done",
        factorySpeechIndex: 2,
        stage9FactoryFunded: true,
        viewMode: "vault",
      }).vaultClose,
    ).toBe(false);
  });

  it("frames a built object only until its window opens", () => {
    expect(
      plan({
        warehouseTourPhase: "ready",
        warehouseTourIndex: 0,
        warehousePlaced: true,
      }).fieldPads,
    ).toEqual(["warehouse"]);
    expect(
      plan({
        warehouseTourPhase: "ready",
        warehouseTourIndex: 0,
        speechCovered: true,
      }).fieldPads,
    ).toEqual([]);
    expect(
      plan({
        warehouseTourPhase: "done",
        tutorialTreeBuilt: true,
        sproutPlanted: true,
        appleSpeechIndex: 1,
        viewMode: "care",
        skyClosed: true,
      }).fieldPads,
    ).toEqual(["tree"]);
    expect(
      plan({
        warehouseTourPhase: "done",
        tutorialTreeBuilt: true,
        appleSpeechIndex: 1,
        viewMode: "care",
        skyClosed: false,
      }).fieldPads,
    ).toEqual([]);
    expect(
      plan({
        warehouseTourPhase: "done",
        tutorialTreeBuilt: true,
        appleSpeechIndex: 1,
        stage8TreeOpened: true,
      }).fieldPads,
    ).toEqual([]);
  });

  it("holds the apple-tree lot until the reward speech actually reaches building", () => {
    expect(
      plan({
        warehouseTourPhase: "redistribute",
        redistributeSpeechIndex: 4,
        appleTreeStep: false,
      }).buildTree,
    ).toBe(false);
    expect(
      plan({
        warehouseTourPhase: "redistribute",
        redistributeSpeechIndex: 4,
        appleTreeStep: true,
        sproutPlanted: false,
      }).buildTree,
    ).toBe(true);
  });

  it("asks for care, production, and cleaning only on those speeches", () => {
    expect(
      plan({
        warehouseTourPhase: "done",
        tutorialTreeBuilt: true,
        appleSpeechIndex: 2,
      }).appleActivate,
    ).toBe(true);
    expect(
      plan({
        warehouseTourPhase: "done",
        tutorialTreeBuilt: true,
        appleSpeechIndex: 1,
      }).appleActivate,
    ).toBe(false);
    expect(
      plan({
        warehouseTourPhase: "done",
        factoryBuildStep: true,
        factorySpeechIndex: 2,
        appleSpeechIndex: 2,
      }).factoryActivate,
    ).toBe(true);
    expect(
      plan({
        warehouseTourPhase: "done",
        factoryBuildStep: true,
        factorySpeechIndex: 1,
        appleSpeechIndex: 2,
      }).factoryActivate,
    ).toBe(false);
    expect(
      plan({
        warehouseTourPhase: "done",
        dvorishcheBuildStep: true,
        dvorishcheSpeechIndex: 3,
        factorySpeechIndex: 2,
        appleSpeechIndex: 2,
      }).yardActivate,
    ).toBe(true);
    expect(
      plan({
        warehouseTourPhase: "done",
        factoryBuildStep: true,
        factorySpeechIndex: 2,
        appleSpeechIndex: 2,
        factoryCareDone: true,
      }).factoryActivate,
    ).toBe(false);
    expect(appleSrc).toContain("resolveTutorialActivateFrame");
    expect(factorySrc).toContain("resolveTutorialActivateFrame");
    expect(yardSrc).toContain("resolveTutorialActivateFrame");
    expect(appleSrc).toContain("buttonEnabled: activateDisabled !== true");
    expect(factorySrc).toContain("buttonEnabled: activateDisabled !== true");
    expect(yardSrc).toContain(
      "buttonEnabled: !cleaning && activateDisabled !== true && excessReady",
    );
    expect(warehouseSrc).toContain("resolveTutorialActivateFrame");
    expect(warehouseSrc).toContain("buttonEnabled: activateDisabled !== true");
    expect(warehouseSrc).toContain("rocketVisible: showRocket,");
    expect(warehouseSrc).not.toContain("rocketVisible: showRocket || rocketLeaving");
    expect(appleSrc).toContain("rocketVisible: showRocket,");
    expect(factorySrc).toContain("rocketVisible: showRocket,");
    expect(yardSrc).toContain("rocketVisible: showRocket,");
    expect(warehouseSrc).toContain('className="tutorial-vault-line tutorial-inset-frame"');
    expect(pageSrc).toContain("factoryCareDone:");
    expect(cssSrc).toMatch(
      /\.warehouse-window \.tutorial-inset-frame\s*\{[^}]*--tut-gap:\s*0px/s,
    );
  });

  it("lights an activity button only when it can be pressed", () => {
    expect(
      resolveTutorialActivateFrame({
        stage: true,
        buttonEnabled: false,
        rocketVisible: false,
      }),
    ).toBe(false);
    expect(
      resolveTutorialActivateFrame({
        stage: true,
        buttonEnabled: true,
        rocketVisible: true,
      }),
    ).toBe(false);
    expect(
      resolveTutorialActivateFrame({
        stage: false,
        buttonEnabled: true,
        rocketVisible: false,
      }),
    ).toBe(false);
    expect(
      resolveTutorialActivateFrame({
        stage: true,
        buttonEnabled: true,
        rocketVisible: false,
      }),
    ).toBe(true);
  });

  it("does not paint warehouse frames for the hidden stock page", () => {
    expect(cssSrc).toContain(
      '[data-warehouse-tour="energy"][data-warehouse-page="energy"] [data-warehouse-gear-progress="true"]::after',
    );
    expect(cssSrc).toContain(
      '[data-warehouse-tour="energy"][data-warehouse-page="energy"] [data-warehouse-tab="resources"]::after',
    );
    expect(cssSrc).toContain(
      '[data-warehouse-tour="energy"][data-warehouse-page="resources"] [data-warehouse-item="gears"]::after',
    );
    expect(cssSrc).toContain(
      '[data-warehouse-tour="energy"][data-warehouse-page="resources"] [data-warehouse-capacity="true"]::after',
    );
    expect(cssSrc).not.toMatch(
      /\.warehouse-window\[data-warehouse-tour="energy"\] \[data-warehouse-item="gears"\]::after/,
    );
    expect(cssSrc).not.toMatch(
      /\.warehouse-window\[data-warehouse-tour="energy"\] \[data-warehouse-gear-progress="true"\]::after/,
    );
    expect(cssSrc).toContain(
      '[data-warehouse-tour="capital"][data-warehouse-page="energy"] [data-warehouse-invested="true"]::after',
    );
  });

  it("does not block clicks and does not pulse a zoomed frame with transform", () => {
    for (const rule of [
      ".tutorial-zoom-frame",
      ".tutorial-capital-amount-frame",
      ".tutorial-inset-frame",
      ".tutorial-energy-card-frame",
      ".tutorial-energy-cell-frame",
      ".farm-capital-close-hint",
      ".field-capital-total-hint",
      ".iso-tile-outline",
    ]) {
      expect(cssSrc).toMatch(
        new RegExp(
          `${rule.replace(".", "\\.")}(?:\\s*,\\s*\\.tutorial-vault-line)?\\s*\\{[^}]*pointer-events:\\s*none`,
          "s",
        ),
      );
    }
    const fade = cssSrc.slice(
      cssSrc.indexOf("@keyframes tut-warehouse-line-pulse"),
      cssSrc.indexOf("@keyframes tut-warehouse-line-pulse") + 180,
    );
    expect(fade).toContain("opacity: 1");
    expect(fade).toContain("opacity: 0.45");
    expect(fade).not.toContain("transform:");
    expect(fade).not.toContain("inset:");
    expect(cssSrc).toContain("--tutorial-line-duration: 1.15s");
    expect(cssSrc).toContain(
      "animation: tut-warehouse-line-pulse var(--tutorial-line-duration) ease-in-out infinite",
    );
    expect(cssSrc).not.toContain("tut-warehouse-tab-pulse");
    expect(cssSrc).not.toContain("tut-inset-frame-pulse");
  });

  it("points the energy card at the rocket speech only", () => {
    expect(
      plan({ accelWarehouse: true, redistributeSpeechIndex: 2 }).energyGuide,
    ).toBe("warehouse");
    expect(plan({ accelWarehouse: true }).warehouseActivate).toBe(true);
    expect(plan({ accelApple: true }).energyGuide).toBe("apple");
    expect(plan({ accelFactory: true }).energyGuide).toBe("factory");
    expect(plan({ accelYard: true }).energyGuide).toBe("yard");
    expect(
      plan({
        accelFactory: true,
        accelYard: true,
        dvorishcheSpeechIndex: 4,
      }).energyGuide,
    ).toBe("yard");
    expect(plan({ farmerSpeechIndex: 1 }).energyGuide).toBeNull();
    expect(
      plan({
        warehouseTourPhase: "done",
        dvorishcheSpeechIndex: 2,
        dvorishcheBuildStep: true,
        factorySpeechIndex: 2,
        appleSpeechIndex: 2,
      }).energyGuide,
    ).toBeNull();
  });

  it("outlines only the building whose rocket has not landed yet", () => {
    expect(plan({ accelWarehouse: true }).rocketPad).toBe("warehouse");
    expect(plan({ accelWarehouse: true }).warehouseActivate).toBe(true);
    expect(plan({ accelWarehouse: true }).energyGuide).toBe("warehouse");
    expect(
      plan({ accelWarehouse: true, warehouseBoostLanded: true }).rocketPad,
    ).toBeNull();
    expect(
      plan({ accelWarehouse: true, warehouseBoostLanded: true }).energyGuide,
    ).toBe("warehouse");

    expect(plan({ accelApple: true }).rocketPad).toBe("tree");
    expect(plan({ accelApple: true }).fieldPads).toEqual([]);
    expect(plan({ accelApple: true, appleBoostLanded: true }).rocketPad).toBeNull();

    expect(
      plan({ accelFactory: true, dvorishcheSpeechIndex: -1 }).rocketPad,
    ).toBe("factory");
    expect(
      plan({ accelFactory: true, factoryBoostLanded: true }).rocketPad,
    ).toBeNull();
    expect(
      plan({
        accelFactory: true,
        accelYard: true,
        dvorishcheSpeechIndex: 3,
      }).rocketPad,
    ).toBe("dvorishche");
    expect(plan({ accelYard: true, yardBoostLanded: true }).rocketPad).toBeNull();

    const warehouseBoost = pageSrc.slice(
      pageSrc.indexOf("async function handleTutorialWarehouseBoost"),
      pageSrc.indexOf("async function handleTutorialAppleBoost"),
    );
    expect(warehouseBoost.indexOf("setWarehouseBoostLanded(true)")).toBeGreaterThan(
      warehouseBoost.indexOf("commitState"),
    );
    expect(warehouseBoost.indexOf("setWarehouseRocketUsed(true)")).toBeLessThan(
      warehouseBoost.indexOf("commitState"),
    );
    const appleBoost = pageSrc.slice(
      pageSrc.indexOf("async function handleTutorialAppleBoost"),
      pageSrc.indexOf("async function handleTutorialFactoryBoost"),
    );
    expect(appleBoost.indexOf("setAppleBoostLanded(true)")).toBeGreaterThan(
      appleBoost.indexOf("commitState"),
    );
    const factoryBoost = pageSrc.slice(
      pageSrc.indexOf("async function handleTutorialFactoryBoost"),
      pageSrc.indexOf("async function handleCollectAppleEnergyCell"),
    );
    expect(factoryBoost.indexOf("setFactoryBoostLanded(true)")).toBeGreaterThan(
      factoryBoost.indexOf("commitState"),
    );
    expect(pageSrc).toContain("yardBoostLanded: tutorialYardCellSeconds != null");
    expect(pageSrc).toContain("stillHighlightIds={");

    const shown = renderToStaticMarkup(
      createElement(FieldIsoTileLayer, { stillHighlightIds: ["warehouse"] }),
    );
    expect(shown).toContain('data-tutorial-rocket-pad="true"');
    expect(shown).toContain('data-iso-tile-object="warehouse"');
    expect(shown).toContain("iso-tile-outline--still");
    expect(shown).toContain("447,0 -1,270 -12,284");
    expect(shown.match(/data-tutorial-rocket-pad="true"/g)).toHaveLength(1);
    expect(shown).not.toContain("data-tutorial-vault-hint");
    const vault = renderToStaticMarkup(
      createElement(FieldIsoTileLayer, { highlightIds: ["vault"] }),
    );
    expect(vault).toContain('data-tutorial-vault-hint="true"');
    expect(vault).not.toContain("data-tutorial-rocket-pad");
    expect(cssSrc).toMatch(
      /\.iso-tile-outline--still svg\s*\{[^}]*animation:\s*tut-warehouse-line-pulse var\(--tutorial-line-duration\) ease-in-out infinite/s,
    );
    expect(cssSrc).toMatch(
      /\.iso-tile-outline--still svg\s*\{[^}]*transform:\s*none/s,
    );
    const fade = cssSrc.slice(
      cssSrc.indexOf("@keyframes tut-warehouse-line-pulse"),
      cssSrc.indexOf("@keyframes tut-warehouse-line-pulse") + 180,
    );
    expect(fade).not.toContain("transform:");
  });

  it("switches the energy card to the cells that can be tapped", () => {
    expect(
      resolveEnergyGuide({ active: false, rocketOffered: true, collectableCount: 3 }),
    ).toBe("none");
    expect(
      resolveEnergyGuide({ active: true, rocketOffered: true, collectableCount: 4 }),
    ).toBe("card");
    expect(
      resolveEnergyGuide({ active: true, rocketOffered: false, collectableCount: 0 }),
    ).toBe("none");
    expect(
      resolveEnergyGuide({ active: true, rocketOffered: false, collectableCount: 1 }),
    ).toBe("cells");
    expect(
      resolveEnergyGuide({ active: true, rocketOffered: false, collectableCount: 5 }),
    ).toBe("cells");
  });

  it("walks the vault interior from the cell to the amount, then confirm, then close", () => {
    const base = {
      focusObject: "storage" as const,
      highlightClose: false,
      focusUnbuilt: false,
      busy: false,
    };
    expect(
      resolveTutorialVaultInterior({
        ...base,
        selected: "safe",
        dirty: false,
        sliderSettled: false,
      }),
    ).toBe("cell");
    expect(
      resolveTutorialVaultInterior({
        ...base,
        selected: "storage",
        dirty: false,
        sliderSettled: false,
      }),
    ).toBe("amount");
    expect(
      resolveTutorialVaultInterior({
        ...base,
        selected: "storage",
        dirty: true,
        sliderSettled: false,
      }),
    ).toBe("amount");
    expect(
      resolveTutorialVaultInterior({
        ...base,
        selected: "storage",
        dirty: false,
        sliderSettled: true,
      }),
    ).toBe("amount");
    expect(
      resolveTutorialVaultInterior({
        ...base,
        selected: "storage",
        dirty: true,
        sliderSettled: true,
      }),
    ).toBe("confirm");
    expect(
      resolveTutorialVaultInterior({
        ...base,
        selected: "storage",
        dirty: true,
        sliderSettled: true,
        busy: true,
      }),
    ).toBe("none");
    expect(
      resolveTutorialVaultInterior({
        ...base,
        selected: "storage",
        dirty: true,
        sliderSettled: true,
        highlightClose: true,
      }),
    ).toBe("close");
    expect(
      resolveTutorialVaultInterior({
        ...base,
        focusObject: null,
        selected: "storage",
        dirty: true,
        sliderSettled: true,
      }),
    ).toBe("none");
    expect(
      resolveTutorialVaultInterior({
        ...base,
        focusUnbuilt: true,
        selected: null,
        dirty: false,
        sliderSettled: false,
      }),
    ).toBe("none");

    expect(boardSrc).toContain('addEventListener("pointerup"');
    expect(boardSrc).toContain('addEventListener("pointercancel"');
    expect(boardSrc).toContain("onKeyDown");
    expect(boardSrc).toContain("onKeyUp");
    expect(boardSrc).toContain("onBlur");
    expect(boardSrc).toContain("SLIDER_VALUE_KEYS");
    expect(boardSrc).toContain("setSliderSettled(false)");
    expect(cssSrc).toContain(".tutorial-capital-amount-frame");
    expect(cssSrc).not.toContain(".tutorial-capital-amount-frame::after");
    expect(cssSrc).not.toContain(
      ".farm-capital-slider:has(.tutorial-capital-amount-frame)",
    );
    expect(cssSrc).toMatch(
      /\.farm-capital-close-hint\s*,\s*\.tutorial-vault-line\s*\{[^}]*border:\s*calc\(var\(--tutorial-line-width\) \/ 0\.8\) solid var\(--tutorial-line-color\)/s,
    );
    expect(cssSrc).toMatch(
      /\.farm-capital-close-hint\s*,\s*\.tutorial-vault-line\s*\{[^}]*animation:\s*tut-warehouse-line-pulse var\(--tutorial-line-duration\) ease-in-out infinite/s,
    );
    const amountFrame = cssSrc.match(/\.tutorial-capital-amount-frame \{[^}]*\}/s);
    expect(amountFrame?.[0] ?? "").toContain(
      "inset: calc(-2px - (var(--tutorial-line-width) / 0.8))",
    );
    expect(amountFrame?.[0] ?? "").toContain(
      "border-radius: calc(16px + (var(--tutorial-line-width) / 0.8))",
    );
    expect(amountFrame?.[0] ?? "").not.toContain("box-shadow");
    expect(amountFrame?.[0] ?? "").not.toContain("outline");
    expect(amountFrame?.[0] ?? "").not.toContain("farm-capital-gold");
    expect(boardSrc).toContain(
      'className="tutorial-vault-line tutorial-capital-amount-frame"',
    );
    expect(boardSrc).toContain(
      'className="tutorial-vault-line farm-capital-close-hint"',
    );
    expect(boardSrc).toContain(
      'className="tutorial-vault-line tutorial-inset-frame"',
    );
    expect(cssSrc).toMatch(
      /\.farm-capital-board \.tutorial-zoom-frame\s*\{[^}]*box-shadow:\s*0 0 0 var\(--tut-ink\) var\(--farm-capital-ink, #543c20\)/s,
    );
    expect(cssSrc).toMatch(
      /\.farm-capital-board \.tutorial-inset-frame\s*\{[^}]*--tut-gap:\s*0px/s,
    );
    const sharedInset = cssSrc.match(/\.tutorial-inset-frame \{[^}]*\}/s);
    expect(sharedInset?.[0] ?? "").not.toContain("box-shadow");

    const chosen = renderToStaticMarkup(
      createElement(FarmCapitalBoard, {
        capital,
        focusObject: "storage",
        initialSelected: "storage",
        unbuiltSlots: true,
        builtSlots: ["storage"],
        onAssign: () => undefined,
      }),
    );
    expect(chosen).toContain('data-tutorial-capital-amount="true"');
    expect(chosen).not.toContain("data-tutorial-capital-cell");
    expect(chosen).not.toContain("data-tutorial-capital-confirm");
    expect(chosen).not.toContain("data-tutorial-vault-close-hint");

    const unchosen = renderToStaticMarkup(
      createElement(FarmCapitalBoard, {
        capital,
        focusObject: "storage",
        initialSelected: "safe",
        unbuiltSlots: true,
        builtSlots: ["storage"],
        onAssign: () => undefined,
      }),
    );
    expect(unchosen).toContain('data-tutorial-capital-cell="true"');
    expect(unchosen).not.toContain("data-tutorial-capital-amount");
    expect(unchosen).not.toContain("data-tutorial-capital-confirm");

    const closed = renderToStaticMarkup(
      createElement(FarmCapitalBoard, {
        capital,
        focusObject: "storage",
        highlightClose: true,
        initialSelected: "storage",
        onAssign: () => undefined,
      }),
    );
    expect(closed).toContain('data-tutorial-vault-close-hint="true"');
    expect(closed).not.toContain("data-tutorial-capital-cell");
    expect(closed).not.toContain("data-tutorial-capital-amount");
    expect(closed).not.toContain("data-tutorial-capital-confirm");
  });
});

describe("factory tutorial charge sequence", () => {
  const factorySpeech = {
    warehouseTourPhase: "done" as const,
    factoryBuildStep: true,
    factorySpeechIndex: 2,
    dvorishcheSpeechIndex: -1,
    accelFactory: true,
  };

  it("keeps the energy guide until the collected cells are gone", () => {
    expect(plan(factorySpeech).factoryCharge).toBe(false);
    expect(plan(factorySpeech).energyGuide).toBe("factory");
    expect(
      plan({
        ...factorySpeech,
        factoryRocketUsed: true,
        factoryRootSeconds: 8,
      }).factoryCharge,
    ).toBe(false);
    expect(
      resolveEnergyGuide({
        active: true,
        rocketOffered: false,
        collectableCount: 2,
      }),
    ).toBe("cells");
  });

  it("moves the pulse to the raw block after the energy is collected", () => {
    const next = plan({
      ...factorySpeech,
      factoryRocketUsed: true,
      factoryRootSeconds: 0,
      factoryChargeReady: false,
    });
    expect(next.factoryCharge).toBe(true);
    expect(next.energyGuide).toBe("factory");
    expect(
      resolveEnergyGuide({
        active: true,
        rocketOffered: false,
        collectableCount: 0,
      }),
    ).toBe("none");
    expect(
      resolveTutorialActivateFrame({
        stage: next.factoryActivate,
        buttonEnabled: false,
        rocketVisible: false,
      }),
    ).toBe(false);
  });

  it("moves the pulse to produce only after the charge can start", () => {
    const ready = plan({
      ...factorySpeech,
      factoryRocketUsed: true,
      factoryRootSeconds: 0,
      factoryChargeReady: true,
    });
    expect(ready.factoryCharge).toBe(false);
    expect(ready.factoryActivate).toBe(true);
    expect(
      resolveTutorialActivateFrame({
        stage: ready.factoryActivate,
        buttonEnabled: true,
        rocketVisible: false,
      }),
    ).toBe(true);
  });

  it("restores the same stage after a reload", () => {
    expect(
      plan({
        ...factorySpeech,
        factoryRocketUsed: false,
        factoryRootSeconds: 0,
      }).factoryCharge,
    ).toBe(false);
    expect(
      plan({
        ...factorySpeech,
        factoryRocketUsed: true,
        factoryRootSeconds: 6,
        factoryChargeReady: false,
      }).factoryCharge,
    ).toBe(false);
    expect(
      plan({
        ...factorySpeech,
        factoryRocketUsed: true,
        factoryRootSeconds: 0,
        factoryChargeReady: false,
      }).factoryCharge,
    ).toBe(true);
    expect(
      plan({
        ...factorySpeech,
        factoryRocketUsed: true,
        factoryRootSeconds: 0,
        factoryChargeReady: true,
      }).factoryCharge,
    ).toBe(false);
  });

  it("does not point at a step that is already finished", () => {
    expect(
      plan({
        ...factorySpeech,
        factoryRocketUsed: true,
        factoryRootSeconds: 0,
        factoryChargeReady: true,
        factoryCareDone: true,
      }),
    ).toMatchObject({ factoryCharge: false, factoryActivate: false });
  });

  it("eases a confirmed fill and snaps a failed one", () => {
    expect(
      planFactoryChargePaint({
        shown: [0, 0, 0],
        incoming: [1, 1, 1],
        reveal: true,
      }),
    ).toEqual({ from: [0, 0, 0], to: [1, 1, 1], animate: true });
    expect(
      planFactoryChargePaint({
        shown: [0, 0, 0],
        incoming: [0, 0, 0],
        reveal: false,
      }).animate,
    ).toBe(false);
    expect(
      planFactoryChargePaint({
        shown: [1, 0, 0],
        incoming: [1, 0.4, 0],
        reveal: true,
      }).to,
    ).toEqual([1, 0.4, 0]);
  });

  it("reuses the tutorial stroke and ignores a second fill while one is in flight", () => {
    expect(factorySrc).toContain("tutorial-energy-card-frame");
    expect(factorySrc).toContain('data-tutorial-factory-charge="true"');
    expect(cssSrc).toContain(
      '.factory-charge-cells[data-factory-charge-reveal="true"] .factory-charge-cell-fill',
    );
    expect(cssSrc).toContain("transition-delay: 140ms");
    expect(cssSrc).toContain("transition-delay: 280ms");
    const fill = pageSrc.slice(
      pageSrc.indexOf("async function handleFillFactory"),
      pageSrc.indexOf("async function handleStartV3CareActivity"),
    );
    expect(fill.indexOf("setFactoryChargeReveal")).toBeGreaterThan(
      fill.indexOf("await api.fillFactory()"),
    );
    const rejected = fill.slice(fill.indexOf("} catch"));
    expect(rejected).toContain("factoryFillLockRef.current = false");
    expect(rejected).not.toContain("setFactoryChargeReveal");
    expect(fill).toContain("factoryFillLockRef.current");
    expect(pageSrc).toContain("factoryChargeAnimating");
    expect(pageSrc).toContain("highlightCharge={tutorialHighlights.factoryCharge}");
  });
});
