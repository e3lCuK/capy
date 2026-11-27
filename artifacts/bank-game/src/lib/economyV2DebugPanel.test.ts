import { readFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it, vi } from "vitest";
import {
  bumpEconomyV2ExcessDebugMutationSeq,
  getEconomyV2DebugBridge,
  notifyEconomyV2DebugSnapshot,
  readEconomyV2DebugSnapshot,
  readEconomyV2ExcessDebugMutationSeq,
  registerEconomyV2DebugBridge,
  subscribeEconomyV2DebugSnapshot,
} from "./economyV2DebugBridge";
import {
  formatBankDebugLabel,
  formatExcessDebugLabel,
  formatRootsDebugLabel,
  parseNonNegativeIntInput,
  parsePositiveIntInput,
  parsePositiveSecondsInput,
} from "./economyV2DebugInputs";

const here = dirname(fileURLToPath(import.meta.url));
const page = readFileSync(join(here, "../pages/GamePage.tsx"), "utf8");
const apiSrc = readFileSync(join(here, "api.ts"), "utf8");
const cssSrc = readFileSync(join(here, "../bank.css"), "utf8");
const localPanelPath = join(here, "../local/debug-panel.tsx");
const localPanelPresent = existsSync(localPanelPath);
const localPanel = localPanelPresent ? readFileSync(localPanelPath, "utf8") : "";
/** Reads gitignored src/local/debug-panel.tsx. Skipped when that file is absent. */
const itPanel = it.skipIf(!localPanelPresent);

