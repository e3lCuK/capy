import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  EXCESS_BASE_INCOME_WEB_SIZE,
  EXCESS_WEB_PLAYABLE,
  generateExcessWebLayoutWithBaseIncome,
} from "../../../api-server/src/services/economy-v2-excess-webs";
import { EXCESS_WEB_VISUAL, excessWebDisplaySize, excessWebHitSize } from "@/components/v2/ExcessCleaningWebLayer";
import {
  EXCESS_WEB_PULSE_SCALE,
  METELKA_FRAME_PX,
  METELKA_HOLE_RADIUS_PX,
  excessWebAxisCss,
  excessWebExtentPx,
  legacyWebAxisPx,
  resolveExcessWebAxisPx,
  resolveExcessWebCenter,
  webDiskInsideMetelkaHole,
} from "./metelkaWebFrame";

const here = dirname(fileURLToPath(import.meta.url));
const css = readFileSync(join(here, "../bank.css"), "utf8");

const MAIN_FIELDS = [
  { name: "1280×800", width: 1280, height: 800 },
  { name: "390×844", width: 390, height: 844 },
  { name: "844×390", width: 844, height: 390 },
] as const;

const UI_SCALES = [1, 0.78, 0.82, 0.612] as const;

function extentOf(size: number, rotation: number): number {
  const visual = excessWebDisplaySize(size);
  return excessWebExtentPx(visual, excessWebHitSize(visual), rotation);
}

describe("metelka frame geometry", () => {
  it("matches the painted stone: 16px edge and 18px inner radius", () => {
    expect(48 * 34 / 102).toBe(METELKA_FRAME_PX);
    expect(54 * 34 / 102).toBe(METELKA_HOLE_RADIUS_PX);
    expect(css).toContain("--metelka-frame: 16px");
    expect(css).toContain("--metelka-hole-radius: 18px");
    expect(css).toContain("border-image-slice: 102 102 102 102");
    expect(css).toContain("border-image-width: 34px 34px 34px 34px");
    expect(css).toContain("transform: scale(1.34)");
    expect(EXCESS_WEB_PULSE_SCALE).toBe(1.34);
    expect(EXCESS_WEB_VISUAL.basePx).toBe(42);
    expect(EXCESS_WEB_VISUAL.hitMinPx).toBe(44);
  });

  it("keeps every production web wider than the corner radius", () => {
    const sizes = [0.75, 1, 1.15, EXCESS_BASE_INCOME_WEB_SIZE];
    for (const size of sizes) {
      for (let rotation = -20; rotation <= 20; rotation += 1) {
        expect(extentOf(size, rotation)).toBeGreaterThanOrEqual(METELKA_HOLE_RADIUS_PX);
      }
    }
  });

  it("leaves a web that already fits on its generated point", () => {
    const extent = extentOf(1, 0);
    const fitted = resolveExcessWebCenter({
      x: 0.5,
      y: 0.5,
      fieldWidth: 1280,
      fieldHeight: 800,
      extentPx: extent,
    });
    expect(fitted).toEqual({ x: 640, y: 400 });
  });

  it("pulls a small disk out of the rounded corner", () => {
    const fitted = resolveExcessWebCenter({
      x: 0.02,
      y: 0.02,
      fieldWidth: 400,
      fieldHeight: 400,
      extentPx: 8,
    });
    expect(
      webDiskInsideMetelkaHole(fitted.x, fitted.y, 8, 400, 400),
    ).toBe(true);
    expect(fitted.x).toBeGreaterThan(METELKA_FRAME_PX + 8);
    expect(fitted.y).toBeGreaterThan(METELKA_FRAME_PX + 8);
  });
});

describe("metelka web generation inside the frame", () => {
  it.each(MAIN_FIELDS)(
    "$name: 1000 layouts stay inside the hole, including scaled fields",
    ({ width, height }) => {
      let legacyOutside = 0;
      let checked = 0;
      const failures: string[] = [];
      const near = (actual: number, expected: number, digits: number) =>
        Math.abs(actual - expected) < 0.5 * 10 ** -digits;
      for (const scale of UI_SCALES) {
        const fieldWidth = width * scale;
        const fieldHeight = height * scale;
        const seeds = scale === 1 ? 1000 : 40;
        for (let seed = 1; seed <= seeds; seed++) {
          const layout = generateExcessWebLayoutWithBaseIncome({
            seed: seed * 997,
            webCount: seed % 17 === 0 ? 60 : 12,
          });
          for (const web of layout) {
            const visual = excessWebDisplaySize(web.size);
            const hit = excessWebHitSize(visual);
            const extent = excessWebExtentPx(visual, hit, web.rotation);
            const fitted = resolveExcessWebCenter({
              x: web.x,
              y: web.y,
              fieldWidth,
              fieldHeight,
              extentPx: extent,
            });
            const axisX = resolveExcessWebAxisPx(web.x, fieldWidth, extent);
            const axisY = resolveExcessWebAxisPx(web.y, fieldHeight, extent);
            if (!near(fitted.x, axisX, 6) || !near(fitted.y, axisY, 6)) {
              if (failures.length < 5) {
                failures.push(
                  `${width}x${height} scale ${scale} seed ${seed}: fitted ${fitted.x},${fitted.y} vs axis ${axisX},${axisY}`,
                );
              }
            }
            if (
              !webDiskInsideMetelkaHole(
                fitted.x,
                fitted.y,
                extent,
                fieldWidth,
                fieldHeight,
              )
            ) {
              if (failures.length < 5) {
                failures.push(
                  `${width}x${height} scale ${scale} seed ${seed}: disk ${fitted.x},${fitted.y} extent ${extent} is outside the hole`,
                );
              }
            }
            const rawX = web.x * fieldWidth;
            const rawY = web.y * fieldHeight;
            if (
              webDiskInsideMetelkaHole(
                rawX,
                rawY,
                extent,
                fieldWidth,
                fieldHeight,
              ) &&
              (!near(fitted.x, rawX, 4) || !near(fitted.y, rawY, 4))
            ) {
              if (failures.length < 5) {
                failures.push(
                  `${width}x${height} scale ${scale} seed ${seed}: raw ${rawX},${rawY} already inside but fitted moved to ${fitted.x},${fitted.y}`,
                );
              }
            }
            if (scale === 1) {
              const oldX = legacyWebAxisPx(web.x, fieldWidth, hit / 2);
              const oldY = legacyWebAxisPx(web.y, fieldHeight, hit / 2);
              if (
                !webDiskInsideMetelkaHole(
                  oldX,
                  oldY,
                  extent,
                  fieldWidth,
                  fieldHeight,
                )
              ) {
                legacyOutside += 1;
              }
            }
            checked += 1;
          }
        }
      }
      expect(failures).toEqual([]);
      expect(checked).toBeGreaterThan(1000);
      expect(legacyOutside).toBeGreaterThan(0);
      expect(EXCESS_WEB_PLAYABLE).toEqual({
        x0: 0.05,
        x1: 0.95,
        y0: 0.16,
        y1: 0.78,
      });
    },
    60_000,
  );

  it("styles the axis with the frame variable rather than the outer edge", () => {
    const cssAxis = excessWebAxisCss(0.05, 30);
    expect(cssAxis).toContain("var(--metelka-frame, 16px)");
    expect(cssAxis).toContain("5.000%");
    expect(cssAxis).not.toContain("30.00px, 5.000%");
    expect(resolveExcessWebAxisPx(0.05, 390, 30)).toBeCloseTo(46, 5);
    expect(legacyWebAxisPx(0.05, 390, 25.75)).toBeCloseTo(25.75, 5);
  });
});
