import { describe, expect, it } from "vitest";
import {
  emptyEnergyOriginLedger,
  mintEnergyOrigin,
  summarizeEnergyOriginEntries,
  type EnergyOriginLedger,
} from "./economy-v3-energy-origin";
import { buildV3CareActivityResult } from "./economy-v3-care-activity-result";
import {
  acknowledgeEconomyV3CareActivityPure,
  buildEconomyV3RootsPublicState,
  finishEconomyV3CareActivityPure,
  startEconomyV3CareActivityPure,
  transferEconomyV3RootSegmentPure,
  type RootKind,
} from "./economy-v3-roots";

const NOW = 1_763_000_000_000;
const CAP = 25;

type Bank = {
  roots: Record<RootKind, number>;
  reserves: Record<RootKind, number>;
  ledger: EnergyOriginLedger;
};

function emptyBank(): Bank {
  return {
    roots: { water: 0, sun: 0, fertilizer: 0 },
    reserves: { water: 0, sun: 0, fertilizer: 0 },
    ledger: emptyEnergyOriginLedger(),
  };
}

function collect(bank: Bank, root: RootKind, seconds: number): Bank {
  const moved = transferEconomyV3RootSegmentPure({
    root,
    seconds,
    nowMs: NOW,
    dailyCapSeconds: CAP,
    capacitySeconds: CAP,
    rootWaterSeconds: bank.roots.water,
    rootSunSeconds: bank.roots.sun,
    rootFertilizerSeconds: bank.roots.fertilizer,
    reserveWaterSeconds: bank.reserves.water,
    reserveSunSeconds: bank.reserves.sun,
    reserveFertilizerSeconds: bank.reserves.fertilizer,
    transferredRoots: [],
    firstTransferredRoot: null,
    generationFrozenAt: null,
    insuranceDeadlineAt: null,
    generationProgress: 0,
    generationAnchorAt: NOW,
    energyLedger: bank.ledger,
  });
  expect(moved.ok).toBe(true);
  if (!moved.ok) throw new Error(moved.code);
  return {
    roots: {
      water: moved.rootWaterSeconds,
      sun: moved.rootSunSeconds,
      fertilizer: moved.rootFertilizerSeconds,
    },
    reserves: {
      water: moved.reserveWaterSeconds,
      sun: moved.reserveSunSeconds,
      fertilizer: moved.reserveFertilizerSeconds,
    },
    ledger: moved.energyLedger,
  };
}

function creditAndCollect(
  kind: RootKind,
  seconds: number,
  sourceK: number,
): Bank {
  let bank = emptyBank();
  bank.ledger = mintEnergyOrigin(bank.ledger, kind, "root", seconds, sourceK);
  bank.roots[kind] = seconds;
  let left = seconds;
  while (left > 0) {
    const chunk = Math.min(5, left);
    bank = collect(bank, kind, chunk);
    left -= chunk;
  }
  return bank;
}

