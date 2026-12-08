import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { V3_CARE_PLAYABLE_MIN_SECONDS } from "@/lib/v3CareClient";
import {
  tutorialActionReady,
  tutorialAutoMove,
  tutorialBackAllowed,
  tutorialForwardLocked,
  tutorialManualBack,
  tutorialManualForward,
  tutorialSnapshotAfter,
  tutorialJuiceYardGate,
  tutorialSpeechNumber,
  tutorialVaultCloseHoldsSpeech,
  type TutorialNavSnapshot,
} from "@/lib/tutorialSpeechNav";

function snap(patch: Partial<TutorialNavSnapshot> = {}): TutorialNavSnapshot {
  return {
    farmerSpeechIndex: 0,
    vaultPlaced: false,
    stage4VaultClosed: false,
    warehousePlaced: false,
    warehouseTourPhase: "idle",
    warehouseTourIndex: 0,
    redistributeSpeechIndex: 0,
    stage7CapitalMoved: false,
    warehouseRocketUsed: false,
    fertilizerRootSeconds: 0,
    fertilizerReserveSeconds: 0,
    sproutPlanted: false,
    tutorialTreeBuilt: false,
    appleSpeechIndex: 0,
    stage8CapitalMoved: false,
    stage8TreeOpened: false,
    factorySpeechIndex: -1,
    factoryBuildStep: false,
    stage9FactoryFunded: false,
    dvorishcheSpeechIndex: -1,
    dvorishcheBuildStep: false,
    rewardsOpen: false,
    metelkaClaimBlocked: false,
    navHoldSpeech: null,
    buildingId: null,
    ...patch,
  };
}

function at(speech: number, patch: Partial<TutorialNavSnapshot> = {}): TutorialNavSnapshot {
  if (speech <= 5) {
    return snap({ farmerSpeechIndex: speech - 1, ...patch });
  }
  if (speech <= 7) {
    return snap({
      farmerSpeechIndex: 4,
      vaultPlaced: true,
      stage4VaultClosed: true,
      warehousePlaced: true,
      warehouseTourPhase: "ready",
      warehouseTourIndex: speech - 6,
      ...patch,
    });
  }
  if (speech <= 12) {
    return snap({
      farmerSpeechIndex: 4,
      vaultPlaced: true,
      warehousePlaced: true,
      warehouseTourPhase: "redistribute",
      redistributeSpeechIndex: speech - 8,
      ...patch,
    });
  }
  if (speech <= 15) {
    return snap({
      farmerSpeechIndex: 4,
      vaultPlaced: true,
      warehousePlaced: true,
      warehouseTourPhase: "done",
      tutorialTreeBuilt: true,
      sproutPlanted: true,
      appleSpeechIndex: speech - 13,
      factorySpeechIndex: -1,
      ...patch,
    });
  }
  if (speech <= 18) {
    return snap({
      farmerSpeechIndex: 4,
      vaultPlaced: true,
      warehousePlaced: true,
      warehouseTourPhase: "done",
      tutorialTreeBuilt: true,
      sproutPlanted: true,
      appleSpeechIndex: 2,
      factorySpeechIndex: speech - 16,
      factoryBuildStep: speech > 16,
      ...patch,
    });
  }
  return snap({
    farmerSpeechIndex: 4,
    vaultPlaced: true,
    warehousePlaced: true,
    warehouseTourPhase: "done",
    tutorialTreeBuilt: true,
    sproutPlanted: true,
    appleSpeechIndex: 2,
    factorySpeechIndex: 2,
    factoryBuildStep: true,
    dvorishcheSpeechIndex: speech - 19,
    dvorishcheBuildStep: speech > 19,
    ...patch,
  });
}

