import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import {
  V3_FACTORY_STAGE_MULTIPLIER,
  applyJuiceProgress,
  canStartFactoryWater,
  resolveFactoryProductionApples,
  computeJuiceProgress,
  computeSessionJuiceAward,
  factoryMaxLoad,
  factoryStageMultiplier,
  juicePresetFactor,
  juiceSkillBandProgress,
  planFactoryAppleLoad,
  planFactoryAppleUnload,
  resolveFactoryStageFromLifetime,
  storeWarehouseJuice,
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
  it("6. loaded apples must be a multiple of 3", () => {
    const bad = planFactoryAppleLoad({
      count: 4,
      loadedApples: 0,
      lifetimeJuice: 0,
      warehouseApples: 10,
      warehouseJuice: 0,
      warehouseCapacity: 10,
    });
    expect(bad.ok).toBe(false);
    if (!bad.ok) expect(bad.code).toBe("not_multiple_of_three");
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

  it("8. 3 apples = 1 base cycle", () => {
    expect(computeJuiceProgress({ apples: 3, T: 25, skill: 0.9, stage: 1 }).cycles).toBe(1);
    expect(computeJuiceProgress({ apples: 6, T: 25, skill: 0.9, stage: 1 }).cycles).toBe(2);
    expect(computeJuiceProgress({ apples: 15, T: 25, skill: 0.9, stage: 5 }).cycles).toBe(5);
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

describe("control examples", () => {
  it("23. Stage III + 6 apples + 25s + Skill 90 → 300%", () => {
    const result = computeSessionJuiceAward({
      apples: 6,
      T: 25,
      skill: 0.9,
      stage: 3,
    });
    expect(result.cycles).toBe(2);
    expect(result.bandProgress).toBe(100);
    expect(result.presetFactor).toBe(1);
    expect(result.multiplier).toBe(1.5);
    expect(result.awardedPercent).toBe(300);
    expect(result.wholeJuices).toBe(3);
    expect(result.nextProgress).toBe(0);
  });

  it("24. Stage I + 3 apples + 5s + Skill 90 → 20%", () => {
    const first = computeSessionJuiceAward({
      apples: 3,
      T: 5,
      skill: 0.9,
      stage: 1,
    });
    expect(first.awardedPercent).toBe(20);
    expect(first.wholeJuices).toBe(0);
    expect(first.nextProgress).toBe(20);

    const second = computeSessionJuiceAward({
      apples: 3,
      T: 5,
      skill: 0.9,
      stage: 1,
      currentProgress: first.nextProgress,
    });
    expect(second.totalPercent).toBe(40);
    expect(second.wholeJuices).toBe(0);
    expect(second.nextProgress).toBe(40);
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
  it("uses the largest multiple of 3 that fits warehouse stock and the stage cap", () => {
    expect(
      resolveFactoryProductionApples({ warehouseApples: 8, stage: 1 }),
    ).toBe(3);
    expect(
      resolveFactoryProductionApples({ warehouseApples: 8, stage: 2 }),
    ).toBe(6);
    expect(
      resolveFactoryProductionApples({ warehouseApples: 2, stage: 5 }),
    ).toBe(0);
    expect(
      resolveFactoryProductionApples({ warehouseApples: 15, lifetimeJuice: 300 }),
    ).toBe(15);
  });

  it("tutorial water does not require apples; factory water needs a warehouse batch of 3", () => {
    expect(canStartFactoryWater({ tutorialActive: true, warehouseApples: 0 })).toBe(true);
    expect(canStartFactoryWater({ tutorialActive: false, warehouseApples: 0 })).toBe(false);
    expect(canStartFactoryWater({ tutorialActive: false, warehouseApples: 2 })).toBe(false);
    expect(canStartFactoryWater({ tutorialActive: false, warehouseApples: 3 })).toBe(true);
    expect(canStartFactoryWater({ tutorialActive: false, warehouseApples: 8 })).toBe(true);
  });
});

describe("economy safety — juice production must not rewrite energy systems", () => {
  const here = resolve(__dirname);
  const juiceSrc = readFileSync(resolve(here, "economy-v3-juice-production.ts"), "utf8");
  const tKSrc = readFileSync(resolve(here, "economy-v2.ts"), "utf8");
  const originSrc = readFileSync(resolve(here, "economy-v3-energy-origin.ts"), "utf8");
  const excessSrc = readFileSync(resolve(here, "economy-v3-excess-gate.ts"), "utf8");

  it("36–40. T(K), Energy Origin, Excess, and water energy stay unchanged", () => {
    expect(tKSrc).toContain("T(K) = 3600 / (1 + 4·(K/100000)^0.15)");
    expect(originSrc).toContain("sourceK");
    expect(excessSrc).toContain("ordinaryFull");
    expect(juiceSrc).toContain("ΔJ = (A / 3) × B(S) × (T / 25) × M(L)");
    expect(juiceSrc).not.toContain("secondsPerGameSecondForCapital");
    expect(juiceSrc).not.toContain("economy-v3-energy-origin");
    expect(juiceSrc).not.toContain("economy-v3-excess");
    expect(juiceSrc).not.toContain("sourceK");
  });
});
