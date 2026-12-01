import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import AppleBasket from "@/components/AppleBasket";
import AppleTreeStage1Art from "@/components/AppleTreeStage1Art";
import Dvorishche from "@/components/Dvorishche";
import Factory from "@/components/Factory";
import FieldIsoTileLayer from "@/components/FieldIsoTileLayer";
import IsoTilePlatform from "@/components/IsoTilePlatform";
import { TREE_DISPLAY_SIZE } from "@/components/TreeSVG";
import VaultWidget from "@/components/VaultWidget";
import { DVORISHCHE_DISPLAY_SIZE } from "@/lib/dvorishcheFieldArt";
import { FACTORY_DISPLAY_SIZE } from "@/lib/factoryFieldArt";
import {
  FIELD_ISO_OBJECTS,
  fieldObjectAnchor,
} from "@/lib/fieldIsoObjects";
import { GRID_PLATFORM_SCALE_Y, ISO_TILE_WIDTH } from "@/lib/isoGrid";
import { VAULT_DISPLAY_SIZE } from "@/lib/vaultFieldArt";
import { WAREHOUSE_DISPLAY_SIZE } from "@/lib/warehouseFieldArt";
import { appleTreeStage1ImageStyle, appleTreeStage1Scale } from "./appleTreeStage1Art";
import {
  dvorishcheFieldArtImageStyle,
  dvorishcheFieldArtScale,
} from "./dvorishcheFieldArt";
import {
  factoryFieldArtImageStyle,
  factoryFieldArtScale,
} from "./factoryFieldArt";
import {
  FIELD_ID_TO_GROUND_ANCHOR,
  FIELD_OBJECT_PAD_NUDGE,
  FIELD_OBJECT_PAD_NUDGE_EXTRA,
  ISO_TILE_ANCHOR_DEBUG,
  OBJECT_GROUND_ANCHORS,
  padPlantPoint,
} from "./objectGroundAnchors";
import {
  vaultFieldArtImageStyle,
  vaultFieldArtScale,
} from "./vaultFieldArt";
import {
  warehouseFieldArtImageStyle,
  warehouseFieldArtScale,
} from "./warehouseFieldArt";
import {
  FIELD_ISO_OBJECT_ANCHOR,
  FIELD_ISO_TILE_OBJECT_IDS,
  ISO_TILE_ASSET,
  isoObjectAnchor,
  isoTileArtStyle,
  isoTileFaceWidth,
  isoTileFootprint,
  isoTilePlatformOriginStyle,
  isIsoTileObject,
  plantedGroundAnchorInBox,
  tileCenterInBox,
} from "./isoTilePlatform";

const here = dirname(fileURLToPath(import.meta.url));
const cssSrc = readFileSync(join(here, "../bank.css"), "utf8");
const pageSrc = readFileSync(join(here, "../pages/GamePage.tsx"), "utf8");
const mountainSrc = readFileSync(join(here, "../components/Mountain.tsx"), "utf8");
const pierSrc = readFileSync(join(here, "../components/Pier.tsx"), "utf8");

