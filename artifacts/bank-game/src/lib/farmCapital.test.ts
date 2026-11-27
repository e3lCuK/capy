import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import {
  applyFarmCapitalAssign,
  applyTutorialSafeJuiceAssign,
  applyTutorialSafeTreeAssign,
  applyTutorialSafeWarehouseAssign,
  applyObjectIncomeToFarmCapital,
  applyTreeBalanceToFarmCapital,
  applyVaultIncomeToFarmCapital,
  farmCapitalDisplayedAmount,
  farmCapitalEnergyWaitSeconds,
  farmCapitalForFieldMode,
  farmCapitalFromBalances,
  farmActivityIncomeObjectForFieldMode,
  farmCapitalObjectForFieldMode,
  farmCapitalSnapshotKey,
  farmRootCapitals,
  snapFarmCapitalSliderAmount,
  farmCapitalSliderPool,
  farmCapitalTotal,
  formatFarmCapitalAmount,
  isFarmCapitalObjectInteractive,
} from "./farmCapital";

const root = resolve(__dirname, "..");

describe("farmCapital", () => {
  it("assign pulls from the whole farm, not only the vault", () => {
    const start = {
      safe: 0,
      tree: 60_000,
      storage: 20_000,
      juice: 20_000,
      cleaner: 0,
    };
    expect(farmCapitalSliderPool(start, "storage")).toEqual({
      min: 0,
      max: 100_000,
      value: 20_000,
    });
    const next = applyFarmCapitalAssign(start, "storage", 80_000);
    expect(next.storage).toBe(80_000);
    expect(next.tree).toBe(0);
    expect(next.juice).toBe(20_000);
    expect(next.safe).toBe(0);
    expect(farmCapitalTotal(next)).toBe(100_000);
    const back = applyFarmCapitalAssign(start, "tree", 20_000);
    expect(back.tree).toBe(20_000);
    expect(back.safe).toBe(40_000);
    expect(back.storage).toBe(20_000);
    const intoSafe = applyFarmCapitalAssign(start, "safe", 80_000);
    expect(intoSafe.safe).toBe(80_000);
    expect(intoSafe.tree).toBe(0);
    expect(intoSafe.storage).toBe(0);
    expect(intoSafe.juice).toBe(20_000);
    const outOfSafe = applyFarmCapitalAssign(
      { safe: 80_000, tree: 0, storage: 0, juice: 20_000, cleaner: 0 },
      "safe",
      20_000,
    );
    expect(outOfSafe.safe).toBe(20_000);
    expect(outOfSafe.tree).toBe(60_000);
  });

  it("snapshot key ignores object identity", () => {
    const a = {
      safe: 10,
      tree: 20,
      storage: 30,
      juice: 40,
      cleaner: 0,
    };
    expect(farmCapitalSnapshotKey(a)).toBe(farmCapitalSnapshotKey({ ...a }));
    expect(farmCapitalSnapshotKey(a)).not.toBe(
      farmCapitalSnapshotKey({ ...a, tree: 21 }),
    );
  });

  it("slider snaps to whole thousands and can still hit the pool max", () => {
    expect(snapFarmCapitalSliderAmount(1_499, 100_000)).toBe(1_000);
    expect(snapFarmCapitalSliderAmount(1_500, 100_000)).toBe(2_000);
    expect(snapFarmCapitalSliderAmount(99_600, 100_000)).toBe(100_000);
    expect(snapFarmCapitalSliderAmount(100_000, 100_000)).toBe(100_000);
    expect(snapFarmCapitalSliderAmount(99_000, 100_066)).toBe(99_000);
    expect(snapFarmCapitalSliderAmount(100_000, 100_066)).toBe(100_066);
    expect(snapFarmCapitalSliderAmount(100_066, 100_066)).toBe(100_066);
    expect(
      applyFarmCapitalAssign(
        {
          safe: 0,
          tree: 100_000,
          storage: 0,
          juice: 0,
          cleaner: 0,
        },
        "storage",
        12_400,
      ).storage,
    ).toBe(12_000);
    const all = applyFarmCapitalAssign(
      {
        safe: 0,
        tree: 100_066,
        storage: 0,
        juice: 0,
        cleaner: 0,
      },
      "storage",
      100_000,
    );
    expect(all.storage).toBe(100_066);
    expect(all.tree).toBe(0);
  });

  it("tutorial slider moves capital only between the safe and the warehouse", () => {
    const start = {
      safe: 100_000,
      tree: 0,
      storage: 0,
      juice: 0,
      cleaner: 0,
    };
    const moved = applyTutorialSafeWarehouseAssign(start, "safe", 40_000);
    expect(moved).toMatchObject({
      safe: 40_000,
      tree: 0,
      storage: 60_000,
      juice: 0,
      cleaner: 0,
      total: 100_000,
    });
    const ontoWarehouse = applyTutorialSafeWarehouseAssign(start, "storage", 100_000);
    expect(ontoWarehouse.safe).toBe(0);
    expect(ontoWarehouse.storage).toBe(100_000);
    expect(ontoWarehouse.tree).toBe(0);
  });

  it("tutorial slider moves capital only between the safe and the apple tree", () => {
    const start = {
      safe: 40_000,
      tree: 0,
      storage: 60_000,
      juice: 0,
      cleaner: 0,
    };
    const moved = applyTutorialSafeTreeAssign(start, "tree", 40_000);
    expect(moved).toMatchObject({
      safe: 0,
      tree: 40_000,
      storage: 60_000,
      juice: 0,
      cleaner: 0,
      total: 100_000,
    });
    const partial = applyTutorialSafeTreeAssign(start, "safe", 10_000);
    expect(partial.safe).toBe(10_000);
    expect(partial.tree).toBe(30_000);
    expect(partial.storage).toBe(60_000);
  });

  it("tutorial slider moves capital only between the safe and the factory", () => {
    const start = {
      safe: 40_000,
      tree: 20_000,
      storage: 40_000,
      juice: 0,
      cleaner: 0,
    };
    const moved = applyTutorialSafeJuiceAssign(start, "juice", 100_000);
    expect(moved).toMatchObject({
      safe: 0,
      tree: 20_000,
      storage: 40_000,
      juice: 40_000,
      cleaner: 0,
      total: 100_000,
    });
    const partial = applyTutorialSafeJuiceAssign(start, "safe", 10_000);
    expect(partial.safe).toBe(10_000);
    expect(partial.juice).toBe(30_000);
    expect(partial.tree).toBe(20_000);
    expect(partial.storage).toBe(40_000);
  });

  it("formats amounts and keeps дворище non-interactive", () => {
    expect(formatFarmCapitalAmount(100_000)).toMatch(/100.000 ₽/);
    expect(isFarmCapitalObjectInteractive("tree")).toBe(true);
    expect(isFarmCapitalObjectInteractive("cleaner")).toBe(false);
    expect(isFarmCapitalObjectInteractive("safe")).toBe(true);
    expect(
      farmCapitalDisplayedAmount(
        {
          safe: 0,
          tree: 100_066,
          storage: 0,
          juice: 0,
          cleaner: 0,
          total: 100_066,
        },
        "cleaner",
      ),
    ).toBe(0);
    expect(
      farmCapitalDisplayedAmount(
        {
          safe: 0,
          tree: 100_066,
          storage: 0,
          juice: 0,
          cleaner: 0,
          total: 100_066,
        },
        "tree",
      ),
    ).toBe(100_066);
  });

  it("open field view uses that object's capital", () => {
    const capital = {
      safe: 5_000,
      tree: 40_000,
      storage: 25_000,
      juice: 30_000,
      cleaner: 0,
      total: 100_000,
    };
    expect(farmCapitalObjectForFieldMode("care")).toBe("tree");
    expect(farmCapitalObjectForFieldMode("warehouse")).toBe("storage");
    expect(farmCapitalObjectForFieldMode("factory")).toBe("juice");
    expect(farmCapitalObjectForFieldMode("dvorishche")).toBe("cleaner");
    expect(farmCapitalObjectForFieldMode("vault")).toBe(null);
    expect(farmActivityIncomeObjectForFieldMode("care")).toBe("tree");
    expect(farmActivityIncomeObjectForFieldMode("warehouse")).toBe("storage");
    expect(farmActivityIncomeObjectForFieldMode("factory")).toBe("juice");
    expect(farmActivityIncomeObjectForFieldMode("dvorishche")).toBe("tree");
    expect(farmActivityIncomeObjectForFieldMode("vault")).toBe("tree");
    expect(farmCapitalForFieldMode("care", capital)).toBe(40_000);
    expect(farmCapitalForFieldMode("warehouse", capital)).toBe(25_000);
    expect(farmCapitalForFieldMode("factory", capital)).toBe(30_000);
    expect(farmCapitalForFieldMode("dvorishche", capital)).toBe(100_000);
    expect(farmCapitalForFieldMode("vault", capital)).toBe(0);
    expect(farmRootCapitals(capital)).toEqual({
      water: 30_000,
      sun: 40_000,
      fertilizer: 25_000,
    });
    expect(farmCapitalEnergyWaitSeconds("care", capital)).toBeCloseTo(
      3600 / (1 + 4 * (40_000 / 10_000) ** 0.15),
      5,
    );
    expect(farmCapitalEnergyWaitSeconds("warehouse", capital)).toBeCloseTo(
      3600 / (1 + 4 * (25_000 / 10_000) ** 0.15),
      5,
    );
    expect(farmCapitalEnergyWaitSeconds("factory", capital)).toBeCloseTo(
      3600 / (1 + 4 * (30_000 / 10_000) ** 0.15),
      5,
    );
    expect(
      farmCapitalEnergyWaitSeconds("care", { ...capital, tree: 0 }),
    ).toBe(3600);
  });

  it("legacy balances become tree + vault when farmCapital is missing", () => {
    expect(
      farmCapitalFromBalances({ balance: 100_000, vaultBalance: 0 }),
    ).toEqual({
      safe: 0,
      tree: 100_000,
      storage: 0,
      juice: 0,
      cleaner: 0,
      total: 100_000,
    });
  });

  it("activity income credits the played object and Metelka credits the vault", () => {
    const start = {
      safe: 10_000,
      tree: 40_000,
      storage: 25_000,
      juice: 25_000,
      cleaner: 0,
      total: 100_000,
    };
    expect(applyObjectIncomeToFarmCapital(start, "storage", 50)).toEqual({
      safe: 10_000,
      tree: 40_000,
      storage: 25_050,
      juice: 25_000,
      cleaner: 0,
      total: 100_050,
    });
    expect(applyVaultIncomeToFarmCapital(start, 50)).toEqual({
      safe: 10_050,
      tree: 40_000,
      storage: 25_000,
      juice: 25_000,
      cleaner: 0,
      total: 100_050,
    });
    const pageSrc = readFileSync(resolve(root, "pages/GamePage.tsx"), "utf8");
    const claim =
      pageSrc.match(
        /async function handleClaimAll\(applesCollected = 0\) \{[\s\S]*?\n  \}/,
      )?.[0] ?? "";
    expect(claim).toContain("applyObjectIncomeToFarmCapital");
    expect(claim).toContain("farmActivityIncomeObjectForFieldMode(viewMode)");
    expect(claim).toContain("vaultBalance");
    expect(claim).not.toContain("applyVaultIncomeToFarmCapital");
    expect(pageSrc).toContain("moneyGained");
    expect(pageSrc).toContain("applyVaultIncomeToFarmCapital");
  });

  it("tree income keeps warehouse/factory buckets", () => {
    const next = applyTreeBalanceToFarmCapital(
      {
        safe: 10_000,
        tree: 40_000,
        storage: 25_000,
        juice: 25_000,
        cleaner: 0,
        total: 100_000,
      },
      40_050,
    );
    expect(next).toEqual({
      safe: 10_000,
      tree: 40_050,
      storage: 25_000,
      juice: 25_000,
      cleaner: 0,
      total: 100_050,
    });
    expect(
      farmCapitalFromBalances({
        balance: 40_050,
        farmCapital: {
          safe: 10_000,
          tree: 40_000,
          storage: 25_000,
          juice: 25_000,
          cleaner: 0,
          total: 100_000,
        },
      }).tree,
    ).toBe(40_000);
  });

  it("GamePage opens vault field mode from the safe, not the help button", () => {
    const pageSrc = readFileSync(resolve(root, "pages/GamePage.tsx"), "utf8");
    const boardSrc = readFileSync(
      resolve(root, "components/v2/FarmCapitalBoard.tsx"),
      "utf8",
    );
    const labelsSrc = readFileSync(resolve(root, "lib/farmCapital.ts"), "utf8");
    const cssSrc = readFileSync(resolve(root, "bank.css"), "utf8");
    expect(pageSrc).toContain("farmCapitalForFieldMode");
    expect(pageSrc).toContain("applyVaultIncomeToFarmCapital");
    expect(pageSrc).toContain("capital={viewCapital}");
    expect(pageSrc).toContain("<FieldObjectCapital amount={farmCapital.tree} />");
    expect(pageSrc).toContain("capital={farmCapital.storage}");
    expect(pageSrc).toContain("capital={farmCapital.juice}");
    expect(cssSrc).toContain(".field-object-capital");
    expect(pageSrc).toContain('enterFieldMode("vault")');
    expect(pageSrc).toContain("<FarmCapitalBoard");
    expect(pageSrc).toContain("assignFarmCapital");
    expect(pageSrc).toContain("data-field-guide-btn");
    expect(pageSrc).toContain("setShowFieldGuide(true)");
    expect(pageSrc).toContain('viewMode !== "vault" &&');
    expect(pageSrc).toContain('data-v3-capital-flask-host="true"');
    expect(pageSrc).toContain('data-v3-capital-chest-host="true"');
    expect(pageSrc).toContain("showSkyChest");
    expect(pageSrc).toContain('data-v3-sky-no-chest=');
    expect(pageSrc).toContain(
      'data-v3-sky-vault={viewMode === "vault" ? "true" : "false"}',
    );
    expect(boardSrc).toContain('data-farm-capital-cancel="true"');
    expect(boardSrc).toContain('data-farm-capital-confirm="true"');
    expect(pageSrc).toContain('data-v3-sky-vault={viewMode === "vault" ? "true" : "false"}');
    expect(boardSrc).toContain("farmCapitalSnapshotKey");
    expect(boardSrc).toContain("[committedKey]");
    expect(boardSrc).not.toContain("}, [capital]);");
    expect(boardSrc).toContain("onPointerDown");
    expect(boardSrc).toContain("onPointerUp");
    expect(boardSrc).toContain("onPointerCancel");
    expect(boardSrc).toContain("sliderPointerDown.current = false");
    expect(labelsSrc).toContain('cleaner: "Дворище"');
    expect(boardSrc).not.toContain("DvorishcheIcon");
    expect(boardSrc).not.toContain("cleaner");
    expect(labelsSrc).toContain('juice: "Завод"');
    expect(labelsSrc).not.toContain("Дворник");
    expect(labelsSrc).not.toContain("Производство");
    expect(boardSrc).toContain("FARM_CAPITAL_SLIDER_STEP");
    expect(boardSrc).toContain("farmCapitalDisplayedAmount");
    expect(boardSrc).not.toContain("Выберите объект и ползунком задайте сумму");
    expect(cssSrc).toMatch(
      /\.farm-capital-row\s*\{[\s\S]*?grid-template-columns:\s*repeat\(2,\s*minmax\(0,\s*1fr\)\)/,
    );
    expect(cssSrc).toMatch(
      /\.farm-capital-cell-amount\s*\{[\s\S]*?min-width:\s*9ch/,
    );
    expect(cssSrc).not.toMatch(/grid-template-columns:\s*repeat\(4,\s*62px\)/);
    expect(cssSrc).not.toMatch(
      /\.farm-capital-cell\s*\{[\s\S]*?width:\s*62px/,
    );
    expect(cssSrc).not.toContain(".farm-capital-cell--idle");
    expect(boardSrc).not.toContain("grey ? null");
    expect(boardSrc).not.toContain("FARM_CAPITAL_SLIDER_IDLE_HINT");
  });
});
