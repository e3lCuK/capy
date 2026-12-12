import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  grantTutorialAppleBoostPure,
  grantTutorialFactoryBoostPure,
  grantTutorialWarehouseBoostPure,
  forceTutorialRootFillSeconds,
  stripRetiredTutorialWaterGrant,
  topUpTutorialReservesPure,
  V3_TUTORIAL_ROOT_SECONDS,
  shouldCloseTutorialCareCycle,
  tutorialSunRewardRecordedBeforeClaim,
} from "./economy-v3-tutorial-pure";

const here = dirname(fileURLToPath(import.meta.url));
const settleSrc = readFileSync(join(here, "economy-v3-roots-settle.ts"), "utf8");
const rootsSrc = readFileSync(join(here, "economy-v3-roots.ts"), "utf8");
const transferSrc = readFileSync(
  join(here, "economy-v3-roots-transfer.ts"),
  "utf8",
);
const gameSrc = readFileSync(join(here, "../routes/game.ts"), "utf8");
const tutorialRouteSrc = readFileSync(
  join(here, "../routes/game-v3-tutorial.ts"),
  "utf8",
);

describe("Economy v3 tutorial grant (8E)", () => {
  it("drops the retired 5s and 10s water grant when water was never played", () => {
    expect(stripRetiredTutorialWaterGrant(10, 0, false)).toBe(0);
    expect(stripRetiredTutorialWaterGrant(5, 0, false)).toBe(0);
    expect(stripRetiredTutorialWaterGrant(10, 0, true)).toBe(10);
    expect(stripRetiredTutorialWaterGrant(10, 4, false)).toBe(10);
    expect(stripRetiredTutorialWaterGrant(25, 0, false)).toBe(25);
    expect(stripRetiredTutorialWaterGrant(3, 0, false)).toBe(3);
    expect(settleSrc).toContain("stripRetiredTutorialWaterGrant");
  });

  it("does not change production insurance timeout constant", () => {
    expect(rootsSrc).toMatch(/V3_TRANSFER_INSURANCE_MS\s*=\s*60_000/);
  });

  it("skips cell-energy auto-collect; freeze thaws after insurance without filling buttons", () => {
    expect(settleSrc).toContain("thawInsurance");
    expect(settleSrc).not.toContain("autoTransferEconomyV3RemainingPure");
    expect(settleSrc).toContain(
      "thaws insurance freeze when due without collecting",
    );
  });

  it("tutorial transfer does not invent root seconds before collect", () => {
    expect(transferSrc).not.toContain("grantTutorialV3RootsPure");
    expect(transferSrc).not.toContain("grantTutorialV3Roots");
    expect(transferSrc).not.toContain("forceTutorialRootFillSeconds");
    expect(transferSrc).toContain("isEconomyV2TutorialActive");
  });

  it("keeps extra tutorial root energy above 10s on collect into activity buttons", () => {
    expect(
      forceTutorialRootFillSeconds(15, {
        transferred: false,
        isCollecting: true,
      }),
    ).toBe(15);
    expect(
      forceTutorialRootFillSeconds(5, {
        transferred: false,
        isCollecting: true,
      }),
    ).toBe(5);
    expect(
      forceTutorialRootFillSeconds(0, {
        transferred: false,
        isCollecting: true,
      }),
    ).toBe(0);
    expect(
      forceTutorialRootFillSeconds(0, {
        transferred: false,
        isCollecting: false,
      }),
    ).toBe(0);
  });

  it("warehouse boost fills only the fertilizer root to 25 seconds", () => {
    const filled = grantTutorialWarehouseBoostPure({
      rootFertilizerSeconds: 0,
      reserveFertilizerSeconds: 0,
      effectivePresetSeconds: 20,
    });
    expect(filled.changed).toBe(true);
    expect(filled.rootFertilizerSeconds).toBe(25);
    const again = grantTutorialWarehouseBoostPure({
      rootFertilizerSeconds: filled.rootFertilizerSeconds,
      reserveFertilizerSeconds: 0,
      effectivePresetSeconds: 20,
    });
    expect(again.changed).toBe(false);
    expect(again.rootFertilizerSeconds).toBe(25);
    const partial = grantTutorialWarehouseBoostPure({
      rootFertilizerSeconds: 4,
      reserveFertilizerSeconds: 0,
      effectivePresetSeconds: 20,
    });
    expect(partial.rootFertilizerSeconds).toBe(25);
  });

  it("factory boost fills only the water root to 25 seconds", () => {
    const filled = grantTutorialFactoryBoostPure({
      rootWaterSeconds: 0,
      reserveWaterSeconds: 0,
      effectivePresetSeconds: 20,
    });
    expect(filled.changed).toBe(true);
    expect(filled.rootWaterSeconds).toBe(25);
    const again = grantTutorialFactoryBoostPure({
      rootWaterSeconds: filled.rootWaterSeconds,
      reserveWaterSeconds: 0,
      effectivePresetSeconds: 20,
    });
    expect(again.changed).toBe(false);
    expect(again.rootWaterSeconds).toBe(25);
  });

  it("apple boost fills only the sun root to 25 seconds", () => {
    const filled = grantTutorialAppleBoostPure({
      rootSunSeconds: 0,
      reserveSunSeconds: 0,
      effectivePresetSeconds: 20,
    });
    expect(filled.changed).toBe(true);
    expect(filled.rootSunSeconds).toBe(25);
    const again = grantTutorialAppleBoostPure({
      rootSunSeconds: filled.rootSunSeconds,
      reserveSunSeconds: 0,
      effectivePresetSeconds: 20,
    });
    expect(again.changed).toBe(false);
    expect(again.rootSunSeconds).toBe(25);
  });

  it("does not invent reserve seconds for activity buttons", () => {
    expect(V3_TUTORIAL_ROOT_SECONDS).toBe(10);
    const topped = topUpTutorialReservesPure({
      reserveWaterSeconds: 5,
      reserveSunSeconds: 5,
      reserveFertilizerSeconds: 0,
      effectivePresetSeconds: 25,
    });
    expect(topped.changed).toBe(false);
    expect(topped.reserveWaterSeconds).toBe(5);
    expect(topped.reserveSunSeconds).toBe(5);
    expect(topped.reserveFertilizerSeconds).toBe(0);
    const collectedCell = topUpTutorialReservesPure({
      reserveWaterSeconds: 0,
      reserveSunSeconds: 0,
      reserveFertilizerSeconds: 5,
      effectivePresetSeconds: 25,
    });
    expect(collectedCell.changed).toBe(false);
    expect(collectedCell.reserveFertilizerSeconds).toBe(5);
    const keepExtra = topUpTutorialReservesPure({
      reserveWaterSeconds: 15,
      reserveSunSeconds: 12,
      reserveFertilizerSeconds: 0,
      effectivePresetSeconds: 25,
    });
    expect(keepExtra.changed).toBe(false);
    expect(keepExtra.reserveWaterSeconds).toBe(15);
    expect(keepExtra.reserveSunSeconds).toBe(12);
    const collectingRow = topUpTutorialReservesPure({
      reserveWaterSeconds: 0,
      reserveSunSeconds: 5,
      reserveFertilizerSeconds: 0,
      effectivePresetSeconds: 25,
      rootSunSeconds: 20,
    });
    expect(collectingRow.changed).toBe(false);
    expect(collectingRow.reserveSunSeconds).toBe(5);
    const lastCell = topUpTutorialReservesPure({
      reserveWaterSeconds: 0,
      reserveSunSeconds: 25,
      reserveFertilizerSeconds: 0,
      effectivePresetSeconds: 25,
      rootSunSeconds: 5,
    });
    expect(lastCell.changed).toBe(true);
    expect(lastCell.reserveSunSeconds).toBe(20);
    expect(settleSrc).toContain("topUpTutorialReservesPure");
  });

  it("after the sun catch a leftover 10s reserve is cleared", () => {
    const cleared = topUpTutorialReservesPure({
      reserveWaterSeconds: 5,
      reserveSunSeconds: 10,
      reserveFertilizerSeconds: 8,
      effectivePresetSeconds: 25,
      rootSunSeconds: 0,
      sunCareFinished: true,
    });
    expect(cleared.reserveWaterSeconds).toBe(5);
    expect(cleared.reserveSunSeconds).toBe(0);
    expect(cleared.reserveFertilizerSeconds).toBe(8);
    const partial = topUpTutorialReservesPure({
      reserveWaterSeconds: 0,
      reserveSunSeconds: 5,
      reserveFertilizerSeconds: 0,
      effectivePresetSeconds: 25,
      rootSunSeconds: 0,
      sunCareFinished: true,
    });
    expect(partial.reserveSunSeconds).toBe(0);
  });

  it("keeps farm tutorial routes and drops the old prepare and complete", () => {
    expect(tutorialRouteSrc).not.toContain("/game/tutorial/v3/prepare");
    expect(tutorialRouteSrc).not.toContain("/game/tutorial/v3/arm-wait");
    expect(tutorialRouteSrc).not.toContain("/game/tutorial/v3/sync-wait-energy");
    expect(tutorialRouteSrc).not.toContain("/game/tutorial/v3/capital-vault/transfer");
    expect(tutorialRouteSrc).not.toContain("grantTutorialV3Roots");
    expect(tutorialRouteSrc).not.toContain("armTutorialV3Wait");
    expect(tutorialRouteSrc).not.toContain("syncTutorialV3WaitEnergy");
    expect(tutorialRouteSrc).not.toContain("transferVaultToChest");
    expect(gameSrc).not.toContain("/game/tutorial/complete");
    expect(gameSrc).not.toContain("DELETE FROM income_history");
    expect(gameSrc).not.toContain("vault_balance = 0");
    expect(tutorialRouteSrc).toContain("/game/tutorial/v3/warehouse-boost");
    expect(tutorialRouteSrc).toContain("/game/tutorial/v3/apple-boost");
    expect(tutorialRouteSrc).toContain("/game/tutorial/v3/factory-boost");
    expect(tutorialRouteSrc).toContain("/game/tutorial/v3/dvorishche-metelka");
    expect(tutorialRouteSrc).toContain(
      "/game/tutorial/v3/dvorishche-metelka/cancel",
    );
    expect(tutorialRouteSrc).toContain("cancelTutorialDvorishcheMetelka");
    expect(tutorialRouteSrc).toContain("/game/tutorial/v3/complete");
    expect(tutorialRouteSrc).toContain("completeV3FarmTutorial");
    expect(tutorialRouteSrc).toContain("startTutorialDvorishcheMetelka");
    const sessionSrc = readFileSync(
      join(here, "economy-v2-excess-session.ts"),
      "utf8",
    );
    const yardStart = sessionSrc.slice(
      sessionSrc.indexOf("export async function startTutorialDvorishcheMetelka"),
      sessionSrc.indexOf("export async function startEconomyV2ExcessSession"),
    );
    expect(yardStart).toContain("minExcessSecondsForPreset(25)");
    expect(yardStart).toContain("tutorial_done");
    expect(yardStart).not.toContain("v3_root_");
    expect(yardStart).not.toContain("v2_excess_seconds =");
    const yardCancel = sessionSrc.slice(
      sessionSrc.indexOf("export async function cancelTutorialDvorishcheMetelka"),
      sessionSrc.indexOf("export function clearExcessSessionSqlParams"),
    );
    expect(yardCancel).toContain("clearExcessSessionSqlParams");
    expect(yardCancel).toContain("tutorial_done");
    expect(yardCancel).not.toContain("v2_excess_seconds =");
    expect(yardCancel).not.toContain("metelka_pending");
    expect(yardCancel).not.toContain("v3_metelka_completed_for_cycle");
    expect(tutorialRouteSrc).toContain("grantTutorialFactoryBoost");
    expect(tutorialRouteSrc).toContain("grantTutorialAppleBoost");
    expect(tutorialRouteSrc).toContain("grantTutorialWarehouseBoost");
    expect(tutorialRouteSrc).toContain("plantTutorialSprout");
    expect(tutorialRouteSrc).toContain("rewindAbandonedTutorial");
    expect(gameSrc).toContain("isEconomyV3RootsEnabled()");
    const tutorialSvc = readFileSync(join(here, "economy-v3-tutorial.ts"), "utf8");
    expect(tutorialSvc).not.toContain("V3_TUTORIAL_COMPLETE_CLEAR_SQL");
    expect(tutorialSvc).not.toContain("grantTutorialV3Roots");
    expect(tutorialSvc).not.toContain("armTutorialV3Wait");
    expect(tutorialSvc).not.toContain("syncTutorialV3WaitEnergy");
    expect(tutorialSvc).toContain("v3_generation_anchor_at = $2");
    expect(tutorialSvc).toContain("completeV3FarmTutorial");
  });

  it("farm tutorial finish zeros energy once and leaves capital and stock", () => {
    const tutorialSvc = readFileSync(join(here, "economy-v3-tutorial.ts"), "utf8");
    const finish = tutorialSvc.slice(
      tutorialSvc.indexOf("export const V3_FARM_TUTORIAL_FINISH_CLEAR_SQL"),
      tutorialSvc.indexOf("export type CompleteV3FarmTutorialResult"),
    );
    const fn = tutorialSvc.slice(
      tutorialSvc.indexOf("export async function completeV3FarmTutorial"),
    );
    expect(finish).toContain("tutorial_done = TRUE");
    expect(finish).toContain("v3_root_water_seconds = 0");
    expect(finish).toContain("v3_root_sun_seconds = 0");
    expect(finish).toContain("v3_root_fertilizer_seconds = 0");
    expect(finish).toContain("v3_reserve_water_seconds = 0");
    expect(finish).toContain("v3_reserve_sun_seconds = 0");
    expect(finish).toContain("v3_reserve_fertilizer_seconds = 0");
    expect(finish).toContain("v3_generation_progress = 0");
    expect(finish).toContain("v3_free_generation_progress = 0");
    expect(finish).toContain("v3_water_cycle_progress = 0");
    expect(finish).toContain("v3_sun_cycle_progress = 0");
    expect(finish).toContain("v3_fertilizer_cycle_progress = 0");
    expect(finish).toContain("v3_generation_anchor_at = $2");
    expect(finish).toContain("v3_energy_ledger = $3::jsonb");
    expect(finish).toContain("v2_excess_seconds = 0");
    expect(finish).toContain("v2_excess_elapsed_ms = 0");
    expect(finish).toContain("v2_energy_seconds = 0");
    expect(finish).toContain("v2_energy_anchor_at = $4");
    expect(finish).not.toContain("vault_balance");
    expect(finish).not.toContain("active_balance");
    expect(finish).not.toContain("storage_capital");
    expect(finish).not.toContain("juice_capital");
    expect(finish).not.toContain("cleaner_capital");
    expect(finish).not.toContain("warehouse_gear_count");
    expect(finish).not.toContain("warehouse_capacity");
    expect(finish).not.toContain("total_apples");
    expect(finish).not.toContain("player_xp");
    expect(fn).toContain("tutorial_done === true");
    expect(fn).toContain("alreadyComplete: true");
    expect(fn).toContain("tutorial_done IS NOT TRUE");
    expect(fn).not.toContain("UPDATE accounts");
    expect(fn).toContain("shouldCloseTutorialCareCycle");
    expect(fn).toContain("V3_TUTORIAL_CARE_CYCLE_CLOSE_SQL");
    const close = tutorialSvc.slice(
      tutorialSvc.indexOf("export const V3_TUTORIAL_CARE_CYCLE_CLOSE_SQL"),
      tutorialSvc.indexOf("export async function completeV3FarmTutorial"),
    );
    expect(close).toContain("v3_care_cycle_sun_completed = FALSE");
    expect(close).toContain("v3_care_cycle_status = NULL");
    expect(close).not.toContain("player_xp");
    expect(close).not.toContain("total_apples");
    expect(close).not.toContain("tree_growth_mm");
    expect(close).not.toContain("apple_progress");
    expect(close).not.toContain("pending_base_reward");
    expect(close).not.toContain("pending_bonus_reward");
  });
});

