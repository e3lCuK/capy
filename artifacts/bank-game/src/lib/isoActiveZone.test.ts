import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import IsoGridOverlay from "@/components/IsoGridOverlay";
import { FIELD_ISO_OBJECTS } from "@/lib/fieldIsoObjects";
import {
  WORLD_HEIGHT,
  WORLD_WIDTH,
  fieldCameraStart,
  worldToViewport,
} from "@/lib/fieldWorld";
import { cellCenter, cellToWorld } from "@/lib/isoGrid";
import {
  ACTIVE_ZONE_CENTER,
  ACTIVE_ZONE_MANHATTAN_CAP,
  ACTIVE_ZONE_RADIUS,
  OUTER_PROP_RADIUS,
  activeZoneStats,
  buildActiveZoneOverlayPaths,
  isCellActive,
  isOuterGrassCell,
  isSideGrassCell,
  isWorldCell,
} from "@/lib/isoActiveZone";
import {
  isIsoActiveGridVisible,
  setIsoActiveGridVisible,
} from "@/lib/isoActiveZoneDebug";
import { setIsoGridVisible } from "@/lib/isoGridDebug";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..");
const cssSrc = readFileSync(join(root, "bank.css"), "utf8");
const overlaySrc = readFileSync(
  join(root, "components/IsoGridOverlay.tsx"),
  "utf8",
);
const zoneSrc = readFileSync(join(root, "lib/isoActiveZone.ts"), "utf8");
const localPanelPath = join(here, "../local/debug-panel.tsx");
const localPanelPresent = existsSync(localPanelPath);
const localPanel = localPanelPresent ? readFileSync(localPanelPath, "utf8") : "";
const itPanel = it.skipIf(!localPanelPresent);

