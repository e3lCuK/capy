import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import FieldBuildStubs from "@/components/FieldBuildStubs";
import FieldIsoTileLayer from "@/components/FieldIsoTileLayer";
import VaultWidget from "@/components/VaultWidget";
import FarmCapitalBoard from "@/components/v2/FarmCapitalBoard";
import {
  tutorialStepAfterWelcome,
  V3_TUTORIAL_FARMER_SPEECH,
  V3_TUTORIAL_WAREHOUSE_TOUR,
  v3TutorialOverlayConfig,
} from "./tutorialFlow";

const here = __dirname;
const pageSrc = readFileSync(join(here, "../pages/GamePage.tsx"), "utf8");
const highlightSrc = readFileSync(join(here, "./tutorialHighlight.ts"), "utf8");
const flowSrc = readFileSync(join(here, "tutorialFlow.ts"), "utf8");
const factorySrc = readFileSync(join(here, "../components/Factory.tsx"), "utf8");
const warehouseSrc = readFileSync(join(here, "../components/AppleBasket.tsx"), "utf8");
const yardSrc = readFileSync(join(here, "../components/Dvorishche.tsx"), "utf8");
const buildStubSrc = readFileSync(join(here, "../components/FieldBuildStubs.tsx"), "utf8");
const tileLayerSrc = readFileSync(join(here, "../components/FieldIsoTileLayer.tsx"), "utf8");

