import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import {
  canEnterDvorishche,
  canEnterWarehouse,
  canEnterFactory,
  canEnterVault,
  canExitVault,
  canExitDvorishche,
  canExitWarehouse,
  canExitFactory,
  canPressDvorishcheMetelka,
  canTransferDvorishcheExcess,
  v3VisibleActivityKinds,
  v3VisibleRootKinds,
  v3SkyChromeAccent,
  v3ObjectFlaskChrome,
  v3ActivityButtonLabel,
  skyObjectStageLabel,
  farmStagesHelpInitialTab,
  shouldShowWarehousePageFill,
  V3_FLASK_DEFAULT_CHROME,
} from "@/lib/fieldMode";
import {
  V3_ACTIVITY_ACCENT_COLORS,
  V3_METELKA_RIM,
} from "@/lib/v3ActivityColors";

const root = resolve(__dirname, "..");
const pageSrc = readFileSync(resolve(root, "pages/GamePage.tsx"), "utf8");
const cssSrc = readFileSync(resolve(root, "bank.css"), "utf8");

describe("fieldMode", () => {
  it("yard is enterable after tutorial; exit blocked while cleaning", () => {
    expect(canEnterDvorishche(false)).toBe(false);
    expect(canEnterDvorishche(true)).toBe(true);
    expect(canExitDvorishche(false)).toBe(true);
    expect(canExitDvorishche(true)).toBe(false);
  });

  it("warehouse is enterable after tutorial; same exit gate as yard", () => {
    expect(canEnterWarehouse(false)).toBe(false);
    expect(canEnterWarehouse(true)).toBe(true);
    expect(canExitWarehouse(false)).toBe(true);
    expect(canExitWarehouse(true)).toBe(false);
  });

  it("factory is enterable after tutorial; same exit gate as yard", () => {
    expect(canEnterFactory(false)).toBe(false);
    expect(canEnterFactory(true)).toBe(true);
    expect(canExitFactory(false)).toBe(true);
    expect(canExitFactory(true)).toBe(false);
  });

  it("vault is enterable after tutorial; same exit gate as yard", () => {
    expect(canEnterVault(false)).toBe(false);
    expect(canEnterVault(true)).toBe(true);
    expect(canExitVault(false)).toBe(true);
    expect(canExitVault(true)).toBe(false);
  });

  it("after tutorial Care shows sun; warehouse fertilizer; factory water", () => {
    expect(v3VisibleRootKinds("care", false)).toEqual([
      "water",
      "sun",
      "fertilizer",
    ]);
    expect(v3VisibleRootKinds("care", true)).toEqual(["sun"]);
    expect(v3VisibleRootKinds("warehouse", true)).toEqual(["fertilizer"]);
    expect(v3VisibleRootKinds("factory", true)).toEqual(["water"]);
    expect(v3VisibleRootKinds("dvorishche", true)).toEqual([]);
    expect(v3VisibleRootKinds("vault", true)).toEqual([]);
    expect(v3VisibleActivityKinds("vault", true)).toEqual([]);
    expect(v3VisibleActivityKinds("care", true)).toEqual(["sun"]);
    expect(v3VisibleActivityKinds("warehouse", true)).toEqual(["fertilizer"]);
    expect(v3VisibleActivityKinds("factory", true)).toEqual(["water"]);
  });

  it("warehouse fertilizer button is labelled Шестерёнки", () => {
    expect(v3ActivityButtonLabel("fertilizer", "warehouse")).toBe("Шестерёнки");
    expect(v3ActivityButtonLabel("fertilizer", "care")).toBe("Удобрение");
    expect(v3ActivityButtonLabel("water", "factory")).toBe("Полив");
    expect(v3ActivityButtonLabel("water", "care")).toBe("Вода");
  });

  it("sky flask/capital chrome matches the visible activity button", () => {
    expect(v3SkyChromeAccent("care", false)).toBe(V3_FLASK_DEFAULT_CHROME);
    expect(v3SkyChromeAccent("care", true)).toBe(V3_ACTIVITY_ACCENT_COLORS.sun);
    expect(v3SkyChromeAccent("factory", true)).toBe(
      V3_ACTIVITY_ACCENT_COLORS.water,
    );
    expect(v3SkyChromeAccent("warehouse", true)).toBe(
      V3_ACTIVITY_ACCENT_COLORS.fertilizer,
    );
    expect(v3SkyChromeAccent("dvorishche", true)).toBe(V3_METELKA_RIM);
    expect(v3SkyChromeAccent("vault", true)).toBe(V3_FLASK_DEFAULT_CHROME);
    expect(v3ObjectFlaskChrome({
      accent: V3_ACTIVITY_ACCENT_COLORS.water,
      capital: 30_000,
    })).toBe(V3_FLASK_DEFAULT_CHROME);
    expect(v3ObjectFlaskChrome({
      accent: V3_ACTIVITY_ACCENT_COLORS.fertilizer,
      capital: 0,
    })).toBe(V3_ACTIVITY_ACCENT_COLORS.fertilizer);
    expect(v3ObjectFlaskChrome({
      accent: V3_METELKA_RIM,
      capital: 100_000,
      grey: true,
    })).toBe(V3_METELKA_RIM);
    expect(pageSrc).toContain("v3SkyChromeAccent");
    expect(pageSrc).toContain("v3ObjectFlaskChrome");
    expect(pageSrc).toContain("data-v3-sky-chrome");
    expect(pageSrc).toContain('"--v3-flask-rim": flaskChrome');
    expect(pageSrc).toContain('"--v3-flask-ink": flaskChrome');
    expect(cssSrc).toContain(
      "--v3-flask-fill: color-mix(in srgb, var(--v3-flask-rim) 42%, transparent)",
    );
  });

  it("Metelka press needs ≥5s on the button and idle Care", () => {
    expect(
      canPressDvorishcheMetelka({
        metelkaReserveSeconds: 5,
        careBlocksMetelka: false,
      }),
    ).toBe(true);
    expect(
      canPressDvorishcheMetelka({
        metelkaReserveSeconds: 4,
        careBlocksMetelka: false,
      }),
    ).toBe(false);
    expect(
      canPressDvorishcheMetelka({
        metelkaReserveSeconds: 1,
        careBlocksMetelka: false,
      }),
    ).toBe(false);
    expect(
      canPressDvorishcheMetelka({
        metelkaReserveSeconds: 5,
        careBlocksMetelka: true,
      }),
    ).toBe(false);
    expect(
      canPressDvorishcheMetelka({
        metelkaReserveSeconds: 5,
        careBlocksMetelka: false,
        busy: true,
      }),
    ).toBe(false);
  });

  it("column collect needs ≥1s remaining on the stem", () => {
    expect(
      canTransferDvorishcheExcess({
        remainingSeconds: 1,
      }),
    ).toBe(true);
    expect(
      canTransferDvorishcheExcess({
        remainingSeconds: 0,
      }),
    ).toBe(false);
    expect(
      canTransferDvorishcheExcess({
        remainingSeconds: 4,
      }),
    ).toBe(true);
    expect(
      canTransferDvorishcheExcess({
        remainingSeconds: 1,
        cleaning: true,
      }),
    ).toBe(false);
  });

  it("GamePage wires dvorishche mode switch", () => {
    expect(pageSrc).toContain("setFieldMode");
    expect(pageSrc).toContain("canTransferDvorishcheExcess");
    expect(pageSrc).toContain("onTransfer");
    expect(pageSrc).toContain("data-field-mode=");
    expect(pageSrc).toContain("enterFieldMode");
    expect(pageSrc).toContain('enterFieldMode("warehouse")');
    expect(pageSrc).toContain('enterFieldMode("factory")');
    expect(pageSrc).toContain('enterFieldMode("dvorishche")');
    expect(pageSrc).toContain('enterFieldMode("care")');
    expect(pageSrc).toContain('enterFieldMode("vault")');
    expect(pageSrc).toContain("setSkyHudClosed(false)");
    expect(pageSrc).toContain('data-tree-hud-hit=');
    expect(pageSrc).not.toContain("tree-trunk-exit");
    expect(pageSrc).toContain(
      "const [skyHudClosed, setSkyHudClosed] = useState(true);",
    );
    expect(pageSrc).toContain("persistSkyHudClosed");
    expect(pageSrc).toContain("v3VisibleRootKinds");
    expect(pageSrc).toContain("v3VisibleActivityKinds");
    expect(pageSrc).toContain("farmCapitalForFieldMode");
    expect(pageSrc).toContain("capital={viewCapital}");
    // Warehouse activity cube is gears, not fertilizer pellets.
    expect(pageSrc).toContain("warehouseGears");
    expect(pageSrc).toContain("fertilizerBtnIcon");
    expect(pageSrc).toContain("WarehouseGearIcon");
    expect(pageSrc).not.toContain("gears={warehouseGears}");
    expect(pageSrc).not.toContain("Собирай гранулы в ряд!");
    expect(pageSrc).toContain("WarehouseBoard");
    expect(pageSrc).toContain("handleUseWarehouseGear");
    expect(pageSrc).toContain('data-v3-sky-warehouse-stock="true"');
    expect(pageSrc).toContain("v3-sky-warehouse-stock-page");
    expect(pageSrc).toContain("rotateY");
    expect(pageSrc).toContain("warehouseStockOpen");
    expect(pageSrc).toContain('data-v3-sky-warehouse-page-btn="true"');
    expect(pageSrc).toContain("v3-sky-warehouse-page-btn");
    expect(pageSrc).toContain("ChevronLeft");
    expect(cssSrc).toMatch(
      /\.v3-sky-warehouse-page-btn\s*\{[\s\S]*?position:\s*absolute/,
    );
    expect(pageSrc).not.toContain('className="v3-sky-cloud--stock"');
    expect(pageSrc).toContain('v3ActivityButtonLabel("fertilizer", viewMode)');
    expect(pageSrc).toContain('data-v3-sky-gear-progress="true"');
    expect(pageSrc).toContain("displayedGearProgress");
    expect(pageSrc).toContain("playWarehouseGearProgressAward");
    expect(pageSrc).toContain("data-warehouse-reward-gear");
    expect(pageSrc).toContain("v3-sky-warehouse-gear-gain");
    expect(pageSrc).not.toContain("Следующая шестерёнка");
    expect(cssSrc).toMatch(
      /\.v3-sky-gear-progress\s*\{[\s\S]*?width:\s*var\(--action-btn-size/,
    );
    expect(cssSrc).toMatch(
      /\.v3-sky-gear-progress-fill\s*\{[\s\S]*?bottom:\s*0/,
    );
    expect(pageSrc).toContain("stage={warehouse.stage}");
    expect(readFileSync(resolve(root, "components/FertilizerMatchGame.tsx"), "utf8")).toContain(
      "data-match-gear",
    );
    // Ghost / diverge rows follow the same field filter (Care = sun only).
    expect(pageSrc).toMatch(
      /\]\)\.filter\(\(btn\) =>\s*v3VisibleActivityKinds\(viewMode, tutorialDone\)\.includes\(\s*btn\.key,\s*\)/,
    );
  });

  it("cloud title is object name plus Roman stage", () => {
    expect(skyObjectStageLabel({ mode: "care", treeStage: 1 })).toBe("Яблоня I");
    expect(skyObjectStageLabel({ mode: "care", treeStage: 3 })).toBe("Яблоня III");
    expect(skyObjectStageLabel({ mode: "warehouse", warehouseStage: 1 })).toBe(
      "Склад I",
    );
    expect(skyObjectStageLabel({ mode: "warehouse", warehouseStage: 4 })).toBe(
      "Склад IV",
    );
    expect(skyObjectStageLabel({ mode: "factory" })).toBe("Завод I");
    expect(skyObjectStageLabel({ mode: "factory", factoryStage: 3 })).toBe(
      "Завод III",
    );
    expect(farmStagesHelpInitialTab("care")).toBe("tree");
    expect(farmStagesHelpInitialTab("warehouse")).toBe("warehouse");
    expect(farmStagesHelpInitialTab("factory")).toBe("factory");
    expect(skyObjectStageLabel({ mode: "dvorishche" })).toBe("Дворище");
    expect(skyObjectStageLabel({ mode: "vault" })).toBe(null);
    expect(pageSrc).toContain("skyObjectStageLabel");
    expect(pageSrc).toContain('data-v3-sky-object-title="true"');
    expect(pageSrc).toContain('data-v3-sky-warehouse-fill="true"');
    expect(pageSrc).toContain("{warehouse.used}/{warehouse.capacity}");
    expect(pageSrc).toContain(
      "{formatFactoryCharge(factory.loadedApples)}/{factory.maxLoad}",
    );
    expect(pageSrc).not.toContain("FactoryBoard");
    expect(pageSrc).toContain("data-v3-sky-juice-progress");
    expect(cssSrc).toContain(
      ".v3-sky-gear-progress[data-v3-sky-juice-progress]",
    );
    expect(cssSrc).toMatch(
      /\.v3-sky-gear-progress\[data-v3-sky-juice-progress\][\s\S]*?border-color:\s*#ef4444/,
    );
    expect(pageSrc).toContain("shouldShowWarehousePageFill(");
    expect(pageSrc).toContain("warehouseCapacityGain");
    expect(pageSrc).toContain("flashWarehouseCapacityGain");
    expect(pageSrc).toContain('data-v3-sky-warehouse-capacity-gain="true"');
    expect(pageSrc).toContain("v3-sky-warehouse-fill-host");
    expect(pageSrc).toContain("v3-sky-warehouse-capacity-gain-slot");
    expect(pageSrc).toContain("apple-basket-popup");
    expect(pageSrc).toContain('data-v3-sky-warehouse-fill-on=');
    expect(pageSrc).toContain("stockOpen: warehouseStockOpen");
    expect(pageSrc).not.toContain("flashWarehousePageFill");
    expect(pageSrc).not.toContain("WAREHOUSE_PAGE_FILL_FLASH_MS");
    expect(shouldShowWarehousePageFill({ stockOpen: false })).toBe(false);
    expect(shouldShowWarehousePageFill({ stockOpen: true })).toBe(true);
    expect(shouldShowWarehousePageFill({ stockOpen: false, capacityGain: 1 })).toBe(
      true,
    );
    expect(shouldShowWarehousePageFill({ stockOpen: false, capacityGain: 0 })).toBe(
      false,
    );
    expect(cssSrc).toMatch(
      /\.v3-sky-object-title\s*\{[\s\S]*?position:\s*absolute/,
    );
    expect(cssSrc).toMatch(
      /\.v3-sky-object-title\s*\{[\s\S]*?flex-direction:\s*column/,
    );
    expect(cssSrc).toMatch(
      /\.v3-sky-warehouse-fill-host\s*\{[\s\S]*?position:\s*absolute/,
    );
    expect(cssSrc).toMatch(
      /\.v3-sky-warehouse-capacity-gain-slot\s*\{[\s\S]*?left:\s*100%/,
    );
    expect(cssSrc).toMatch(
      /\.v3-sky-warehouse-fill\s*\{[\s\S]*?visibility:\s*hidden/,
    );
    expect(cssSrc).toMatch(
      /data-v3-sky-warehouse-fill-on="true"[\s\S]*?visibility:\s*visible/,
    );
  });
});
