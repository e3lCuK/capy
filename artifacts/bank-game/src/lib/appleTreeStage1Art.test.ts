import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { TREE_DISPLAY_SIZE } from "@/components/TreeSVG";
import { APPLE_TREE_SCALE, FIELD_ISO_OBJECTS } from "@/lib/fieldIsoObjects";
import { padPlantPoint } from "@/lib/objectGroundAnchors";
import {
  APPLE_TREE_STAGE1_ASSET,
  appleTreeStage1ImageStyle,
  appleTreeStage1Scale,
} from "./appleTreeStage1Art";

const here = dirname(fileURLToPath(import.meta.url));
const pageSrc = readFileSync(join(here, "../pages/GamePage.tsx"), "utf8");
const cssSrc = readFileSync(join(here, "../bank.css"), "utf8");
const artSrc = readFileSync(
  join(here, "../components/AppleTreeStage1Art.tsx"),
  "utf8",
);
const localPanelPath = join(here, "../local/debug-panel.tsx");

describe("stage I apple tree raster", () => {
  it("plants the single bare tree on the existing 52×62 box", () => {
    expect(TREE_DISPLAY_SIZE).toEqual([52, 62]);
    expect(APPLE_TREE_SCALE).toBe(1.5);
    expect(FIELD_ISO_OBJECTS.tree).toEqual({
      cellX: -18,
      cellY: -19,
      artBackCells: 0,
    });
    const [boxW, boxH] = TREE_DISPLAY_SIZE;
    const asset = APPLE_TREE_STAGE1_ASSET;
    const style = appleTreeStage1ImageStyle();
    const scale = appleTreeStage1Scale();
    const plant = padPlantPoint({ x: boxW / 2, y: boxH });
    expect(Number(style.left) + asset.trunkX * scale).toBeCloseTo(plant.x, 5);
    expect(Number(style.top) + asset.trunkY * scale).toBeCloseTo(plant.y, 5);
    expect(cssSrc).toContain("max-width: none !important");
  });

  it("uses only the bare raster and keeps a trunk anchor hook", () => {
    expect(artSrc).toContain("apple-tree-stage1-bare.png");
    expect(artSrc).not.toContain("apple-tree-stage1-apples");
    expect(artSrc).not.toContain("apple-tree-stage1-atlas");
    expect(artSrc).toContain('className="apple-tree-stage1-img"');
    expect(artSrc).toContain('className="tree-trunk"');
    expect(artSrc).not.toContain("useSyncExternalStore");
    expect(artSrc).not.toContain("data-fruit");
  });

  it("GamePage draws the field tree from the bare raster, not TreeSVG", () => {
    expect(pageSrc).toContain("<AppleTreeStage1Art />");
    const treeBlock =
      pageSrc.match(/data-tree-hud-hit[\s\S]*?<AppleTreeStage1Art \/>/)?.[0] ??
      "";
    expect(treeBlock).not.toContain("<TreeSVG");
    expect(cssSrc).toContain(".apple-tree-stage1-img");
  });

  it("local debug panel no longer has the fruit toggle", () => {
    if (!existsSync(localPanelPath)) return;
    const localPanel = readFileSync(localPanelPath, "utf8");
    expect(localPanel).not.toContain("Яблоки на яблоне");
    expect(localPanel).not.toContain("setAppleTreeStage1Fruit");
    expect(localPanel).not.toContain("data-debug-apple-tree-fruit");
  });
});
