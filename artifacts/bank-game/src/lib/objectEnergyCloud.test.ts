import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { readSource } from "@/test/readSource";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import FieldIsoTileLayer from "@/components/FieldIsoTileLayer";
import FieldObjectEnergyCloud, {
  FIELD_ENERGY_CLOUD_COLORS,
  FIELD_ENERGY_CLOUD_RING,
  fieldEnergyCloudRingOffset,
} from "@/components/FieldObjectEnergyCloud";
import FieldObjectEnergyCloudLayer from "@/components/FieldObjectEnergyCloudLayer";
import { dvorishcheColumnLiveSeconds } from "@/components/v2/DvorishcheExcessColumn";
import type { EconomyV2ExcessState } from "@/lib/api";
import {
  factoryCoveredSeconds,
  V3_FACTORY_T_MIN,
} from "@/lib/juiceProduction";
import {
  dvorishcheEnergyCloudParts,
  energyBackedShare,
  OBJECT_ENERGY_OUTLINE_GOLD_SHARE,
  OBJECT_ENERGY_OUTLINE_MIN_SECONDS,
  objectEnergyCloudFillRatio,
  objectEnergyCloudVisible,
  objectEnergyOutlineTone,
  objectEnergyStockSeconds,
  resolveObjectEnergyFillMaxSeconds,
  resolveObjectEnergyOutline,
  resolveObjectEnergyPresetSeconds,
  resolveYardEnergyOutline,
} from "@/lib/objectEnergyCloud";

const root = resolve(__dirname, "..");
const pageSrc = readSource(resolve(root, "pages/GamePage.tsx"));
const cssSrc = readSource(resolve(root, "bank.css"));
const helperSrc = readSource(resolve(root, "lib/objectEnergyCloud.ts"));
const cloudSrc = readSource(resolve(root, "components/FieldObjectEnergyCloud.tsx"));
const tileSrc = readSource(resolve(root, "components/IsoTilePlatform.tsx"));

