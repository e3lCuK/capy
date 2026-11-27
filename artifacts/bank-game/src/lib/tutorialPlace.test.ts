import { afterEach, describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  V3_TUTORIAL_APPLE_TREE,
  V3_TUTORIAL_DVORISHCHE,
  V3_TUTORIAL_FACTORY,
  V3_TUTORIAL_GEAR_BRIEF_INDEX,
  V3_TUTORIAL_GEAR_REWARD_INDEX,
  V3_TUTORIAL_ROCKET_SPEECH_INDEX,
  V3_TUTORIAL_VAULT_REDISTRIBUTE,
} from "./tutorialFlow";
import {
  clearTutorialPlace,
  isTutorialPlaceAtStart,
  loadTutorialPlace,
  saveTutorialPlace,
} from "./tutorialPlace";

const here = dirname(fileURLToPath(import.meta.url));

function installMemoryStorage(): void {
  const data = new Map<string, string>();
  const storage: Storage = {
    get length() {
      return data.size;
    },
    key(index: number) {
      return [...data.keys()][index] ?? null;
    },
    getItem(key: string) {
      return data.has(key) ? data.get(key)! : null;
    },
    setItem(key: string, value: string) {
      data.set(key, String(value));
    },
    removeItem(key: string) {
      data.delete(key);
    },
    clear() {
      data.clear();
    },
  };
  Object.defineProperty(globalThis, "sessionStorage", {
    value: storage,
    configurable: true,
  });
}

installMemoryStorage();

afterEach(() => {
  clearTutorialPlace();
});

