import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import GameAreaBg from "@/components/GameAreaBg";
import {
  WORLD_HEIGHT,
  WORLD_WIDTH,
  fieldCameraStart,
  worldToViewport,
} from "./fieldWorld";

const here = dirname(fileURLToPath(import.meta.url));
const cssSrc = readFileSync(join(here, "../bank.css"), "utf8");
const pageSrc = readFileSync(join(here, "../pages/GamePage.tsx"), "utf8");
const bgSrc = readFileSync(join(here, "../components/GameAreaBg.tsx"), "utf8");

describe("WORLD ground raster — one 1920×1080 image", () => {
  it("keeps the fixed world size and existing camera formula", () => {
    expect(WORLD_WIDTH).toBe(1920);
    expect(WORLD_HEIGHT).toBe(1080);
    expect(bgSrc).toContain("WORLD_WIDTH");
    expect(bgSrc).toContain("WORLD_HEIGHT");
    expect(bgSrc).toContain("world-ground.webp");
    expect(bgSrc).toContain('className="world-ground"');
    expect(bgSrc).toContain('className="world-ground-art"');
    expect(bgSrc).toContain("width={WORLD_WIDTH}");
    expect(bgSrc).toContain("height={WORLD_HEIGHT}");
    expect(existsSync(join(here, "../assets/world-ground.webp"))).toBe(true);
    expect(pageSrc).toContain("<GameAreaBg");
    expect(pageSrc.indexOf("<GameAreaBg")).toBeLessThan(
      pageSrc.indexOf("<IsoGridOverlay"),
    );
  });

  it("pins the image to WORLD (0,0)…(1920,1080) via world − camera", () => {
    expect(cssSrc).toContain(".world-ground");
    expect(cssSrc).toContain(".world-ground-art");
    expect(cssSrc).toMatch(
      /\.world-ground\s*\{[^}]*left:\s*calc\(0px - var\(--field-camera-x\)\)/s,
    );
    expect(cssSrc).toMatch(
      /\.world-ground\s*\{[^}]*top:\s*calc\(0px - var\(--field-camera-y\)\)/s,
    );
    expect(cssSrc).toMatch(
      /\.world-ground\s*\{[^}]*width:\s*var\(--field-world-width\)/s,
    );
    expect(cssSrc).toMatch(
      /\.world-ground\s*\{[^}]*height:\s*var\(--field-world-height\)/s,
    );
    expect(cssSrc).toMatch(
      /\.world-ground-art\s*\{[^}]*width:\s*var\(--field-world-width\)/s,
    );
    expect(cssSrc).toMatch(
      /\.world-ground-art\s*\{[^}]*height:\s*var\(--field-world-height\)/s,
    );
    expect(cssSrc).not.toMatch(/\.world-ground[^{]*\{[^}]*background-repeat/s);
    expect(cssSrc).not.toMatch(/\.world-ground-art[^{]*\{[^}]*repeat/s);
    expect(bgSrc).not.toContain("backgroundRepeat");
    expect(bgSrc).not.toContain("background-repeat");

    const origin = { x: 0, y: 0 };
    const corner = { x: WORLD_WIDTH, y: WORLD_HEIGHT };
    expect(worldToViewport(origin, { x: 0, y: 0 })).toEqual({ x: 0, y: 0 });
    expect(worldToViewport(corner, { x: 0, y: 0 })).toEqual({
      x: WORLD_WIDTH,
      y: WORLD_HEIGHT,
    });
    const panned = worldToViewport(origin, { x: 240, y: 180 });
    expect(panned).toEqual({ x: -240, y: -180 });
    expect(worldToViewport(corner, { x: 240, y: 180 })).toEqual({
      x: WORLD_WIDTH - 240,
      y: WORLD_HEIGHT - 180,
    });

    const mobile = fieldCameraStart(430, 800);
    expect(worldToViewport(origin, mobile)).toEqual({
      x: -mobile.x,
      y: -mobile.y,
    });
    const wide = fieldCameraStart(2560, 1440);
    expect(wide).toEqual({ x: 0, y: 0 });
    expect(worldToViewport(origin, wide)).toEqual({ x: 0, y: 0 });
  });

  it("stays under the iso grid and does not stretch with the viewport", () => {
    expect(cssSrc).toMatch(/\.world-ground\s*\{[^}]*z-index:\s*1/s);
    expect(cssSrc).toMatch(/\.iso-grid-overlay\s*\{[^}]*z-index:\s*88/s);
    expect(cssSrc).not.toMatch(/\.world-ground\s*\{[^}]*width:\s*100%/s);
    expect(cssSrc).not.toMatch(/\.world-ground\s*\{[^}]*height:\s*100%/s);
    expect(cssSrc).not.toMatch(/\.world-ground\s*\{[^}]*inset:\s*0/s);
    expect(cssSrc).toContain("max-width: none !important");
    const html = renderToStaticMarkup(createElement(GameAreaBg));
    expect(html).toContain('data-world-ground="true"');
    expect(html).toContain("world-ground.webp");
    expect(html).toContain(`width="${WORLD_WIDTH}"`);
    expect(html).toContain(`height="${WORLD_HEIGHT}"`);
  });
});
