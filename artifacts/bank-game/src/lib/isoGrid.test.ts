import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import IsoGridOverlay from "@/components/IsoGridOverlay";
import {
  FIELD_SLOT_CENTER,
  FIELD_VIEW_MOBILE,
  WORLD_HEIGHT,
  WORLD_WIDTH,
} from "@/lib/fieldWorld";
import {
  ISO_CELLS_ACROSS_FARM_SLOT,
  ISO_ORIGIN_BOTTOM,
  ISO_ORIGIN_WORLD_X,
  ISO_TILE_HEIGHT,
  ISO_TILE_WIDTH,
  GRID_CELL_DIAMOND_CLIP,
  GRID_CELL_FACE_ASPECT,
  GRID_PLATFORM_SCALE_Y,
  FIELD_PLATFORM_LIFT_PX,
  TRUE_ISO_FACE_ASPECT,
  buildIsoGridPath,
  gridPlatformArtStyle,
  gridPlatformFaceSize,
  gridPlatformScaleY,
  gridPlatformSourceSize,
  cellCenter,
  cellDiamond,
  cellToScreen,
  cellToWorld,
  objectWorldFromCell,
  worldPointToCss,
  worldToCell,
  nearestIsoCell,
} from "@/lib/isoGrid";
import {
  isIsoGridVisible,
  setIsoGridVisible,
} from "@/lib/isoGridDebug";
import { setIsoActiveGridVisible } from "@/lib/isoActiveZoneDebug";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..");
const pageSrc = readFileSync(join(root, "pages/GamePage.tsx"), "utf8");
const cssSrc = readFileSync(join(root, "bank.css"), "utf8");
const overlaySrc = readFileSync(
  join(root, "components/IsoGridOverlay.tsx"),
  "utf8",
);
const localPanelPath = join(here, "../local/debug-panel.tsx");
const localPanelPresent = existsSync(localPanelPath);
const localPanel = localPanelPresent ? readFileSync(localPanelPath, "utf8") : "";
const itPanel = it.skipIf(!localPanelPresent);

