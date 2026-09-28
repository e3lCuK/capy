import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import AppleBasket from "@/components/AppleBasket";
import Factory from "@/components/Factory";
import Dvorishche from "@/components/Dvorishche";
import IsoAnchorMarker from "@/components/IsoAnchorMarker";
import {
  APPLE_TREE_SCALE,
  FACTORY_SCALE,
  FARM_CLUSTER_OBJECT_IDS,
  FARM_OBJECT_MIN_CELL_GAP,
  FIELD_ISO_OBJECTS,
  FIELD_ISO_OBJECT_IDS,
  ISO_GROUND_OVAL_HEIGHT,
  ISO_GROUND_OVAL_WIDTH,
  MOUNTAIN_SCALE,
  PIER_SCALE,
  SAFE_SCALE,
  WAREHOUSE_SCALE,
  YARD_SCALE,
  farmObjectEmptyCellGap,
  fieldIsoCssVars,
  fieldIsoHostAttrs,
  fieldObjectAnchor,
  fieldObjectAnchorCss,
  fieldObjectArtWorld,
} from "@/lib/fieldIsoObjects";
import { FIELD_WORLD_X } from "@/lib/fieldWorld";
import {
  ISO_TILE_WIDTH,
  cellCenter,
  nearestIsoCell,
  objectWorldFromCell,
  worldPointToCss,
} from "@/lib/isoGrid";
import { setIsoGridVisible } from "@/lib/isoGridDebug";

const root = resolve(__dirname, "..");
const pageSrc = readFileSync(resolve(root, "pages/GamePage.tsx"), "utf8");
const cssSrc = readFileSync(resolve(root, "bank.css"), "utf8");

