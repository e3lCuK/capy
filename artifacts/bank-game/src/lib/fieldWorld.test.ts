import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import {
  FIELD_DESKTOP_MQ,
  FIELD_SLOT_CENTER,
  FIELD_SLOT_LEFT,
  FIELD_VIEW_MOBILE,
  FIELD_WORLD_HEIGHT,
  FIELD_WORLD_WIDTH,
  FIELD_WORLD_X,
  WORLD_BOTTOM,
  WORLD_HEIGHT,
  WORLD_LEFT,
  WORLD_RIGHT,
  WORLD_SAFE_MARGIN,
  WORLD_TOP,
  WORLD_WIDTH,
  cameraViewWorldRect,
  clampFieldCamera,
  fieldCameraStart,
  isFieldDesktopLayout,
  worldToViewport,
  worldYFromBottom,
} from "./fieldWorld";

const root = resolve(__dirname, "..");

describe("fieldWorld — fixed 1920×1080 world + camera crop", () => {
  it("locks a 1920×1080 world with top-left origin", () => {
    expect(WORLD_WIDTH).toBe(1920);
    expect(WORLD_HEIGHT).toBe(1080);
    expect(FIELD_WORLD_WIDTH).toBe(WORLD_WIDTH);
    expect(FIELD_WORLD_HEIGHT).toBe(WORLD_HEIGHT);
    expect(WORLD_LEFT).toBe(0);
    expect(WORLD_TOP).toBe(0);
    expect(WORLD_RIGHT).toBe(1920);
    expect(WORLD_BOTTOM).toBe(1080);
    expect(FIELD_VIEW_MOBILE).toBe(430);
    expect(FIELD_SLOT_LEFT).toBe(745);
    expect(FIELD_SLOT_CENTER).toBe(960);
    expect(WORLD_SAFE_MARGIN).toBe(48);
  });

  it("does not change world size when the viewport is 1440 / 1920 / 2560 / 3440 / 430", () => {
    for (const viewW of [430, 1440, 1920, 2560, 3440]) {
      expect(WORLD_WIDTH).toBe(1920);
      expect(WORLD_HEIGHT).toBe(1080);
      const cam = fieldCameraStart(viewW, 900);
      const shownW = Math.min(viewW, WORLD_WIDTH);
      expect(cam.x).toBeGreaterThanOrEqual(WORLD_LEFT);
      expect(cam.x + shownW).toBeLessThanOrEqual(WORLD_RIGHT);
    }
    expect(fieldCameraStart(2560, 1440)).toEqual({ x: 0, y: 0 });
    expect(fieldCameraStart(3440, 1440)).toEqual({ x: 0, y: 0 });
    expect(fieldCameraStart(1920, 1080)).toEqual({ x: 0, y: 0 });
  });

  it("pins object anchors on the iso grid (cell centers, not art left edges)", () => {
    expect(FIELD_WORLD_X.tree).toBe(864);
    expect(FIELD_WORLD_X.vault).toBe(960);
    expect(FIELD_WORLD_X.warehouse).toBe(936);
    expect(FIELD_WORLD_X.factory).toBe(1032);
    expect(FIELD_WORLD_X.dvorishche).toBe(1104);
    expect(FIELD_WORLD_X.mountain).toBe(WORLD_WIDTH);
    expect(FIELD_WORLD_X.pier).toBe(0);
    for (const [id, x] of Object.entries(FIELD_WORLD_X)) {
      if (id === "mountain" || id === "pier") continue;
      expect(x).toBeGreaterThan(WORLD_LEFT + WORLD_SAFE_MARGIN);
      expect(x).toBeLessThan(WORLD_RIGHT - WORLD_SAFE_MARGIN);
    }
  });

  it("camera is a window: screen = world − camera, objects keep world coords", () => {
    const mobile = fieldCameraStart(430, 800);
    expect(mobile).toEqual({ x: 745, y: 140 });
    const desktop1440 = fieldCameraStart(1440, 900);
    expect(desktop1440).toEqual({ x: 240, y: 90 });
    expect(fieldCameraStart(1920, 1080)).toEqual({ x: 0, y: 0 });
    expect(fieldCameraStart(390, 800)).toEqual({ x: 765, y: 140 });

    const vaultWorld = { x: FIELD_WORLD_X.vault, y: worldYFromBottom(504) };
    const atMobile = worldToViewport(vaultWorld, mobile);
    const at1440 = worldToViewport(vaultWorld, desktop1440);
    expect(vaultWorld).toEqual({ x: 960, y: 576 });
    expect(atMobile).toEqual({ x: 215, y: 436 });
    expect(at1440.x).toBe(720);
    expect(at1440.y).toBe(486);
    expect(clampFieldCamera({ x: -20, y: -4 }, 430, 800)).toEqual({
      x: 0,
      y: 0,
    });
    expect(clampFieldCamera({ x: 9000, y: 9000 }, 430, 800)).toEqual({
      x: WORLD_WIDTH - 430,
      y: WORLD_HEIGHT - 800,
    });
    expect(isFieldDesktopLayout(true)).toBe("desktop");
    expect(isFieldDesktopLayout(false)).toBe("mobile");
  });

  it("CSS caps the viewport; objects stay on world X minus camera", () => {
    const cssSrc = readFileSync(resolve(root, "bank.css"), "utf8");
    const pageSrc = readFileSync(resolve(root, "pages/GamePage.tsx"), "utf8");
    const hookSrc = readFileSync(resolve(root, "lib/useFieldCamera.ts"), "utf8");
    expect(cssSrc).toContain("--field-world-width: 1920px");
    expect(cssSrc).toContain("--field-world-height: 1080px");
    expect(cssSrc).toMatch(/\.game-area\s*\{[\s\S]*?max-width:\s*1920px/);
    expect(cssSrc).toMatch(/\.game-area\s*\{[\s\S]*?max-height:\s*1080px/);
    expect(cssSrc).toContain("--field-world-tree-x: 864px");
    expect(cssSrc).toContain("--field-camera-y:");
    expect(cssSrc).toContain("--field-world-y-shift:");
    expect(cssSrc).toContain(
      "calc(var(--field-world-warehouse-x) - var(--field-camera-x))",
    );
    expect(cssSrc).toMatch(
      /\.bank-app\s*\{[\s\S]*?max-width:\s*430px/,
    );
    expect(cssSrc).toContain(".bank-app:has(.game-page)");
    expect(cssSrc).toMatch(
      /\.bank-app:has\(\.game-page\)[\s\S]*?border:\s*none/,
    );
    expect(cssSrc).toMatch(/\.game-area\s*\{[^}]*border:\s*none/s);
    expect(cssSrc).toMatch(/\.game-page\s*\{[^}]*border:\s*none/s);
    expect(cssSrc).toMatch(/\.game-page\s*\{[^}]*background:\s*#a0c250/s);
    expect(cssSrc).toMatch(
      /\.game-top-bar\s*\{[\s\S]*?border-bottom:\s*none/,
    );
    expect(cssSrc).toMatch(
      /\.bank-app:has\(\.game-page\) \.status-bar\s*\{[\s\S]*?display:\s*none/,
    );
    expect(cssSrc).toMatch(
      /@media \(min-width:\s*720px\)[\s\S]*?max-width:\s*none/,
    );
    expect(cssSrc).not.toContain("max-width: 860px");
    expect(cssSrc).not.toContain("--field-world-width: 3840px");
    expect(pageSrc).toContain("useFieldCamera");
    expect(pageSrc).toContain("data-field-layout");
    expect(pageSrc).toContain('data-world-width="1920"');
    expect(pageSrc).toContain('data-world-height="1080"');
    expect(pageSrc).toContain("--field-camera-x");
    expect(pageSrc).toContain("--field-camera-y");
    expect(hookSrc).toContain("FIELD_DESKTOP_MQ");
    expect(hookSrc).toContain("fieldCameraStart(w, h)");
    expect(hookSrc).toContain("startCamera.y - (e.clientY");
    expect(hookSrc).not.toContain('!== "mobile"');
    expect(hookSrc).toContain("clampFieldCamera(cameraRef.current, w, h)");
  });

  it("clamp can sit at WORLD top-right so world y=0 is on screen", () => {
    const viewW = 1440;
    const viewH = 585;
    const farm = fieldCameraStart(viewW, viewH);
    expect(farm.y).toBe((WORLD_HEIGHT - viewH) / 2);
    const topRight = clampFieldCamera({ x: 9000, y: -40 }, viewW, viewH);
    expect(topRight).toEqual({ x: WORLD_WIDTH - viewW, y: 0 });
    const view = cameraViewWorldRect(topRight, viewW, viewH);
    expect(view).toEqual({
      left: 480,
      top: 0,
      right: 1920,
      bottom: 585,
      width: 1440,
      height: 585,
    });
    expect(view.top).toBe(0);
    expect(view.bottom).toBeGreaterThanOrEqual(330);
  });
});