describe("tutorial speech navigation", () => {
  it("numbers all 23 lines in play order", () => {
    for (let speech = 1; speech <= 23; speech += 1) {
      expect(tutorialSpeechNumber(at(speech))).toBe(speech);
    }
  });

  it("lets informational lines move by hand and locks action lines", () => {
    for (const speech of [1, 2, 6, 7, 9, 20, 21]) {
      expect(tutorialForwardLocked(at(speech))).toBe(false);
      expect(tutorialAutoMove(at(speech))).toBeNull();
    }
    expect(tutorialForwardLocked(at(3))).toBe(true);
    expect(tutorialForwardLocked(at(8))).toBe(true);
    expect(tutorialForwardLocked(at(10))).toBe(true);
    expect(tutorialForwardLocked(at(11))).toBe(false);
    expect(tutorialManualForward(at(11))?.kind).toBe("start-gears");
    expect(tutorialAutoMove(at(11))).toBeNull();
    expect(tutorialForwardLocked(at(15))).toBe(true);
    expect(tutorialForwardLocked(at(18))).toBe(true);
    expect(tutorialForwardLocked(at(22))).toBe(true);
    expect(tutorialForwardLocked(at(23))).toBe(false);
    expect(tutorialForwardLocked(at(23, { metelkaClaimBlocked: true }))).toBe(true);
  });

  it("blocks the last line only while a Metelka reward is still unclaimed", () => {
    const blocked = at(23, { metelkaClaimBlocked: true });
    expect(tutorialForwardLocked(blocked)).toBe(true);
    expect(tutorialManualForward(blocked)).toBeNull();
    const clear = at(23, { metelkaClaimBlocked: false });
    expect(tutorialForwardLocked(clear)).toBe(false);
    expect(tutorialManualForward(clear)).toEqual({ kind: "finish" });
  });

  it("advances one step after each confirmed action", () => {
    expect(tutorialAutoMove(at(3, { vaultPlaced: true }))).toEqual({
      kind: "farmer",
      index: 3,
    });
    expect(tutorialAutoMove(at(3, { vaultPlaced: true, buildingId: "vault" }))).toBeNull();
    expect(tutorialAutoMove(at(4, { vaultPlaced: true, stage4VaultClosed: true }))).toEqual({
      kind: "farmer",
      index: 4,
    });
    expect(tutorialAutoMove(at(5, { warehousePlaced: true }))).toEqual({
      kind: "tour-start",
    });
    expect(tutorialAutoMove(at(5, { warehousePlaced: true, buildingId: "warehouse" }))).toBeNull();
    expect(tutorialAutoMove(at(8, { stage7CapitalMoved: true }))).toEqual({
      kind: "redistribute",
      index: 1,
    });
    expect(
      tutorialAutoMove(
        at(10, {
          warehouseRocketUsed: true,
          fertilizerRootSeconds: 25,
          fertilizerReserveSeconds: V3_CARE_PLAYABLE_MIN_SECONDS,
        }),
      ),
    ).toBeNull();
    expect(
      tutorialForwardLocked(
        at(10, {
          warehouseRocketUsed: true,
          fertilizerReserveSeconds: V3_CARE_PLAYABLE_MIN_SECONDS,
        }),
      ),
    ).toBe(true);
    expect(
      tutorialAutoMove(
        at(12, { sproutPlanted: true, tutorialTreeBuilt: true, rewardsOpen: true }),
      ),
    ).toBeNull();
    expect(
      tutorialAutoMove(at(12, { sproutPlanted: true, tutorialTreeBuilt: true })),
    ).toEqual({ kind: "phase-done" });
    expect(tutorialAutoMove(at(13, { stage8CapitalMoved: true }))).toEqual({
      kind: "apple",
      index: 1,
    });
    expect(tutorialAutoMove(at(14, { stage8TreeOpened: true }))).toEqual({
      kind: "apple",
      index: 2,
    });
    expect(tutorialAutoMove(at(16, { factoryBuildStep: true }))).toEqual({
      kind: "factory",
      index: 1,
    });
    expect(tutorialAutoMove(at(16, { factoryBuildStep: true, buildingId: "factory" }))).toBeNull();
    expect(tutorialAutoMove(at(17, { stage9FactoryFunded: true }))).toEqual({
      kind: "factory",
      index: 2,
    });
    expect(tutorialAutoMove(at(19, { dvorishcheBuildStep: true }))).toEqual({
      kind: "yard",
      index: 1,
    });
    expect(tutorialActionReady(at(15))).toBe(false);
    expect(tutorialActionReady(at(18))).toBe(false);
    expect(tutorialActionReady(at(22))).toBe(false);
  });

  it("holds the next line while the vault still needs to be closed", () => {
    expect(tutorialVaultCloseHoldsSpeech(8, true)).toBe(true);
    expect(tutorialVaultCloseHoldsSpeech(13, true)).toBe(true);
    expect(tutorialVaultCloseHoldsSpeech(17, true)).toBe(true);
    expect(tutorialVaultCloseHoldsSpeech(8, false)).toBe(false);
    expect(tutorialVaultCloseHoldsSpeech(4, true)).toBe(false);
    expect(tutorialVaultCloseHoldsSpeech(9, true)).toBe(false);
    expect(tutorialAutoMove(at(8, { stage7CapitalMoved: true }))).toEqual({
      kind: "redistribute",
      index: 1,
    });
    const pageSrc = readFileSync(
      join(import.meta.dirname, "../pages/GamePage.tsx"),
      "utf8",
    );
    expect(pageSrc).toContain(
      'tutorialVaultCloseHoldsSpeech(speech, fieldMode === "vault")',
    );
  });

  it("does not repeat an advance after the player steps back", () => {
    const returned = at(8, { stage7CapitalMoved: true, navHoldSpeech: 8 });
    expect(tutorialAutoMove(returned)).toBeNull();
    expect(tutorialForwardLocked(returned)).toBe(false);
    expect(tutorialManualForward(returned)).toEqual({ kind: "redistribute", index: 1 });
  });

  it("does not chain a second auto step when the next action is already done", () => {
    expect(tutorialAutoMove(at(4, { vaultPlaced: true, stage4VaultClosed: true }), true)).toBeNull();
  });

  it("blocks return across a finished build or minigame", () => {
    expect(tutorialBackAllowed(at(1))).toBe(false);
    expect(tutorialBackAllowed(at(2))).toBe(true);
    expect(tutorialBackAllowed(at(2, { vaultPlaced: true }))).toBe(false);
    expect(tutorialBackAllowed(at(3))).toBe(true);
    expect(tutorialBackAllowed(at(3, { vaultPlaced: true }))).toBe(false);
    expect(tutorialBackAllowed(at(4, { vaultPlaced: true }))).toBe(false);
    expect(tutorialBackAllowed(at(5, { warehousePlaced: true }))).toBe(false);
    expect(tutorialBackAllowed(at(6))).toBe(false);
    expect(tutorialBackAllowed(at(7))).toBe(true);
    expect(tutorialManualBack(at(7))).toEqual({ kind: "tour", index: 0 });
    expect(tutorialBackAllowed(at(8))).toBe(true);
    expect(tutorialBackAllowed(at(9))).toBe(true);
    expect(tutorialBackAllowed(at(10))).toBe(true);
    expect(tutorialBackAllowed(at(11))).toBe(false);
    expect(tutorialBackAllowed(at(12))).toBe(false);
    expect(tutorialBackAllowed(at(13))).toBe(false);
    expect(tutorialBackAllowed(at(14))).toBe(true);
    expect(tutorialBackAllowed(at(15))).toBe(true);
    expect(tutorialBackAllowed(at(16))).toBe(false);
    expect(tutorialBackAllowed(at(17))).toBe(false);
    expect(tutorialBackAllowed(at(18))).toBe(true);
    expect(tutorialBackAllowed(at(19))).toBe(false);
    expect(tutorialBackAllowed(at(20))).toBe(false);
    expect(tutorialBackAllowed(at(21))).toBe(true);
    expect(tutorialBackAllowed(at(22))).toBe(true);
    expect(tutorialBackAllowed(at(23))).toBe(false);
  });

  it("keeps a finished next action from auto-skipping after a manual step", () => {
    const speech4 = at(4, {
      vaultPlaced: true,
      stage4VaultClosed: true,
      warehousePlaced: true,
    });
    expect(tutorialForwardLocked(speech4, true)).toBe(false);
    const move = tutorialManualForward(speech4, true);
    expect(move).toEqual({ kind: "farmer", index: 4 });
    const next = tutorialSnapshotAfter(speech4, move!);
    expect(tutorialSpeechNumber(next)).toBe(5);
    expect(tutorialActionReady(next)).toBe(true);
    expect(tutorialAutoMove(next, true)).toBeNull();
    expect(tutorialForwardLocked(next, true)).toBe(false);
  });

  it("keeps the warehouse rocket speech until the player presses Create", () => {
    const collected = at(10, {
      warehouseRocketUsed: true,
      fertilizerReserveSeconds: V3_CARE_PLAYABLE_MIN_SECONDS,
    });
    expect(tutorialAutoMove(collected)).toBeNull();
    expect(tutorialForwardLocked(collected)).toBe(true);
    expect(tutorialManualForward(collected)).toBeNull();
    expect(tutorialForwardLocked(at(11))).toBe(false);
    expect(tutorialManualForward(at(11))?.kind).toBe("start-gears");
  });

  it("manual forward on the greeting and the warehouse tour does not start a build", () => {
    expect(tutorialManualForward(at(1))).toEqual({ kind: "farmer", index: 1 });
    expect(tutorialManualForward(at(6))).toEqual({ kind: "tour", index: 1 });
    expect(tutorialManualForward(at(7))).toEqual({ kind: "redistribute-from-tour" });
    expect(tutorialManualForward(at(9))).toEqual({ kind: "redistribute", index: 2 });
    expect(tutorialManualForward(at(20))).toEqual({ kind: "yard", index: 2 });
    expect(tutorialManualForward(at(21))).toEqual({ kind: "yard", index: 3 });
    expect(tutorialManualForward(at(23))).toEqual({ kind: "finish" });
  });
});