describe("field objects sit on isometric cells", () => {
  it("uses integer cellX/cellY; world CSS comes from cellCenter", () => {
    for (const id of FIELD_ISO_OBJECT_IDS) {
      const seat = FIELD_ISO_OBJECTS[id];
      expect(Number.isInteger(seat.cellX)).toBe(true);
      expect(Number.isInteger(seat.cellY)).toBe(true);
      const anchor = fieldObjectAnchor(id);
      expect(anchor).toEqual(cellCenter(seat.cellX, seat.cellY));
      expect(fieldObjectAnchorCss(id)).toEqual(worldPointToCss(anchor));
      expect(FIELD_WORLD_X[id]).toBe(anchor.x);
    }
  });

  it("keeps the farm cluster on the same world X, mid-world on Y", () => {
    expect(nearestIsoCell(fieldObjectAnchor("tree"))).toEqual({
      cellX: FIELD_ISO_OBJECTS.tree.cellX,
      cellY: FIELD_ISO_OBJECTS.tree.cellY,
    });
    expect(fieldObjectAnchor("tree")).toEqual({ x: 984, bottom: 516 });
    expect(fieldObjectAnchor("vault")).toEqual({ x: 840, bottom: 468 });
    expect(fieldObjectAnchor("warehouse")).toEqual({ x: 864, bottom: 624 });
    expect(fieldObjectAnchor("factory")).toEqual({ x: 1128, bottom: 540 });
    expect(fieldObjectAnchor("dvorishche")).toEqual({ x: 1248, bottom: 504 });
  });

  it("keeps at least two empty iso cells between farm objects", () => {
    expect(FARM_OBJECT_MIN_CELL_GAP).toBe(2);
    for (let i = 0; i < FARM_CLUSTER_OBJECT_IDS.length; i += 1) {
      for (let j = i + 1; j < FARM_CLUSTER_OBJECT_IDS.length; j += 1) {
        const a = FIELD_ISO_OBJECTS[FARM_CLUSTER_OBJECT_IDS[i]];
        const b = FIELD_ISO_OBJECTS[FARM_CLUSTER_OBJECT_IDS[j]];
        expect(farmObjectEmptyCellGap(a, b)).toBeGreaterThanOrEqual(
          FARM_OBJECT_MIN_CELL_GAP,
        );
      }
    }
  });

  it("shifts art iso-back from the same cell via objectWorldFromCell", () => {
    const tree = FIELD_ISO_OBJECTS.tree;
    expect(fieldObjectArtWorld("tree")).toEqual(
      objectWorldFromCell(tree.cellX, tree.cellY, {
        x: -tree.artBackCells,
        y: -tree.artBackCells,
      }),
    );
    const vars = fieldIsoCssVars() as Record<string, string>;
    expect(vars["--field-world-tree-x"]).toBe(`${fieldObjectAnchor("tree").x}px`);
    expect(vars["--field-iso-tree-bottom"]).toBe(
      `${fieldObjectAnchor("tree").bottom}px`,
    );
    expect(vars["--field-platform-lift"]).toBeUndefined();
  });

  it("hosts expose cell coords and GamePage feeds CSS vars", () => {
    expect(pageSrc).toContain("fieldIsoCssVars");
    expect(pageSrc).toContain("fieldIsoHostAttrs(\"tree\")");
    expect(pageSrc).toContain("fieldIsoHostAttrs(\"vault\")");
    expect(pageSrc).toContain('<IsoAnchorMarker objectId="tree"');
    expect(pageSrc).toContain('<IsoAnchorMarker objectId="vault"');
    expect(fieldIsoHostAttrs("factory")).toEqual({
      "data-iso-object": "factory",
      "data-iso-cell-x": String(FIELD_ISO_OBJECTS.factory.cellX),
      "data-iso-cell-y": String(FIELD_ISO_OBJECTS.factory.cellY),
    });
    const warehouse = renderToStaticMarkup(createElement(AppleBasket, {}));
    expect(warehouse).toContain('data-iso-object="warehouse"');
    expect(warehouse).toContain(
      `data-iso-cell-x="${FIELD_ISO_OBJECTS.warehouse.cellX}"`,
    );
    const factory = renderToStaticMarkup(
      createElement(Factory, { onClick: () => {} }),
    );
    expect(factory).toContain('data-iso-object="factory"');
    const yard = renderToStaticMarkup(
      createElement(Dvorishche, { onClick: () => {} }),
    );
    expect(yard).toContain('data-iso-object="dvorishche"');
    expect(pageSrc).toContain("<Mountain");
    expect(pageSrc).toContain("<Pier");
  });

  it("CSS seats hosts on the anchor without ground ovals", () => {
    expect(cssSrc).toContain("--field-iso-tree-bottom");
    expect(cssSrc).toContain("--field-iso-warehouse-bottom");
    expect(cssSrc).not.toContain("--field-platform-lift");
    expect(cssSrc).toMatch(
      /\.game-tree-wrap\s*\{[\s\S]*?bottom:\s*calc\(var\(--field-iso-tree-bottom\) \+ var\(--field-world-y-shift\)\)/,
    );
    expect(cssSrc).toMatch(
      /\.vault-field-host\s*\{[^}]*transform:\s*translateX\(-50%\)/s,
    );
    expect(cssSrc).toMatch(/\.tree-wrapper::after\s*\{[\s\S]*?content:\s*none/);
    expect(cssSrc).toMatch(
      /\.apple-basket-art-wrap::after\s*\{[\s\S]*?content:\s*none/,
    );
    expect(cssSrc).toMatch(/\.vault-field-host::after\s*\{[\s\S]*?content:\s*none/);
    expect(cssSrc).toMatch(/\.factory-art-wrap::after\s*\{[\s\S]*?content:\s*none/);
    expect(cssSrc).toMatch(
      /\.dvorishche-art-wrap::after\s*\{[\s\S]*?content:\s*none/,
    );
    expect(cssSrc).toMatch(
      /\.mountain-art-wrap::after\s*\{[\s\S]*?content:\s*none/,
    );
    expect(cssSrc).toMatch(
      /\.pier-art-wrap::after\s*\{[\s\S]*?content:\s*none/,
    );
    expect(cssSrc).toContain(".iso-anchor-marker");
    expect(cssSrc).not.toContain(
      "bottom: calc(var(--v3-trunk-join) + var(--v3-field-lift) + 28px)",
    );
  });

  it("anchor markers exist only while the grid debug toggle is on", () => {
    setIsoGridVisible(false);
    expect(renderToStaticMarkup(createElement(IsoAnchorMarker, { objectId: "tree" }))).toBe("");
    setIsoGridVisible(true);
    const html = renderToStaticMarkup(
      createElement(IsoAnchorMarker, { objectId: "tree" }),
    );
    expect(html).toContain("data-iso-anchor-marker");
    expect(html).toContain(`${FIELD_ISO_OBJECTS.tree.cellX},${FIELD_ISO_OBJECTS.tree.cellY}`);
    setIsoGridVisible(false);
  });

  it("visual scale is per-type and does not move cells or anchors", () => {
    expect(FIELD_ISO_OBJECTS.tree).toEqual({
      cellX: -18,
      cellY: -19,
      artBackCells: 0,
    });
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
    expect(APPLE_TREE_SCALE).toBe(1.5);
    expect(WAREHOUSE_SCALE).toBe(1.68);
    expect(FACTORY_SCALE).toBe(1.44);
    expect(SAFE_SCALE).toBe(1.5);
    expect(YARD_SCALE).toBe(1.5);
    expect(MOUNTAIN_SCALE).toBe(0.6);
    expect(PIER_SCALE).toBe(0.6);
    expect(ISO_GROUND_OVAL_WIDTH).toBe(ISO_TILE_WIDTH);
    expect(ISO_GROUND_OVAL_HEIGHT).toBe(12);
    const vars = fieldIsoCssVars() as Record<string, string>;
    expect(vars["--field-iso-tree-scale"]).toBe("1.5");
    expect(vars["--field-iso-warehouse-scale"]).toBe("1.68");
    expect(vars["--iso-ground-oval-width"]).toBe("48px");
    expect(vars["--field-mountain-visual-x"]).toBe("-192px");
    expect(vars["--field-mountain-visual-y"]).toBe("330px");
    expect(vars["--field-iso-mountain-scale"]).toBe("0.6");
    expect(vars["--field-pier-visual-x"]).toBe("192px");
    expect(vars["--field-pier-visual-y"]).toBe("0px");
    expect(vars["--field-iso-pier-scale"]).toBe("0.6");
    expect(cssSrc).toMatch(
      /\.game-tree-wrap\s*\{[\s\S]*?transform-origin:\s*50%\s*100%/,
    );
    expect(cssSrc).toMatch(
      /\.game-tree-wrap\s*\{[\s\S]*?scale\(var\(--iso-object-scale\)\)/,
    );
    expect(cssSrc).toMatch(
      /\.field-object-capital\s*\{[\s\S]*?scale\(calc\(1 \/ var\(--iso-object-scale/,
    );
    expect(cssSrc).toMatch(
      /\.apple-tree-stage1-img,\s*\.warehouse-field-art,\s*\.vault-field-art,\s*\.factory-field-art,\s*\.dvorishche-field-art\s*\{[\s\S]*?filter:\s*contrast\(1\.12\)\s+saturate\(1\.08\)/,
    );
  });
});