describe("Economy v2 debug moved to right panel", () => {
  it("1. left EconomyV2EnergyDebugControls is not mounted", () => {
    expect(page).not.toContain("<EconomyV2EnergyDebugControls");
    expect(page).toContain("registerEconomyV2DebugBridge");
    expect(page).toContain("notifyEconomyV2DebugSnapshot");
  });

  it("debug excess mutation seq guards stale syncRootsFromServer", () => {
    const before = readEconomyV2ExcessDebugMutationSeq();
    expect(bumpEconomyV2ExcessDebugMutationSeq()).toBe(before + 1);
    expect(readEconomyV2ExcessDebugMutationSeq()).toBe(before + 1);
    expect(page).toContain("bumpEconomyV2ExcessDebugMutationSeq");
    expect(page).toContain("readEconomyV2ExcessDebugMutationSeq");
    expect(page).toContain("keepLocalExcess");
    expect(page).toContain("excessSeqAtStart");
  });

  it("2. bank / roots / excess labels format without the local panel", () => {
    expect(formatBankDebugLabel(12.5)).toBe("Банк: 12.50 / 60 сек");
    expect(formatRootsDebugLabel(7)).toBe("Готовые секции: 7 / 60");
    expect(formatExcessDebugLabel(3.25)).toBe("Ledger: 3.25 сек");
    expect(formatExcessDebugLabel(3.25, 5)).toBe("Ledger: 3.25 сек · live T=5");
  });

  itPanel("2. right panel shows bank / roots / excess value labels", () => {
    expect(localPanel).toContain("formatBankDebugParts");
    expect(localPanel).toContain("formatRootsDebugParts");
    expect(localPanel).toContain("Текущий пресет:");
    expect(localPanel).toContain("Финансовое время:");
    expect(localPanel).not.toContain("Ledger:");
  });

  it("3. arbitrary bank value parses as seconds", () => {
    expect(parsePositiveSecondsInput("7")).toBe(7);
    expect(parsePositiveSecondsInput("7.5")).toBe(7.5);
  });

  itPanel("3. arbitrary bank value is sent as deltaSeconds", () => {
    expect(localPanel).toContain("deltaSeconds: n");
  });

  itPanel("4. bank reset uses setSeconds: 0", () => {
    expect(localPanel).toContain("setSeconds: 0");
    expect(localPanel).toContain("Сбросить банк");
  });

  it("5. roots accepts only positive integers", () => {
    expect(parsePositiveIntInput("3")).toBe(3);
    expect(parsePositiveIntInput("3.5")).toBeNull();
    expect(parsePositiveIntInput("0")).toBeNull();
    expect(parsePositiveIntInput("-1")).toBeNull();
    expect(parsePositiveIntInput("")).toBeNull();
  });

  itPanel("5. roots panel uses parsePositiveIntInput", () => {
    expect(localPanel).toContain("parsePositiveIntInput");
  });

  itPanel("6. roots reset uses action reset", () => {
    expect(localPanel).toContain('action: "reset"');
    expect(localPanel).toContain("Сбросить секции");
    expect(localPanel).toContain("debugEconomyV2Roots");
  });

  it("7. GamePage keeps the v3 excess minting bridge", () => {
    expect(page).toContain("isV3CapitalBackedExcessReady");
    expect(page).toContain("mintingFinancial");
    expect(page).toContain("excessFinancialMinting: mintingFinancial");
    expect(parsePositiveSecondsInput("11")).toBe(11);
  });

  itPanel("7. excess uses single addPresetSeconds input", () => {
    expect(localPanel).toContain('action: "addPresetSeconds"');
    expect(localPanel).toContain("Добавить секунды избытка");
    expect(localPanel).toContain("Текущий пресет:");
    expect(localPanel).toContain("Финансовое время:");
    expect(localPanel).toContain("formatExcessElapsedReadout");
    expect(localPanel).toContain("liveExcessElapsedMs");
    expect(localPanel).toContain("readMetelkaFinancialLiveMs");
    expect(localPanel).toContain("excessFinancialMinting");
    expect(localPanel).toContain("mayLiveProjectFinancial");
    expect(localPanel).toContain("previewMetelkaDebugReward");
    expect(localPanel).toContain("METELKA_MAX_PRESET_STATUS");
    expect(localPanel).toContain("METELKA_MAX_PRESET_FINANCE_HINT");
    expect(localPanel).toContain("isMetelkaMaxGamePreset");
    // addPresetSeconds response fills roots — apply v3Roots via bridge.
    expect(localPanel).toContain("res.v3Roots ?? res.game?.v3Roots");
    expect(localPanel).toContain("applyV3Snapshot");
    expect(localPanel).not.toContain("Ledger:");
    expect(localPanel).not.toContain("Скорость генерации:");
    expect(localPanel).not.toContain("formatLedgerGenerationRate");
    expect(localPanel).not.toContain("METELKA_DEBUG_PRESET_VS_FINANCE_HINT");
    expect(localPanel).not.toContain("Сбросить сессию Метёлки");
    expect(localPanel).not.toContain("Установить пресет Метёлки");
    expect(localPanel).not.toContain("Advanced: добавить ledger");
    expect(localPanel).not.toContain('action: "setElapsed"');
    expect(localPanel).not.toContain('action: "setPreset"');
  });

  itPanel("8. excess reset uses action reset", () => {
    expect(localPanel).toContain("Сбросить избыток");
    expect(localPanel).toMatch(
      /debugEconomyV2Excess\(\{\s*action:\s*"reset"\s*\}\)/,
    );
  });

  itPanel("9. legacy paired financial / setElapsed controls are gone", () => {
    expect(localPanel).not.toContain("Тест дохода: 10 сек / 1 час");
    expect(localPanel).not.toContain('action: "setFinancial"');
    expect(localPanel).not.toContain('action: "setElapsed"');
    expect(localPanel).not.toContain("elapsedMs = 0");
  });

  itPanel("10. quick +1ч…+5ч for excess financial time; energy chips stay separate", () => {
    expect(localPanel).toContain('label: "+1ч"');
    expect(localPanel).toContain('label: "+5ч"');
    expect(localPanel).toContain("seconds: 5");
    expect(localPanel).toContain("seconds: 25");
    expect(localPanel).not.toContain("[5, 10, 15, 20, 25]");
    expect(localPanel).not.toContain("`+${n}`");
    expect(localPanel).not.toContain("+1 сек");
    expect(localPanel).not.toContain("+15 секций");
  });

  itPanel("11. panel applies energy, roots, and excess through the bridge", () => {
    expect(localPanel).toContain("onEnergyApplied");
    expect(localPanel).toContain("onRootsApplied");
    expect(localPanel).toContain("onExcessApplied");
    expect(localPanel).not.toMatch(
      /debugEconomyV2Energy[\s\S]{0,200}reload\(\)/,
    );
  });

  it("11. success applies snapshot via bridge without reload", () => {
    const applied: unknown[] = [];
    registerEconomyV2DebugBridge({
      getSnapshot: () => ({
        energySeconds: 10,
        readyCount: 2,
        excessSeconds: 1,
        excessPresetSeconds: 5,
        excessElapsedMs: 0,
        excessFinancialMinting: false,
        excessFinancialAnchorAt: null,
        capital: 1000,
        sessionActive: false,
        sessionPresetSeconds: null,
        v3: null,
      }),
      onEnergyApplied: (p) => applied.push(p),
      onRootsApplied: () => {},
      onExcessApplied: () => {},
      onV3RootsApplied: () => {},
      onPlayerProgressApplied: () => {},
    });
    expect(readEconomyV2DebugSnapshot().energySeconds).toBe(10);
    getEconomyV2DebugBridge()?.onEnergyApplied({
      v2EnergySeconds: 17,
      v2EnergyAnchorAt: 1,
      lastSessionTime: null,
      missedSessions: 0,
      v2Roots: {
        readyMask: "0",
        readyCount: 0,
        generationProgress: 0,
        secondsPerSection: 720,
        secondsUntilNextSection: null,
        isFull: false,
      },
    });
    expect(applied).toHaveLength(1);
    registerEconomyV2DebugBridge(null);
  });

  it("12. invalid input does not parse to a request value", () => {
    expect(parsePositiveSecondsInput("")).toBeNull();
    expect(parsePositiveSecondsInput("0")).toBeNull();
    expect(parsePositiveSecondsInput("-2")).toBeNull();
    expect(parsePositiveSecondsInput("  ")).toBeNull();
    expect(parsePositiveSecondsInput("abc")).toBeNull();
  });

  itPanel("13. busyKey / disabled pattern blocks double click", () => {
    expect(localPanel).toContain("busyKey");
    expect(localPanel).toContain("if (busyKey != null) return");
    expect(localPanel).toContain("disabled={busy || energyAdd == null}");
  });

  itPanel("14. errors render in panel (not silent catch only)", () => {
    expect(localPanel).toContain('data-debug-error="true"');
    expect(localPanel).toContain('data-v2-excess-error="true"');
    expect(localPanel).toContain("setError(formatApiError(e))");
    // Excess errors must show even when Economy v3 panel is active.
    expect(localPanel).not.toContain(
      "error && snap.v3?.enabled !== true",
    );
  });

  itPanel("15. other right-panel account buttons remain", () => {
    expect(localPanel).toContain("+ опыт");
    expect(localPanel).toContain("+ мм дереву");
    expect(localPanel).toContain("+ яблок");
    expect(localPanel).toContain("Увеличить день");
    expect(localPanel).toContain("Сброс роста");
    expect(localPanel).toContain("Пропустить обучение");
    expect(localPanel).toContain("reset-tutorial");
    expect(localPanel).not.toContain("Сброс + пропуск обучения");
    expect(localPanel).not.toContain("reset-skip-tutorial");
    expect(localPanel).toContain("Сброс аккаунта");
    expect(localPanel).toContain("Удалить аккаунт");
    // Must wipe F5 flask + Metelka clocks or T(0) resumes ~56:00 / grey flask ~4h.
    expect(localPanel).toContain("clearPersistedEconomyClocks");
    expect(localPanel).toMatch(
      /clearStaleWaitClockBeforeAccountWipe[\s\S]*?reset-progress/,
    );
    expect(localPanel).toMatch(
      /clearStaleWaitClockBeforeAccountWipe[\s\S]*?reset-tutorial/,
    );
  });

  it("15b. GamePage soft-applies XP so LevelUpAnimation can fire", () => {
    expect(page).toContain("onPlayerProgressApplied");
    expect(page).toContain("setLevelUpData({ level: playerLevel })");
  });

  itPanel("15b. +опыт soft-applies XP/level (no reload) so LevelUpAnimation can fire", () => {
    expect(localPanel).toContain("debugAddXP");
    expect(localPanel).toContain("onPlayerProgressApplied");
    expect(localPanel).not.toMatch(
      /debugAddXP[\s\S]{0,120}reload\(\)/,
    );
  });

  it("15c. GamePage soft-applies warehouse stock", () => {
    expect(page).toContain("onApplesApplied");
    expect(page).toContain("setTotalApples(apples)");
  });

  itPanel("15c. +яблок soft-applies warehouse stock (no reload)", () => {
    expect(localPanel).toContain("debugAddApples");
    expect(localPanel).toContain("onApplesApplied");
    expect(localPanel).not.toMatch(
      /debugAddApples[\s\S]{0,120}reload\(\)/,
    );
  });

  itPanel("layout: bank input + Добавить share one row", () => {
    expect(localPanel).toContain('data-v2-energy-row="true"');
    const energy = localPanel.slice(
      localPanel.indexOf('data-v2-debug="energy"'),
      localPanel.indexOf('data-v2-debug="roots"'),
    );
    expect(energy).toMatch(
      /data-v2-energy-row[\s\S]*data-v2-energy-input[\s\S]*Добавить/,
    );
    expect(energy).not.toContain("Добавить секунд");
  });

  itPanel("layout: roots input + Добавить share one row", () => {
    expect(localPanel).toContain('data-v2-roots-row="true"');
    const roots = localPanel.slice(
      localPanel.indexOf('data-v2-debug="roots"'),
      localPanel.indexOf('data-v2-debug="excess"'),
    );
    expect(roots).toMatch(
      /data-v2-roots-row[\s\S]*data-v2-roots-input[\s\S]*Добавить/,
    );
    expect(roots).not.toContain("Добавить секций");
    expect(roots).toContain('placeholder="секции"');
  });

  itPanel("layout: excess uses addPresetSeconds row + readout", () => {
    expect(localPanel).toContain('data-v2-excess-add-row="true"');
    const excess = localPanel.slice(
      localPanel.indexOf('data-v2-debug="excess"'),
      localPanel.indexOf("data-debug-error"),
    );
    expect(excess).toMatch(
      /data-v2-excess-add-row[\s\S]*data-v2-excess-add-input[\s\S]*Добавить/,
    );
    expect(excess).toContain("Добавить секунды избытка");
    expect(excess).toContain("Текущий пресет:");
    expect(excess).toContain("Финансовое время:");
    expect(excess).toContain("liveExcessElapsedMs");
    expect(excess).not.toContain("Ledger:");
    expect(excess).not.toContain("Скорость генерации:");
    expect(excess).not.toContain("Advanced: добавить ledger");
    expect(excess).not.toContain("Установить пресет Метёлки");
  });

  itPanel("layout: no full-width add labels; resets remain", () => {
    expect(localPanel).not.toContain("Добавить секций");
    expect(localPanel).toContain("Сбросить банк");
    expect(localPanel).toContain("Сбросить секции");
    expect(localPanel).toContain("Сбросить избыток");
  });

  itPanel("layout: panel has max-height and overflow-y", () => {
    expect(localPanel).toContain('overflowY: "auto"');
    expect(localPanel).toContain('data-debug-panel-body="true"');
  });

  it("layout: field CSS scrolls the debug host", () => {
    expect(cssSrc).toContain(".field-debug-host");
    expect(cssSrc).toMatch(
      /\.game-area \[data-debug-panel-body="true"\]\s*\{[\s\S]*?overflow-y:\s*auto/,
    );
    expect(cssSrc).toMatch(
      /\.game-area \[data-dev-panel="true"\]\s*\{[\s\S]*?max-height:\s*calc\(100%/,
    );
  });

  itPanel("debug panel chrome uses the HUD beige palette", () => {
    expect(localPanel).toContain("rgba(255, 248, 236, 0.96)");
    expect(localPanel).toContain('color: "#5c3a1a"');
    expect(localPanel).not.toContain("#1e1e2e");
    expect(localPanel).not.toContain("#313244");
    expect(localPanel).not.toContain("#cdd6f4");
    expect(localPanel).not.toContain("#f38ba8");
  });

  it("debug host CSS uses the HUD caption background", () => {
    expect(cssSrc).toMatch(
      /\.game-area \[data-debug-panel-body="true"\]\s*\{[\s\S]*?background:\s*var\(--field-caption-bg/,
    );
  });

  itPanel("debug toggle sits on the play field at HUD gear size", () => {
    expect(localPanel).toContain('className="game-gear-btn"');
    expect(localPanel).toContain('data-debug-panel-toggle="true"');
    expect(localPanel).toContain('querySelector(".game-area")');
    expect(localPanel).toContain("field-debug-host");
    expect(localPanel).toContain('setAttribute("data-field-debug", "true")');
    expect(localPanel).not.toContain("position:fixed");
  });

  it("debug host CSS anchors the panel to the play field", () => {
    expect(cssSrc).toMatch(
      /\.game-area \[data-dev-panel="true"\]\s*\{[\s\S]*?bottom:\s*max\(var\(--hud-inset/,
    );
    expect(cssSrc).toMatch(
      /\.game-area \[data-dev-panel="true"\]\s*\{[\s\S]*?right:\s*max\(var\(--hud-inset/,
    );
    expect(cssSrc).toMatch(
      /\.field-debug-host\s*\{[\s\S]*?z-index:\s*270/,
    );
    expect(cssSrc).toMatch(
      /\.game-area \[data-dev-panel="true"\]\s*\{[\s\S]*?z-index:\s*270/,
    );
  });

  it("bridge subscribe notifies listeners only when snapshot changes", () => {
    registerEconomyV2DebugBridge(null);
    const fn = vi.fn();
    const unsub = subscribeEconomyV2DebugSnapshot(fn);
    notifyEconomyV2DebugSnapshot(); // no-op — still empty
    expect(fn).not.toHaveBeenCalled();
    registerEconomyV2DebugBridge({
      getSnapshot: () => ({
        energySeconds: 3,
        readyCount: 1,
        excessSeconds: 0,
        excessPresetSeconds: 5,
        excessElapsedMs: 0,
        excessFinancialMinting: false,
        excessFinancialAnchorAt: null,
        capital: 0,
        sessionActive: false,
        sessionPresetSeconds: null,
        v3: null,
      }),
      onEnergyApplied: () => {},
      onRootsApplied: () => {},
      onExcessApplied: () => {},
      onV3RootsApplied: () => {},
      onPlayerProgressApplied: () => {},
    });
    expect(fn).toHaveBeenCalledTimes(1);
    notifyEconomyV2DebugSnapshot(); // same values — no-op
    expect(fn).toHaveBeenCalledTimes(1);
    unsub();
    registerEconomyV2DebugBridge(null);
  });

  it("readEconomyV2DebugSnapshot is referentially stable when values unchanged", () => {
    registerEconomyV2DebugBridge({
      getSnapshot: () => ({
        energySeconds: 5,
        readyCount: 2,
        excessSeconds: 1,
        excessPresetSeconds: 5,
        excessElapsedMs: 0,
        excessFinancialMinting: false,
        excessFinancialAnchorAt: null,
        capital: 1000,
        sessionActive: false,
        sessionPresetSeconds: null,
        v3: null,
      }),
      onEnergyApplied: () => {},
      onRootsApplied: () => {},
      onExcessApplied: () => {},
      onV3RootsApplied: () => {},
      onPlayerProgressApplied: () => {},
    });
    const a = readEconomyV2DebugSnapshot();
    const b = readEconomyV2DebugSnapshot();
    expect(a).toBe(b);
    registerEconomyV2DebugBridge(null);
  });

  itPanel("v3 readout is visible in right panel only when enabled", () => {
    expect(localPanel).toContain('data-v3-debug="roots-readout"');
    expect(localPanel).toContain("snap.v3?.enabled === true");
    expect(localPanel).toContain("Ячейки завода:");
    expect(localPanel).toContain("Ячейки яблони:");
    expect(localPanel).toContain("Ячейки склада:");
    expect(localPanel).toContain("Ячейки энергии завода:");
    expect(localPanel).toContain("Ячейки энергии яблони:");
    expect(localPanel).toContain("Ячейки энергии склада:");
    expect(localPanel).toContain("Ячейки энергии</div>");
    expect(localPanel).toContain("Запасы</div>");
    expect(localPanel).toContain("Система готова");
    expect(localPanel).toContain("Обычные запасы заполнены");
    expect(localPanel).toContain("Накапливается избыток");
    expect(localPanel).toContain("Избыток доступен");
    expect(localPanel).toContain("Ячейки заморожены");
    expect(localPanel).toContain("Ячейки накапливаются");
    expect(localPanel).toContain("Уход активен");
    expect(localPanel).toContain('data-v3-debug-excess-gate=');
    expect(localPanel).not.toContain("Water root:");
    expect(localPanel).not.toContain("Care cycle status:");
    expect(localPanel).not.toContain("ordinaryFull:");
    expect(localPanel).not.toContain("generatingExcess:");
    expect(localPanel).not.toContain("excessAvailable:");
    expect(localPanel).not.toContain("Economy v3");
    expect(localPanel).not.toContain("transferV3Root");
  });

  it("v3 origin debug API stays on the energy-origin route", () => {
    expect(apiSrc).toContain("/game/debug/economy-v3/energy-origin");
  });

  itPanel("v3 origin debug: separate free vs backed energy buttons, +1s, no mix with excess", () => {
    expect(localPanel).toContain("debugEconomyV3EnergyOrigin");
    expect(localPanel).toContain('"addFreeEnergy"');
    expect(localPanel).toContain('"addBackedEnergy"');
    expect(localPanel).toContain("addV3EnergyOrigin");
    expect(localPanel).toContain("Добавить энергию без капитала");
    expect(localPanel).toContain("Добавить энергию с капиталом");
    expect(localPanel).toContain('data-v3-debug-origin-free="true"');
    expect(localPanel).toContain('data-v3-debug-origin-backed="true"');
    expect(localPanel).toContain("data-v3-debug-origin=");
    expect(localPanel).toContain("энергия всего:");
    expect(localPanel).toContain("formatEnergyOriginLedgerLines");
    expect(localPanel).toContain('seconds: 1');
    expect(localPanel).toContain("Завод");
    expect(localPanel).toContain("Яблоня");
    expect(localPanel).toContain("Склад");
    expect(localPanel).toContain("farmK?.water");
    expect(localPanel).toContain("farmK?.sun");
    expect(localPanel).toContain("farmK?.fertilizer");
    expect(localPanel).toMatch(
      /data-v3-debug="roots-readout"[\s\S]*data-v3-debug-origin-free[\s\S]*data-v3-debug-origin-backed/,
    );
    expect(localPanel).not.toMatch(
      /debugEconomyV3EnergyOrigin[\s\S]{0,200}window\.location\.reload/,
    );
  });

  it("v3 debug fill clears Care journal on GamePage", () => {
    expect(page).toContain("onV3RootsApplied");
    expect(page).toContain("cycleGone");
    expect(page).toContain('dispatchCarePhase({ type: "reset" })');
    expect(page).toContain("applyEconomyV3RootsToState");
    expect(parseNonNegativeIntInput("0")).toBe(0);
    expect(parseNonNegativeIntInput("7")).toBe(7);
    expect(parseNonNegativeIntInput("-1")).toBeNull();
    expect(parseNonNegativeIntInput("1.5")).toBeNull();
    expect(parseNonNegativeIntInput("")).toBeNull();
  });

  itPanel("v3 debug controls: origin buttons without typed set; fill without reload; no reset button", () => {
    expect(localPanel).toContain('data-v3-debug-controls="true"');
    expect(localPanel).toContain("debugEconomyV3Roots");
    expect(localPanel).not.toContain("setV3Root");
    expect(localPanel).not.toContain("data-v3-root-input");
    expect(localPanel).not.toContain('action: "set"');
    expect(localPanel).not.toContain("Установить");
    expect(localPanel).toContain("onV3RootsApplied");
    expect(localPanel).toContain("parseNonNegativeIntInput");
    expect(localPanel).not.toContain("Сбросить v3");
    expect(localPanel).not.toContain("Сбросить V3");
    expect(localPanel).not.toContain("Reset V3");
    expect(localPanel).not.toContain("function resetV3");
    expect(localPanel).toContain("data-v3-debug-error");
    expect(localPanel).toContain("applyV3Snapshot");
    expect(localPanel).toContain('color: "#5c3a1a"');
    expect(localPanel).not.toContain("#89b4fa");
    expect(localPanel).not.toContain("#f9e2af");
    expect(localPanel).not.toMatch(
      /debugEconomyV3Roots[\s\S]{0,200}window\.location\.reload/,
    );
  });

  it("v3 excess API has no prepare-metelka route", () => {
    expect(apiSrc).not.toContain("debugEconomyV3PrepareMetelka");
    expect(apiSrc).not.toContain("/game/debug/economy-v3/prepare-metelka");
  });

  it("GamePage keeps Metelka financial live controls", () => {
    expect(page).toContain("resetMetelkaFinancialLive");
    expect(page).toContain("freezeMetelkaFinancialLive");
    expect(page).toContain("financialMintingLive");
  });

  itPanel("v3 excess creation: single addPresetSeconds path (no prepare Metelka)", () => {
    expect(localPanel).not.toContain("debugEconomyV3PrepareMetelka");
    expect(localPanel).not.toContain("Подготовить Метёлку");
    expect(localPanel).not.toContain("Подготовить избыток");
    expect(localPanel).not.toContain("Подготовить 5 секунд");
    expect(localPanel).not.toContain(
      "Заполняет корни до вместимости и создаёт избыток 5 сек",
    );
    expect(localPanel).not.toContain('data-v3-debug-prepare-metelka="true"');
    expect(localPanel).not.toContain("/game/debug/economy-v3/prepare-metelka");
    expect(localPanel).toContain("Добавить секунды избытка");
    expect(localPanel).toContain('action: "addPresetSeconds"');
    expect(localPanel).toContain("addExcessPresetSeconds");
    expect(localPanel).toContain("data-v2-excess-add-row");
    expect(localPanel).toContain("data-v2-excess-add-quick");
    expect(localPanel).toContain("Сбросить избыток");
    expect(localPanel).toContain('action: "fillToCapacity"');
    expect(localPanel).toContain("Заполнить ячейки");
    expect(localPanel).toContain("bumpEconomyV2ExcessDebugMutationSeq");
    expect(localPanel).toMatch(
      /fillV3RootsToCapacity[\s\S]*?bumpEconomyV2ExcessDebugMutationSeq[\s\S]*?applyExcessResponse|onExcessApplied/,
    );
    expect(localPanel).toContain("adoptMetelkaFinancialLiveMs");
    expect(localPanel).toContain("clientExcessElapsedMs");
    expect(localPanel).toContain("continueFromMs");
    expect(localPanel).toContain("freezeMetelkaFinancialLive");
    expect(localPanel).toContain("resetMetelkaFinancialLive");
    // Fill must never wipe live accumulation just because DB lag is 0.
    expect(localPanel).not.toMatch(
      /fillV3RootsToCapacity[\s\S]*?resetMetelkaFinancialLive\(\)/,
    );
    expect(localPanel).not.toContain("Заполнить активности");
    expect(localPanel).not.toContain("fillV3ReservesToCapacity");
    expect(localPanel).not.toContain("setV3Reserve");
    expect(localPanel).not.toContain("data-v3-reserve-input");
    expect(localPanel).toContain("Вместимость =");
    expect(localPanel).not.toContain("capacity =");
    expect(localPanel).not.toContain("(effectivePreset)");
    expect(localPanel).not.toContain("v3CapPlaceholder");
    expect(localPanel).toContain("effectivePresetSeconds");
    expect(localPanel).not.toContain('placeholder="0–25"');
    expect(localPanel).not.toContain('data-v3-debug-excess-hint="true"');
    // One Add applies roots + excess (no reload, no separate fill).
    expect(localPanel).toMatch(
      /addExcessPresetSeconds[\s\S]*?debugEconomyV2Excess[\s\S]*?applyExcessResponse/,
    );
    expect(localPanel).toContain("onExcessApplied");
    expect(localPanel).toContain("onV3RootsApplied");
    expect(localPanel).toMatch(
      /addExcessPresetSeconds[\s\S]*?adoptMetelkaFinancialLiveMs\([\s\S]*?force:\s*true/,
    );
    expect(localPanel).not.toMatch(
      /addExcessPresetSeconds[\s\S]{0,300}window\.location\.reload/,
    );
  });

  itPanel("8D: when v3 enabled, hide v2 energy/roots debug; keep excess", () => {
    expect(localPanel).toContain(
      'data-debug-section={snap.v3?.enabled === true ? "economy-v3" : "economy-v2"}',
    );
    expect(localPanel).toContain("snap.v3?.enabled !== true && (");
    expect(localPanel).toContain('data-v2-debug="excess"');
  });

  itPanel("v3 debug panel mounts only outside production build", () => {
    expect(localPanel).toContain("!import.meta.env.PROD");
    expect(localPanel).toMatch(
      /if\s*\(\s*!import\.meta\.env\.PROD\s*\)\s*\{/,
    );
  });
});
