import { createElement } from "react";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import SkyEconomyCloud from "@/components/v2/SkyEconomyCloud";

const here = dirname(fileURLToPath(import.meta.url));
const cloudSrc = readFileSync(join(here, "./SkyEconomyCloud.tsx"), "utf8");
const cssSrc = readFileSync(join(here, "../../bank.css"), "utf8");

describe("SkyEconomyCloud", () => {
  it("paints a dilated silhouette, not lobe strokes", () => {
    expect(cloudSrc).toContain('EDGE = "#7a8fa0"');
    expect(cloudSrc).toContain('FILL = "#ffffff"');

    const html = renderToStaticMarkup(createElement(SkyEconomyCloud));
    expect(html).toContain('data-v3-sky-cloud="true"');
    expect(html).toContain('data-v3-sky-cloud-fill="true"');
    expect(html).toContain('data-v3-sky-cloud-rim="true"');
    expect(html).toContain("#7a8fa0");
    expect(html).toContain("#ffffff");
    expect(html).toContain("feMorphology");
    expect(html).toContain('operator="dilate"');
    expect(html).not.toContain('data-v3-sky-cloud-stroke="true"');
    expect(html).not.toContain('stroke="#7a8fa0"');
    expect(html).not.toContain("vectorEffect");
  });

  it("CSS uses one fixed cloud box on every field object", () => {
    expect(cssSrc).toMatch(
      /\.game-area--v3-roots \.v3-sky-row \.v3-sky-cloud\s*\{[\s\S]*?z-index:\s*0/,
    );
    expect(cssSrc).toMatch(
      /--v3-sky-hud-width:\s*340px/,
    );
    expect(cssSrc).toMatch(
      /--v3-sky-hud-height:\s*72px/,
    );
    expect(cssSrc).toMatch(
      /\.game-area--v3-roots \.v3-sky-row \.v3-sky-cloud\s*\{[\s\S]*?width:\s*calc\(var\(--v3-sky-hud-width\) \+ var\(--v3-sky-cloud-pad-x\)\)/,
    );
    expect(cssSrc).toMatch(
      /\.game-area--v3-roots \.v3-sky-row \.v3-sky-cloud\s*\{[\s\S]*?height:\s*calc\(var\(--v3-sky-hud-height\) \+ var\(--v3-sky-cloud-pad-y\)\)/,
    );
    expect(cssSrc).toMatch(
      /\.game-area--v3-roots \.v3-sky-hud-panel\s*\{[\s\S]*?width:\s*var\(--v3-sky-hud-width\)/,
    );
    expect(cssSrc).toMatch(
      /\.game-area--v3-roots \.v3-sky-hud-panel\s*\{[\s\S]*?height:\s*var\(--v3-sky-hud-height\)/,
    );
    expect(cssSrc).not.toMatch(
      /\.v3-sky-row\[data-v3-sky-vault="true"\] \.v3-sky-cloud/,
    );
    expect(cssSrc).not.toMatch(
      /\.v3-sky-cloud\s*\{[\s\S]*?height:\s*min\(340px/,
    );
  });
});
