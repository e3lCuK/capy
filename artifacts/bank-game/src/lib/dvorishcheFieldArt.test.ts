import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { FIELD_ISO_OBJECTS, YARD_SCALE } from "@/lib/fieldIsoObjects";
import { padPlantPoint } from "@/lib/objectGroundAnchors";
import {
  DVORISHCHE_DISPLAY_SIZE,
  DVORISHCHE_FIELD_ASSET,
  dvorishcheFieldArtImageStyle,
  dvorishcheFieldArtScale,
} from "./dvorishcheFieldArt";

const here = dirname(fileURLToPath(import.meta.url));
const cssSrc = readFileSync(join(here, "../bank.css"), "utf8");
const yardSrc = readFileSync(
  join(here, "../components/Dvorishche.tsx"),
  "utf8",
);

describe("field yard raster slot", () => {
  it("plants on the existing 52×44 box without moving the cell", () => {
    expect(DVORISHCHE_DISPLAY_SIZE).toEqual([52, 44]);
    expect(YARD_SCALE).toBe(1.5);
    expect(FIELD_ISO_OBJECTS.dvorishche).toEqual({
      cellX: -12,
      cellY: -24,
      artBackCells: 0,
    });
    const [boxW, boxH] = DVORISHCHE_DISPLAY_SIZE;
    const asset = DVORISHCHE_FIELD_ASSET;
    const style = dvorishcheFieldArtImageStyle();
    const scale = dvorishcheFieldArtScale();
    const plant = padPlantPoint({ x: boxW / 2, y: boxH });
    expect(Number(style.left) + asset.baseX * scale).toBeCloseTo(plant.x, 5);
    expect(Number(style.top) + asset.baseY * scale).toBeCloseTo(plant.y, 5);
    expect(cssSrc).toContain(".dvorishche-field-art");
    expect(cssSrc).toContain("max-width: none !important");
  });

  it("uses the field WebP and does not draw the old yard SVG", () => {
    expect(yardSrc).toContain("dvorishche-field.webp");
    expect(yardSrc).toContain('className="dvorishche-field-art"');
    expect(yardSrc).not.toContain('viewBox="0 0 56 48"');
    expect(
      existsSync(join(here, "../assets/dvorishche-field.webp")),
    ).toBe(true);
  });
});
