import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  ACTIVITY_CANVAS_DPR_CAP,
  activityCanvasBackingSize,
  activityCanvasDeviceRatio,
  activityCanvasLogicalScale,
  activityPointerToLogical,
  syncActivityCanvasBacking,
} from "./activityCanvasBacking";

const here = dirname(fileURLToPath(import.meta.url));
const sunSrc = readFileSync(join(here, "../components/ClickGameSun.tsx"), "utf8");
const waterSrc = readFileSync(join(here, "../components/FallingGameWater.tsx"), "utf8");
const fertilizerSrc = readFileSync(
  join(here, "../components/ClickGameFertilizer.tsx"),
  "utf8",
);
const gearsSrc = readFileSync(
  join(here, "../components/FertilizerMatchGame.tsx"),
  "utf8",
);

const SUN_LOGICAL = 320;
const SUN_DRAW = 78;
const SUN_HIT = 26 + 6;
const DROP_LOGICAL_W = 296;
const DROP_LOGICAL_H = 348;
const DROP_DRAW = 36;
const DROP_HIT = 16;

/** CSS boxes from the activity card: desktop, desktop zoom, phone, short landscape. */
const FIELDS = [
  { name: "desktop", css: 332 },
  { name: "desktop zoom 0.78", css: 332 * 0.78 },
  { name: "phone", css: 330 },
  { name: "short landscape", css: 229 },
] as const;

function spriteCss(draw: number, logical: number, css: number): number {
  return (draw * css) / logical;
}

function fakeField(cssWidth: number, cssHeight: number) {
  let width = 300;
  let height = 150;
  let smoothing = true;
  let quality: CanvasRenderingContext2D["imageSmoothingQuality"] = "low";
  const events: string[] = [];
  let widthSets = 0;
  const ctx = {
    setTransform(a: number, b: number, c: number, d: number) {
      events.push(`transform:${a},${b},${c},${d}`);
    },
    get imageSmoothingEnabled() {
      return smoothing;
    },
    set imageSmoothingEnabled(value: boolean) {
      smoothing = value;
      events.push(`smoothing:${value}`);
    },
    get imageSmoothingQuality() {
      return quality;
    },
    set imageSmoothingQuality(value: CanvasRenderingContext2D["imageSmoothingQuality"]) {
      quality = value;
      events.push(`quality:${value}`);
    },
  } as CanvasRenderingContext2D;
  const canvas = {
    get width() {
      return width;
    },
    set width(value: number) {
      width = value;
      widthSets += 1;
      smoothing = true;
      quality = "low";
      events.push("reset");
    },
    get height() {
      return height;
    },
    set height(value: number) {
      height = value;
    },
    getBoundingClientRect() {
      return { width: cssWidth, height: cssHeight };
    },
  };
  return {
    canvas,
    ctx,
    events,
    widthSets: () => widthSets,
    quality: () => quality,
  };
}

describe("activity canvas density", () => {
  it("uses the real density up to 3", () => {
    expect(ACTIVITY_CANVAS_DPR_CAP).toBe(3);
    expect(activityCanvasDeviceRatio(1)).toBe(1);
    expect(activityCanvasDeviceRatio(1.25)).toBe(1.25);
    expect(activityCanvasDeviceRatio(1.5)).toBe(1.5);
    expect(activityCanvasDeviceRatio(2)).toBe(2);
    expect(activityCanvasDeviceRatio(2.75)).toBe(2.75);
    expect(activityCanvasDeviceRatio(3)).toBe(3);
    expect(activityCanvasDeviceRatio(4)).toBe(3);
    expect(activityCanvasDeviceRatio(0)).toBe(1);
    expect(activityCanvasDeviceRatio(Number.NaN)).toBe(1);
  });

  it("sizes the buffer from the field box at density 1, 2 and 3", () => {
    for (const field of FIELDS) {
      for (const dpr of [1, 2, 3]) {
        const backing = activityCanvasBackingSize(field.css, field.css, dpr);
        expect(backing, `${field.name} @${dpr}`).toEqual({
          width: Math.max(1, Math.round(field.css * dpr)),
          height: Math.max(1, Math.round(field.css * dpr)),
        });
      }
    }
    expect(activityCanvasBackingSize(200, 200, 4)).toEqual({
      width: 600,
      height: 600,
    });
    expect(activityCanvasBackingSize(200, 180, 1.5)).toEqual({
      width: 300,
      height: 270,
    });
    expect(activityCanvasBackingSize(0, 332, 2)).toBeNull();
  });
});