describe("debug energy collect then Care start", () => {
  it("spends apple reserve once after a free-energy collect of 21s", () => {
    const bank = creditAndCollect("sun", 21, 0);
    expect(bank.roots.sun).toBe(0);
    expect(bank.reserves.sun).toBe(21);
    expect(summarizeEnergyOriginEntries(bank.ledger.sun.reserve)).toMatchObject({
      freeSeconds: 21,
      backedSeconds: 0,
    });

    const before = buildEconomyV3RootsPublicState({
      v3_reserve_sun_seconds: bank.reserves.sun,
      v3_daily_cap_seconds: CAP,
      v3_energy_ledger: bank.ledger,
      v3_care_activity_status: null,
    });
    expect(before.reserves.sun.seconds).toBe(21);
    expect(before.careAvailability.sun.playable).toBe(true);
    expect(before.careAvailability.sun.maxPresetSeconds).toBe(21);
    expect(before.careSession.status).toBeNull();

    const started = startEconomyV3CareActivityPure({
      activity: "sun",
      presetSeconds: 21,
      reserveWaterSeconds: 0,
      reserveSunSeconds: bank.reserves.sun,
      reserveFertilizerSeconds: 0,
      dailyCapSeconds: CAP,
      careActivityStatus: null,
      nowMs: NOW,
      energyLedger: bank.ledger,
    });
    expect(started.ok).toBe(true);
    if (!started.ok) return;
    expect(started.presetSeconds).toBe(21);
    expect(started.reserveSunSeconds).toBe(0);
    expect(started.energySnapshot.totalSeconds).toBe(21);
    expect(started.energySnapshot.freeSeconds).toBe(21);

    const repeat = startEconomyV3CareActivityPure({
      activity: "sun",
      presetSeconds: 21,
      reserveWaterSeconds: started.reserveWaterSeconds,
      reserveSunSeconds: started.reserveSunSeconds,
      reserveFertilizerSeconds: started.reserveFertilizerSeconds,
      dailyCapSeconds: CAP,
      careActivityStatus: "active",
      nowMs: NOW + 1,
      energyLedger: started.energyLedger,
    });
    expect(repeat).toMatchObject({ ok: false, code: "activity_in_progress" });

    const reloaded = buildEconomyV3RootsPublicState({
      v3_reserve_sun_seconds: started.reserveSunSeconds,
      v3_daily_cap_seconds: CAP,
      v3_energy_ledger: started.energyLedger,
      v3_care_activity_kind: started.careActivityKind,
      v3_care_activity_preset_seconds: started.careActivityPresetSeconds,
      v3_care_activity_started_at: new Date(started.careActivityStartedAt),
      v3_care_activity_status: started.careActivityStatus,
    });
    expect(reloaded.reserves.sun.seconds).toBe(0);
    expect(reloaded.careSession.status).toBe("active");
    expect(reloaded.careSession.activity).toBe("sun");

    const finished = finishEconomyV3CareActivityPure({
      activity: "sun",
      skill: 0.4,
      careActivityKind: "sun",
      careActivityStatus: "active",
      careActivityPresetSeconds: 21,
      careActivityStartedAt: started.careActivityStartedAt,
      careActivitySkill: null,
      careActivityFinishedAt: null,
      nowMs: NOW + 2_000,
    });
    expect(finished.ok).toBe(true);
    if (!finished.ok) return;
    const again = finishEconomyV3CareActivityPure({
      activity: "sun",
      skill: 1,
      careActivityKind: "sun",
      careActivityStatus: "completed",
      careActivityPresetSeconds: finished.presetSeconds,
      careActivityStartedAt: finished.startedAt,
      careActivitySkill: finished.skill,
      careActivityFinishedAt: finished.finishedAt,
      nowMs: NOW + 3_000,
    });
    expect(again.ok).toBe(true);
    if (!again.ok) return;
    expect(again.alreadyCompleted).toBe(true);
    expect(again.skill).toBe(finished.skill);
  });

  it("spends warehouse reserve once after capital-backed debug energy", () => {
    const bank = creditAndCollect("fertilizer", 21, 10006.2);
    expect(summarizeEnergyOriginEntries(bank.ledger.fertilizer.reserve)).toMatchObject({
      freeSeconds: 0,
      backedSeconds: 21,
    });

    const started = startEconomyV3CareActivityPure({
      activity: "fertilizer",
      presetSeconds: 21,
      reserveWaterSeconds: 0,
      reserveSunSeconds: 0,
      reserveFertilizerSeconds: bank.reserves.fertilizer,
      dailyCapSeconds: CAP,
      careActivityStatus: null,
      nowMs: NOW,
      energyLedger: bank.ledger,
    });
    expect(started.ok).toBe(true);
    if (!started.ok) return;
    expect(started.reserveFertilizerSeconds).toBe(0);
    expect(started.energySnapshot).toMatchObject({
      totalSeconds: 21,
      freeSeconds: 0,
      backedSeconds: 21,
    });
    expect(started.energySnapshot.portions[0]?.sourceK).toBe(10006.2);

    const repeat = startEconomyV3CareActivityPure({
      activity: "fertilizer",
      presetSeconds: 21,
      reserveWaterSeconds: 0,
      reserveSunSeconds: 0,
      reserveFertilizerSeconds: started.reserveFertilizerSeconds,
      dailyCapSeconds: CAP,
      careActivityStatus: "active",
      nowMs: NOW + 1,
      energyLedger: started.energyLedger,
    });
    expect(repeat).toMatchObject({ ok: false, code: "activity_in_progress" });
  });

  it("refuses a start below 5s and a start while «Уход» is still pending", () => {
    const short = startEconomyV3CareActivityPure({
      activity: "sun",
      presetSeconds: 4,
      reserveWaterSeconds: 0,
      reserveSunSeconds: 4,
      reserveFertilizerSeconds: 0,
      dailyCapSeconds: CAP,
      careActivityStatus: null,
      nowMs: NOW,
    });
    expect(short).toMatchObject({ ok: false, code: "preset_below_min" });

    const shortReserve = startEconomyV3CareActivityPure({
      activity: "fertilizer",
      presetSeconds: 5,
      reserveWaterSeconds: 0,
      reserveSunSeconds: 0,
      reserveFertilizerSeconds: 4,
      dailyCapSeconds: CAP,
      careActivityStatus: null,
      nowMs: NOW,
    });
    expect(shortReserve).toMatchObject({
      ok: false,
      code: "insufficient_reserve",
    });

    const pending = startEconomyV3CareActivityPure({
      activity: "sun",
      presetSeconds: 21,
      reserveWaterSeconds: 0,
      reserveSunSeconds: 21,
      reserveFertilizerSeconds: 21,
      dailyCapSeconds: CAP,
      careActivityStatus: "completed",
      nowMs: NOW,
    });
    expect(pending).toMatchObject({
      ok: false,
      code: "activity_awaiting_acknowledge",
    });
  });

  it("reloads a completed activity without spending or granting again", () => {
    const result = buildV3CareActivityResult({
      activity: "fertilizer",
      presetSeconds: 21,
      skill: 0.2,
      xp: 4,
      income: { base: 0.01, bonus: 0, total: 0.01 },
      applesAwarded: 0,
      applesDiscarded: 0,
      juiceAwarded: 0,
      juiceDiscarded: 0,
      gearsAwarded: 0,
      appleProgress: 0,
      gearProgressAwarded: 1,
      juiceProgressAwarded: 0,
      treeGrowthAwarded: 0,
      treeGrowthRemainder: 0,
      playerXp: 40,
      playerLevel: 1,
    });
    const row = {
      v3_reserve_sun_seconds: 21,
      v3_reserve_fertilizer_seconds: 8,
      v3_daily_cap_seconds: 25,
      v3_care_activity_kind: "fertilizer" as const,
      v3_care_activity_status: "completed" as const,
      v3_care_activity_preset_seconds: 21,
      v3_care_activity_skill: 0.2,
      v3_care_activity_started_at: new Date(NOW),
      v3_care_activity_finished_at: new Date(NOW + 1_000),
      v3_care_activity_result: result,
    };
    const loaded = buildEconomyV3RootsPublicState(row);
    const reloaded = buildEconomyV3RootsPublicState(row);
    expect(reloaded.careSession.status).toBe("completed");
    expect(reloaded.careSession.result).toEqual(loaded.careSession.result);
    expect(reloaded.reserves.sun.seconds).toBe(21);
    expect(reloaded.reserves.fertilizer.seconds).toBe(loaded.reserves.fertilizer.seconds);

    const blocked = startEconomyV3CareActivityPure({
      activity: "sun",
      presetSeconds: 21,
      reserveWaterSeconds: 0,
      reserveSunSeconds: reloaded.reserves.sun.seconds,
      reserveFertilizerSeconds: reloaded.reserves.fertilizer.seconds,
      dailyCapSeconds: CAP,
      careActivityStatus: "completed",
      nowMs: NOW + 2_000,
    });
    expect(blocked).toMatchObject({
      ok: false,
      code: "activity_awaiting_acknowledge",
    });
    expect(buildEconomyV3RootsPublicState(row).reserves.sun.seconds).toBe(21);

    const acked = acknowledgeEconomyV3CareActivityPure({
      activity: "fertilizer",
      careActivityKind: "fertilizer",
      careActivityStatus: "completed",
    });
    expect(acked).toEqual({ ok: true, activity: "fertilizer", cleared: true });
    const afterAck = buildEconomyV3RootsPublicState({
      ...row,
      v3_care_activity_kind: null,
      v3_care_activity_status: null,
      v3_care_activity_preset_seconds: null,
      v3_care_activity_skill: null,
      v3_care_activity_started_at: null,
      v3_care_activity_finished_at: null,
      v3_care_activity_result: null,
    });
    expect(afterAck.careSession.status).toBeNull();
    expect(afterAck.careSession.result).toBeNull();
    expect(afterAck.reserves.sun.seconds).toBe(21);
    expect(afterAck.reserves.fertilizer.seconds).toBe(
      loaded.reserves.fertilizer.seconds,
    );

    const started = startEconomyV3CareActivityPure({
      activity: "sun",
      presetSeconds: 21,
      reserveWaterSeconds: 0,
      reserveSunSeconds: afterAck.reserves.sun.seconds,
      reserveFertilizerSeconds: afterAck.reserves.fertilizer.seconds,
      dailyCapSeconds: CAP,
      careActivityStatus: null,
      nowMs: NOW + 3_000,
    });
    expect(started.ok).toBe(true);
    if (!started.ok) return;
    expect(started.reserveSunSeconds).toBe(0);
    expect(started.reserveFertilizerSeconds).toBe(afterAck.reserves.fertilizer.seconds);
  });
});
