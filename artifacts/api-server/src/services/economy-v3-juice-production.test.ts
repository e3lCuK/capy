import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import {
  V3_FACTORY_STAGE_MULTIPLIER,
  applyJuiceProgress,
  canStartFactoryWater,
  computeJuiceProgress,
  factoryCellFills,
  factoryCoveredSeconds,
  factoryShortGameBonus,
  planFactoryFill,
  planFactoryWaterStart,
  computeSessionJuiceAward,
  factoryMaxLoad,
  factoryStageMultiplier,
  juicePresetFactor,
  juiceSkillBandProgress,
  planFactoryAppleLoad,
  planFactoryAppleUnload,
  resolveFactoryStageFromLifetime,
  storeWarehouseJuice,
  missedTutorialFactoryJuiceReward,
} from "./economy-v3-juice-production";

describe("factory stage from lifetime juice", () => {
  it("1. Stage I → max 3 apples (0–24 produced)", () => {
    expect(resolveFactoryStageFromLifetime(0)).toBe(1);
    expect(resolveFactoryStageFromLifetime(24)).toBe(1);
    expect(factoryMaxLoad(1)).toBe(3);
  });

  it("2. Stage II → max 6 (25–74)", () => {
    expect(resolveFactoryStageFromLifetime(25)).toBe(2);
    expect(resolveFactoryStageFromLifetime(74)).toBe(2);
    expect(factoryMaxLoad(2)).toBe(6);
  });

  it("3. Stage III → max 9 (75–149)", () => {
    expect(resolveFactoryStageFromLifetime(75)).toBe(3);
    expect(resolveFactoryStageFromLifetime(149)).toBe(3);
    expect(factoryMaxLoad(3)).toBe(9);
  });

  it("4. Stage IV → max 12 (150–299)", () => {
    expect(resolveFactoryStageFromLifetime(150)).toBe(4);
    expect(resolveFactoryStageFromLifetime(299)).toBe(4);
    expect(factoryMaxLoad(4)).toBe(12);
  });

  it("5. Stage V → max 15 (300+)", () => {
    expect(resolveFactoryStageFromLifetime(300)).toBe(5);
    expect(resolveFactoryStageFromLifetime(999)).toBe(5);
    expect(factoryMaxLoad(5)).toBe(15);
  });
});

describe("apple load rules", () => {
  it("6. fill loads every free whole apple and keeps a fractional remainder", () => {
    const filled = planFactoryFill({
      loadedApples: 0.4,
      lifetimeJuice: 0,
      warehouseApples: 10,
      warehouseJuice: 0,
    });
    expect(filled).toMatchObject({
      ok: true,
      loadedApples: 2.4,
      warehouseApples: 8,
      moved: 2,
    });
    const again = planFactoryFill({
      loadedApples: 2.4,
      lifetimeJuice: 0,
      warehouseApples: 8,
      warehouseJuice: 0,
    });
    expect(again.ok).toBe(false);
    if (!again.ok) expect(again.code).toBe("factory_full");
  });

  it("7. cannot load more than the stage limit", () => {
    const over = planFactoryAppleLoad({
      count: 6,
      loadedApples: 0,
      lifetimeJuice: 0,
      warehouseApples: 10,
      warehouseJuice: 0,
      warehouseCapacity: 10,
    });
    expect(over.ok).toBe(false);
    if (!over.ok) expect(over.code).toBe("stage_load_limit");

    const stage2 = planFactoryAppleLoad({
      count: 3,
      loadedApples: 3,
      lifetimeJuice: 25,
      warehouseApples: 10,
      warehouseJuice: 0,
      warehouseCapacity: 10,
    });
    expect(stage2).toMatchObject({ ok: true, loadedApples: 6, warehouseApples: 7 });
  });

  it("8. one charge feeds three cells; stage-up keeps the charge", () => {
    expect(factoryCellFills(2.4, 1)).toEqual([1, 1, 0.4]);
    expect(factoryMaxLoad(1)).toBe(3);
    expect(factoryMaxLoad(5)).toBe(15);
    expect(factoryCellFills(2.4, 2)).toEqual([2, 0.4, 0]);
  });

  it("29–30. load moves apples to the buffer; they stay until finish spend", () => {
    const loaded = planFactoryAppleLoad({
      count: 3,
      loadedApples: 0,
      lifetimeJuice: 0,
      warehouseApples: 8,
      warehouseJuice: 1,
      warehouseCapacity: 10,
    });
    expect(loaded).toMatchObject({
      ok: true,
      loadedApples: 3,
      warehouseApples: 5,
      moved: 3,
    });
    const unload = planFactoryAppleUnload({
      count: 3,
      loadedApples: 3,
      warehouseApples: 5,
      warehouseJuice: 1,
      warehouseCapacity: 10,
    });
    expect(unload).toMatchObject({
      ok: true,
      loadedApples: 0,
      warehouseApples: 8,
      moved: 3,
    });
  });

  it("locks load/unload while a water session is running", () => {
    const locked = planFactoryAppleLoad({
      count: 3,
      loadedApples: 0,
      lifetimeJuice: 0,
      warehouseApples: 8,
      warehouseJuice: 0,
      warehouseCapacity: 10,
      sessionLocked: true,
    });
    expect(locked.ok).toBe(false);
    if (!locked.ok) expect(locked.code).toBe("activity_in_progress");
  });
});

