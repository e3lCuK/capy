import { describe, expect, it } from "vitest";
import {
  cellOverlapsLandmarkSprite,
  natureBoxOverlapsLandmarkSprite,
  mountainSpriteWorldBox,
  pierSpriteWorldBox,
} from "@/lib/fieldLandmarkSprites";
import { groveSpriteWorldBox } from "@/lib/fieldGroveArt";
import { WORLD_HEIGHT } from "@/lib/fieldWorld";
import { forEachWorldCell } from "@/lib/isoActiveZone";
import { cellCenter } from "@/lib/isoGrid";

function cellsInBox(
  box: { left: number; right: number; top: number; bottom: number },
): { cellX: number; cellY: number }[] {
  const out: { cellX: number; cellY: number }[] = [];
  forEachWorldCell((cellX, cellY) => {
    const c = cellCenter(cellX, cellY);
    const cssY = WORLD_HEIGHT - c.bottom;
    if (
      c.x < box.left ||
      c.x > box.right ||
      cssY < box.top ||
      cssY > box.bottom
    ) {
      return;
    }
    out.push({ cellX, cellY });
  });
  return out;
}

describe("landmark sprite keep-out", () => {
  it("plants on empty mountain-wrap grass, not on the rock triangle", () => {
    const mountain = mountainSpriteWorldBox();
    const inside = cellsInBox(mountain);
    const art = inside.filter((cell) =>
      cellOverlapsLandmarkSprite(cell.cellX, cell.cellY),
    );
    const empty = inside.filter(
      (cell) => !cellOverlapsLandmarkSprite(cell.cellX, cell.cellY),
    );
    expect(inside.length).toBeGreaterThan(8);
    expect(art.length).toBeGreaterThan(4);
    expect(empty.length).toBeGreaterThan(4);
  });

  it("plants on empty pier-wrap grass, not on the water triangle", () => {
    const pier = pierSpriteWorldBox();
    const inside = cellsInBox(pier);
    const art = inside.filter((cell) =>
      cellOverlapsLandmarkSprite(cell.cellX, cell.cellY),
    );
    const empty = inside.filter(
      (cell) => !cellOverlapsLandmarkSprite(cell.cellX, cell.cellY),
    );
    expect(inside.length).toBeGreaterThan(8);
    expect(art.length).toBeGreaterThan(4);
    expect(empty.length).toBeGreaterThan(4);
  });

  it("keeps large canopies off the visible mountain and pier art", () => {
    const mountainHits = cellsInBox(mountainSpriteWorldBox()).filter((cell) =>
      natureBoxOverlapsLandmarkSprite(
        groveSpriteWorldBox("large", cell.cellX, cell.cellY, false),
      ),
    );
    const pierHits = cellsInBox(pierSpriteWorldBox()).filter((cell) =>
      natureBoxOverlapsLandmarkSprite(
        groveSpriteWorldBox("large", cell.cellX, cell.cellY, false),
      ),
    );
    expect(mountainHits.length).toBeGreaterThan(4);
    expect(pierHits.length).toBeGreaterThan(4);
  });
});
