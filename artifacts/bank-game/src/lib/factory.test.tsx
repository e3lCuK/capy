import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import Factory from "@/components/Factory";

const root = resolve(__dirname, "..");
const pageSrc = readFileSync(resolve(root, "pages/GamePage.tsx"), "utf8");
const cssSrc = readFileSync(resolve(root, "bank.css"), "utf8");
const artSrc = readFileSync(resolve(root, "components/Factory.tsx"), "utf8");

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
    expect(artSrc).toContain("factory-field.png");
    expect(artSrc).toContain("Sawtooth roof");
    expect(artSrc).toContain("2×3");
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
    expect(pageSrc).toContain('data-field-anim="water"');
    expect(pageSrc).toContain("field-object-anim-layer--factory");
    expect(pageSrc).not.toMatch(
      /className="tree-anim-layer"[\s\S]*?water-drop/,
    );
    expect(cssSrc).toContain("waterDropOntoFactory");
    const withOverlay = renderToStaticMarkup(
      createElement(Factory, {
        onClick: () => {},
        overlay: createElement("div", { "data-field-anim": "water" }),
      }),
    );
    expect(withOverlay).toContain('data-field-anim="water"');
  });
});
