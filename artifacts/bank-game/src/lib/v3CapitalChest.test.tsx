/**
 * v3 capital chest under roots — must stay visible when RootEnergyLayer is hidden.
 * Position: separate underground host (not inside .v3-root-anchor / tree).
 */

import { createElement } from "react";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import CapitalChestUnderRoots from "@/components/v2/CapitalChestUnderRoots";
import { formatV2ChestCapital } from "@/components/v2/V2CapitalChest";
import V3WaitTimerHourglass from "@/components/v2/V3WaitTimerHourglass";
const here = dirname(fileURLToPath(import.meta.url));
const pageSrc = readFileSync(join(here, "../pages/GamePage.tsx"), "utf8");
const cssSrc = readFileSync(join(here, "../bank.css"), "utf8");
const underRootsSrc = readFileSync(
  join(here, "../components/v2/CapitalChestUnderRoots.tsx"),
  "utf8",
);

describe("Capital chest under Economy v3 roots", () => {
  it("v3 → chest is in a separate underground host, not inside root-anchor", () => {
    expect(pageSrc).toContain('data-v3-capital-chest-host="true"');
    expect(pageSrc).toContain("v3-capital-chest-host");
    expect(pageSrc).toContain("v3-underground-stack");
    expect(pageSrc).toContain("<CapitalChestUnderRoots");

    const stackIdx = pageSrc.indexOf('data-v3-underground-stack="true"');
    const rootsPrimaryIdx = pageSrc.indexOf('data-v3-roots-primary="true"');
    const hostIdx = pageSrc.indexOf('data-v3-capital-chest-host="true"');
    expect(stackIdx).toBeGreaterThan(-1);
    expect(rootsPrimaryIdx).toBeGreaterThan(-1);
    expect(hostIdx).toBeGreaterThan(-1);
    // Sky row: chest → flask → energy → activity (flex order + actions slot).
    expect(pageSrc).toContain('data-v3-sky-row="true"');
    expect(pageSrc).toContain('data-v3-sky-actions-slot="true"');
    expect(stackIdx).toBeLessThan(rootsPrimaryIdx);
    const flaskIdx = pageSrc.indexOf('data-v3-capital-flask-host="true"');
    expect(flaskIdx).toBeGreaterThan(-1);
    expect(rootsPrimaryIdx).toBeLessThan(flaskIdx);
    expect(flaskIdx).toBeLessThan(hostIdx);
    expect(cssSrc).toMatch(
      /\.v3-underground-wipe-layer \.v3-capital-chest-host\s*\{[\s\S]*?order:\s*1/,
    );
    expect(cssSrc).toMatch(
      /\.v3-underground-wipe-layer \.v3-capital-flask-host\s*\{[\s\S]*?order:\s*2/,
    );
    expect(cssSrc).toMatch(
      /\.v3-underground-wipe-layer \.v3-root-anchor\s*\{[\s\S]*?order:\s*3/,
    );
    expect(pageSrc).toContain('part="flask"');
    expect(pageSrc).toContain('part="chest"');
    expect(pageSrc).toContain("showSkyChest");
    expect(pageSrc).toContain("{showSkyChest ? (");
    expect(pageSrc).toContain("v3-capital-flask-host");
    expect(pageSrc).toContain('data-v3-capital-flask-host="true"');
    expect(pageSrc).not.toContain("v3-capital-chest-host--with-hourglass");

    const rootAnchorBlock = pageSrc.slice(rootsPrimaryIdx, flaskIdx);
    expect(rootAnchorBlock).toContain("EconomyV3RootSystem");
    expect(rootAnchorBlock).not.toContain("CapitalChestUnderRoots");
    expect(rootAnchorBlock).not.toContain("<RootEnergyLayer");
  });

  it("root-system and chest do not share the same vertical anchor", () => {
    expect(cssSrc).toContain(".game-area .v3-capital-chest-host");
    expect(cssSrc).toContain(".game-area .v3-root-anchor");
    expect(cssSrc).toMatch(
      /\.game-area \.v3-capital-chest-host\s*\{[\s\S]*?bottom:\s*10px/,
    );
    expect(cssSrc).toMatch(
      /\.game-area \.v3-capital-chest-host\s*\{[\s\S]*?left:\s*50%/,
    );
    expect(cssSrc).toMatch(
      /\.game-area \.v3-capital-chest-host\s*\{[\s\S]*?translateX\(-50%\)/,
    );
    // Chest host is not nested under root-anchor in CSS selectors for positioning.
    expect(cssSrc).not.toMatch(
      /\.v3-root-anchor\s+\.v3-capital-chest-host/,
    );
    expect(cssSrc).not.toMatch(
      /\.v3-root-anchor\s+\.v3-capital-chest-layer--body/,
    );
  });

  it("v3 mount → exactly one data-capital-chest; label + capital value", () => {
    const formatted = formatV2ChestCapital(100_012);
    const value = formatted.replace(/\s*₽$/u, "").trim();
    const html = renderToStaticMarkup(
      createElement(
        CapitalChestUnderRoots,
        { capital: 100_012, onCapitalClick: () => {} },
        createElement(V3WaitTimerHourglass, {
          barProgress: 0.2,
          timeLabel: "10:00",
          ariaLabel: "До следующего накопления",
        }),
      ),
    );
    expect(html.match(/data-capital-chest="true"/g)?.length).toBe(1);
    expect(html).toContain('data-v3-capital-hourglass-slot="true"');
    expect(html).toContain('data-v3-hourglass-part="mid"');
    expect(html).toContain('data-v3-hourglass-fill="mid"');
    expect(html).toContain('data-v3-hourglass-fill="button"');
    expect(html).not.toContain("v3-hourglass-lid-cut-slot");
    expect(html).toContain('data-capital-label="true"');
    expect(html).toContain("field-caption-badge--capital");
    expect(html).toContain("v3-capital-badge");
    expect(html).toContain("v3-capital-badge__fill");
    expect(html).not.toContain("v3-capital-badge__bulb");
    expect(html).toContain("field-caption-value");
    expect(html).toContain(value);
    expect(html).toContain("₽");
  });

  it("capital hit target opens accrual history (wired from GamePage)", () => {
    expect(pageSrc).toContain("showSkyChest");
    expect(pageSrc).toContain("setVaultCapitalDragging");
    expect(pageSrc).toContain("setShowDepositInfo");
    expect(pageSrc).toContain("sessionHistory");
    expect(pageSrc).toContain("Начисления появятся после первой сессии");
    expect(pageSrc).toContain('inc-modal-brand-name">История</span>');
    expect(pageSrc).toContain('data-field-history-btn="true"');
    expect(pageSrc).toContain("setShowDepositInfo(true)");
    expect(pageSrc).not.toContain("Активности и избыток");
    expect(pageSrc).not.toContain("inc-modal-brand-icon");
    expect(pageSrc).not.toContain("incomeByPreset");
    expect(pageSrc).not.toContain("progress-row-deposit");
    expect(pageSrc).not.toContain("<Wallet");
    expect(underRootsSrc).toContain("data-capital-chest-hit");
    expect(underRootsSrc).toContain("field-caption-badge--capital");
    expect(underRootsSrc).toContain('bump ? "v3-capital-badge--bump" : ""');
    // Tutorial: badge is a span (no capital click) — bump attr still present.
    expect(underRootsSrc).toContain('data-value-bump={bump ? "true" : "false"}');
    expect(cssSrc).toContain("v3-capital-badge");
    expect(cssSrc).toContain(".v3-capital-badge--bump");
    expect(cssSrc).toContain("v3-capital-badge-bump");
    expect(cssSrc).toContain("v3-capital-chest-host--income-flash");
    expect(pageSrc).toContain("v3-capital-chest-host--income-flash");
    expect(underRootsSrc).toContain("ResizeObserver");
    expect(underRootsSrc).toContain("fitCapitalFontSizeToWidth");
    expect(underRootsSrc).toContain("publishCapitalFaceFontSize");
    expect(underRootsSrc).toContain("CAPITAL_FACE_FS_VAR");
    expect(underRootsSrc).toContain("CAPITAL_FACE_WIDTH_RATIO");
    expect(underRootsSrc).toContain("resolveFlaskFontSizePx");
    expect(cssSrc).toContain("--capital-label-fs");
    expect(cssSrc).toContain("max-width: 80%");
    expect(cssSrc).toContain("var(--v3-flask-font-size, 11px)");
    expect(cssSrc).toContain("clamp(7.5px, 2.2cqi, 9px)");
    expect(cssSrc).toMatch(
      /\.v3-capital-badge\s*\{[\s\S]*?padding:\s*0\.28em 0\.64em/,
    );
    expect(cssSrc).toMatch(
      /\.v3-capital-badge\s*\{[\s\S]*?border-radius:\s*999px|\.field-caption-badge\s*\{[\s\S]*?border-radius:\s*999px/,
    );
    expect(cssSrc).toMatch(
      /\.v3-capital-badge\s*\{[\s\S]*?solid\s+var\(--v3-flask-rim/,
    );
    const html = renderToStaticMarkup(
      createElement(CapitalChestUnderRoots, {
        capital: 100_012,
        onCapitalClick: () => {},
      }),
    );
    expect(html).toContain('data-capital-chest-hit="true"');
    expect(html).toContain("История начислений");
    expect(html).toMatch(/<button[^>]*data-capital-chest-hit="true"/);
  });

  it("income flash is beige field-income-popup beside chest host", () => {
    expect(underRootsSrc).toContain('data-v3-capital-chest-overlay="true"');
    expect(underRootsSrc).not.toContain("IncomeChestFloat");
    expect(pageSrc).toContain('data-field-income-popup="true"');
    expect(pageSrc).toContain("playCoinIncomeFeedback");
    // Outside roots wipe-layer so Framer clip-path cannot hide +₽.
    expect(pageSrc).toContain("data-income-popup-ported");
    expect(pageSrc).toContain("field-income-popup--ported");
    expect(cssSrc).toContain("field-income-popup--ported");
    expect(pageSrc).toContain("bumpToken={capitalBumpToken}");
    // Level with capital sum (chest face), not mid-hourglass.
    expect(cssSrc).toMatch(
      /\.game-area--v3-roots \.field-income-popup:not\(\.field-income-popup--ported\)\s*\{[\s\S]*?--v3-chest-face-height/,
    );
    const html = renderToStaticMarkup(
      createElement(CapitalChestUnderRoots, {
        capital: 50,
      }),
    );
    expect(html).toContain('data-capital-chest="true"');
    expect(html).not.toContain("data-income-chest-float");
  });

  it("v2 fallback → chest still only via RootEnergyLayer", () => {
    const rootsIdx = pageSrc.indexOf("8G: exclusive roots");
    const rootsBlock = pageSrc.slice(rootsIdx, rootsIdx + 3800);
    const fallbackStart = rootsBlock.indexOf(
      "ENABLE_ECONOMY_V2_ROOT_COLLECTION &&",
    );
    expect(fallbackStart).toBeGreaterThan(-1);
    const fallback = rootsBlock.slice(fallbackStart);
    expect(fallback).toContain("<RootEnergyLayer");
    expect(fallback).toContain("capital={balances.balance}");
    expect(fallback).not.toContain("incomeChestFeedback");
    expect(fallback).not.toContain("CapitalChestUnderRoots");
    expect(pageSrc.match(/<CapitalChestUnderRoots/g)?.length).toBe(2);
    expect(pageSrc.match(/<RootEnergyLayer/g)?.length).toBe(1);
  });

  it("layer order: underground soil < roots < earth surface < chest < tree", () => {
    expect(cssSrc).toMatch(/\.v2-underground-zone\s*\{[\s\S]*?z-index:\s*1/);
    expect(cssSrc).toMatch(
      /\.game-area \.v3-root-anchor\s*\{[\s\S]*?z-index:\s*2/,
    );
    expect(cssSrc).toMatch(
      /\.game-area--v3-roots \.game-area-bg-ground\s*\{[\s\S]*?z-index:\s*3/,
    );
    expect(cssSrc).toMatch(
      /\.game-area \.v3-capital-chest-host\s*\{[\s\S]*?z-index:\s*4/,
    );
    expect(cssSrc).toMatch(
      /\.game-area--v3-roots \.game-tree-wrap\s*\{[\s\S]*?z-index:\s*5/,
    );
    expect(cssSrc).not.toContain("v3-earth-veil");
  });

  it("v3 scene keeps earth on the floor (no dungeon lift)", () => {
    expect(pageSrc).toContain("game-area--v3-roots");
    expect(pageSrc).not.toContain("v3-earth-veil");
    expect(cssSrc).toMatch(
      /\.game-area--v3-roots\s*\{[\s\S]*?--v2-scene-lift:\s*0px/,
    );
    expect(cssSrc).toMatch(
      /\.game-area--v3-roots\s*\{[\s\S]*?--v3-root-crown-bury:\s*8px/,
    );
    expect(cssSrc).toMatch(
      /--v3-hourglass-height:\s*var\(--v3-chest-height\)/,
    );
    expect(pageSrc).toContain("<SkyEconomyCloud");
    const skyRowIdx = pageSrc.indexOf('data-v3-sky-row="true"');
    const cloudIdx = pageSrc.indexOf("<SkyEconomyCloud");
    expect(skyRowIdx).toBeGreaterThan(-1);
    expect(cloudIdx).toBeGreaterThan(skyRowIdx);
    expect(pageSrc).toContain('data-v3-sky-hud-close="true"');
    const actionsIdx = pageSrc.indexOf('data-v3-sky-actions-slot');
    const appleIdx = pageSrc.indexOf("data-v3-sky-apple-progress");
    const closeIdx = pageSrc.indexOf('data-v3-sky-hud-close="true"');
    const panelEnd = pageSrc.indexOf("</motion.div>", closeIdx);
    expect(appleIdx).toBeGreaterThan(actionsIdx);
    expect(closeIdx).toBeGreaterThan(appleIdx);
    expect(panelEnd).toBeGreaterThan(closeIdx);
    expect(cloudIdx).toBeLessThan(actionsIdx);
    expect(cssSrc).toMatch(
      /\.game-area--v3-roots \.v3-sky-row\s*\{[\s\S]*?top:\s*var\(--v3-sky-top\)/,
    );
    expect(cssSrc).toMatch(
      /\.game-area--v3-roots \.session-actions-wrap\s*\{[\s\S]*?top:\s*var\(--v3-sky-top\)/,
    );
  });

  it("excess greys flask + capital; Metelka freezes the grey flask label", () => {
    expect(pageSrc).toContain("excessUiGrey");
    expect(pageSrc).toContain("shouldGreyV3ExcessFlask");
    expect(pageSrc).toContain("ordinaryFull");
    expect(pageSrc).toContain("excessAvailable");
    expect(pageSrc).toContain("generatingExcess");
    expect(pageSrc).toContain("v3-capital-chest-host--metelka-frozen");
    expect(pageSrc).toContain("v3-capital-flask-host--metelka-frozen");
    expect(pageSrc).toContain("isV3CareCycleHoldingExcess");
    expect(pageSrc).toContain("tutorialDone,");
    expect(pageSrc).toContain("financialMode={flaskGrey}");
    expect(pageSrc).toContain("excessElapsedMs={excessLiveElapsedMs}");
    expect(pageSrc).toContain("dvorishcheGreyFlaskMinting");
    expect(pageSrc).toContain("frozen={flaskFrozen}");
    expect(pageSrc).not.toContain("frozen={excessUiGrey}");
    expect(pageSrc).toContain("excessCleaning,");
    // Grey flask holds the label during Metelka; live elapsed still projects.
    const timerSrc = readFileSync(
      join(here, "../components/v2/V3RootWaitTimer.tsx"),
      "utf8",
    );
    expect(timerSrc).toContain("holdFrozen = frozen === true");
    expect(timerSrc).toContain("if (financialMode)");
    expect(timerSrc).toContain("Keep projecting while grey even if cleaning freezes the label.");
    expect(cssSrc).toContain(
      ".game-area--v3-roots .v3-capital-flask-host--metelka-frozen",
    );
    expect(cssSrc).toMatch(
      /\.v3-capital-flask-host--metelka-frozen[\s\S]*?\{[\s\S]*?--v3-flask-fill:\s*color-mix\(in srgb,\s*var\(--v3-flask-rim\) 42%/,
    );
    expect(cssSrc).toMatch(
      /\.v3-capital-flask-host--metelka-frozen[\s\S]*?\{[\s\S]*?--v3-flask-rim:\s*#44403c/,
    );
    expect(cssSrc).toMatch(
      /\.v3-capital-flask-host--metelka-frozen[\s\S]*?hourglass__shell[\s\S]*?fill:\s*#fff8ec/,
    );
    expect(cssSrc).toContain("--v3-flask-capital: #c9920a");
  });

  it("chest SVG viewBox is cropped flush to lid; fills host (no letterbox gap)", () => {
    expect(underRootsSrc).toContain("CHEST_VIEW");
    expect(underRootsSrc).toContain("V2_CHEST_PAINT");
    expect(underRootsSrc).toContain('preserveAspectRatio="none"');
    const html = renderToStaticMarkup(
      createElement(CapitalChestUnderRoots, { capital: 100 }),
    );
    // Flush crop to painted crate (left 48 → right 152, lid peak 26 → base 79).
    expect(html).toContain('viewBox="48 26 104 53"');
    expect(html).toContain('preserveAspectRatio="none"');
  });
});
