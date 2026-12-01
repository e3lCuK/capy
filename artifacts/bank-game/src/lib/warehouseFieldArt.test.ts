import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { FIELD_ISO_OBJECTS, WAREHOUSE_SCALE } from "@/lib/fieldIsoObjects";
import { padPlantPoint } from "@/lib/objectGroundAnchors";
import {
  WAREHOUSE_DISPLAY_SIZE,
  WAREHOUSE_FIELD_ASSET,
  WAREHOUSE_FIELD_RASTER_READY,
  warehouseFieldArtImageStyle,
  warehouseFieldArtScale,
} from "./warehouseFieldArt";

const here = dirname(fileURLToPath(import.meta.url));
const cssSrc = readFileSync(join(here, "../bank.css"), "utf8");
const basketSrc = readFileSync(
  join(here, "../components/AppleBasket.tsx"),
  "utf8",
);

describe("field warehouse raster slot", () => {
  it("plants on the existing 36×46 box without moving the cell", () => {
    expect(WAREHOUSE_DISPLAY_SIZE).toEqual([36, 46]);
    expect(WAREHOUSE_SCALE).toBe(1.68);
    expect(FIELD_ISO_OBJECTS.warehouse).toEqual({
      cellX: -25,
      cellY: -21,
      artBackCells: 0,
    });
    const [boxW, boxH] = WAREHOUSE_DISPLAY_SIZE;
    const asset = WAREHOUSE_FIELD_ASSET;
    const style = warehouseFieldArtImageStyle();
    const scale = warehouseFieldArtScale();
    const plant = padPlantPoint({ x: boxW / 2, y: boxH });
    expect(Number(style.left) + asset.baseX * scale).toBeCloseTo(plant.x, 5);
    expect(Number(style.top) + asset.baseY * scale).toBeCloseTo(plant.y, 5);
    expect(cssSrc).toContain(".warehouse-field-art");
    expect(cssSrc).toContain("max-width: none !important");
  });

  it("uses the field PNG and keeps SVG stages for the help modal", () => {
    expect(WAREHOUSE_FIELD_RASTER_READY).toBe(true);
    expect(basketSrc).toContain("warehouse-field.webp");
    expect(basketSrc).toContain('className="warehouse-field-art"');
    expect(basketSrc).toContain("export function WarehouseStageArt");
    expect(basketSrc).toContain('viewBox="0 0 40 52"');
    expect(
      existsSync(join(here, "../assets/warehouse-field.webp")),
    ).toBe(true);
  });
});