describe("Skill bands B(S)", () => {
  it("9. Skill 0–49 → B(S)=25%", () => {
    expect(juiceSkillBandProgress(0)).toBe(25);
    expect(juiceSkillBandProgress(0.3)).toBe(25);
    expect(juiceSkillBandProgress(0.49)).toBe(25);
  });

  it("10. Skill 50–69 → B(S)=50%", () => {
    expect(juiceSkillBandProgress(0.5)).toBe(50);
    expect(juiceSkillBandProgress(0.69)).toBe(50);
  });

  it("11. Skill 70–89 → B(S)=75%", () => {
    expect(juiceSkillBandProgress(0.7)).toBe(75);
    expect(juiceSkillBandProgress(0.89)).toBe(75);
  });

  it("12. Skill 90–100 → B(S)=100%", () => {
    expect(juiceSkillBandProgress(0.9)).toBe(100);
    expect(juiceSkillBandProgress(1)).toBe(100);
  });
});

describe("preset P(T) = T/25", () => {
  it("13–17. 5/10/15/20/25 → 0.2/0.4/0.6/0.8/1", () => {
    expect(juicePresetFactor(5)).toBe(0.2);
    expect(juicePresetFactor(10)).toBe(0.4);
    expect(juicePresetFactor(15)).toBe(0.6);
    expect(juicePresetFactor(20)).toBe(0.8);
    expect(juicePresetFactor(25)).toBe(1);
  });
});

describe("stage multiplier M(L)", () => {
  it("18–22. I–V → 1 / 1.25 / 1.5 / 1.75 / 2", () => {
    expect(factoryStageMultiplier(1)).toBe(1);
    expect(factoryStageMultiplier(2)).toBe(1.25);
    expect(factoryStageMultiplier(3)).toBe(1.5);
    expect(factoryStageMultiplier(4)).toBe(1.75);
    expect(factoryStageMultiplier(5)).toBe(2);
    expect(V3_FACTORY_STAGE_MULTIPLIER).toEqual([1, 1.25, 1.5, 1.75, 2]);
  });
});

