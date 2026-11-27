import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it } from "vitest";
import Mountain from "@/components/Mountain";
import MountainDebugOverlay from "@/components/MountainDebugOverlay";
import {
  MOUNTAIN_SCALE,
  MOUNTAIN_WORLD_ANCHOR,
  fieldObjectAnchor,
} from "@/lib/fieldIsoObjects";
import {
  WORLD_HEIGHT,
  WORLD_WIDTH,
  fieldCameraStart,
  worldToViewport,
} from "@/lib/fieldWorld";
import {
  isMountainDebugVisible,
  setMountainDebugVisible,
} from "@/lib/mountainDebug";
import {
  boxIntersectsViewport,
  boxIntersectsWorld,
  mountainImageWorldBox,
  mountainWorldAnchorTopLeft,
  mountainWrapWorldBox,
} from "@/lib/mountainDebugLayout";
import { MOUNTAIN_DISPLAY_SIZE, MOUNTAIN_VISUAL_OFFSET } from "@/lib/mountainFieldArt";

const here = dirname(fileURLToPath(import.meta.url));
const cssSrc = readFileSync(join(here, "../bank.css"), "utf8");
const pageSrc = readFileSync(join(here, "../pages/GamePage.tsx"), "utf8");
const localPanelPath = join(here, "../local/debug-panel.tsx");
const localPanelPresent = existsSync(localPanelPath);
const localPanel = localPanelPresent ? readFileSync(localPanelPath, "utf8") : "";
const itPanel = it.skipIf(!localPanelPresent);

afterEach(() => {
  setMountainDebugVisible(false);
});

