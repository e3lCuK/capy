import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import Dvorishche from "@/components/Dvorishche";

const root = resolve(__dirname, "..");
const pageSrc = readFileSync(resolve(root, "pages/GamePage.tsx"), "utf8");
const cssSrc = readFileSync(resolve(root, "bank.css"), "utf8");
const artSrc = readFileSync(resolve(root, "components/Dvorishche.tsx"), "utf8");

describe("Dvorishche on play field", () => {
  it("GamePage mounts the yard picture", () => {
    expect(pageSrc).toContain('from "@/components/Dvorishche"');
    expect(pageSrc).toContain("<Dvorishche");
  });

  it("CSS pins the yard to a fixed world X", () => {
    expect(cssSrc).toContain(".dvorishche-host");
    expect(cssSrc).toContain(".game-area--v3-roots .dvorishche-host");
    expect(cssSrc).toContain("--field-world-dvorishche-x");
    expect(cssSrc).toMatch(
      /\.dvorishche-host\s*\{[^}]*left:\s*calc\(var\(--field-world-dvorishche-x\)/s,
    );
    expect(cssSrc).toMatch(
      /\.dvorishche-host\s*\{[^}]*transform:\s*translateX\(-50%\)/s,
    );
    expect(cssSrc).toContain("--field-prop-inset");
    expect(cssSrc).toContain("--field-prop-gap");
  });

  it("yard is clickable; Metelka coin lands on the yard base", () => {
    expect(cssSrc).toContain(".dvorishche-coin-slot");
    expect(cssSrc).toMatch(/\.dvorishche-coin-slot\s*\{[^}]*width:\s*10px/s);
    expect(cssSrc).toMatch(/\.dvorishche-coin-slot\s*\{[^}]*bottom:\s*2px/s);
    expect(cssSrc).toMatch(/\.dvorishche-coin-slot\s*\{[^}]*left:\s*50%/s);
    expect(artSrc).toContain("onClick");
    expect(artSrc).toContain("button");
    expect(artSrc).not.toContain("field-caption-badge");
    expect(pageSrc).toContain('enterFieldMode("dvorishche")');
    expect(pageSrc).toContain('placement="dvorishche"');
    expect(pageSrc).toContain("Math.round(CARE_REWARD_TOKEN_RADIUS * 1.15)");
    expect(pageSrc).toContain("revealMetelkaRewardCoin()");
    expect(pageSrc).toContain('incomePopupPlaceRef.current === "dvorishche"');
    expect(pageSrc).toContain(".dvorishche-field-art");
    const html = renderToStaticMarkup(
      createElement(Dvorishche, { onClick: () => {} }),
    );
    expect(html).toContain('data-dvorishche-host="true"');
    expect(html).toContain('data-dvorishche="true"');
  });
});
