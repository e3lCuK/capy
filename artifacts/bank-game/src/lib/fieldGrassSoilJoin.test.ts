import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const here = __dirname;
const bgSrc = readFileSync(
  join(here, "../components/GameAreaBg.tsx"),
  "utf8",
);
const soilSrc = readFileSync(
  join(here, "../components/v2/UndergroundSoilArt.tsx"),
  "utf8",
);
const cssSrc = readFileSync(join(here, "../bank.css"), "utf8");

describe("grass band has no soil lip or join stroke", () => {
  it("paints the field from the sky fill and the world raster", () => {
    expect(bgSrc).toContain("world-ground.webp");
    expect(bgSrc).toContain('className="world-ground"');
    expect(bgSrc).not.toContain("game-area-bg-ground");
    expect(bgSrc).not.toContain("bg-surface-earth");
    expect(cssSrc).toContain(".game-area-bg-sky");
    expect(cssSrc).toMatch(/\.game-area-bg-sky\s*\{[\s\S]*?background:\s*#a0c250/);
    expect(cssSrc).toContain("--v3-field-lift: 72px");
    expect(bgSrc).not.toContain("GRASS_HORIZON");
    expect(bgSrc).not.toContain("GRASS_LAND");
    expect(bgSrc).not.toContain('M0,20 Q215,6 430,20');
    expect(bgSrc).not.toContain("bg-soil-lip");
    expect(bgSrc).not.toContain("bg-soil-join-line");
    expect(bgSrc).not.toContain("GROUND_JOIN_WAVE");
  });

  it("does not use a separately positioned join overlay", () => {
    expect(bgSrc).not.toContain('className="bg-soil-join"');
    expect(cssSrc).not.toMatch(/\.bg-soil-join\s*\{/);
    expect(cssSrc).not.toContain(".game-area--v3-roots .bg-soil-join");
  });

  it("keeps underground soil brown and off the grass join", () => {
    expect(soilSrc).toContain('fill="url(#v2-soil-body)"');
    expect(soilSrc).not.toContain("JOIN_Y");
    expect(soilSrc).not.toContain("#a0c250");
    expect(soilSrc).not.toContain("bg-soil-join-line");
  });
});