describe("tutorial juice production opens the yard speech", () => {
  const juice = {
    factorySpeechIndex: 2,
    dvorishcheSpeechIndex: -1,
    warehouseJuice: 0,
    pendingRewards: false,
    rewardsVisible: false,
    minigameOpen: false,
  };

  it("opens speech 19 after the juice is stored and the reward is taken", () => {
    expect(
      tutorialJuiceYardGate({
        ...juice,
        warehouseJuice: 1,
      }),
    ).toBe("open-yard");
  });

  it("waits while the minigame has closed but the server has not stored juice", () => {
    expect(tutorialJuiceYardGate(juice)).toBe("wait");
    expect(
      tutorialJuiceYardGate({ ...juice, minigameOpen: true, warehouseJuice: 1 }),
    ).toBe("wait");
  });

  it("keeps the reward available for a fast collect and after a reload", () => {
    expect(
      tutorialJuiceYardGate({
        ...juice,
        warehouseJuice: 1,
        pendingRewards: true,
      }),
    ).toBe("show-reward");
    expect(
      tutorialJuiceYardGate({
        ...juice,
        warehouseJuice: 1,
        rewardsVisible: true,
      }),
    ).toBe("show-reward");
  });

  it("keeps speech 19 shut while the reward animation is still playing", () => {
    expect(
      tutorialJuiceYardGate({
        ...juice,
        warehouseJuice: 1,
        rewardAnimating: true,
      }),
    ).toBe("show-reward");
  });

  it("does not keep waiting once the pending reward is gone", () => {
    expect(
      tutorialJuiceYardGate({
        ...juice,
        warehouseJuice: 1,
        pendingRewards: false,
        rewardsVisible: false,
      }),
    ).toBe("open-yard");
  });

  it("does not open speech 19 a second time after a later render", () => {
    expect(
      tutorialJuiceYardGate({
        ...juice,
        warehouseJuice: 1,
        dvorishcheSpeechIndex: 0,
      }),
    ).toBe("wait");
  });

  it("does not credit juice a second time when the warehouse already has it", () => {
    const before = tutorialJuiceYardGate({ ...juice, warehouseJuice: 1, pendingRewards: true });
    const after = tutorialJuiceYardGate({ ...juice, warehouseJuice: 1, pendingRewards: false });
    expect(before).toBe("show-reward");
    expect(after).toBe("open-yard");
    const pageSrc = readFileSync(
      join(import.meta.dirname, "../pages/GamePage.tsx"),
      "utf8",
    );
    const collect = pageSrc.slice(
      pageSrc.indexOf("function handleFactoryJuiceCollect()"),
      pageSrc.indexOf("function renderAppleWindowRewardTokens()"),
    );
    expect(collect).toContain("if (stock.juice < amount)");
    expect(pageSrc).toContain("tutorialJuiceYardGate(");
    expect(pageSrc).not.toContain(
      "careCycle?.activities?.water?.completed !== true",
    );
  });
});