describe("tutorial capital vault / plant sprout", () => {
  it("plant step shows lock stubs instead of unbuilt plots", () => {
    expect(pageSrc).toContain(
      'const buildPlotsLocked = !tutorialDone && tutorialStep === "plant-sprout"',
    );
    expect(pageSrc).toContain("plotLocked={buildPlotsLocked && !warehousePlaced}");
    expect(pageSrc).toContain("plotLocked={buildPlotsLocked && !factoryBuildStep}");
    expect(pageSrc).toContain("plotLocked={buildPlotsLocked && !dvorishcheBuildStep}");
    expect(pageSrc).toContain("<FieldBuildStubs");
    expect(pageSrc).toContain("...buildStubIds");
    expect(pageSrc).toContain("showVaultOnField");
    expect(pageSrc).toContain('...(!showVaultOnField ? (["vault"] as const) : [])');
    expect(pageSrc).toContain("{showVaultOnField && (");
    expect(buildStubSrc).toContain('"vault"');
    expect(buildStubSrc).toContain("--field-world-${id}-x");
    expect(buildStubSrc).toContain("stubLotFieldArtImageStyle()");
    expect(buildStubSrc).toContain('data-tutorial-plant-pad="true"');
    expect(buildStubSrc).toContain("field-stub-host");
    expect(tileLayerSrc).toContain("hiddenIds");
    expect(factorySrc).toContain("if (plotLocked) return null");
    expect(warehouseSrc).toContain("if (plotLocked) return null");
    expect(pageSrc).toContain('data-tutorial-farmer="true"');
    expect(pageSrc).toContain('tutorialStep === "plant-sprout"');
    expect(yardSrc).toContain("if (plotLocked) return null");
    const layer = renderToStaticMarkup(
      createElement(FieldIsoTileLayer, {
        hiddenIds: ["tree", "factory", "warehouse", "dvorishche", "vault"],
      }),
    );
    expect(layer).not.toContain('data-iso-tile-seat="vault"');
    const stubs = renderToStaticMarkup(
      createElement(FieldBuildStubs, { ids: ["vault"] }),
    );
    expect(stubs).toContain('data-field-build-stub="vault"');
    expect(stubs).toContain("stub-lot-field.png");
    expect(stubs).toContain("--field-world-vault-x");
    expect(stubs).not.toContain("scaleY(");
  });

  it("welcome advances to plant-sprout", () => {
    expect(tutorialStepAfterWelcome(true)).toBe("plant-sprout");
    expect(flowSrc).not.toContain("isV3TutorialPreEnergyStep");
    expect(flowSrc).not.toContain("resolveV3TutorialStepFromServer");
  });

  it("plant overlay is Max's first line", () => {
    expect(v3TutorialOverlayConfig("plant-sprout")).toEqual(
      V3_TUTORIAL_FARMER_SPEECH[0],
    );
    expect(v3TutorialOverlayConfig(null)).toBeNull();
    expect(flowSrc).not.toContain('"capital-transfer"');
    expect(pageSrc).not.toContain("capitalTransferPhase");
    expect(pageSrc).not.toContain("setCapitalTransferPhase(");
    expect(pageSrc).toContain("V3_TUTORIAL_FARMER_SPEECH");
    expect(pageSrc).toContain("assignFarmCapital");
  });

  it("GamePage wires plant pad, vault widget, and APIs", () => {
    expect(pageSrc).toContain("VaultWidget");
    expect(pageSrc).toContain("FieldGuideModal");
    expect(pageSrc).toContain('data-field-guide-btn="true"');
    expect(pageSrc).toContain('enterFieldMode("vault")');
    expect(pageSrc).toContain("totalCapital=");
    expect(pageSrc).toContain(
      "vaultBalance + Math.max(0, Number(balances.balance)",
    );
    expect(pageSrc).toContain(
      "const showVaultOnField = tutorialDone || vaultPlaced",
    );
    expect(pageSrc).not.toContain('tutorialStep !== "welcome"');
    expect(buildStubSrc).toContain("tutorial-plant-pad");
    expect(pageSrc).toContain("plantTutorialSprout");
    expect(pageSrc).not.toContain("transferTutorialCapitalVault");
    expect(pageSrc).toContain("assignFarmCapital");
    expect(pageSrc).toContain("tutorialStepAfterWelcome");
    expect(pageSrc).not.toContain("isV3TutorialPreEnergyStep");
    expect(flowSrc).toContain('"plant-sprout"');
    expect(flowSrc).not.toContain('"capital-transfer"');
  });
  it("vault label is unused/total compact (100к/100к → 0/100к)", async () => {
    const { formatVaultAmount, formatVaultChestLabel } = await import(
      "@/components/VaultWidget"
    );
    expect(formatVaultAmount(0)).toBe("0");
    expect(formatVaultAmount(100_000)).toBe("100к");
    // Before transfer: all unused, total = chosen deposit.
    expect(formatVaultChestLabel(100_000, 100_000)).toBe("100к/100к");
    // After transfer: none left in vault.
    expect(formatVaultChestLabel(0, 100_000)).toBe("0/100к");
  });

  it("vault field art is the isometric raster; no 0/100к caption", () => {
    const vaultSrc = readFileSync(
      join(here, "../components/VaultWidget.tsx"),
      "utf8",
    );
    expect(vaultSrc).toContain("vault-field.png");
    expect(vaultSrc).toContain('className="vault-field-art"');
    expect(vaultSrc).toContain("vaultFieldArtImageStyle");
    expect(vaultSrc).not.toContain("VaultSafeSvg");
    expect(vaultSrc).not.toContain("vault-badge-svg");
    expect(vaultSrc).not.toContain("vault-badge-amount");
    expect(vaultSrc).not.toContain("data-vault-amount");
    expect(vaultSrc).not.toContain("FieldObjectCapital");
    expect(vaultSrc).toContain("unused > 0");
    const empty = renderToStaticMarkup(
      createElement(VaultWidget, { vaultBalance: 0, totalCapital: 100_000 }),
    );
    expect(empty).not.toContain("data-field-object-capital");
    expect(empty).not.toContain("₽");
    const holding = renderToStaticMarkup(
      createElement(VaultWidget, { vaultBalance: 25_000, totalCapital: 100_000 }),
    );
    expect(holding).not.toContain("data-field-object-capital");
    expect(holding).not.toContain("₽");
    expect(holding).not.toContain("0/100");
    const cssSrc = readFileSync(join(here, "../bank.css"), "utf8");
    expect(cssSrc).toContain(".vault-field-host");
    expect(cssSrc).toMatch(
      /\.vault-field-host\s*\{[\s\S]*?--field-iso-vault-bottom/,
    );
    expect(cssSrc).toContain(".vault-field-art");
    expect(cssSrc).toMatch(
      /\.vault-badge-wrap\s*\{[\s\S]*?height:\s*44px/,
    );
  });

  it("stage 2 capital speech reuses the build-lot dashed pulse", () => {
    const cssSrc = readFileSync(join(here, "../bank.css"), "utf8");
    const capitalIdx = pageSrc.indexOf('data-field-capital-total="true"');
    const hintIdx = pageSrc.indexOf('data-tutorial-capital-hint="true"');
    const levelIdx = pageSrc.indexOf('data-field-level-badge-stack="true"');
    expect(capitalIdx).toBeGreaterThan(-1);
    expect(hintIdx).toBeGreaterThan(capitalIdx);
    expect(levelIdx).toBeGreaterThan(hintIdx);
    expect(pageSrc).toContain("field-capital-total-hint");
    expect(pageSrc).toContain("tutorialHighlights.capitalPlaque");
    expect(highlightSrc).toContain("farmerSpeechIndex === 1");
    expect(pageSrc).toContain('warehouseTourPhase === "idle"');
    expect(pageSrc).toContain("!tutorialSpeechCovered");
    expect(flowSrc).toContain("Сейчас познакомимся с капиталом!");
    expect(V3_TUTORIAL_FARMER_SPEECH[1]?.text.startsWith("Сейчас познакомимся с капиталом!")).toBe(
      true,
    );
    expect(cssSrc).toContain("--tutorial-line-color: #fffdf6");
    expect(cssSrc).toContain("--tutorial-line-width: 2.5px");
    expect(cssSrc).toContain("--tutorial-line-radius: 12px");
    expect(cssSrc).not.toContain("--tutorial-dash-pattern");
    expect(cssSrc).toMatch(
      /\.field-capital-total-hint\s*\{[^}]*border:\s*var\(--tutorial-line-width\) solid var\(--tutorial-line-color\)/s,
    );
    expect(cssSrc).toMatch(
      /\.field-capital-total-hint\s*\{[^}]*border-radius:\s*var\(--tutorial-line-radius\)/s,
    );
    expect(cssSrc).toMatch(
      /\.field-capital-total-hint\s*\{[^}]*pointer-events:\s*none/s,
    );
    expect(cssSrc).toMatch(
      /\.field-capital-total-hint\s*\{[^}]*animation:\s*tut-vault-stub-pulse 1\.15s ease-in-out infinite/s,
    );
    expect(cssSrc).toMatch(
      /\.field-stub-vault-frame svg\s*\{[^}]*animation:\s*tut-diamond-edge-pulse 1\.15s ease-in-out infinite/s,
    );
    const diamondPulse = cssSrc.slice(
      cssSrc.indexOf("@keyframes tut-diamond-edge-pulse"),
      cssSrc.indexOf("@keyframes tut-vault-stub-pulse"),
    );
    expect(diamondPulse).toContain("transform: scale(1)");
    expect(diamondPulse).toContain("transform: scale(0.9)");
    expect(diamondPulse).not.toContain("rotate(");
    expect(cssSrc).toMatch(
      /\.field-stub-vault-frame polygon\s*\{[^}]*stroke:\s*var\(--tutorial-line-color\)/s,
    );
    expect(cssSrc).toMatch(
      /\.field-stub-vault-frame polygon\s*\{[^}]*vector-effect:\s*non-scaling-stroke/s,
    );
    expect(cssSrc).not.toMatch(/\.field-stub-vault-frame polygon\s*\{[^}]*stroke-dasharray/s);
    expect(buildStubSrc).toContain('viewBox="0 0 1024 682"');
    expect(buildStubSrc).toContain("517,2 475,22 98,268");
    expect(buildStubSrc).toContain("style={stubLotFieldArtImageStyle()}");
    expect(buildStubSrc).not.toContain('points="48,2 94,24 48,46 2,24"');
    expect(buildStubSrc).not.toContain('strokeDasharray="5 3.5"');
    expect(buildStubSrc).toContain('className="field-stub-vault-frame"');
  });

  it("stage 4 vault speech outlines the stone pad under the safe", () => {
    const cssSrc = readFileSync(join(here, "../bank.css"), "utf8");
    const platformSrc = readFileSync(
      join(here, "../components/IsoTilePlatform.tsx"),
      "utf8",
    );
    expect(V3_TUTORIAL_FARMER_SPEECH[3]?.text.startsWith(
      "В сейфе можно увидеть общий капитал",
    )).toBe(true);
    expect(pageSrc).toContain("highlightIds={");
    expect(pageSrc).toContain("farmerSpeechIndex === 3");
    expect(pageSrc).toContain('warehouseTourPhase === "idle"');
    expect(pageSrc).toContain("!tutorialSpeechCovered");
    expect(pageSrc).toContain("!stage4VaultClosed");
    expect(pageSrc).toContain("farmerSpeechIndex === 3 && !stage4VaultClosed");
    expect(pageSrc).toContain("setStage4VaultClosed(true)");
    expect(pageSrc).not.toContain("highlightBase={");
    expect(platformSrc).toContain('data-tutorial-vault-hint="true"');
    expect(platformSrc).toContain("447,0 -1,270 -12,284");
    expect(platformSrc).toContain('viewBox="0 0 950 606"');
    expect(tileLayerSrc).toContain("highlight={highlight.has(id)}");
    const shown = renderToStaticMarkup(
      createElement(FieldIsoTileLayer, { highlightIds: ["vault"] }),
    );
    expect(shown).toContain('data-tutorial-vault-hint="true"');
    expect(shown).toContain('data-iso-tile-object="vault"');
    expect(shown.match(/data-tutorial-vault-hint="true"/g)?.length).toBe(1);
    const plain = renderToStaticMarkup(createElement(FieldIsoTileLayer));
    expect(plain).not.toContain("data-tutorial-vault-hint");
    expect(cssSrc).toMatch(
      /\.iso-tile-outline polygon\s*\{[^}]*stroke:\s*var\(--tutorial-line-color\)/s,
    );
    expect(cssSrc).toMatch(
      /\.iso-tile-outline\s*\{[^}]*pointer-events:\s*none/s,
    );
    expect(cssSrc).toMatch(
      /\.iso-tile-outline svg\s*\{[^}]*animation:\s*tut-diamond-edge-pulse 1\.15s ease-in-out infinite/s,
    );
  });

  it("locks the back arrow once the vault is built", () => {
    expect(pageSrc).toContain("farmerSpeechIndex <= 0 || vaultPlaced");
    expect(pageSrc).toContain("if (vaultPlaced) return;");
  });

  it("stage 4 vault speech outlines the close button", () => {
    const cssSrc = readFileSync(join(here, "../bank.css"), "utf8");
    const boardSrc = readFileSync(
      join(here, "../components/v2/FarmCapitalBoard.tsx"),
      "utf8",
    );
    expect(pageSrc).toContain("highlightClose={");
    expect(pageSrc).toContain("farmerSpeechIndex === 3");
    expect(boardSrc).toContain('data-tutorial-vault-close-hint="true"');
    const capital = {
      safe: 100_000,
      tree: 0,
      storage: 0,
      juice: 0,
      cleaner: 0,
      total: 100_000,
    };
    const shown = renderToStaticMarkup(
      createElement(FarmCapitalBoard, {
        capital,
        highlightClose: true,
        onAssign: () => undefined,
      }),
    );
    expect(shown).toContain('data-tutorial-vault-close-hint="true"');
    expect(shown).toContain('data-farm-capital-cancel="true"');
    const plain = renderToStaticMarkup(
      createElement(FarmCapitalBoard, {
        capital,
        onAssign: () => undefined,
      }),
    );
    expect(plain).not.toContain("data-tutorial-vault-close-hint");
    expect(cssSrc).toMatch(
      /\.farm-capital-close-hint\s*,\s*\.tutorial-vault-line\s*\{[^}]*border:[^;]*var\(--tutorial-line-color\)/s,
    );
    expect(cssSrc).toMatch(
      /\.farm-capital-close-hint\s*,\s*\.tutorial-vault-line\s*\{[^}]*pointer-events:\s*none/s,
    );
    expect(cssSrc).toMatch(
      /\.farm-capital-close-hint\s*,\s*\.tutorial-vault-line\s*\{[^}]*animation:\s*tut-warehouse-line-pulse var\(--tutorial-line-duration\) ease-in-out infinite/s,
    );
    const closePulse = cssSrc.slice(
      cssSrc.indexOf("@keyframes tut-warehouse-line-pulse"),
      cssSrc.indexOf("@keyframes tut-warehouse-line-pulse") + 180,
    );
    expect(closePulse).toContain("opacity: 1");
    expect(closePulse).toContain("opacity: 0.45");
    expect(closePulse).not.toContain("transform:");
  });

  it("the safe can be entered as soon as it is built", () => {
    expect(V3_TUTORIAL_FARMER_SPEECH[2]?.text).toContain("Давайте его построим!");
    expect(pageSrc).toContain("vaultPlaced &&");
    expect(pageSrc).toContain(
      "farmerSpeechIndex >= 2 ||\n                    warehouseTourPhase === \"redistribute\"",
    );
    expect(pageSrc).toContain('enterFieldMode("vault")');
  });

  it("stage 5 warehouse speech can be entered once the warehouse is built", () => {
    expect(V3_TUTORIAL_FARMER_SPEECH[4]?.text).toContain(
      "построим склад",
    );
    expect(pageSrc).toContain("onWarehouseClick={");
    expect(pageSrc).toContain(
      'warehouseTourPhase === "idle" &&\n                    farmerSpeechIndex >=\n                      V3_TUTORIAL_FARMER_SPEECH.length - 1',
    );
    expect(pageSrc).toContain(
      'warehouseTourPhase === "idle" && warehousePlaced',
    );
    expect(pageSrc).toContain('enterFieldMode("warehouse")');
  });

  it("outlines the warehouse pad on the first inside-warehouse speech", () => {
    expect(V3_TUTORIAL_WAREHOUSE_TOUR[0]?.text.startsWith(
      "Здесь отображается вложенный капитал",
    )).toBe(true);
    expect(V3_TUTORIAL_WAREHOUSE_TOUR[1]?.text).toContain("«Ресурсы»");
    expect(pageSrc).toContain("highlightIds={tutorialHighlights.fieldPads}");
    expect(highlightSrc).toContain('warehouseTourPhase === "ready"');
    expect(highlightSrc).toContain("warehouseTourIndex === 0");
    expect(highlightSrc).toContain('pushPad(fieldPads, "warehouse")');
    expect(pageSrc).toContain("!tutorialSpeechCovered");
    const cssSrc = readFileSync(join(here, "../bank.css"), "utf8");
    expect(cssSrc).not.toContain("tut-warehouse-focus");
    expect(cssSrc).not.toContain("#e0a020");
    expect(cssSrc).toMatch(
      /\.warehouse-window\[data-warehouse-tour="capital"\]\[data-warehouse-page="energy"\] \[data-warehouse-invested="true"\]::after[\s\S]*?border:[^;]*var\(--tutorial-line-color\)/,
    );
    expect(cssSrc).toMatch(
      /@keyframes tut-warehouse-line-pulse[\s\S]*?opacity:\s*1[\s\S]*?opacity:\s*0\.45/,
    );
  });
});


