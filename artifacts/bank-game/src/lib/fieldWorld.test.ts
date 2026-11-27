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
  clampFieldCameraScale,
  fieldCameraBaseScale,
  fieldCameraCenter,
  fieldCameraCoverScale,
  fieldCameraForCenter,
  fieldCameraScaleForUserZoom,
  fieldCameraUserZoom,
  FIELD_CAMERA_REFERENCE_HEIGHT,
  fieldCameraPanPastThreshold,
  fieldCameraStart,
  isFieldDesktopLayout,
  panFieldCamera,
  worldToViewport,
  worldYFromBottom,
  zoomFieldCamera,
} from "./fieldWorld";

const PLAY_VIEWPORTS = [
  [375, 667],
  [667, 375],
  [390, 844],
  [844, 390],
  [768, 1024],
  [1024, 768],
  [1366, 768],
  [1920, 1080],
] as const;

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
    expect(FIELD_WORLD_X.tree).toBe(984);
    expect(FIELD_WORLD_X.vault).toBe(840);
    expect(FIELD_WORLD_X.warehouse).toBe(864);
    expect(FIELD_WORLD_X.factory).toBe(1128);
    expect(FIELD_WORLD_X.dvorishche).toBe(1248);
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

    const vaultWorld = { x: FIELD_WORLD_X.vault, y: worldYFromBottom(468) };
    const atMobile = worldToViewport(vaultWorld, mobile);
    const at1440 = worldToViewport(vaultWorld, desktop1440);
    expect(vaultWorld).toEqual({ x: 840, y: 612 });
    expect(atMobile).toEqual({ x: 95, y: 472 });
    expect(at1440.x).toBe(600);
    expect(at1440.y).toBe(522);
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
    expect(cssSrc).toContain("--field-world-tree-x: 984px");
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
    expect(cssSrc).toMatch(/\.game-page\s*\{[^}]*background:\s*#fff/s);
    expect(cssSrc).toMatch(
      /\.game-top-bar\s*\{[\s\S]*?border-bottom:\s*none/,
    );
    expect(cssSrc).toMatch(
      /\.bank-app:has\(\.game-page\) \.status-bar\s*\{[\s\S]*?display:\s*none/,
    );
    expect(cssSrc).toMatch(
      /@media \(min-width:\s*720px\)[\s\S]*?max-width:\s*none/,
    );
    expect(cssSrc).toMatch(
      /\.bank-app:has\(\.game-page\)\s*\{[^}]*max-width:\s*none/s,
    );
    expect(cssSrc).toMatch(/\.field-world,\s*\.field-hud\s*\{[^}]*position:\s*absolute/s);
    expect(cssSrc).toMatch(/\.field-world,\s*\.field-hud\s*\{[^}]*inset:\s*0/s);
    expect(cssSrc).not.toMatch(/\.field-world\s*\{[^}]*transform:/s);
    expect(pageSrc).toContain('data-field-world="true"');
    expect(pageSrc).toContain('data-field-hud="true"');
    const worldBlock = pageSrc.slice(
      pageSrc.indexOf('data-field-world="true"'),
      pageSrc.indexOf('data-field-hud="true"'),
    );
    expect(worldBlock).toContain("<GameAreaBg");
    expect(worldBlock).toContain("<Pier");
    expect(worldBlock).toContain("game-tree-wrap");
    expect(worldBlock).not.toContain("game-top-controls");
    expect(worldBlock).not.toContain("v3-sky-row");
    expect(cssSrc).not.toContain("max-width: 860px");
    expect(cssSrc).not.toContain("--field-world-width: 3840px");
    expect(pageSrc).toContain("useFieldCamera");
    expect(pageSrc).toContain("data-field-layout");
    expect(pageSrc).toContain('data-world-width="1920"');
    expect(pageSrc).toContain('data-world-height="1080"');
    expect(pageSrc).toContain("--field-camera-x");
    expect(pageSrc).toContain("--field-camera-y");
    expect(cssSrc).toContain("--field-camera-scale: 1");
    expect(cssSrc).toContain("transform: scale(var(--field-camera-scale, 1))");
    expect(pageSrc).toContain('data-field-world-scale="true"');
    expect(hookSrc).toContain("zoomFieldCamera(");
    expect(hookSrc).toContain("fieldCameraScaleForUserZoom(");
    expect(hookSrc).toContain("fieldCameraUserZoom(");
    expect(hookSrc).toContain("userZoomRef");
    expect(hookSrc).toContain("FIELD_DESKTOP_MQ");
    expect(hookSrc).toContain("fieldCameraStart(w, h, scaleRef.current)");
    expect(hookSrc).toContain("panFieldCamera(");
    expect(hookSrc).toContain("[role='button']");
    expect(hookSrc).toContain("fieldCameraPanPastThreshold");
    expect(hookSrc).toContain("centerRef");
    expect(hookSrc).not.toContain('!== "mobile"');
    expect(hookSrc).toContain("area.clientWidth");
    expect(hookSrc).toContain("requestAnimationFrame");
    const syncFn = hookSrc.slice(
      hookSrc.indexOf("const syncViewport"),
      hookSrc.indexOf("syncViewport();"),
    );
    expect(syncFn).not.toContain("fieldCameraStart");
    expect(syncFn).not.toContain("userZoomRef");
    expect(syncFn).toContain("applySizedCamera");
    expect(hookSrc).toContain("fieldCameraForCenter(");
    const moveFn = hookSrc.slice(
      hookSrc.indexOf("const onMove"),
      hookSrc.indexOf("const onUp"),
    );
    expect(moveFn).toContain("schedulePaint()");
    expect(moveFn).not.toContain("setCamera");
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

  it("keeps every play viewport inside the world and on the farm center", () => {
    for (const [w, h] of PLAY_VIEWPORTS) {
      const cam = fieldCameraStart(w, h);
      const rect = cameraViewWorldRect(cam, w, h);
      expect(cam.x).toBeGreaterThanOrEqual(0);
      expect(cam.y).toBeGreaterThanOrEqual(0);
      expect(cam.x).toBeLessThanOrEqual(Math.max(0, WORLD_WIDTH - w));
      expect(cam.y).toBeLessThanOrEqual(Math.max(0, WORLD_HEIGHT - h));
      expect(rect.left).toBeGreaterThanOrEqual(WORLD_LEFT);
      expect(rect.top).toBeGreaterThanOrEqual(WORLD_TOP);
      expect(rect.right).toBeLessThanOrEqual(WORLD_RIGHT);
      expect(rect.bottom).toBeLessThanOrEqual(WORLD_BOTTOM);
      expect(Number.isFinite(cam.x)).toBe(true);
      expect(Number.isFinite(cam.y)).toBe(true);
      const center = fieldCameraCenter(cam, w, h);
      expect(center.x).toBeCloseTo(FIELD_SLOT_CENTER);
      expect(center.y).toBeCloseTo(WORLD_HEIGHT / 2);
      expect(FIELD_WORLD_X.tree).toBe(984);
      expect(FIELD_WORLD_X.warehouse).toBe(864);
    }
  });

  it("returns to the same camera after portrait, landscape, portrait", () => {
    for (const [w, h] of [
      [375, 667],
      [390, 844],
      [768, 1024],
    ] as const) {
      const portrait = fieldCameraStart(w, h);
      const center = fieldCameraCenter(portrait, w, h);
      const landscape = fieldCameraForCenter(center, h, w);
      const back = fieldCameraForCenter(center, w, h);
      expect(back).toEqual(portrait);
      expect(fieldCameraCenter(landscape, h, w)).toEqual(center);
      const landRect = cameraViewWorldRect(landscape, h, w);
      expect(landRect.left).toBeGreaterThanOrEqual(0);
      expect(landRect.top).toBeGreaterThanOrEqual(0);
      expect(landRect.right).toBeLessThanOrEqual(WORLD_WIDTH);
      expect(landRect.bottom).toBeLessThanOrEqual(WORLD_HEIGHT);
    }
  });

  it("does not accumulate a clamp shift across a later rotation", () => {
    const panned = clampFieldCamera({ x: 40, y: 20 }, 375, 667);
    const looked = fieldCameraCenter(panned, 375, 667);
    const landscape = fieldCameraForCenter(looked, 667, 375);
    const visibleAfterClamp = fieldCameraCenter(landscape, 667, 375);
    const restored = fieldCameraForCenter(looked, 375, 667);
    const accumulated = fieldCameraForCenter(visibleAfterClamp, 375, 667);
    expect(restored.x).toBeCloseTo(panned.x);
    expect(restored.y).toBeCloseTo(panned.y);
    expect(visibleAfterClamp.x).not.toBeCloseTo(looked.x);
    expect(accumulated.x).not.toBeCloseTo(restored.x);
  });

  it("treats scale as a screen multiplier and leaves world anchors alone", () => {
    const zoomed = fieldCameraStart(844, 390, 2);
    const rect = cameraViewWorldRect(zoomed, 844, 390, 2);
    expect(rect.width).toBeCloseTo(422);
    expect(rect.height).toBeCloseTo(195);
    expect(fieldCameraCenter(zoomed, 844, 390, 2).x).toBeCloseTo(960);
    expect(fieldCameraCenter(zoomed, 844, 390, 2).y).toBeCloseTo(540);
    expect(FIELD_WORLD_X.factory).toBe(1128);
    const world = { x: FIELD_WORLD_X.factory, y: 400 };
    const at1 = worldToViewport(world, zoomed, 1);
    const at2 = worldToViewport(world, zoomed, 2);
    expect(at2.x).toBeCloseTo(at1.x * 2);
    expect(at2.y).toBeCloseTo(at1.y * 2);
    expect(clampFieldCamera({ x: 9000, y: 9000 }, 844, 390, 2)).toEqual({
      x: WORLD_WIDTH - 422,
      y: WORLD_HEIGHT - 195,
    });
  });

  it("starts a pan only after the pointer has moved past the threshold", () => {
    expect(fieldCameraPanPastThreshold(0, 0)).toBe(false);
    expect(fieldCameraPanPastThreshold(7, 0)).toBe(false);
    expect(fieldCameraPanPastThreshold(0, 7)).toBe(false);
    expect(fieldCameraPanPastThreshold(8, 0)).toBe(true);
    expect(fieldCameraPanPastThreshold(6, 6)).toBe(true);
    const base = fieldCameraStart(1366, 768);
    expect(panFieldCamera(base, 1366, 768, 30, -12)).toEqual(
      clampFieldCamera({ x: base.x - 30, y: base.y + 12 }, 1366, 768),
    );
  });

  it("maps world points to the screen at 0.65, 1 and 1.25", () => {
    const camera = { x: 400, y: 120 };
    const world = { x: FIELD_WORLD_X.tree, y: 540 };
    for (const scale of [0.65, 1, 1.25]) {
      const screen = worldToViewport(world, camera, scale);
      expect(screen.x).toBeCloseTo((world.x - camera.x) * scale);
      expect(screen.y).toBeCloseTo((world.y - camera.y) * scale);
    }
  });

  it("keeps the world point under the gesture anchor", () => {
    const camera = fieldCameraStart(844, 390, 1);
    const anchor = { x: 420, y: 180 };
    const world = { x: camera.x + anchor.x, y: camera.y + anchor.y };
    const zoomed = zoomFieldCamera(
      camera,
      844,
      390,
      1,
      1.25,
      anchor.x,
      anchor.y,
    );
    const screen = worldToViewport(world, zoomed.camera, zoomed.scale);
    expect(zoomed.scale).toBeCloseTo(1.25);
    expect(screen.x).toBeCloseTo(anchor.x);
    expect(screen.y).toBeCloseTo(anchor.y);
    const moved = { x: 450, y: 200 };
    const followed = zoomFieldCamera(
      {
        x: world.x - moved.x,
        y: world.y - moved.y,
      },
      844,
      390,
      1,
      1.1,
      moved.x,
      moved.y,
    );
    const followedScreen = worldToViewport(world, followed.camera, followed.scale);
    expect(followedScreen.x).toBeCloseTo(moved.x);
    expect(followedScreen.y).toBeCloseTo(moved.y);
  });

  it("keeps the reference scale on tall areas and eases a short area by its height", () => {
    expect(fieldCameraBaseScale(375, 667)).toBe(1);
    expect(fieldCameraBaseScale(390, 844)).toBe(1);
    expect(fieldCameraBaseScale(667, 375)).toBeCloseTo(
      375 / FIELD_CAMERA_REFERENCE_HEIGHT,
    );
    expect(fieldCameraBaseScale(844, 390)).toBeCloseTo(
      390 / FIELD_CAMERA_REFERENCE_HEIGHT,
    );
    expect(fieldCameraBaseScale(768, 1024)).toBe(1);
    expect(fieldCameraBaseScale(1024, 768)).toBe(1);
    expect(fieldCameraBaseScale(1366, 768)).toBe(1);
    expect(fieldCameraBaseScale(1920, 1080)).toBe(1);
    expect(fieldCameraBaseScale(2560, 1440)).toBeCloseTo(
      fieldCameraCoverScale(2560, 1440),
    );
  });

  it("keeps the pinch ratio across rotations without accumulating", () => {
    const userZoom = 1.1;
    const portrait = fieldCameraScaleForUserZoom(userZoom, 375, 667);
    const landscape = fieldCameraScaleForUserZoom(userZoom, 667, 375);
    const back = fieldCameraScaleForUserZoom(userZoom, 375, 667);
    const again = fieldCameraScaleForUserZoom(userZoom, 667, 375);
    expect(portrait).toBeCloseTo(1.1);
    expect(landscape).toBeCloseTo(1.1 * fieldCameraBaseScale(667, 375));
    expect(back).toBeCloseTo(portrait);
    expect(again).toBeCloseTo(landscape);
    expect(fieldCameraUserZoom(landscape, 667, 375)).toBeCloseTo(userZoom);
    expect(fieldCameraUserZoom(back, 375, 667)).toBeCloseTo(userZoom);
  });

  it("keeps the looked-at world point when the base scale eases on rotation", () => {
    const portraitScale = fieldCameraBaseScale(375, 667);
    const start = fieldCameraStart(375, 667, portraitScale);
    const center = fieldCameraCenter(start, 375, 667, portraitScale);
    const landScale = fieldCameraBaseScale(667, 375);
    const land = fieldCameraForCenter(center, 667, 375, landScale);
    const landCenter = fieldCameraCenter(land, 667, 375, landScale);
    expect(landCenter.x).toBeCloseTo(center.x);
    expect(landCenter.y).toBeCloseTo(center.y);
    const back = fieldCameraForCenter(center, 375, 667, portraitScale);
    expect(back.x).toBeCloseTo(start.x);
    expect(back.y).toBeCloseTo(start.y);
    const second = fieldCameraForCenter(center, 667, 375, landScale);
    expect(second.x).toBeCloseTo(land.x);
    expect(second.y).toBeCloseTo(land.y);
  });

  it("raises the scale when 0.65 would leave the world smaller than the viewport", () => {
    expect(clampFieldCameraScale(0.65, 375, 667)).toBeCloseTo(0.65);
    expect(clampFieldCameraScale(0.65, 667, 375)).toBeCloseTo(0.65);
    expect(clampFieldCameraScale(0.65, 844, 390)).toBeCloseTo(0.65);
    expect(clampFieldCameraScale(0.65, 390, 844)).toBeCloseTo(844 / 1080);
    expect(clampFieldCameraScale(0.65, 768, 1024)).toBeCloseTo(
      fieldCameraCoverScale(768, 1024),
    );
    expect(clampFieldCameraScale(0.65, 1024, 768)).toBeCloseTo(
      fieldCameraCoverScale(1024, 768),
    );
    expect(clampFieldCameraScale(0.65, 1366, 768)).toBeCloseTo(
      fieldCameraCoverScale(1366, 768),
    );
    expect(clampFieldCameraScale(0.65, 1920, 1080)).toBeCloseTo(1);
    expect(clampFieldCameraScale(2, 375, 667)).toBeCloseTo(1.25);
    expect(clampFieldCameraScale(0.2, 2560, 1440)).toBeCloseTo(
      fieldCameraCoverScale(2560, 1440),
    );
  });

  it("keeps a zoomed window inside the world at the edge", () => {
    for (const scale of [0.65, 1, 1.25]) {
      const zoomed = zoomFieldCamera(
        { x: 0, y: 0 },
        375,
        667,
        1,
        scale,
        12,
        16,
      );
      const rect = cameraViewWorldRect(zoomed.camera, 375, 667, zoomed.scale);
      expect(zoomed.camera.x).toBeGreaterThanOrEqual(0);
      expect(zoomed.camera.y).toBeGreaterThanOrEqual(0);
      expect(rect.left).toBeGreaterThanOrEqual(0);
      expect(rect.top).toBeGreaterThanOrEqual(0);
      expect(rect.right).toBeLessThanOrEqual(WORLD_WIDTH + 0.01);
      expect(rect.bottom).toBeLessThanOrEqual(WORLD_HEIGHT + 0.01);
      expect(rect.width * zoomed.scale).toBeGreaterThanOrEqual(375 - 0.01);
      expect(rect.height * zoomed.scale).toBeGreaterThanOrEqual(667 - 0.01);
    }
    const cam = fieldCameraStart(375, 667, 1.25);
    const panned = panFieldCamera(cam, 375, 667, 25, -10, 1.25);
    expect(cam.x - panned.x).toBeCloseTo(25 / 1.25);
    expect(panned.y - cam.y).toBeCloseTo(10 / 1.25);
  });
});