describe("isoGrid — 2:1 isometric cell space", () => {
  it("uses classic 2:1 diamonds sized for ~8–12 cells across the farm slot", () => {
    expect(ISO_TILE_WIDTH).toBe(48);
    expect(ISO_TILE_HEIGHT).toBe(24);
    expect(ISO_TILE_WIDTH / ISO_TILE_HEIGHT).toBe(2);
    expect(ISO_CELLS_ACROSS_FARM_SLOT).toBeCloseTo(
      FIELD_VIEW_MOBILE / ISO_TILE_WIDTH,
    );
    expect(ISO_CELLS_ACROSS_FARM_SLOT).toBeGreaterThanOrEqual(8);
    expect(ISO_CELLS_ACROSS_FARM_SLOT).toBeLessThanOrEqual(12);
  });

  it("pins (0, 0) to the farm-cluster center on the planting line", () => {
    expect(ISO_ORIGIN_WORLD_X).toBe(FIELD_SLOT_CENTER);
    expect(ISO_ORIGIN_BOTTOM).toBe(72);
    expect(cssSrc).toContain("--v3-field-lift: 72px");
    expect(cellToWorld(0, 0)).toEqual({
      x: FIELD_SLOT_CENTER,
      bottom: 72,
    });
    expect(cellCenter(0, 0)).toEqual(cellToWorld(0, 0));
  });

  it("maps +X down-right and +Y down-left with equal neighbor spacing", () => {
    const origin = cellToWorld(0, 0);
    const east = cellToWorld(1, 0);
    const westSouth = cellToWorld(0, 1);
    expect(east.x - origin.x).toBe(ISO_TILE_WIDTH / 2);
    expect(origin.bottom - east.bottom).toBe(ISO_TILE_HEIGHT / 2);
    expect(origin.x - westSouth.x).toBe(ISO_TILE_WIDTH / 2);
    expect(origin.bottom - westSouth.bottom).toBe(ISO_TILE_HEIGHT / 2);

    const distX = Math.hypot(east.x - origin.x, east.bottom - origin.bottom);
    const distY = Math.hypot(
      westSouth.x - origin.x,
      westSouth.bottom - origin.bottom,
    );
    expect(distX).toBeCloseTo(distY);
  });

  it("gives each cell a diamond with horizontal and vertical diagonals", () => {
    const d = cellDiamond(5, 3);
    expect(d.east.x - d.west.x).toBe(ISO_TILE_WIDTH);
    expect(d.east.bottom).toBe(d.west.bottom);
    expect(d.north.bottom - d.south.bottom).toBe(ISO_TILE_HEIGHT);
    expect(d.north.x).toBe(d.south.x);
    expect(d.north.x).toBe(cellCenter(5, 3).x);
  });

  it("round-trips cell ↔ world and seats objects at the cell center", () => {
    const world = objectWorldFromCell(5, 3);
    expect(world).toEqual(cellCenter(5, 3));
    const back = worldToCell(world);
    expect(back.x).toBeCloseTo(5);
    expect(back.y).toBeCloseTo(3);
    const offset = objectWorldFromCell(5, 3, { x: 0.25, y: -0.5 });
    expect(offset).toEqual(cellToWorld(5.25, 2.5));
    expect(nearestIsoCell(cellToWorld(5.4, 2.6))).toEqual({
      cellX: 5,
      cellY: 3,
    });
  });

  it("converts to screen space with camera crop", () => {
    const cameraX = 745;
    const viewHeight = 640;
    const cameraY = WORLD_HEIGHT - viewHeight;
    const screen = cellToScreen(0, 0, cameraX, viewHeight, cameraY);
    expect(screen.x).toBe(FIELD_SLOT_CENTER - cameraX);
    expect(screen.y).toBe(WORLD_HEIGHT - ISO_ORIGIN_BOTTOM - cameraY);
    expect(worldPointToCss(cellToWorld(2, 1))).toEqual({
      left: `calc(${cellToWorld(2, 1).x}px - var(--field-camera-x))`,
      bottom: `calc(${cellToWorld(2, 1).bottom}px + var(--field-world-y-shift))`,
    });
  });

  it("plants pad sprites with uniform size and no projection warp", () => {
    expect(GRID_CELL_FACE_ASPECT).toBeCloseTo(0.5);
    expect(TRUE_ISO_FACE_ASPECT).toBeCloseTo(1 / Math.sqrt(3));
    expect(GRID_PLATFORM_SCALE_Y).toBeCloseTo(
      (ISO_TILE_HEIGHT / ISO_TILE_WIDTH) * Math.sqrt(3),
    );
    expect(FIELD_PLATFORM_LIFT_PX).toBe(2);
    expect(FIELD_PLATFORM_LIFT_PX).toBeLessThanOrEqual(2);
    expect(FIELD_PLATFORM_LIFT_PX).toBeGreaterThanOrEqual(1);
    expect(gridPlatformScaleY(ISO_TILE_WIDTH, ISO_TILE_HEIGHT)).toBeCloseTo(1);
    expect(gridPlatformScaleY(Math.sqrt(3), 1)).toBeCloseTo(
      GRID_PLATFORM_SCALE_Y,
    );
    const source = gridPlatformSourceSize(2, 2);
    const face = gridPlatformFaceSize(2, 2);
    expect(face).toEqual({
      width: 2 * ISO_TILE_WIDTH,
      height: 2 * ISO_TILE_HEIGHT,
    });
    expect(source.width).toBe(face.width);
    expect(source.height * GRID_PLATFORM_SCALE_Y).toBeCloseTo(face.height);
    const art = gridPlatformArtStyle(
      {
        nativeWidth: 100,
        nativeHeight: 70,
        faceWidth: 100,
        faceCenterX: 50,
        faceCenterY: 50 / Math.sqrt(3),
      },
      2,
      2,
    );
    const scale = face.width / 100;
    expect(Number(art.left) + 50 * scale).toBeCloseTo(0);
    expect(Number(art.bottom)).toBeCloseTo(
      -(70 * scale - (50 / Math.sqrt(3)) * scale) + FIELD_PLATFORM_LIFT_PX,
    );
    expect(art.transform).toBe(`scaleY(${GRID_PLATFORM_SCALE_Y})`);
    expect(art.clipPath).toBeUndefined();
    expect(art.transform).not.toContain("scaleX");
    expect(art.transform).not.toContain("rotate");
    expect(GRID_CELL_DIAMOND_CLIP).toBe(
      "polygon(50% 0, 100% 50%, 50% 100%, 0 50%)",
    );
  });

  it("builds a world-width path of axis lines, not CSS-rotated squares", () => {
    const d = buildIsoGridPath(WORLD_HEIGHT);
    expect(d.startsWith("M")).toBe(true);
    expect(d).toContain("L");
    expect(overlaySrc).not.toContain("rotate(45");
    expect(overlaySrc).not.toContain("rotateZ");
    expect(cssSrc).not.toMatch(/\.iso-grid-overlay[^{]*\{[^}]*rotate\(/s);
  });
});

describe("isoGrid debug overlay wiring", () => {
  it("defaults off and unmounts the overlay when hidden", () => {
    setIsoGridVisible(false);
    setIsoActiveGridVisible(false);
    expect(isIsoGridVisible()).toBe(false);
    expect(renderToStaticMarkup(createElement(IsoGridOverlay))).toBe("");
  });

  it("GamePage mounts the overlay inside the play field", () => {
    expect(pageSrc).toContain('from "@/components/IsoGridOverlay"');
    expect(pageSrc).toContain("<IsoGridOverlay");
    expect(pageSrc.indexOf("<IsoGridOverlay")).toBeGreaterThan(
      pageSrc.indexOf("className={`game-area"),
    );
    expect(pageSrc.indexOf("<IsoGridOverlay")).toBeLessThan(
      pageSrc.indexOf("{false && showCompletionStage"),
    );
  });

  it("CSS pins the overlay to the 1920×1080 world and camera crop", () => {
    expect(cssSrc).toContain(".iso-grid-overlay");
    expect(cssSrc).toMatch(
      /\.iso-grid-overlay\s*\{[^}]*left:\s*calc\(0px - var\(--field-camera-x\)\)/s,
    );
    expect(cssSrc).toMatch(
      /\.iso-grid-overlay\s*\{[^}]*top:\s*calc\(0px - var\(--field-camera-y\)\)/s,
    );
    expect(cssSrc).toMatch(
      /\.iso-grid-overlay\s*\{[^}]*pointer-events:\s*none/s,
    );
    expect(cssSrc).toContain("width: var(--field-world-width)");
    expect(cssSrc).toContain("height: var(--field-world-height)");
    expect(cssSrc).toContain(".iso-grid-overlay-path");
    expect(WORLD_WIDTH).toBe(1920);
    expect(WORLD_HEIGHT).toBe(1080);
  });

  itPanel("debug panel has a Сетка toggle", () => {
    expect(localPanel).toContain("Сетка");
    expect(localPanel).toContain("setIsoGridVisible");
    expect(localPanel).toContain('data-debug-iso-grid="true"');
  });
});
