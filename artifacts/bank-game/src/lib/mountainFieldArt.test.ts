import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import Mountain from "@/components/Mountain";
import {
  FIELD_ISO_OBJECTS,
  MOUNTAIN_SCALE,
  MOUNTAIN_WORLD_ANCHOR,
  fieldObjectAnchor,
} from "@/lib/fieldIsoObjects";
import {
  FIELD_WORLD_X,
  WORLD_HEIGHT,
  WORLD_WIDTH,
  fieldCameraStart,
  worldToViewport,
} from "./fieldWorld";
import { cellCenter, nearestIsoCell, worldToCell } from "./isoGrid";
import {
  MOUNTAIN_DISPLAY_SIZE,
  MOUNTAIN_FIELD_ASSET,
  MOUNTAIN_VISUAL_OFFSET,
  mountainFieldArtImageStyle,
  mountainFieldArtScale,
} from "./mountainFieldArt";

const here = dirname(fileURLToPath(import.meta.url));
const cssSrc = readFileSync(join(here, "../bank.css"), "utf8");
const pageSrc = readFileSync(join(here, "../pages/GamePage.tsx"), "utf8");

describe("field mountain raster", () => {
  it("plants the asset feet on WORLD top-right via existing iso conversion", () => {
    expect(MOUNTAIN_DISPLAY_SIZE).toEqual([384, 330]);
    expect(MOUNTAIN_SCALE).toBe(0.6);
    expect(MOUNTAIN_WORLD_ANCHOR).toEqual({
      x: WORLD_WIDTH,
      bottom: WORLD_HEIGHT,
    });
    const fromWorld = nearestIsoCell(MOUNTAIN_WORLD_ANCHOR);
    expect(FIELD_ISO_OBJECTS.mountain).toEqual({
      cellX: fromWorld.cellX,
      cellY: fromWorld.cellY,
      artBackCells: 0,
    });
    expect(FIELD_ISO_OBJECTS.mountain).not.toMatchObject({
      cellX: -10,
      cellY: -16,
    });
    expect(cellCenter(fromWorld.cellX, fromWorld.cellY)).toEqual(
      MOUNTAIN_WORLD_ANCHOR,
    );
    expect(worldToCell(MOUNTAIN_WORLD_ANCHOR)).toEqual({
      x: fromWorld.cellX,
      y: fromWorld.cellY,
    });
    expect(FIELD_ISO_OBJECTS.tree).toMatchObject({ cellX: -22, cellY: -18 });
    expect(FIELD_ISO_OBJECTS.dvorishche).toMatchObject({
      cellX: -17,
      cellY: -23,
    });
    const [boxW, boxH] = MOUNTAIN_DISPLAY_SIZE;
    const asset = MOUNTAIN_FIELD_ASSET;
    const style = mountainFieldArtImageStyle();
    const scale = mountainFieldArtScale();
    expect(Number(style.left) + asset.baseX * scale).toBeCloseTo(boxW / 2, 5);
    expect(Number(style.top) + asset.baseY * scale).toBeCloseTo(boxH, 5);
    const anchor = fieldObjectAnchor("mountain");
    expect(anchor).toEqual(MOUNTAIN_WORLD_ANCHOR);
    expect(anchor.x).toBe(FIELD_WORLD_X.mountain);
    expect(anchor.x).toBe(WORLD_WIDTH);
    expect(anchor.bottom).toBe(WORLD_HEIGHT);
    expect(MOUNTAIN_VISUAL_OFFSET).toEqual({ x: -192, y: 330 });
  });

  it("uses world − camera, not the viewport corner", () => {
    expect(pageSrc).toContain("<Mountain");
    expect(pageSrc).toContain('from "@/components/Mountain"');
    expect(cssSrc).toContain(".mountain-field-art");
    expect(cssSrc).toContain("max-width: none !important");
    expect(cssSrc).toContain(
      "calc(var(--field-world-mountain-x) - var(--field-camera-x))",
    );
    expect(cssSrc).toMatch(
      /\.mountain-host\s*\{[\s\S]*?bottom:\s*calc\(var\(--field-iso-mountain-bottom\) \+ var\(--field-world-y-shift\)\)/,
    );
    expect(cssSrc).not.toMatch(/\.mountain-host\s*\{[^}]*right:\s*0/);
    expect(cssSrc).not.toMatch(/\.mountain-host\s*\{[^}]*top:\s*0/);
    expect(cssSrc).not.toMatch(/\.mountain-host\s*\{[^}]*position:\s*fixed/);
    expect(cssSrc).not.toMatch(/\.mountain-host\s*\{[^}]*position:\s*sticky/);
    expect(cssSrc).toMatch(
      /\.mountain-art-wrap\s*\{[\s\S]*?translate\(\s*var\(--field-mountain-visual-x/,
    );
    expect(
      existsSync(join(here, "../assets/mountain-field.png")),
    ).toBe(true);
    const html = renderToStaticMarkup(createElement(Mountain));
    expect(html).toContain('data-mountain-host="true"');
    expect(html).toContain('data-iso-object="mountain"');
    expect(html).toContain("mountain-field.png");
    const world = { x: WORLD_WIDTH, y: 0 };
    const atOrigin = worldToViewport(world, { x: 0, y: 0 });
    const panned = worldToViewport(world, { x: 240, y: 180 });
    expect(atOrigin).toEqual({ x: WORLD_WIDTH, y: 0 });
    expect(panned).toEqual({ x: WORLD_WIDTH - 240, y: -180 });
    expect(world).toEqual({ x: WORLD_WIDTH, y: 0 });

    const farmCam = fieldCameraStart(1440, 900);
    const farmScreen = worldToViewport(world, farmCam);
    expect(farmScreen.x).toBeGreaterThan(1440);
    expect(farmScreen.y).toBeLessThan(0);

    const topRightCam = { x: WORLD_WIDTH - 1440, y: 0 };
    const cornerScreen = worldToViewport(world, topRightCam);
    expect(cornerScreen).toEqual({ x: 1440, y: 0 });
  });
});
