import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import FieldGrass from "@/components/FieldGrass";
import { FIELD_GRASS_ASSET, fieldGrassArtScale, fieldGrassArtStyle, grassSpriteWorldBox } from "@/lib/fieldGrassArt";
import {
  FIELD_GRASS_COUNT,
  FIELD_GRASS_ENABLED,
  FIELD_GRASS_GAP,
  FIELD_GRASS_SEED,
  FIELD_GRASS_SORT_Z_BASE,
  fieldGrassSortZ,
  generateFieldGrassSeats,
  grassOverlapsOccupied,
} from "@/lib/fieldGrass";
import { pierSpriteWorldBox } from "@/lib/fieldLandmarkSprites";
import { cellKey } from "@/lib/fieldPathNetwork";
import { isWorldCell } from "@/lib/isoActiveZone";

const here = dirname(fileURLToPath(import.meta.url));
const pageSrc = readFileSync(join(here, "../pages/GamePage.tsx"), "utf8");
const cssSrc = readFileSync(join(here, "../bank.css"), "utf8");

function chebyshev(
  a: { cellX: number; cellY: number },
  b: { cellX: number; cellY: number },
): number {
  return Math.max(Math.abs(a.cellX - b.cellX), Math.abs(a.cellY - b.cellY));
}

describe("field grass", () => {
  it("scatters a stable set of tufts on free cells", { timeout: 20_000 }, () => {
    expect(FIELD_GRASS_ENABLED).toBe(true);
    expect(FIELD_GRASS_SEED).toBe(20261004);
    expect(FIELD_GRASS_GAP).toBe(3);
    expect(FIELD_GRASS_SORT_Z_BASE).toBe(79);
    const seats = generateFieldGrassSeats();
    expect(seats).toHaveLength(FIELD_GRASS_COUNT);
    expect(generateFieldGrassSeats({ seed: FIELD_GRASS_SEED })).toEqual(seats);
    expect(generateFieldGrassSeats()).toEqual(seats);
    expect(generateFieldGrassSeats({ enabled: false })).toEqual([]);
    expect(generateFieldGrassSeats({ seed: 1, count: 4 }).length).toBeLessThanOrEqual(4);

    const keys = new Set<string>();
    for (const seat of seats) {
      const key = cellKey(seat.cellX, seat.cellY);
      expect(keys.has(key)).toBe(false);
      keys.add(key);
      expect(isWorldCell(seat.cellX, seat.cellY)).toBe(true);
      expect(grassOverlapsOccupied(seat.cellX, seat.cellY, seat.flip)).toBe(false);
      const tuft = grassSpriteWorldBox(seat.cellX, seat.cellY, seat.flip);
      const pier = pierSpriteWorldBox();
      expect(
        tuft.left < pier.right &&
          tuft.right > pier.left &&
          tuft.top < pier.bottom &&
          tuft.bottom > pier.top,
      ).toBe(false);
      expect(fieldGrassSortZ(seat.cellX, seat.cellY)).toBe(
        FIELD_GRASS_SORT_Z_BASE + seat.cellX + seat.cellY,
      );
    }
    for (let i = 0; i < seats.length; i += 1) {
      for (let j = i + 1; j < seats.length; j += 1) {
        expect(chebyshev(seats[i]!, seats[j]!)).toBeGreaterThanOrEqual(FIELD_GRASS_GAP);
      }
    }

    expect(existsSync(join(here, "../assets/field-grass.webp"))).toBe(true);
    expect(FIELD_GRASS_ASSET.displayWidth).toBe(22);
    expect(fieldGrassArtScale(1)).toBeCloseTo(22 / 1024);
    const style = fieldGrassArtStyle(1, false);
    expect(Number(style.width)).toBeCloseTo(22);
    expect(
      Number(style.left) + FIELD_GRASS_ASSET.baseX * fieldGrassArtScale(1),
    ).toBeCloseTo(0, 5);

    expect(pageSrc).toContain('from "@/components/FieldGrass"');
    const tileIdx = pageSrc.indexOf("<FieldIsoTileLayer");
    const grassIdx = pageSrc.indexOf("<FieldGrass");
    const logIdx = pageSrc.indexOf("<FieldLogs");
    expect(grassIdx).toBeGreaterThan(tileIdx);
    expect(logIdx).toBeGreaterThan(grassIdx);
    const grassBlock = cssSrc.match(/\.field-grass-layer\s*\{[^}]*\}/)?.[0];
    expect(grassBlock).toMatch(/z-index:\s*4/);
    expect(grassBlock).toMatch(/overflow:\s*visible/);
    expect(cssSrc).toContain(".field-grass-art");

    const html = renderToStaticMarkup(createElement(FieldGrass));
    expect(html).toContain('data-field-grass-layer="true"');
    expect(html).toContain('data-nature-layer-width="1920"');
    expect(html.match(/data-field-grass="true"/g)).toHaveLength(FIELD_GRASS_COUNT);
    expect(html).toContain("field-grass.webp");
  });
});