describe("logical playfield stays put", () => {
  it("keeps sun and drop sizes on screen while the bitmap gets denser", () => {
    for (const field of FIELDS) {
      const sunCss = spriteCss(SUN_DRAW, SUN_LOGICAL, field.css);
      const dropCssW = spriteCss(DROP_DRAW, DROP_LOGICAL_W, field.css);
      const dropCssH = spriteCss(DROP_DRAW, DROP_LOGICAL_H, field.css);
      for (const dpr of [1, 2, 3]) {
        const backing = activityCanvasBackingSize(field.css, field.css, dpr)!;
        const sun = activityCanvasLogicalScale(
          backing.width,
          backing.height,
          SUN_LOGICAL,
          SUN_LOGICAL,
        );
        const drop = activityCanvasLogicalScale(
          backing.width,
          backing.height,
          DROP_LOGICAL_W,
          DROP_LOGICAL_H,
        );
        expect(SUN_DRAW * (field.css / SUN_LOGICAL), field.name).toBeCloseTo(sunCss);
        expect(sun.scaleX).toBeCloseTo(sun.scaleY, 5);
        expect(DROP_DRAW * (field.css / DROP_LOGICAL_W)).toBeCloseTo(dropCssW);
        expect(DROP_DRAW * (field.css / DROP_LOGICAL_H)).toBeCloseTo(dropCssH);
        expect(drop.scaleY / drop.scaleX).toBeCloseTo(DROP_LOGICAL_W / DROP_LOGICAL_H, 5);
        const sunDevice = SUN_DRAW * sun.scaleX;
        const dropDeviceW = DROP_DRAW * drop.scaleX;
        const dropDeviceH = DROP_DRAW * drop.scaleY;
        expect(sunDevice).toBeGreaterThan(SUN_DRAW * dpr * 0.7);
        expect(sunDevice).toBeLessThanOrEqual(512);
        expect(dropDeviceW).toBeLessThanOrEqual(512);
        expect(dropDeviceH).toBeLessThan(dropDeviceW);
      }
    }
  });

  it("maps mouse and touch into logical units, not backing pixels", () => {
    const css = 330;
    const origin = 12;
    const backing = activityCanvasBackingSize(css, css, 3)!;
    expect(backing.width).toBe(990);

    const sunCenter = activityPointerToLogical(
      origin + 160 * (css / SUN_LOGICAL),
      origin,
      css,
      SUN_LOGICAL,
    );
    expect(sunCenter).toBeCloseTo(160);
    const sunEdge = activityPointerToLogical(
      origin + (160 + SUN_HIT) * (css / SUN_LOGICAL),
      origin,
      css,
      SUN_LOGICAL,
    );
    expect(Math.abs(sunEdge - 160)).toBeCloseTo(SUN_HIT);
    expect(Math.abs(sunEdge - 160) <= SUN_HIT).toBe(true);
    const sunMiss = activityPointerToLogical(
      origin + (160 + SUN_HIT + 1) * (css / SUN_LOGICAL),
      origin,
      css,
      SUN_LOGICAL,
    );
    expect(Math.abs(sunMiss - 160) <= SUN_HIT).toBe(false);

    const barCenter = activityPointerToLogical(
      origin + (DROP_LOGICAL_W / 2) * (css / DROP_LOGICAL_W),
      origin,
      css,
      DROP_LOGICAL_W,
    );
    expect(barCenter).toBeCloseTo(DROP_LOGICAL_W / 2);
    const dropEdge = activityPointerToLogical(
      origin + (120 + DROP_HIT) * (css / DROP_LOGICAL_W),
      origin,
      css,
      DROP_LOGICAL_W,
    );
    expect(Math.abs(dropEdge - 120)).toBeCloseTo(DROP_HIT);
    expect(activityPointerToLogical(origin, origin, 0, SUN_LOGICAL)).toBe(0);
  });
});

