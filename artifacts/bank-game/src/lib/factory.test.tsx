import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { readSource } from "@/test/readSource";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import Factory from "@/components/Factory";

const root = resolve(__dirname, "..");
const pageSrc = readSource(resolve(root, "pages/GamePage.tsx"));
const cssSrc = readSource(resolve(root, "bank.css"));
const artSrc = readSource(resolve(root, "components/Factory.tsx"));

describe("Factory on play field", () => {
  it("GamePage mounts the factory next to the basket and opens watering after tutorial", () => {
    expect(pageSrc).toContain('from "@/components/Factory"');
    expect(pageSrc).toContain("<Factory");
    expect(pageSrc).toContain("canEnterFactory");
    expect(pageSrc).toContain('enterFieldMode("factory")');
    expect(pageSrc).not.toContain("&& <Factory />");
  });

  it("CSS pins the mill to a fixed world X", () => {
    expect(cssSrc).toContain(".factory-host");
    expect(cssSrc).toContain(".game-area--v3-roots .factory-host");
    expect(cssSrc).toContain("--field-dvorishche-width");
    expect(cssSrc).toContain("--field-world-factory-x");
    expect(cssSrc).toMatch(
      /\.factory-host\s*\{[^}]*left:\s*calc\(var\(--field-world-factory-x\)/s,
    );
    expect(cssSrc).toMatch(
      /\.factory-host\s*\{[^}]*transform:\s*translateX\(-50%\)/s,
    );
    expect(cssSrc).toContain("--field-prop-inset");
    expect(cssSrc).toContain("--field-prop-gap");
  });

  it("mill is clickable and can show a capital counter", () => {
    expect(artSrc).toContain("onClick");
    expect(artSrc).toContain("<button");
    expect(artSrc).toContain("FieldObjectCapital");
    expect(artSrc).toContain("factory-field.webp");
    expect(artSrc).toContain('className="factory-field-art"');
    expect(artSrc).not.toContain('viewBox="0 0 56 48"');
    const html = renderToStaticMarkup(
      createElement(Factory, { onClick: () => {}, capital: 30_000 }),
    );
    expect(html).toContain('data-factory-host="true"');
    expect(html).toContain('data-factory="true"');
    expect(html).toContain("Завод");
    expect(html).toContain("data-field-object-capital");
    expect(html).toContain("30");
    expect(pageSrc).toContain("capital={farmCapital.juice}");
    expect(pageSrc).toContain("stage={factory.stage}");
    expect(artSrc).toContain("data-factory-stage");
    const stageHtml = renderToStaticMarkup(
      createElement(Factory, { onClick: () => {}, stage: 3 }),
    );
    expect(stageHtml).toContain('data-factory-stage="3"');
    expect(pageSrc).not.toContain('data-field-anim="water"');
    expect(pageSrc).not.toContain("water-drop");
    expect(pageSrc).not.toContain('data-field-anim="juice"');
    expect(pageSrc).not.toContain("factory-juice-collect-art");
    expect(cssSrc).toContain(
      "[data-v3-sky-factory-juice-gain] {\n  color: #e01018;",
    );
    expect(cssSrc).toMatch(/\.factory-coin-slot\s*\{[^}]*bottom:\s*2px/s);
    const factoryCoinStart = pageSrc.indexOf("key={`factory-coin-${i}`}");
    const factoryCoin = pageSrc.slice(
      factoryCoinStart,
      pageSrc.indexOf("</motion.div>", factoryCoinStart),
    );
    expect(factoryCoin).toContain("warehouse-reward-drop");
    expect(factoryCoin).toContain("WAREHOUSE_REWARD_DROP_Y");
    expect(factoryCoin).toContain("WAREHOUSE_REWARD_DROP_S");
    expect(factoryCoin).not.toContain('type: "spring"');
    expect(pageSrc).toContain('data-field-factory-juice-gain="true"');
    expect(pageSrc).toContain("reward-credit-plain--juice");
    expect(cssSrc).toContain(
      '[data-income-popup-host="factory"] {\n  translate: -50% calc(-100% - 28px);',
    );
    expect(pageSrc).toContain("data-income-popup-host={");
    expect(pageSrc).toContain(': rewardCoinHost');
    expect(pageSrc).toContain("factory-juice-collect.webp");
    expect(pageSrc).toContain("factoryJuiceCreditArtUrl");
    expect(pageSrc).toContain("measureFactoryJuiceCreditAnchor");
    expect(cssSrc).toContain(".reward-credit-plain--juice");
    expect(cssSrc).not.toContain(".factory-juice-collect-art");
    const withOverlay = renderToStaticMarkup(
      createElement(Factory, {
        onClick: () => {},
        overlay: createElement("div", { "data-field-anim": "water" }),
      }),
    );
    expect(withOverlay).toContain('data-field-anim="water"');
  });
});