describe("mountain render diagnosis", () => {
  it("does not move WORLD, camera API, mountain scale, or the world-corner anchor", () => {
    expect(WORLD_WIDTH).toBe(1920);
    expect(WORLD_HEIGHT).toBe(1080);
    expect(MOUNTAIN_SCALE).toBe(0.6);
    expect(MOUNTAIN_DISPLAY_SIZE).toEqual([384, 330]);
    expect(MOUNTAIN_WORLD_ANCHOR).toEqual({
      x: WORLD_WIDTH,
      bottom: WORLD_HEIGHT,
    });
    expect(fieldObjectAnchor("mountain")).toEqual(MOUNTAIN_WORLD_ANCHOR);
    expect(mountainWorldAnchorTopLeft()).toEqual({ x: 1920, y: 0 });
  });

  it("mountain overlay is off by default", () => {
    expect(isMountainDebugVisible()).toBe(false);
    expect(pageSrc).toContain("MountainDebugOverlay");
    expect(renderToStaticMarkup(createElement(MountainDebugOverlay, {
      cameraX: 0,
      cameraY: 0,
    }))).toBe("");
    expect(renderToStaticMarkup(createElement(Mountain))).not.toContain(
      "ANCHOR MINE",
    );
  });

  itPanel("debug panel has no mountain diagnosis", () => {
    expect(localPanel).not.toContain("Диагностика горы");
    expect(localPanel).not.toContain("setMountainDebugVisible");
    expect(localPanel).not.toContain('data-debug-mountain="true"');
  });

  it("when enabled, shows WORLD bounds, corner (1920,0), wrap bbox, and screen labels", () => {
    setMountainDebugVisible(true);
    const html = renderToStaticMarkup(
      createElement(MountainDebugOverlay, {
        cameraX: 240,
        cameraY: 180,
        viewWidth: 1440,
        viewHeight: 585,
      }),
    );
    expect(html).toContain('data-mountain-debug-world="true"');
    expect(html).toContain('data-mountain-debug-hud="true"');
    expect(html).toContain("WORLD: 1920, 0");
    expect(html).toContain("visual offset: -192, 330");
    expect(html).toContain("SCREEN: 1680, -180");
    expect(html).toContain("ANCHOR MINE");
    expect(html).toContain("WRAP ∩ WORLD: ДА");
    expect(html).toContain("cameraX: 240 cameraY: 180");
    expect(html).toContain("viewport: 1440×585");
    const mountainHtml = renderToStaticMarkup(createElement(Mountain));
    expect(mountainHtml).toContain('data-mountain-debug-anchor="true"');
    expect(mountainHtml).toContain("ANCHOR MINE");
    expect(cssSrc).toContain(".mountain-debug-world");
    expect(cssSrc).toContain(
      "left: calc(0px - var(--field-camera-x))",
    );
    expect(cssSrc).not.toMatch(
      /\.mountain-host\s*\{[^}]*right:\s*0/,
    );
    setMountainDebugVisible(false);
    expect(
      renderToStaticMarkup(
        createElement(MountainDebugOverlay, { cameraX: 0, cameraY: 0 }),
      ),
    ).toBe("");
  });

  it("visual offset keeps the WORLD anchor and seats the wrap inside WORLD", () => {
    expect(MOUNTAIN_VISUAL_OFFSET).toEqual({ x: -192, y: 330 });
    expect(mountainWorldAnchorTopLeft()).toEqual({ x: 1920, y: 0 });
    const wrap = mountainWrapWorldBox();
    const image = mountainImageWorldBox();
    expect(wrap).toEqual({
      left: 1536,
      top: 0,
      right: 1920,
      bottom: 330,
      width: 384,
      height: 330,
    });
    expect(boxIntersectsWorld(wrap)).toBe(true);
    expect(wrap.left).toBeGreaterThanOrEqual(0);
    expect(wrap.right).toBeLessThanOrEqual(WORLD_WIDTH);
    expect(wrap.top).toBeGreaterThanOrEqual(0);
    expect(wrap.bottom).toBeLessThanOrEqual(WORLD_HEIGHT);
    expect(image.bottom).toBeLessThan(WORLD_HEIGHT);

    const world = { x: 1920, y: 0 };
    const farm = fieldCameraStart(1440, 900);
    expect(farm).toEqual({ x: 240, y: 90 });
    expect(worldToViewport(world, farm)).toEqual({ x: 1680, y: -90 });

    const corner = { x: WORLD_WIDTH - 1440, y: 0 };
    expect(worldToViewport(world, corner)).toEqual({ x: 1440, y: 0 });
    expect(boxIntersectsViewport(wrap, corner, 1440, 900)).toBe(true);

    const away = { x: corner.x - 120, y: 80 };
    const atCorner = worldToViewport({ x: wrap.left, y: wrap.top }, corner);
    const panned = worldToViewport({ x: wrap.left, y: wrap.top }, away);
    expect(panned).toEqual({ x: atCorner.x + 120, y: atCorner.y - 80 });
  });

  it("top-right camera clamp puts the mountain wrap in the viewport", () => {
    const viewW = 1440;
    const viewH = 585;
    const wrap = mountainWrapWorldBox();
    const farm = fieldCameraStart(viewW, viewH);
    expect(farm.y).toBe((WORLD_HEIGHT - viewH) / 2);
    const topRight = { x: WORLD_WIDTH - viewW, y: 0 };
    expect(boxIntersectsViewport(wrap, topRight, viewW, viewH)).toBe(true);
    const wrapScreen = worldToViewport({ x: wrap.left, y: wrap.top }, topRight);
    expect(wrapScreen.y).toBeGreaterThanOrEqual(0);
    expect(wrapScreen.y + wrap.height).toBeLessThanOrEqual(viewH);
    setMountainDebugVisible(true);
    const html = renderToStaticMarkup(
      createElement(MountainDebugOverlay, {
        cameraX: topRight.x,
        cameraY: topRight.y,
        viewWidth: viewW,
        viewHeight: viewH,
      }),
    );
    expect(html).toContain("cameraX: 480 cameraY: 0");
    expect(html).toContain("WRAP ∩ VIEW: ДА");
    expect(html).toContain("WORLD view: 480,0 → 1920,585 (1440×585)");
  });
});