describe("charge consumption and juice", () => {
  it("a full factory covers 25 seconds and spends its whole capacity", () => {
    expect(factoryCoveredSeconds(3, 1)).toBe(25);
    const full = planFactoryWaterStart({
      charge: 3,
      stage: 1,
      reserveSeconds: 25,
      requestedSeconds: 25,
    });
    expect(full).toMatchObject({ ok: true, T: 25, consumed: 3, nextCharge: 0 });
  });

  it("charge below 5 seconds does not start", () => {
    expect(factoryCoveredSeconds(0.4, 1)).toBe(3);
    const short = planFactoryWaterStart({
      charge: 0.4,
      stage: 1,
      reserveSeconds: 25,
      requestedSeconds: 25,
    });
    expect(short).toMatchObject({ ok: false, code: "factory_charge_short" });
  });

  it("25 seconds of energy and 7 seconds of charge run for 7 seconds", () => {
    const charge = (7 * 3) / 25;
    const started = planFactoryWaterStart({
      charge,
      stage: 1,
      reserveSeconds: 25,
      requestedSeconds: 25,
    });
    expect(started).toMatchObject({ ok: true, T: 7, consumed: charge, nextCharge: 0 });
  });

  it("five 5-second games yield 20% more juice than one 25-second game", () => {
    const short = computeJuiceProgress({
      consumedCharge: 0.6,
      T: 5,
      skill: 0.9,
      stage: 1,
    });
    const long = computeJuiceProgress({
      consumedCharge: 3,
      T: 25,
      skill: 0.9,
      stage: 1,
    });
    expect(factoryShortGameBonus(5)).toBeCloseTo(1.2, 8);
    expect(factoryShortGameBonus(25)).toBe(1);
    expect(short.awardedPercent * 5).toBeCloseTo(long.awardedPercent * 1.2, 6);
  });

  it("stage III full charge at 25 seconds and skill 90", () => {
    const result = computeSessionJuiceAward({
      consumedCharge: 9,
      T: 25,
      skill: 0.9,
      stage: 3,
    });
    expect(result.awardedPercent).toBeCloseTo(11250 / 23, 6);
    expect(result.wholeJuices).toBe(4);
    expect(result.nextProgress).toBeCloseTo((11250 / 23) % 100, 6);
  });

  it("skill bands change juice and not the apple charge", () => {
    const spent = planFactoryWaterStart({
      charge: 3,
      stage: 1,
      reserveSeconds: 25,
      requestedSeconds: 25,
    });
    expect(spent).toMatchObject({ ok: true, consumed: 3 });
    const low = computeJuiceProgress({ consumedCharge: 3, T: 25, skill: 0.2, stage: 1 });
    const high = computeJuiceProgress({ consumedCharge: 3, T: 25, skill: 0.95, stage: 1 });
    expect(low.bandProgress).toBe(25);
    expect(high.bandProgress).toBe(100);
    expect(high.awardedPercent).toBeCloseTo(low.awardedPercent * 4, 6);
  });
});

describe("Juice Progress remainder", () => {
  it("25. 100% → 1 juice", () => {
    expect(applyJuiceProgress({ currentProgress: 0, rewardPercent: 100 })).toEqual({
      wholeJuices: 1,
      nextProgress: 0,
      totalPercent: 100,
    });
  });

  it("26. 120% → 1 juice + 20%", () => {
    expect(applyJuiceProgress({ currentProgress: 0, rewardPercent: 120 })).toMatchObject({
      wholeJuices: 1,
      nextProgress: 20,
    });
  });

  it("27. 250% → 2 juice + 50%", () => {
    expect(applyJuiceProgress({ currentProgress: 0, rewardPercent: 250 })).toMatchObject({
      wholeJuices: 2,
      nextProgress: 50,
    });
  });

  it("28. progress carries between games", () => {
    const next = applyJuiceProgress({ currentProgress: 40, rewardPercent: 75 });
    expect(next.totalPercent).toBe(115);
    expect(next.wholeJuices).toBe(1);
    expect(next.nextProgress).toBe(15);
  });
});

describe("warehouse juice deposit", () => {
  it("31–33. juice uses shared capacity; overflow whole juices are lost; remainder stays", () => {
    const stored = storeWarehouseJuice({
      capacity: 10,
      apples: 8,
      juice: 1,
      addJuice: 3,
    });
    expect(stored.stored).toBe(1);
    expect(stored.discarded).toBe(2);
    expect(stored.juice).toBe(2);
    expect(stored.used).toBe(10);

    const progress = applyJuiceProgress({ currentProgress: 80, rewardPercent: 250 });
    expect(progress.wholeJuices).toBe(3);
    expect(progress.nextProgress).toBe(30);
    const overflow = storeWarehouseJuice({
      capacity: 10,
      apples: 9,
      juice: 0,
      addJuice: progress.wholeJuices,
    });
    expect(overflow.stored).toBe(1);
    expect(overflow.discarded).toBe(2);
    expect(overflow.juice).toBe(1);
    expect(progress.nextProgress).toBe(30);
  });
});