describe("shouldCloseTutorialCareCycle", () => {
  it("closes a lesson sun that was not claimed and leaves an activity in play", () => {
    expect(
      shouldCloseTutorialCareCycle({
        activityStatus: null,
        sunCompleted: true,
        claimedAt: null,
      }),
    ).toBe(true);
    expect(
      shouldCloseTutorialCareCycle({
        activityStatus: "completed",
        sunCompleted: true,
        claimedAt: null,
      }),
    ).toBe(true);
    expect(
      shouldCloseTutorialCareCycle({
        activityStatus: "active",
        sunCompleted: true,
        claimedAt: null,
      }),
    ).toBe(false);
    expect(
      shouldCloseTutorialCareCycle({
        activityStatus: null,
        sunCompleted: false,
        claimedAt: null,
      }),
    ).toBe(false);
    expect(
      shouldCloseTutorialCareCycle({
        activityStatus: null,
        sunCompleted: true,
        claimedAt: new Date(1),
        claimedTreeGrowth: 0,
      }),
    ).toBe(true);
    expect(
      shouldCloseTutorialCareCycle({
        activityStatus: null,
        sunCompleted: true,
        claimedAt: new Date(1),
        claimedTreeGrowth: 12,
      }),
    ).toBe(false);
    expect(tutorialSunRewardRecordedBeforeClaim({
      claimedAt: null,
      claimedXp: 24,
    })).toBe(true);
    expect(tutorialSunRewardRecordedBeforeClaim({
      claimedAt: new Date(1),
      claimedXp: 24,
    })).toBe(false);
    expect(tutorialSunRewardRecordedBeforeClaim({
      claimedAt: null,
      claimedXp: null,
    })).toBe(false);
  });
});
