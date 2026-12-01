import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { FACTORY_SCALE, FIELD_ISO_OBJECTS } from "@/lib/fieldIsoObjects";
import { padPlantPoint } from "@/lib/objectGroundAnchors";
import {
  FACTORY_DISPLAY_SIZE,
  FACTORY_FIELD_ASSET,
  factoryFieldArtImageStyle,
  factoryFieldArtScale,
} from "./factoryFieldArt";

const here = dirname(fileURLToPath(import.meta.url));
const cssSrc = readFileSync(join(here, "../bank.css"), "utf8");
const factorySrc = readFileSync(
  join(here, "../components/Factory.tsx"),
  "utf8",
);

describe("field factory raster", () => {
  it("plants the mill on the existing 52×44 box without moving the cell", () => {
    expect(FACTORY_DISPLAY_SIZE).toEqual([52, 44]);
    expect(FACTORY_SCALE).toBe(1.44);
    expect(FIELD_ISO_OBJECTS.factory).toEqual({
      cellX: -16,
      cellY: -23,
      artBackCells: 0,
    });
    const [boxW, boxH] = FACTORY_DISPLAY_SIZE;
    const asset = FACTORY_FIELD_ASSET;
    const style = factoryFieldArtImageStyle();
    const scale = factoryFieldArtScale();
    const plant = padPlantPoint({ x: boxW / 2, y: boxH }, "factory");
    expect(Number(style.left) + asset.baseX * scale).toBeCloseTo(plant.x, 5);
    expect(Number(style.top) + asset.baseY * scale).toBeCloseTo(plant.y, 5);
    expect(cssSrc).toContain(".factory-field-art");
    expect(cssSrc).toContain("max-width: none !important");
  });

  it("uses the field PNG and keeps SVG stages for the help modal", () => {
    expect(factorySrc).toContain("factory-field.webp");
    expect(factorySrc).toContain('className="factory-field-art"');
    expect(factorySrc).toContain("export function FactoryStageArt");
    expect(factorySrc).toContain('viewBox="0 0 56 48"');
    expect(factorySrc).toContain("<FactoryFieldArt");
    expect(factorySrc).not.toMatch(
      /export default function Factory[\s\S]*<FactoryStageArt/,
    );
  });
});