describe("factory water gate", () => {
  it("tutorial and live water both need 5 covered seconds", () => {
    expect(canStartFactoryWater({ tutorialActive: true, loadedApples: 0, stage: 1 })).toBe(false);
    expect(canStartFactoryWater({ tutorialActive: true, loadedApples: 0.6, stage: 1 })).toBe(true);
    expect(canStartFactoryWater({ tutorialActive: false, loadedApples: 0, stage: 1 })).toBe(false);
    expect(canStartFactoryWater({ tutorialActive: false, loadedApples: 0.4, stage: 1 })).toBe(false);
    expect(canStartFactoryWater({ tutorialActive: false, loadedApples: 3, stage: 1 })).toBe(true);
  });
});

describe("economy safety — juice production must not rewrite energy systems", () => {
  const here = resolve(__dirname);
  const juiceSrc = readFileSync(resolve(here, "economy-v3-juice-production.ts"), "utf8");
  const tKSrc = readFileSync(resolve(here, "economy-v2.ts"), "utf8");
  const originSrc = readFileSync(resolve(here, "economy-v3-energy-origin.ts"), "utf8");
  const excessSrc = readFileSync(resolve(here, "economy-v3-excess-gate.ts"), "utf8");

  it("36–40. T(K), Energy Origin, Excess, and water energy stay unchanged", () => {
    expect(tKSrc).toContain("T(K) = 3600 / (1 + 4·(K/10000)^0.15)");
    expect(originSrc).toContain("sourceK");
    expect(excessSrc).toContain("ordinaryFull");
    expect(juiceSrc).toContain("juice% = (consumedCharge / 3) × B(S) × (25 / 23) × M(L) × 100 × shortBonus");
    expect(juiceSrc).not.toContain("secondsPerGameSecondForCapital");
    expect(juiceSrc).not.toContain("economy-v3-energy-origin");
    expect(juiceSrc).not.toContain("economy-v3-excess");
    expect(juiceSrc).not.toContain("sourceK");
  });
});

describe("missed tutorial factory juice reward", () => {
  it("stores one juice and one ruble after a finished drop catch", () => {
    expect(
      missedTutorialFactoryJuiceReward({
        waterCompleted: true,
        pendingBase: 0,
        pendingBonus: 0,
        apples: 3,
        juice: 0,
        gearCount: 1,
        capacity: 10,
        lifetimeJuice: 0,
      }),
    ).toEqual({
      apples: 0,
      juice: 1,
      pendingBase: 1,
      lifetimeJuice: 1,
    });
  });

  it("stores the missing juice when the factory ruble is already waiting", () => {
    expect(
      missedTutorialFactoryJuiceReward({
        waterCompleted: true,
        pendingBase: 1,
        pendingBonus: 0,
        pendingObject: "juice",
        apples: 0,
        juice: 0,
        gearCount: 1,
        capacity: 10,
        lifetimeJuice: 0,
      }),
    ).toEqual({
      apples: 0,
      juice: 1,
      pendingBase: 1,
      lifetimeJuice: 1,
    });
  });

  it("does not grant before the activity or when juice is already stored", () => {
    expect(
      missedTutorialFactoryJuiceReward({
        waterCompleted: false,
        pendingBase: 0,
        pendingBonus: 0,
        apples: 3,
        juice: 0,
        gearCount: 1,
        capacity: 10,
        lifetimeJuice: 0,
      }),
    ).toBeNull();
    expect(
      missedTutorialFactoryJuiceReward({
        waterCompleted: true,
        pendingBase: 0,
        pendingBonus: 0,
        apples: 0,
        juice: 1,
        gearCount: 1,
        capacity: 10,
        lifetimeJuice: 1,
      }),
    ).toBeNull();
  });
});
