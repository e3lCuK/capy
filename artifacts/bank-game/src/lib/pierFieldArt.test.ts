import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import Pier from "@/components/Pier";
import {
  FIELD_ISO_OBJECTS,
  PIER_SCALE,
  PIER_WORLD_ANCHOR,
  fieldObjectAnchor,
} from "@/lib/fieldIsoObjects";
import { FIELD_WORLD_X, WORLD_HEIGHT, WORLD_WIDTH, worldToViewport } from "./fieldWorld";
import { cellCenter, nearestIsoCell } from "./isoGrid";
import {
  PIER_DISPLAY_SIZE,
  PIER_FIELD_ASSET,
  PIER_VISUAL_OFFSET,
  pierFieldArtImageStyle,
  pierFieldArtScale,
} from "./pierFieldArt";

const here = dirname(fileURLToPath(import.meta.url));
const cssSrc = readFileSync(join(here, "../bank.css"), "utf8");
const pageSrc = readFileSync(join(here, "../pages/GamePage.tsx"), "utf8");

describe("field pier raster", () => {
  it("plants on WORLD bottom-left via existing iso conversion", () => {
    expect(PIER_DISPLAY_SIZE).toEqual([384, 330]);
    expect(PIER_SCALE).toBe(0.6);
    expect(PIER_VISUAL_OFFSET).toEqual({ x: 192, y: 0 });
    expect(PIER_WORLD_ANCHOR).toEqual({ x: 0, bottom: 0 });
    const fromWorld = nearestIsoCell(PIER_WORLD_ANCHOR);
    expect(FIELD_ISO_OBJECTS.pier).toEqual({
      cellX: fromWorld.cellX,
      cellY: fromWorld.cellY,
      artBackCells: 0,
    });
    expect(cellCenter(fromWorld.cellX, fromWorld.cellY)).toEqual(PIER_WORLD_ANCHOR);
    expect(FIELD_ISO_OBJECTS.tree).toMatchObject({ cellX: -18, cellY: -19 });
    expect(FIELD_ISO_OBJECTS.mountain).not.toMatchObject({
      cellX: fromWorld.cellX,
      cellY: fromWorld.cellY,
    });
    const [boxW, boxH] = PIER_DISPLAY_SIZE;
    const asset = PIER_FIELD_ASSET;
    const style = pierFieldArtImageStyle();
    const scale = pierFieldArtScale();
    expect(Number(style.left) + asset.baseX * scale).toBeCloseTo(boxW / 2, 5);
    expect(Number(style.top) + asset.baseY * scale).toBeCloseTo(boxH, 5);
    const anchor = fieldObjectAnchor("pier");
    expect(anchor).toEqual(PIER_WORLD_ANCHOR);
    expect(anchor.x).toBe(FIELD_WORLD_X.pier);
    expect(anchor.x).toBe(0);
    expect(anchor.bottom).toBe(0);
  });

  it("uses world − camera, not the viewport corner", () => {
    expect(pageSrc).toContain("<Pier");
    expect(pageSrc).toContain('from "@/components/Pier"');
    expect(cssSrc).toContain(".pier-field-art");
    expect(cssSrc).toContain(
      "calc(var(--field-world-pier-x) - var(--field-camera-x))",
    );
    expect(cssSrc).toMatch(
      /\.pier-host\s*\{[\s\S]*?bottom:\s*calc\(var\(--field-iso-pier-bottom\) \+ var\(--field-world-y-shift\)\)/,
    );
    expect(cssSrc).not.toMatch(/\.pier-host\s*\{[^}]*right:\s*0/);
    expect(cssSrc).not.toMatch(/\.pier-host\s*\{[^}]*left:\s*0/);
    expect(cssSrc).not.toMatch(/\.pier-host\s*\{[^}]*position:\s*fixed/);
    expect(cssSrc).toMatch(
      /\.pier-art-wrap\s*\{[\s\S]*?translate\(\s*var\(--field-pier-visual-x/,
    );
    expect(existsSync(join(here, "../assets/pier-field.webp"))).toBe(true);
    const html = renderToStaticMarkup(createElement(Pier));
    expect(html).toContain('data-pier-host="true"');
    expect(html).toContain('data-iso-object="pier"');
    expect(html).toContain("pier-field.webp");
    const world = { x: 0, y: WORLD_HEIGHT };
    const atOrigin = worldToViewport(world, { x: 0, y: 0 });
    const panned = worldToViewport(world, { x: 240, y: 180 });
    expect(atOrigin).toEqual({ x: 0, y: WORLD_HEIGHT });
    expect(panned).toEqual({ x: -240, y: WORLD_HEIGHT - 180 });
    expect(world).toEqual({ x: 0, y: WORLD_HEIGHT });
  });
});