describe("iso active zone — cell-space octagon", () => {
  it("keeps WORLD, radius, and center on the existing iso grid", () => {
    expect(WORLD_WIDTH).toBe(1920);
    expect(WORLD_HEIGHT).toBe(1080);
    expect(ACTIVE_ZONE_RADIUS).toBe(16);
    expect(OUTER_PROP_RADIUS).toBe(ACTIVE_ZONE_RADIUS + 6);
    expect(ACTIVE_ZONE_MANHATTAN_CAP).toBe(
      Math.floor(ACTIVE_ZONE_RADIUS * Math.SQRT2),
    );
    expect(ACTIVE_ZONE_CENTER).toEqual({ cellX: -19, cellY: -19 });
    expect(zoneSrc).toContain("export const ACTIVE_ZONE_RADIUS");
    const farmCenter = cellCenter(
      ACTIVE_ZONE_CENTER.cellX,
      ACTIVE_ZONE_CENTER.cellY,
    );
    expect(farmCenter.x).toBe(WORLD_WIDTH / 2);
    expect(overlaySrc).not.toContain("<circle");
    expect(overlaySrc).not.toContain("<ellipse");
    expect(overlaySrc).toContain("buildActiveZoneOverlayPaths");
  });

  it("marks whole cells active via isCellActive, not pixel hits", () => {
    const { cellX: cx, cellY: cy } = ACTIVE_ZONE_CENTER;
    expect(isCellActive(cx, cy)).toBe(true);
    expect(isCellActive(cx + ACTIVE_ZONE_RADIUS, cy)).toBe(true);
    expect(isCellActive(cx, cy + ACTIVE_ZONE_RADIUS)).toBe(true);
    expect(isCellActive(cx + ACTIVE_ZONE_RADIUS + 1, cy)).toBe(false);
    expect(isOuterGrassCell(cx + ACTIVE_ZONE_RADIUS + 1, cy)).toBe(true);
    expect(isOuterGrassCell(cx, cy)).toBe(false);
    expect(isSideGrassCell(cx, cy)).toBe(false);
    expect(isSideGrassCell(cx + OUTER_PROP_RADIUS, cy)).toBe(true);
    expect(
      isCellActive(cx + ACTIVE_ZONE_RADIUS, cy + ACTIVE_ZONE_RADIUS),
    ).toBe(false);
    for (const id of ["tree", "vault", "warehouse", "factory", "dvorishche"] as const) {
      const seat = FIELD_ISO_OBJECTS[id];
      expect(isCellActive(seat.cellX, seat.cellY)).toBe(true);
    }
    expect(
      isCellActive(
        FIELD_ISO_OBJECTS.mountain.cellX,
        FIELD_ISO_OBJECTS.mountain.cellY,
      ),
    ).toBe(false);
    expect(
      isCellActive(FIELD_ISO_OBJECTS.pier.cellX, FIELD_ISO_OBJECTS.pier.cellY),
    ).toBe(false);
    expect(FIELD_ISO_OBJECTS.tree).toEqual({
      cellX: -18,
      cellY: -19,
      artBackCells: 0,
    });
    expect(cellToWorld(-18, -19)).toEqual({ x: 984, bottom: 516 });
  });

  it("does not change with camera or viewport size", () => {
    const probe = {
      cellX: ACTIVE_ZONE_CENTER.cellX + 4,
      cellY: ACTIVE_ZONE_CENTER.cellY - 3,
    };
    const before = isCellActive(probe.cellX, probe.cellY);
    const mobile = fieldCameraStart(430, 800);
    const wide = fieldCameraStart(2560, 1440);
    const world = cellCenter(probe.cellX, probe.cellY);
    worldToViewport({ x: world.x, y: WORLD_HEIGHT - world.bottom }, mobile);
    worldToViewport({ x: world.x, y: WORLD_HEIGHT - world.bottom }, wide);
    expect(isCellActive(probe.cellX, probe.cellY)).toBe(before);
    expect(wide).toEqual({ x: 0, y: 0 });
    expect(WORLD_WIDTH).toBe(1920);
  });

  it("counts world cells and paints diamonds for debug", () => {
    const stats = activeZoneStats();
    expect(stats.active).toBeGreaterThan(200);
    expect(stats.inactive).toBeGreaterThan(stats.active);
    expect(isWorldCell(ACTIVE_ZONE_CENTER.cellX, ACTIVE_ZONE_CENTER.cellY)).toBe(
      true,
    );
    const paths = buildActiveZoneOverlayPaths(WORLD_HEIGHT);
    expect(paths.active.startsWith("M")).toBe(true);
    expect(paths.active).toContain("Z");
    expect(paths.inactive.startsWith("M")).toBe(true);
    expect(paths.outline.startsWith("M")).toBe(true);
    expect(paths.active).not.toContain("A");
    expect(cssSrc).toContain(".iso-active-grid-active");
    expect(cssSrc).toContain(".iso-active-grid-inactive");
    expect(cssSrc).toContain(".iso-active-grid-outline");
  });
});

describe("iso active grid debug wiring", () => {
  it("defaults off and mounts with the existing world overlay", () => {
    setIsoGridVisible(false);
    setIsoActiveGridVisible(false);
    expect(isIsoActiveGridVisible()).toBe(false);
    expect(renderToStaticMarkup(createElement(IsoGridOverlay))).toBe("");
    setIsoActiveGridVisible(true);
    const html = renderToStaticMarkup(createElement(IsoGridOverlay));
    expect(html).toContain('data-iso-active-grid="true"');
    expect(html).toContain("iso-active-grid-active");
    expect(html).toContain("iso-active-grid-inactive");
    expect(html).toContain("iso-active-grid-outline");
    expect(html).not.toContain("<circle");
    setIsoActiveGridVisible(false);
  });

  itPanel("debug panel has Active Grid + cell counts", () => {
    expect(localPanel).toContain("Активная зона");
    expect(localPanel).toContain("setIsoActiveGridVisible");
    expect(localPanel).toContain('data-debug-active-grid="true"');
    expect(localPanel).toContain("Активные ячейки:");
    expect(localPanel).toContain("Неактивные ячейки:");
    expect(localPanel).not.toContain("Активная зона:");
  });
});