describe("iso tile platform under farm objects", () => {
  it("uses the shared tile raster and only the five farm seats", () => {
    expect(existsSync(join(here, "../assets/iso-tile.webp"))).toBe(true);
    expect([...FIELD_ISO_TILE_OBJECT_IDS]).toEqual([
      "tree",
      "warehouse",
      "factory",
      "vault",
      "dvorishche",
    ]);
    expect(isIsoTileObject("tree")).toBe(true);
    expect(isIsoTileObject("mountain")).toBe(false);
    expect(isIsoTileObject("pier")).toBe(false);
    expect(isoTileFootprint("mountain")).toBeNull();
    expect(isoTileFootprint("pier")).toBeNull();
    expect(isoTileArtStyle("mountain")).toBeNull();
    expect(isoObjectAnchor("mountain")).toBeNull();
  });

  it("uses an explicit native-PNG groundAnchor per asset, not a shared offset", () => {
    expect(Object.keys(OBJECT_GROUND_ANCHORS)).toEqual([
      "appleTree",
      "safe",
      "warehouse",
      "factory",
      "yard",
    ]);
    expect(FIELD_ID_TO_GROUND_ANCHOR).toEqual({
      tree: "appleTree",
      vault: "safe",
      warehouse: "warehouse",
      factory: "factory",
      dvorishche: "yard",
    });
    const keys = Object.values(OBJECT_GROUND_ANCHORS).map(
      (p) => `${p.x},${p.y}`,
    );
    expect(new Set(keys).size).toBe(keys.length);
    for (const point of Object.values(OBJECT_GROUND_ANCHORS)) {
      expect(point).not.toEqual({ x: 512, y: 512 });
      expect(point.x).toBeGreaterThan(0);
      expect(point.y).toBeGreaterThan(0);
      expect(point.x).toBeLessThan(1024);
      expect(point.y).toBeLessThan(1024);
    }
  });

  it("keeps tileCenter === scaled groundAnchor for every farm object", () => {
    expect(FIELD_OBJECT_PAD_NUDGE).toEqual({ x: 0, y: 3 });
    expect(FIELD_OBJECT_PAD_NUDGE_EXTRA.factory).toEqual({ x: 4, y: -2 });
    for (const id of FIELD_ISO_TILE_OBJECT_IDS) {
      const tile = tileCenterInBox(id);
      const ground = plantedGroundAnchorInBox(id);
      expect(tile).not.toBeNull();
      expect(ground).not.toBeNull();
      const plant = padPlantPoint(tile!, FIELD_ID_TO_GROUND_ANCHOR[id]);
      expect(ground!.x).toBeCloseTo(plant.x, 5);
      expect(ground!.y).toBeCloseTo(plant.y, 5);
    }
  });

  it("plants each PNG so objectScreen + groundAnchor * artScale = tileCenter", () => {
    const cases = [
      {
        id: "tree" as const,
        box: TREE_DISPLAY_SIZE,
        scale: appleTreeStage1Scale(),
        anchor: OBJECT_GROUND_ANCHORS.appleTree,
        styleOf: appleTreeStage1ImageStyle,
      },
      {
        id: "vault" as const,
        box: VAULT_DISPLAY_SIZE,
        scale: vaultFieldArtScale(),
        anchor: OBJECT_GROUND_ANCHORS.safe,
        styleOf: vaultFieldArtImageStyle,
      },
      {
        id: "warehouse" as const,
        box: WAREHOUSE_DISPLAY_SIZE,
        scale: warehouseFieldArtScale(),
        anchor: OBJECT_GROUND_ANCHORS.warehouse,
        styleOf: warehouseFieldArtImageStyle,
      },
      {
        id: "factory" as const,
        box: FACTORY_DISPLAY_SIZE,
        scale: factoryFieldArtScale(),
        anchor: OBJECT_GROUND_ANCHORS.factory,
        styleOf: factoryFieldArtImageStyle,
      },
      {
        id: "dvorishche" as const,
        box: DVORISHCHE_DISPLAY_SIZE,
        scale: dvorishcheFieldArtScale(),
        anchor: OBJECT_GROUND_ANCHORS.yard,
        styleOf: dvorishcheFieldArtImageStyle,
      },
    ];
    for (const item of cases) {
      const [boxW] = item.box;
      const tile = tileCenterInBox(item.id)!;
      const style = item.styleOf(tile);
      const planted = {
        x: Number(style.left) + item.anchor.x * item.scale,
        y: Number(style.top) + item.anchor.y * item.scale,
      };
      const plant = padPlantPoint(tile, FIELD_ID_TO_GROUND_ANCHOR[item.id]);
      expect(planted.x).toBeCloseTo(plant.x, 5);
      expect(planted.y).toBeCloseTo(plant.y, 5);
      expect(tile.x).toBeCloseTo(boxW / 2, 5);
      expect(tile.y).toBeCloseTo(item.box[1], 5);
    }
  });

  it("plants each pad on that object's display-box feet, not the PNG center", () => {
    const boxes = {
      tree: TREE_DISPLAY_SIZE,
      warehouse: WAREHOUSE_DISPLAY_SIZE,
      factory: FACTORY_DISPLAY_SIZE,
      vault: VAULT_DISPLAY_SIZE,
      dvorishche: DVORISHCHE_DISPLAY_SIZE,
    } as const;
    for (const id of FIELD_ISO_TILE_OBJECT_IDS) {
      const [boxW, boxH] = boxes[id];
      const anchor = FIELD_ISO_OBJECT_ANCHOR[id];
      expect(anchor.boxW).toBe(boxW);
      expect(anchor.boxH).toBe(boxH);
      expect(anchor.anchorX).toBe(boxW / 2);
      expect(anchor.anchorY).toBe(boxH);
      expect(isoTilePlatformOriginStyle(id)).toEqual({
        left: boxW / 2,
        bottom: 0,
      });
    }
    expect(isoObjectAnchor("tree")?.anchorY).not.toBe(TREE_DISPLAY_SIZE[1] / 2);
  });

  it("sizes the pad from each object's visual box vs one iso cell", () => {
    for (const id of FIELD_ISO_TILE_OBJECT_IDS) {
      const fp = isoTileFootprint(id);
      expect(fp).toEqual({ cellsX: 2, cellsY: 2 });
      expect(isoTileFaceWidth(fp!)).toBe(2 * ISO_TILE_WIDTH);
    }
    const style = isoTileArtStyle("tree");
    expect(style).not.toBeNull();
    const scale = (2 * ISO_TILE_WIDTH) / ISO_TILE_ASSET.faceWidth;
    expect(Number(style!.width)).toBeCloseTo(
      ISO_TILE_ASSET.nativeWidth * scale,
      5,
    );
    expect(Number(style!.left) + ISO_TILE_ASSET.faceCenterX * scale).toBeCloseTo(
      0,
      5,
    );
    expect(style!.transform).toBe(`scaleY(${GRID_PLATFORM_SCALE_Y})`);
    expect(style!.clipPath).toBeUndefined();
  });

  it("does not move object cells or grid anchors", () => {
    expect(FIELD_ISO_OBJECTS.tree).toMatchObject({ cellX: -18, cellY: -19 });
    expect(FIELD_ISO_OBJECTS.warehouse).toMatchObject({
      cellX: -25,
      cellY: -21,
    });
    expect(FIELD_ISO_OBJECTS.factory).toMatchObject({ cellX: -16, cellY: -23 });
    expect(FIELD_ISO_OBJECTS.vault).toMatchObject({ cellX: -19, cellY: -14 });
    expect(FIELD_ISO_OBJECTS.dvorishche).toMatchObject({
      cellX: -12,
      cellY: -24,
    });
    expect(fieldObjectAnchor("tree")).toEqual({ x: 984, bottom: 516 });
    expect(fieldObjectAnchor("dvorishche")).toEqual({ x: 1248, bottom: 504 });
  });

  it("mounts pads in a world layer behind sprites, not on mountain/pier", () => {
    expect(pageSrc).toContain("<FieldIsoTileLayer");
    expect(pageSrc).not.toContain("<IsoTilePlatform");
    expect(mountainSrc).not.toContain("IsoTilePlatform");
    expect(pierSrc).not.toContain("IsoTilePlatform");

    const tree = renderToStaticMarkup(createElement(AppleTreeStage1Art));
    const vault = renderToStaticMarkup(
      createElement(VaultWidget, { vaultBalance: 0 }),
    );
    const warehouse = renderToStaticMarkup(createElement(AppleBasket, {}));
    const factory = renderToStaticMarkup(
      createElement(Factory, { onClick: () => {} }),
    );
    const yard = renderToStaticMarkup(
      createElement(Dvorishche, { onClick: () => {} }),
    );
    expect(tree).not.toContain("data-iso-tile-object");
    expect(vault).not.toContain("data-iso-tile-object");
    expect(warehouse).not.toContain("data-iso-tile-object");
    expect(factory).not.toContain("data-iso-tile-object");
    expect(yard).not.toContain("data-iso-tile-object");
    expect(tree).not.toContain(`scaleY(${GRID_PLATFORM_SCALE_Y})`);
    expect(vault).not.toContain(`scaleY(${GRID_PLATFORM_SCALE_Y})`);
    expect(warehouse).not.toContain(`scaleY(${GRID_PLATFORM_SCALE_Y})`);
    expect(factory).not.toContain(`scaleY(${GRID_PLATFORM_SCALE_Y})`);
    expect(yard).not.toContain(`scaleY(${GRID_PLATFORM_SCALE_Y})`);

    const layer = renderToStaticMarkup(createElement(FieldIsoTileLayer));
    expect(layer).toContain('data-iso-tile-layer="true"');
    expect(layer).toContain('data-iso-tile-seat="tree"');
    expect(layer).toContain('data-iso-tile-seat="warehouse"');
    expect(layer).toContain('data-iso-tile-object="tree"');
    expect(layer).toContain('data-iso-tile-anchor="26,62"');
    expect(layer).toContain('data-iso-tile-object="warehouse"');
    expect(layer).toContain('data-iso-tile-object="factory"');
    expect(layer).toContain('data-iso-tile-object="vault"');
    expect(layer).toContain('data-iso-tile-object="dvorishche"');

    const treePad = renderToStaticMarkup(
      createElement(IsoTilePlatform, { objectId: "tree" }),
    );
    expect(treePad).toContain('data-iso-tile-cells="2x2"');
    expect(treePad).toContain('data-grid-platform="true"');
    expect(treePad).toContain("iso-tile.webp");
    expect(treePad).toContain(`scaleY(${GRID_PLATFORM_SCALE_Y})`);
    expect(treePad).not.toContain("scaleX(");
    expect(treePad).not.toContain("clip-path");
    expect(treePad).not.toContain("clipPath");
    expect(treePad).not.toContain("rotate(");
    expect(tree).not.toContain("scaleX(");
    expect(vault).not.toContain("scaleX(");
    expect(warehouse).not.toContain("scaleX(");
    expect(factory).not.toContain("scaleX(");
    expect(yard).not.toContain("scaleX(");
    if (ISO_TILE_ANCHOR_DEBUG) {
      expect(treePad).toContain('data-iso-tile-anchor-debug="true"');
      expect(treePad).toContain('data-iso-tile-debug-ground="true"');
      expect(treePad).toContain('data-iso-tile-debug-tile="true"');
      expect(treePad).toContain('data-iso-tile-anchor-gap="0.000"');
    }
    expect(cssSrc).toMatch(/\.iso-tile-layer\s*\{[^}]*z-index:\s*4/);
    expect(cssSrc).toMatch(/\.iso-tile-platform\s*\{[^}]*z-index:\s*0/);
    expect(cssSrc).not.toMatch(/\.iso-tile-platform\s*\{[^}]*scale\(/);
    expect(cssSrc).toMatch(/\.game-tree-wrap\s*\{[\s\S]*?z-index:\s*5/);
    expect(cssSrc).toMatch(/\.apple-basket-host\s*\{[\s\S]*?z-index:\s*8/);
    expect(cssSrc).toMatch(/\.tree-wrapper::after\s*\{[\s\S]*?content:\s*none/);
    expect(cssSrc).toMatch(
      /\.factory-art-wrap::after\s*\{[\s\S]*?content:\s*none/,
    );
  });
});