describe("tutorial place", () => {
  it("starts at the first greeting when nothing was saved", () => {
    const place = loadTutorialPlace();
    expect(isTutorialPlaceAtStart(place)).toBe(true);
    expect(place).toEqual({
      farmerSpeechIndex: 0,
      vaultPlaced: false,
      stage4VaultClosed: false,
      warehousePlaced: false,
      warehouseTourPhase: "idle",
      warehouseTourIndex: 0,
      redistributeSpeechIndex: 0,
      stage7WarehouseOpened: false,
      appleTreeStep: false,
      appleSpeechIndex: 0,
      stage8TransferArmed: false,
      stage8CapitalMoved: false,
      stage8TreeOpened: false,
      warehouseRocketUsed: false,
      factorySpeechIndex: -1,
      factoryBuildStep: false,
      stage9FactoryFunded: false,
      stage9SpeechClosed: false,
      factoryRocketUsed: false,
      dvorishcheSpeechIndex: -1,
      dvorishcheBuildStep: false,
      navHoldSpeech: null,
    });
  });

  it("restores the stage the player had reached", () => {
    saveTutorialPlace({
      farmerSpeechIndex: 4,
      vaultPlaced: true,
      stage4VaultClosed: true,
      warehousePlaced: true,
      warehouseTourPhase: "redistribute",
      warehouseTourIndex: 2,
      redistributeSpeechIndex: 2,
      stage7WarehouseOpened: true,
      appleTreeStep: false,
      appleSpeechIndex: 0,
      stage8TransferArmed: false,
      stage8CapitalMoved: false,
      stage8TreeOpened: false,
      warehouseRocketUsed: true,
      factorySpeechIndex: 0,
      factoryBuildStep: false,
      stage9FactoryFunded: false,
      stage9SpeechClosed: false,
      factoryRocketUsed: false,
      dvorishcheSpeechIndex: -1,
      dvorishcheBuildStep: false,
    });
    expect(loadTutorialPlace()).toMatchObject({
      farmerSpeechIndex: 4,
      vaultPlaced: true,
      stage4VaultClosed: true,
      warehousePlaced: true,
      warehouseTourPhase: "redistribute",
      redistributeSpeechIndex: 2,
      stage7WarehouseOpened: true,
      appleSpeechIndex: 0,
      stage8TransferArmed: false,
      stage8CapitalMoved: false,
      warehouseRocketUsed: true,
      factorySpeechIndex: 0,
      factoryBuildStep: false,
      stage9FactoryFunded: false,
      stage9SpeechClosed: false,
      factoryRocketUsed: false,
      dvorishcheSpeechIndex: -1,
      dvorishcheBuildStep: false,
    });
  });

  it("drops a saved place that is past the last speech", () => {
    saveTutorialPlace({
      farmerSpeechIndex: 40,
      vaultPlaced: true,
      stage4VaultClosed: false,
      warehousePlaced: false,
      warehouseTourPhase: "ready",
      warehouseTourIndex: 9,
      redistributeSpeechIndex: 9,
      stage7WarehouseOpened: false,
      appleTreeStep: true,
      appleSpeechIndex: 9,
      stage8TransferArmed: true,
      stage8CapitalMoved: true,
      stage8TreeOpened: true,
      warehouseRocketUsed: false,
      factorySpeechIndex: 9,
      factoryBuildStep: true,
      stage9FactoryFunded: true,
      stage9SpeechClosed: false,
      factoryRocketUsed: false,
      dvorishcheSpeechIndex: 9,
      dvorishcheBuildStep: true,
    });
    const place = loadTutorialPlace();
    expect(place.farmerSpeechIndex).toBe(4);
    expect(place.warehouseTourIndex).toBe(1);
    expect(place.redistributeSpeechIndex).toBe(4);
    expect(place.appleTreeStep).toBe(true);
    expect(place.appleSpeechIndex).toBe(2);
    expect(place.stage8TransferArmed).toBe(true);
    expect(place.stage8CapitalMoved).toBe(true);
    expect(place.stage8TreeOpened).toBe(true);
    expect(place.factorySpeechIndex).toBe(V3_TUTORIAL_FACTORY.length);
    expect(place.factoryBuildStep).toBe(true);
    expect(place.stage9FactoryFunded).toBe(true);
    expect(place.dvorishcheSpeechIndex).toBe(V3_TUTORIAL_DVORISHCHE.length);
    expect(place.dvorishcheBuildStep).toBe(true);
  });

  it("folds a saved tour from before the intro line was removed", () => {
    sessionStorage.setItem(
      "tutorial-place",
      JSON.stringify({
        warehouseTourPhase: "ready",
        warehouseTourIndex: 2,
        dvorishcheSpeechIndex: 4,
      }),
    );
    const place = loadTutorialPlace();
    expect(place.warehouseTourIndex).toBe(1);
    expect(place.dvorishcheSpeechIndex).toBe(3);
  });

  it("GamePage restores the place while the tutorial is still open", () => {
    const pageSrc = readFileSync(join(here, "../pages/GamePage.tsx"), "utf8");
    expect(pageSrc).toContain("loadTutorialPlace()");
    expect(pageSrc).toContain("saveTutorialPlace(");
    expect(pageSrc).toContain("clearTutorialPlace()");
  });

  it("stage 7 shows the gear brief only after Создать, then opens the minigame", () => {
    expect(V3_TUTORIAL_ROCKET_SPEECH_INDEX).toBe(2);
    expect(V3_TUTORIAL_GEAR_BRIEF_INDEX).toBe(3);
    expect(V3_TUTORIAL_VAULT_REDISTRIBUTE[V3_TUTORIAL_GEAR_BRIEF_INDEX]?.text).toContain(
      "Теперь создадим шестерёнки!",
    );
    const pageSrc = readFileSync(join(here, "../pages/GamePage.tsx"), "utf8");
    const startFn =
      pageSrc.match(
        /async function handleStartV3CareActivity\([\s\S]*?setActiveMinigame\(activity\)/,
      )?.[0] ?? "";
    expect(startFn.indexOf("V3_TUTORIAL_ROCKET_SPEECH_INDEX")).toBeGreaterThan(-1);
    expect(startFn.indexOf("V3_TUTORIAL_ROCKET_SPEECH_INDEX")).toBeLessThan(
      startFn.indexOf("setActiveMinigame(activity)"),
    );
    expect(pageSrc).toContain("tutorial-gear-briefing-shield");
    expect(pageSrc).toContain('handleStartV3CareActivity("fertilizer")');
  });

  it("stage 7 shows the reward speech only after a successful gear game, then the apple tree", () => {
    expect(V3_TUTORIAL_GEAR_REWARD_INDEX).toBe(4);
    expect(V3_TUTORIAL_VAULT_REDISTRIBUTE[V3_TUTORIAL_GEAR_REWARD_INDEX]?.text).toBe(
      "Отлично! Заберите шестерёнку и денежный бонус. А теперь посадим яблоню!",
    );
    const pageSrc = readFileSync(join(here, "../pages/GamePage.tsx"), "utf8");
    const finishBranch =
      pageSrc.match(
        /if \(type === "fertilizer" && tutorialWarehouseRewardRef\.current\) \{[\s\S]*?tutorialWarehouseRewardRef\.current = false;/,
      )?.[0] ?? "";
    expect(finishBranch).toContain("if (finished)");
    expect(finishBranch.indexOf("V3_TUTORIAL_GEAR_REWARD_INDEX")).toBeGreaterThan(
      finishBranch.indexOf("if (finished)"),
    );
    expect(finishBranch.indexOf("handleGoToProductionRewards()")).toBeLessThan(
      finishBranch.indexOf("setRedistributeSpeechIndex(V3_TUTORIAL_GEAR_REWARD_INDEX)"),
    );
    expect(pageSrc).toMatch(
      /if \(\s*redistributeSpeechIndex ===\s*V3_TUTORIAL_GEAR_REWARD_INDEX\s*\) \{\s*if \(!sproutPlanted\) return;\s*setWarehouseTourPhase\("done"\);/,
    );
    expect(pageSrc).toContain("highlightTree=");
    expect(pageSrc).toContain("tutorialGearReward");
    expect(pageSrc).toContain("tutorial-gear-brief");
    expect(pageSrc).toContain("tutorial-gear-reward");
    expect(pageSrc).not.toContain("tutorialGearBrief || tutorialGearReward");
    const cssSrc = readFileSync(join(here, "../bank.css"), "utf8");
    expect(cssSrc).toContain(".game-page.tutorial-gear-brief .field-debug-host");
  });

  it("stage 8 opens the vault on the first apple-tree speech", () => {
    expect(V3_TUTORIAL_APPLE_TREE[0]?.text).toBe(
      "Теперь Вы уже знаете, как работает капитал. Переведите его в яблоню!",
    );
    expect(V3_TUTORIAL_APPLE_TREE[1]?.text).toBe(
      "Готово! Откройте яблоню — посмотрим, как выращивать яблоки.",
    );
    expect(V3_TUTORIAL_APPLE_TREE[2]?.text).toBe(
      "Для выращивания яблок нужно ловить солнышки! Ускорьте накопление энергии, соберите её из ячеек и нажмите «Ухаживать».",
    );
    const pageSrc = readFileSync(join(here, "../pages/GamePage.tsx"), "utf8");
    expect(pageSrc).toContain("V3_TUTORIAL_APPLE_TREE[appleSpeechIndex]");
    expect(pageSrc).toContain('enterFieldMode("vault")');
    expect(pageSrc).toContain("setAppleSpeechIndex(1)");
  });

  it("stage 9 builds the factory before the second speech and the vault transfer", () => {
    expect(V3_TUTORIAL_FACTORY[0]?.text).toBe(
      "Отлично! Вы собрали первые яблоки. Теперь построим завод и превратим их в яблочный сок!",
    );
    expect(V3_TUTORIAL_FACTORY[1]?.text).toBe(
      "Переведите доступный капитал в завод, как мы делали с предыдущими постройками.",
    );
    expect(V3_TUTORIAL_FACTORY[2]?.text).toBe(
      "Для производства сока нужны три яблока. Они у нас есть! Ускорьте накопление энергии, соберите её и загрузите яблоки в завод. Затем запускайте производство и ловите как можно больше капель сока!",
    );
    const pageSrc = readFileSync(join(here, "../pages/GamePage.tsx"), "utf8");
    const rewardFn =
      pageSrc.match(
        /function handleGoToTutorialAppleRewards\(\) \{[\s\S]*?scheduleTreeRewardAutoCollect\(\);\s*\}/,
      )?.[0] ?? "";
    expect(rewardFn).not.toContain("setFactorySpeechIndex");
    expect(rewardFn).toContain("tutorialSunRewardArmedRef.current = true");
    expect(pageSrc).toContain("function openTutorialFactoryAfterSunReward()");
    expect(pageSrc).toContain(
      "setFactorySpeechIndex((index) => (index >= 0 ? index : 0))",
    );
    expect(pageSrc).toContain("tutorialNextLotBlocked(");
    expect(pageSrc).toContain("if (tutorialSunRewardArmedRef.current)");
    expect(rewardFn).toContain("careAppleAwardRef.current = 3");
    expect(rewardFn).toContain("setAppleCount(2)");
    expect(pageSrc).toContain("V3_TUTORIAL_FACTORY[factorySpeechIndex]");
    expect(pageSrc).toContain("highlightFactory=");
    expect(pageSrc).toContain("setFactoryBuildStep(true)");
    expect(pageSrc).toContain("if (!factoryBuildStep) return;");
    expect(pageSrc).toContain("setFactorySpeechIndex(1)");
    expect(pageSrc).toContain("setFactorySpeechIndex(2)");
    expect(pageSrc).toContain("factorySpeechIndex === 1 && !stage9FactoryFunded");
    expect(pageSrc).toContain("if (!stage9FactoryFunded) return;");
    expect(pageSrc).not.toContain("setStage9SpeechClosed(true)");
    expect(pageSrc).toContain("factoryForwardLocked");
    expect(pageSrc).toContain("if (factoryForwardLocked) return;");
    expect(pageSrc).toContain("boostTutorialFactory");
    expect(pageSrc).toContain("tutorialFactoryAccel");
    expect(pageSrc).toContain('activeMinigame === "water"');
    expect(pageSrc).toContain("tutorial-farmer-frame--held");
    expect(pageSrc).toContain("tutorial-intro-overlay--held");
    expect(pageSrc).toContain("tutorialFactoryRewardRef");
    expect(pageSrc).toContain(
      "fixedTutorialReward: tutorialAppleSun || tutorialFactoryWater",
    );
    expect(pageSrc).toContain("redistributeSpeechIndex === 0 &&\n                  !stage7CapitalMoved");
    expect(pageSrc).toContain("appleSpeechIndex === 0 &&\n                    !stage8CapitalMoved");
    expect(pageSrc).toContain("factorySpeechIndex === 1 &&\n                    !stage9FactoryFunded");
    expect(pageSrc).toContain("(Number(farmCapital.storage) || 0) > 0");
    expect(pageSrc).toContain("(Number(farmCapital.tree) || 0) > 0");
    expect(pageSrc).toContain("(Number(farmCapital.juice) || 0) > 0");
    expect(pageSrc).not.toContain("showDragHint");
    expect(pageSrc).toContain("hostStyle={factoryAppearStyle}");
    expect(pageSrc).toContain('initialSelected=');
  });

  it("stage 10 replaces the factory reward speech and builds the yard once", () => {
    expect(V3_TUTORIAL_DVORISHCHE[0]?.text).toBe(
      "Отлично! Остался последний объект нашей фермы — давайте построим дворище!",
    );
    expect(V3_TUTORIAL_DVORISHCHE[1]?.text).toBe(
      "Дворище — особая постройка. Оно не производит ресурсы, а помогает сохранить часть потенциального дохода.",
    );
    expect(V3_TUTORIAL_DVORISHCHE[2]?.text).toBe(
      "Если энергия в постройке с капиталом достигла максимума, часть дальнейшего дохода накапливается во дворище. Но регулярный сбор энергии выгоднее — так Вы заработаете больше!",
    );
    expect(V3_TUTORIAL_DVORISHCHE[3]?.text).toBe(
      "Пора навести порядок! Ускорьте накопление энергии, соберите её и нажмите «Убраться». Ловите как можно больше паутинок!",
    );
    expect(V3_TUTORIAL_DVORISHCHE[4]?.text).toBe(
      "Ура! Вы освоили все объекты фермы и готовы развивать её самостоятельно. Обучение завершено!",
    );
    expect(V3_TUTORIAL_DVORISHCHE).toHaveLength(5);
    const pageSrc = readFileSync(join(here, "../pages/GamePage.tsx"), "utf8");
    const rewardStart = pageSrc.indexOf("function handleGoToProductionRewards()");
    const rewardEnd = pageSrc.indexOf("function openTutorialFactoryAfterSunReward()");
    const rewardFn = pageSrc.slice(rewardStart, rewardEnd);
    expect(rewardFn).not.toContain("setDvorishcheSpeechIndex");
    expect(pageSrc).toContain(
      "Juice reward already collected: open the yard speech once",
    );
    expect(rewardFn).not.toContain("setFactorySpeechIndex");
    expect(pageSrc).toContain("V3_TUTORIAL_DVORISHCHE[dvorishcheSpeechIndex]");
    expect(pageSrc).toContain("highlightDvorishche=");
    expect(pageSrc).toContain("if (dvorishcheBuildStep) return;");
    expect(pageSrc).toContain("setDvorishcheBuildStep(true)");
    expect(pageSrc).toContain("if (!dvorishcheBuildStep) return;");
    expect(pageSrc).toContain("setDvorishcheSpeechIndex(1)");
    expect(pageSrc).toContain(
      "Math.min(index + 1, V3_TUTORIAL_DVORISHCHE.length - 1)",
    );
    expect(pageSrc).toContain("yardForwardLocked");
    expect(pageSrc).toContain("if (yardForwardLocked) return;");
    expect(pageSrc).toContain("hostStyle={dvorishcheAppearStyle}");
    expect(pageSrc).toContain(
      "dvorishcheBuildStep &&\n              tutorialStep === \"plant-sprout\"",
    );
    expect(pageSrc).toContain("(tutorialDone || dvorishcheBuildStep)");
    expect(pageSrc).toContain("dvorishcheSpeechIndex === V3_TUTORIAL_YARD_ACTION_INDEX");
    expect(pageSrc).toContain("finishV3FarmTutorial");
    expect(pageSrc).toContain("revealTutorialFarmCompleteSpeech");
    expect(pageSrc).toContain("V3_TUTORIAL_FARM_COMPLETE_INDEX");
    expect(pageSrc).toContain("startTutorialDvorishcheMetelka");
    expect(pageSrc).toContain("saveTutorialYardCellSeconds(25)");
    const yardWindow = readFileSync(
      join(here, "../components/v2/DvorishcheWindow.tsx"),
      "utf8",
    );
    expect(yardWindow).toContain('data-dvorishche-tutorial-rocket="true"');
    expect(yardWindow).toContain('setFlaskLabel("11:59")');
    expect(pageSrc).toContain("tutorialYardCellSecondsRef.current != null");
    expect(pageSrc).toContain("tutorialMetelkaCover");
    expect(yardWindow).toContain("smoothYardBoostSlots");
    expect(pageSrc).toContain(
      'id !== "dvorishche" || !dvorishcheBuildStep',
    );
  });
});