describe("backing store updates", () => {
  it("restores smoothing after the buffer reset and does not resize every frame", () => {
    const field = fakeField(330, 330);
    let pending = true;
    let resizes = 0;
    const frames: boolean[] = [];

    for (let frame = 0; frame < 120; frame += 1) {
      if (pending) {
        const next = syncActivityCanvasBacking(field.canvas, field.ctx, SUN_LOGICAL, SUN_LOGICAL, 3);
        pending = !next.ready;
        frames.push(next.resized);
        if (next.resized) resizes += 1;
      }
    }

    expect(frames[0]).toBe(true);
    expect(frames.slice(1).every((resized) => !resized)).toBe(true);
    expect(resizes).toBe(1);
    expect(field.widthSets()).toBe(1);
    expect(field.canvas.width).toBe(990);
    expect(field.canvas.height).toBe(990);
    expect(field.quality()).toBe("high");
    const resetAt = field.events.lastIndexOf("reset");
    expect(field.events.indexOf("quality:high", resetAt)).toBeGreaterThan(resetAt);
    expect(field.events.slice(resetAt).some((event) => event.startsWith("transform:"))).toBe(true);

    field.canvas.getBoundingClientRect = () => ({ width: 229, height: 229 });
    pending = true;
    const resized = syncActivityCanvasBacking(field.canvas, field.ctx, SUN_LOGICAL, SUN_LOGICAL, 2);
    expect(resized.resized).toBe(true);
    expect(resized.backingWidth).toBe(Math.round(229 * 2));
    const held = syncActivityCanvasBacking(field.canvas, field.ctx, SUN_LOGICAL, SUN_LOGICAL, 2);
    expect(held.resized).toBe(false);
    expect(field.widthSets()).toBe(2);
  });

  it("keeps the previous buffer until the field has a size", () => {
    const field = fakeField(0, 0);
    field.canvas.width = 320;
    field.canvas.height = 320;
    const hidden = syncActivityCanvasBacking(field.canvas, field.ctx, SUN_LOGICAL, SUN_LOGICAL, 2);
    expect(hidden.ready).toBe(false);
    expect(hidden.resized).toBe(false);
    expect(field.canvas.width).toBe(320);
    expect(field.quality()).toBe("high");
  });

  it("squeezes the drop field the same way on a square bitmap", () => {
    const field = fakeField(332, 332);
    const synced = syncActivityCanvasBacking(
      field.canvas,
      field.ctx,
      DROP_LOGICAL_W,
      DROP_LOGICAL_H,
      2,
    );
    expect(synced.backingWidth).toBe(664);
    expect(synced.backingHeight).toBe(664);
    expect(synced.scaleX).toBeCloseTo(664 / DROP_LOGICAL_W);
    expect(synced.scaleY).toBeCloseTo(664 / DROP_LOGICAL_H);
    expect(synced.scaleY / synced.scaleX).toBeCloseTo(DROP_LOGICAL_W / DROP_LOGICAL_H, 6);
  });
});

describe("sun and drop activities use the backing store", () => {
  it("draws both games in the old logical space", () => {
    for (const src of [sunSrc, waterSrc]) {
      expect(src).toContain("syncActivityCanvasBacking");
      expect(src).toContain("applyActivityCanvasQuality");
      expect(src).toContain("activityPointerToLogical");
      expect(src).toContain("watchActivityCanvasRatio");
      expect(src).toContain("new ResizeObserver");
      expect(src).toContain("view.pending");
      expect(src).toContain("requestAnimationFrame");
      expect(src).not.toContain("canvas.width / rect.width");
      expect(src).not.toContain("canvas.height / rect.height");
    }

    expect(sunSrc).toContain("const W = 320");
    expect(sunSrc).toContain("const H = 320");
    expect(sunSrc).toContain("const SUN_DRAW = 78");
    expect(sunSrc).toContain("const SUN_R = 26");
    expect(sunSrc).toContain("(SUN_R + 6)");
    expect(sunSrc).toContain("activity-sun-icon.webp");
    expect(sunSrc).toContain("width={W}");
    expect(sunSrc).toContain("height={H}");
    expect(sunSrc).toContain("syncActivityCanvasBacking(\n          canvas,\n          context,\n          W,\n          H,");

    expect(waterSrc).toContain("const W           = 296");
    expect(waterSrc).toContain("const H           = WATER_GAME_H");
    expect(waterSrc).toContain("const DROP_DRAW = 36");
    expect(waterSrc).toContain("const JUICE_HIT_R = 16");
    expect(waterSrc).toContain("activity-juice-drop.webp");
    expect(waterSrc).toContain("width={W}");
    expect(waterSrc).toContain("height={W}");
    expect(waterSrc).toContain("syncActivityCanvasBacking(\n          canvas,\n          ctx,\n          W,\n          H,");
    expect(waterSrc).not.toContain("ctx.setTransform(1, 0, 0, W / H, 0, 0)");
    expect(waterSrc).toContain("d.y += DROP_SPEED * dt");

    expect(fertilizerSrc).not.toContain("activityCanvasBacking");
    expect(gearsSrc).not.toContain("activityCanvasBacking");
  });
});