describe("object energy cloud", () => {
  it("appears at 5 seconds on every object, whatever the preset", () => {
    expect(OBJECT_ENERGY_OUTLINE_MIN_SECONDS).toBe(5);
    expect(objectEnergyCloudVisible(4.99, 25)).toBe(false);
    expect(objectEnergyCloudVisible(5, 25)).toBe(true);
    expect(objectEnergyCloudVisible(6, 10)).toBe(true);
    expect(objectEnergyCloudVisible(0, 0)).toBe(false);
    expect(
      resolveObjectEnergyOutline(4.99, { freeSeconds: 0, backedSeconds: 10 }),
    ).toBeNull();
    expect(resolveObjectEnergyOutline(5)).toBe("red");
    expect(resolveObjectEnergyOutline(6, { freeSeconds: 6, backedSeconds: 0 })).toBe(
      "red",
    );
    expect(resolveObjectEnergyOutline(6, { freeSeconds: 0, backedSeconds: 6 })).toBe(
      "gold",
    );
    expect(resolveYardEnergyOutline(4.99)).toBeNull();
    expect(resolveYardEnergyOutline(6)).toBe("gray");
    expect(OBJECT_ENERGY_OUTLINE_GOLD_SHARE).toBe(0.5);
    expect(energyBackedShare({ freeSeconds: 10, backedSeconds: 0 }, undefined)).toBe(
      0,
    );
    expect(
      energyBackedShare({ freeSeconds: 4, backedSeconds: 6 }, { freeSeconds: 0, backedSeconds: 0 }),
    ).toBeCloseTo(0.6);
  });

  it("fills to the day's available maximum, not the 25s scale", () => {
    expect(
      resolveObjectEnergyFillMaxSeconds({
        basePresetSeconds: 20,
        dailyCapSeconds: 20,
        activeDailyBonusSeconds: 1,
        effectivePresetSeconds: 21,
      }),
    ).toBe(21);
    expect(
      resolveObjectEnergyFillMaxSeconds({
        basePresetSeconds: 20,
        dailyCapSeconds: 20,
        activeDailyBonusSeconds: 2,
      }),
    ).toBe(22);
    expect(objectEnergyCloudFillRatio(21, 21)).toBe(1);
    expect(objectEnergyCloudFillRatio(10, 21)).toBeCloseTo(10 / 21);
    expect(objectEnergyCloudFillRatio(21, 25)).toBeCloseTo(21 / 25);
    expect(objectEnergyCloudFillRatio(30, 21)).toBe(1);
    expect(objectEnergyCloudFillRatio(6, 21)).toBeGreaterThan(6 / 25);
    expect(helperSrc).not.toContain("v3RootFillRatio");
    expect(helperSrc).not.toContain("V3_VISUAL_SCALE_SECONDS");
  });

  it("adds cell energy and transferred reserve energy once", () => {
    expect(objectEnergyStockSeconds(3, 2)).toBe(5);
    expect(objectEnergyStockSeconds(5, 0)).toBe(5);
    expect(objectEnergyStockSeconds(0, 5)).toBe(5);
    expect(objectEnergyStockSeconds(2.5, 2.5)).toBe(5);
    expect(objectEnergyStockSeconds(-1, 4)).toBe(4);
    expect(helperSrc).not.toContain("energySnapshot");
    expect(helperSrc).not.toContain("V3_ROOT_COLLECT_PULSE_MIN_SECONDS");
    expect(helperSrc).not.toMatch(/>=\s*5\b/);
  });

  it("falls back to dailyCapSeconds only when the base preset is absent", () => {
    expect(
      resolveObjectEnergyPresetSeconds({
        dailyCapSeconds: 8,
      }),
    ).toBe(8);
    expect(
      resolveObjectEnergyPresetSeconds({
        basePresetSeconds: 5,
        dailyCapSeconds: 30,
      }),
    ).toBe(5);
    expect(resolveObjectEnergyPresetSeconds(null)).toBe(0);
  });

  it("shows the cloud at 5 seconds and hides it below", () => {
    expect(resolveObjectEnergyOutline(4.99)).toBeNull();
    expect(resolveObjectEnergyOutline(6)).toBe("red");

    const hidden = renderToStaticMarkup(
      createElement(FieldObjectEnergyCloudLayer, {
        clouds: { tree: null, factory: null },
      }),
    );
    expect(hidden).not.toContain("data-object-energy-cloud=");
    expect(hidden).not.toContain("data-energy-outline");

    const shown = renderToStaticMarkup(
      createElement(FieldObjectEnergyCloudLayer, {
        clouds: {
          factory: { tone: "red", fillRatio: 5 / 25 },
          tree: { tone: "gold", fillRatio: 1 },
        },
      }),
    );
    expect(shown).toContain('data-object-energy-cloud-seat="tree"');
    expect(shown).toContain('data-object-energy-cloud-seat="factory"');
    expect(shown).toContain('data-energy-tone="red"');
    expect(shown).toContain('data-energy-tone="gold"');
    expect(shown).toContain('data-energy-fill="0.2000"');
    expect(shown).toContain('data-energy-fill="1.0000"');
    expect(shown).not.toContain("data-object-energy-cloud-seat=\"vault\"");
    expect(shown).not.toContain("iso-tile-outline--energy");
    expect(shown).not.toContain("<canvas");
    const pads = renderToStaticMarkup(createElement(FieldIsoTileLayer, {}));
    expect(pads).not.toContain("data-energy-outline");
    expect(pads).not.toContain("iso-tile-outline--energy");
    expect(tileSrc).not.toContain("iso-tile-outline--energy");
  });

  it("GamePage feeds each object its own cell and reserve", () => {
    expect(pageSrc).toContain("resolveObjectEnergyOutline");
    expect(pageSrc).toContain("objectEnergyStockSeconds(sunRootSeconds, sunReserveSeconds)");
    expect(pageSrc).toContain("(Number(farmCapital.tree) || 0) > 0");
    expect(pageSrc).toContain(
      "objectEnergyStockSeconds(factoryRootSeconds, waterReserveSeconds)",
    );
    expect(pageSrc).toContain("(Number(farmCapital.juice) || 0) > 0");
    expect(pageSrc).toContain(
      "objectEnergyStockSeconds(\n            fertilizerRootSeconds,\n            fertilizerReserveSeconds,",
    );
    expect(pageSrc).toContain("(Number(farmCapital.storage) || 0) > 0");
    expect(pageSrc).toContain("yardEnergyCloud.cellSeconds");
    expect(pageSrc).toContain("yardEnergyCloud.reserveSeconds");
    expect(pageSrc).toContain("resolveYardEnergyOutline");
    expect(pageSrc).toContain("<FieldObjectEnergyCloudLayer");
    expect(pageSrc).not.toContain("energyTones=");
    const tones = pageSrc.slice(
      pageSrc.indexOf("const energyOutlineTones"),
      pageSrc.indexOf("const warehouseRoots"),
    );
    expect(tones).not.toContain("farmCapital.");
    expect(tones).not.toContain("presetSeconds");
    expect(tones).not.toContain("energyFormedWithCapital");
    expect(tones).toContain("roots?.sun?.origin");
    expect(tones).toContain("reserves?.sun?.origin");
    expect(tones).toContain("roots?.fertilizer?.origin");
    expect(tones).toContain("reserves?.fertilizer?.origin");
    expect(tones).toContain("roots?.water?.origin");
    expect(tones).toContain("reserves?.water?.origin");
    expect(tones.slice(tones.indexOf("dvorishche:"))).not.toContain(".origin");
    expect(tones).toContain("tutorialDone");
    expect(tones).toContain("tree:");
    expect(tones).toContain("warehouse:");
    expect(tones).toContain("factory:");
    expect(tones).toContain(
      "factoryCoveredSeconds(factory.loadedApples, factory.stage) >=\n          V3_FACTORY_T_MIN",
    );
    expect(tones).toContain("dvorishche: resolveYardEnergyOutline(");
    expect(tones).not.toContain("cleaner");
    expect(tones).not.toContain("vault");
    const fills = pageSrc.slice(
      pageSrc.indexOf("const objectEnergyFillMaxSeconds"),
      pageSrc.indexOf("const careWindowBusy"),
    );
    expect(fills).toContain("objectEnergyCloudFillRatio");
    expect(fills).toContain("resolveObjectEnergyFillMaxSeconds(game.v3Roots)");
    expect(fills).toContain("V2_EXCESS_PRESET_MAX");
    expect(fills).not.toContain("yardEnergyCloud.presetSeconds");
    expect(fills).not.toContain("loadedApples");
    expect(fills).not.toContain("farmCapital");
    expect(pageSrc).not.toContain("energyRaised=");
    expect(cssSrc).not.toContain(".field-energy-cloud");
    expect(cssSrc).not.toContain("iso-tile-outline--energy");
    expect(cssSrc).toMatch(
      /\.field-level-badge-stack\s*\{[^}]*z-index:\s*245/,
    );
  });

  it("shows the factory outline only when apples cover five seconds", () => {
    const stages = [
      [1, 0.6],
      [2, 1.2],
      [3, 1.8],
      [4, 2.4],
      [5, 3],
    ] as const;
    const outline = (
      energySeconds: number,
      loadedApples: number,
      stage: (typeof stages)[number][0],
      rootOrigin?: { backedSeconds?: number; freeSeconds?: number },
    ) =>
      factoryCoveredSeconds(loadedApples, stage) >= V3_FACTORY_T_MIN
        ? resolveObjectEnergyOutline(energySeconds, rootOrigin)
        : null;

    for (const [stage, apples] of stages) {
      expect(factoryCoveredSeconds(apples, stage)).toBe(V3_FACTORY_T_MIN);
      expect(factoryCoveredSeconds(apples - 0.001, stage)).toBeLessThan(
        V3_FACTORY_T_MIN,
      );
      expect(outline(4.99, apples, stage)).toBeNull();
      expect(outline(5, apples - 0.001, stage)).toBeNull();
      expect(outline(5, apples, stage)).toBe("red");
      expect(outline(5, apples, stage, { backedSeconds: 6 })).toBe("gold");
      expect(outline(5, apples, stage, { backedSeconds: 5, freeSeconds: 5 })).toBe(
        "red",
      );
    }
  });

  it("counts yard column energy and the transferred timer once", () => {
    const excess = {
      excessSeconds: 4,
      excessElapsedMs: 0,
      excessPresetSeconds: 5,
      excessCycle: 0,
      excessAvailable: false,
      excessRate: 0,
    } as EconomyV2ExcessState;
    const below = dvorishcheEnergyCloudParts({
      excess,
      reserveSeconds: 0,
      elapsedMs: 0,
    });
    expect(below.cellSeconds + below.reserveSeconds).toBeLessThan(5);
    expect(
      objectEnergyCloudVisible(
        below.cellSeconds + below.reserveSeconds,
        below.presetSeconds,
      ),
    ).toBe(false);

    const ready = {
      ...excess,
      excessSeconds: 120,
      excessPresetSeconds: 8,
      excessAvailable: true,
    } as EconomyV2ExcessState;
    const parts = dvorishcheEnergyCloudParts({
      excess: ready,
      reserveSeconds: 3,
      elapsedMs: 0,
    });
    const live = dvorishcheColumnLiveSeconds(ready, 0);
    expect(parts.reserveSeconds).toBe(3);
    expect(parts.cellSeconds + parts.reserveSeconds).toBe(live);
    expect(parts.presetSeconds).toBe(8);
    expect(objectEnergyCloudVisible(live, parts.presetSeconds)).toBe(
      live >= OBJECT_ENERGY_OUTLINE_MIN_SECONDS,
    );

    const spent = dvorishcheEnergyCloudParts({
      excess: {
        ...ready,
        session: {
          active: true,
          startedAt: 1,
          sourceSeconds: 8,
          presetSeconds: 8,
          rate: 1,
        },
      },
      reserveSeconds: 8,
      elapsedMs: 0,
    });
    expect(spent.cellSeconds).toBe(0);
    expect(spent.reserveSeconds).toBe(0);
  });

  it("paints the yard gray from its own stock", () => {
    expect(resolveYardEnergyOutline(4.99)).toBeNull();
    expect(resolveYardEnergyOutline(6)).toBe("gray");
    expect(resolveYardEnergyOutline(0)).toBeNull();
    const html = renderToStaticMarkup(
      createElement(FieldObjectEnergyCloudLayer, {
        clouds: {
          dvorishche: { tone: "gray", fillRatio: 6 / 8 },
        },
      }),
    );
    const yard = html.slice(html.indexOf('data-object-energy-cloud-seat="dvorishche"'));
    expect(yard).toContain('data-energy-tone="gray"');
    expect(yard).toContain('stroke="#8e929a"');
    expect(yard).toContain("field-energy-bolt-gray");
    expect(yard).not.toContain('data-energy-tone="red"');
    expect(yard).not.toContain('data-energy-tone="gold"');
    expect(html).not.toContain('data-object-energy-cloud-seat="vault"');
    expect(html).not.toContain("iso-tile-outline--energy");
    expect(FIELD_ENERGY_CLOUD_COLORS.gray).toBe("#8e929a");
  });

  it("paints gold only when backed energy is more than half the stock", () => {
    expect(objectEnergyOutlineTone(1)).toBe("gold");
    expect(objectEnergyOutlineTone(0.5)).toBe("red");
    expect(objectEnergyOutlineTone(0.5001)).toBe("gold");
    expect(objectEnergyOutlineTone(0)).toBe("red");
    expect(
      resolveObjectEnergyOutline(10, { freeSeconds: 5, backedSeconds: 5 }),
    ).toBe("red");
    expect(
      resolveObjectEnergyOutline(10, { freeSeconds: 4, backedSeconds: 6 }),
    ).toBe("gold");
    expect(
      resolveObjectEnergyOutline(
        21,
        { freeSeconds: 20, backedSeconds: 0 },
        { freeSeconds: 0, backedSeconds: 1 },
      ),
    ).toBe("red");
    expect(
      resolveObjectEnergyOutline(
        10,
        { freeSeconds: 2, backedSeconds: 3 },
        { freeSeconds: 2, backedSeconds: 3 },
      ),
    ).toBe("gold");
    expect(helperSrc).not.toContain("farmCapital");
    expect(helperSrc).not.toContain("investedAmount");
    const gold = renderToStaticMarkup(
      createElement(FieldObjectEnergyCloudLayer, {
        clouds: {
          tree: { tone: "gold", fillRatio: 12.5 / 25 },
          warehouse: { tone: "red", fillRatio: 5 / 21 },
        },
      }),
    );
    const tree = gold.slice(
      gold.indexOf('data-object-energy-cloud-seat="tree"'),
      gold.indexOf('data-object-energy-cloud-seat="warehouse"'),
    );
    const warehouse = gold.slice(
      gold.indexOf('data-object-energy-cloud-seat="warehouse"'),
    );
    expect(tree).toContain('data-energy-tone="gold"');
    expect(tree).toContain('stroke="#f8c018"');
    expect(tree).toContain("field-energy-bolt-gold");
    expect(tree).toContain('data-energy-fill="0.5000"');
    expect(warehouse).toContain('data-energy-tone="red"');
    expect(warehouse).toContain('stroke="#ef4444"');
    expect(warehouse).toContain("field-energy-bolt-red");
    expect(tree).not.toContain('data-energy-tone="red"');
    expect(FIELD_ENERGY_CLOUD_COLORS.gold).toBe("#f8c018");
    expect(FIELD_ENERGY_CLOUD_COLORS.red).toBe("#ef4444");
    const full = fieldEnergyCloudRingOffset(1);
    const half = fieldEnergyCloudRingOffset(0.5);
    const fifth = fieldEnergyCloudRingOffset(5 / 25);
    expect(full.dashOffset).toBe(0);
    expect(half.dashOffset).toBeCloseTo(half.circumference / 2);
    expect(fifth.dashOffset).toBeCloseTo(fifth.circumference * 0.8);
    expect(tree).toContain(`rotate(-90 ${FIELD_ENERGY_CLOUD_RING.cx} ${FIELD_ENERGY_CLOUD_RING.cy})`);
    expect(tree).toContain("<mask ");
    expect(tree).toContain('points="324,676 464,676 394,888"');
    expect(tree).toContain('stroke-linecap="butt"');
    expect(cssSrc).toMatch(
      /\.iso-tile-outline polygon\s*\{[^}]*stroke-width:\s*var\(--tutorial-line-width\)/,
    );
    expect(cssSrc).toContain(".game-page-tutorial .field-object-energy-cloud-layer");
    expect(cssSrc).toContain(
      ".game-area--metelka-cleaning .field-object-energy-cloud-layer",
    );
    expect(cssSrc).toContain("pointer-events: none");
    expect(cssSrc).toMatch(
      /\.field-object-energy-cloud-ring circle\s*\{[^}]*transition:\s*stroke-dashoffset/,
    );
    expect(cssSrc).not.toContain("@keyframes field-energy-cloud-pulse");
    expect(cssSrc).not.toContain("iso-tile-outline--energy");
    expect(cloudSrc).not.toContain("<canvas");
    expect(cloudSrc).not.toContain("animation:");
  });

  it("keeps the tutorial stroke on the pad and drops the energy stroke", () => {
    const both = renderToStaticMarkup(
      createElement(FieldIsoTileLayer, {
        stillHighlightIds: ["warehouse"],
        highlightIds: ["vault"],
      }),
    );
    const warehouse = both.slice(
      both.indexOf('data-iso-tile-object="warehouse"'),
      both.indexOf('data-iso-tile-object="factory"'),
    );
    const vault = both.slice(
      both.indexOf('data-iso-tile-object="vault"'),
      both.indexOf('data-iso-tile-object="dvorishche"'),
    );
    const tree = both.slice(
      both.indexOf('data-iso-tile-object="tree"'),
      both.indexOf('data-iso-tile-object="warehouse"'),
    );
    expect(warehouse).toContain('data-tutorial-rocket-pad="true"');
    expect(warehouse).not.toContain("data-energy-outline");
    expect(warehouse).not.toContain("iso-tile-outline--energy");
    expect(vault).toContain('data-tutorial-vault-hint="true"');
    expect(vault).not.toContain("data-energy-outline");
    expect(tree).not.toContain("data-energy-outline");
    expect(tree).not.toContain("iso-tile-outline--energy");
    expect(warehouse.match(/<polygon /g)).toHaveLength(1);
    expect(vault.match(/<polygon /g)).toHaveLength(1);
    const locked = renderToStaticMarkup(
      createElement(FieldObjectEnergyCloudLayer, {
        hiddenIds: ["tree", "factory"],
        clouds: {
          tree: { tone: "gold", fillRatio: 1 },
          factory: { tone: "red", fillRatio: 1 },
          warehouse: { tone: "red", fillRatio: 0.2 },
        },
      }),
    );
    expect(locked).not.toContain('data-object-energy-cloud-seat="tree"');
    expect(locked).not.toContain('data-object-energy-cloud-seat="factory"');
    expect(locked).toContain('data-object-energy-cloud-seat="warehouse"');
    expect(
      renderToStaticMarkup(createElement(FieldObjectEnergyCloudLayer, {})),
    ).toBe("");
  });
});
