import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import CapyEnclosure from "@/components/CapyEnclosure";
import {
  CAPY_CLIPS,
  CAPY_FENCE,
  CAPY_HOLE,
  capyShownFootprint,
} from "@/lib/capyArt";
import {
  CAPY_ENCLOSURE_CELL,
  CAPY_FACE_WIDTH,
  CAPY_LAYER_Z,
  CAPY_REPLACED_STUB,
  capyCellMetric,
  capyEnclosureRadius,
  capyLayerZ,
  capyStubIsReplaced,
} from "@/lib/capyEnclosure";
import { FIELD_ISO_OBJECTS } from "@/lib/fieldIsoObjects";
import {
  capyFacingFor,
  capyFootprintFits,
  createCapyPose,
  stepCapyPose,
} from "@/lib/capyWander";

const here = dirname(fileURLToPath(import.meta.url));
const capyDir = join(here, "../assets/capy");

const NEIGHBOURS: { name: string; cellX: number; cellY: number; radius: number }[] = [
  { name: "path", cellX: -18, cellY: -25, radius: 24 },
  { name: "path", cellX: -18, cellY: -24, radius: 24 },
  { name: "path", cellX: -21, cellY: -30, radius: 24 },
  { name: "path", cellX: -21, cellY: -29, radius: 24 },
  { name: "rock", cellX: -17, cellY: -27, radius: 16 },
  { name: "grove", cellX: -21, cellY: -25, radius: 18 },
  { name: "grove", cellX: -16, cellY: -29, radius: 18 },
  { name: "grass", cellX: -18, cellY: -30, radius: 12 },
  { name: "grass", cellX: -20, cellY: -24, radius: 12 },
  { name: "factory", cellX: -16, cellY: -23, radius: 48 },
  { name: "tree", cellX: -18, cellY: -19, radius: 48 },
  { name: "warehouse", cellX: FIELD_ISO_OBJECTS.warehouse.cellX, cellY: FIELD_ISO_OBJECTS.warehouse.cellY, radius: 48 },
  { name: "yard", cellX: FIELD_ISO_OBJECTS.dvorishche.cellX, cellY: FIELD_ISO_OBJECTS.dvorishche.cellY, radius: 48 },
  { name: "stump", cellX: -23, cellY: -28, radius: 18 },
  { name: "stub", cellX: -23, cellY: -32, radius: 48 },
];

describe("capybara pen", () => {
  it("replaces the locked lot without covering its neighbours", () => {
    expect(capyStubIsReplaced(CAPY_REPLACED_STUB)).toBe(true);
    expect(CAPY_FACE_WIDTH).toBeGreaterThan(96);
    expect(capyCellMetric(CAPY_ENCLOSURE_CELL, CAPY_REPLACED_STUB)).toBeLessThan(
      capyEnclosureRadius(),
    );
    for (const neighbour of NEIGHBOURS) {
      const gap =
        capyCellMetric(CAPY_ENCLOSURE_CELL, neighbour) -
        capyEnclosureRadius() -
        neighbour.radius;
      expect(gap, neighbour.name).toBeGreaterThanOrEqual(2);
    }
  });

  it("paints the floor and far fence, then the pet, then the near fence", () => {
    expect(capyLayerZ("ground")).toBeLessThan(capyLayerZ("pet"));
    expect(capyLayerZ("pet")).toBeLessThan(capyLayerZ("near"));
    expect(CAPY_LAYER_Z.near).toBeLessThan(8);
    const html = renderToStaticMarkup(createElement(CapyEnclosure));
    const ground = html.indexOf('data-capy-layer="ground"');
    const pet = html.indexOf('data-capy-layer="pet"');
    const near = html.indexOf('data-capy-layer="near"');
    expect(ground).toBeGreaterThanOrEqual(0);
    expect(pet).toBeGreaterThan(ground);
    expect(near).toBeGreaterThan(pet);
    expect(html).toContain('data-capy-fence="far"');
    expect(html).toContain('data-capy-fence="near"');
    expect(html).toContain("iso-tile.webp");
    expect(html).not.toContain(".gif");
    expect(html.match(/fence\.webp/g)?.length).toBeGreaterThanOrEqual(2);
  });

  it("matches the rear body to the profile and keeps that body inside the rails", () => {
    expect(CAPY_CLIPS.idle.bodyScale).toBeCloseTo(Math.sqrt(341 / 282), 5);
    expect(CAPY_CLIPS.walk.bodyScale).toBe(1);
    expect(CAPY_CLIPS.eat.bodyScale).toBe(1);
    expect(CAPY_CLIPS.drink.bodyScale).toBe(1);
    expect(
      capyFootprintFits(CAPY_HOLE.cx, CAPY_HOLE.cy + 12, CAPY_HOLE, capyShownFootprint("away")),
    ).toBe(false);
    let pose = createCapyPose(CAPY_HOLE, () => 0.25);
    let highest = pose.y;
    for (let step = 0; step < 400; step += 1) {
      pose = stepCapyPose(pose, 32, CAPY_HOLE, capyShownFootprint, () => ((step * 17) % 100) / 100);
      const shown = pose.mode === "walk" ? pose.facing : "away";
      expect(pose.mode !== "walk" || pose.facing === "left" || pose.facing === "right").toBe(
        true,
      );
      if (pose.mode === "walk") {
        expect(pose.facing === "left" ? pose.tx < pose.x : pose.tx > pose.x).toBe(true);
      }
      expect(capyFootprintFits(pose.x, pose.y, CAPY_HOLE, capyShownFootprint(shown))).toBe(true);
      highest = Math.max(highest, pose.y);
    }
    expect(highest).toBeLessThan(CAPY_HOLE.cy + 8);
    expect(capyFacingFor(-8, 12)).toBe("left");
    expect(capyFacingFor(8, 12)).toBe("right");
  });

  it("ships WebP frames only, lighter than the source GIFs and fence", () => {
    const files = readdirSync(capyDir);
    expect(files.some((name) => name.endsWith(".gif"))).toBe(false);
    expect(files.some((name) => name.endsWith(".png"))).toBe(false);
    const webp = files.filter((name) => name.endsWith(".webp"));
    expect(webp.length).toBe(17);
    let bytes = 0;
    for (const name of webp) {
      const file = join(capyDir, name);
      expect(existsSync(file)).toBe(true);
      const header = readFileSync(file).subarray(0, 12).toString("ascii");
      expect(header.startsWith("RIFF")).toBe(true);
      expect(header).toContain("WEBP");
      bytes += statSync(file).size;
    }
    for (const clip of Object.values(CAPY_CLIPS)) {
      expect(clip.urls.length).toBe(clip.durationMs.length);
      expect(clip.anchorX).toBeGreaterThan(0);
      expect(clip.anchorY).toBeGreaterThan(0);
    }
    expect(CAPY_FENCE.stoneWidth).toBe(876);
    // Sources: four GIFs (204777+188685+194629+183153) and the fence PNG (592747).
    expect(bytes).toBeLessThan(204777 + 188685 + 194629 + 183153 + 592747);
  });

  it("does not call the server or read a saved position", () => {
    const enclosure = readFileSync(join(here, "../components/CapyEnclosure.tsx"), "utf8");
    const wander = readFileSync(join(here, "capyWander.ts"), "utf8");
    for (const src of [enclosure, wander]) {
      expect(src).not.toContain("fetch(");
      expect(src).not.toContain("@/lib/api");
      expect(src).not.toContain("localStorage");
    }
  });
});
