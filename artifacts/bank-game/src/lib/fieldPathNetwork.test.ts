import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import FieldPathLayer from "@/components/FieldPathLayer";
import {
  FARM_CLUSTER_OBJECT_IDS,
  FIELD_ISO_OBJECTS,
} from "@/lib/fieldIsoObjects";
import {
  FIELD_PATH_DVORISHCHE_APPROACH,
  FIELD_PATH_NETWORK_DEFAULTS,
  cellKey,
  collectBlockedCells,
  createSeededRng,
  fieldPathObstacles,
  generateFieldPathNetwork,
  pathGraphIsConnected,
  pathHasTwoCellBlock,
  requiredNodesConnected,
} from "@/lib/fieldPathNetwork";
import { FIELD_STUB_SEATS } from "@/lib/fieldStubs";
import {
  PATH_TILE_ASSET,
  PATH_TILE_DIAMOND_CLIP,
  PATH_TILE_FACE_HEIGHT,
  PATH_TILE_FACE_WIDTH,
  PATH_TILE_HEIGHT,
  pathTileArtScale,
  pathTileArtStyle,
  pathTileFaceStyle,
  pathTileHostStyle,
  pathTileSlabHeight,
} from "@/lib/fieldPathTile";
import { ISO_TILE_ASSET } from "@/lib/isoTilePlatform";
import { isCellActive } from "@/lib/isoActiveZone";
import { ISO_TILE_HEIGHT, ISO_TILE_WIDTH } from "@/lib/isoGrid";

const here = dirname(fileURLToPath(import.meta.url));
const pageSrc = readFileSync(join(here, "../pages/GamePage.tsx"), "utf8");
const cssSrc = readFileSync(join(here, "../bank.css"), "utf8");

const FIXED_FARM_SEATS = {
  tree: { cellX: -18, cellY: -19 },
  warehouse: { cellX: -25, cellY: -21 },
  factory: { cellX: -16, cellY: -23 },
  vault: { cellX: -19, cellY: -14 },
  dvorishche: { cellX: -12, cellY: -24 },
} as const;

describe("field path network", () => {
  it("keeps farm object seats exactly where they are", () => {
    for (const id of FARM_CLUSTER_OBJECT_IDS) {
      expect(FIELD_ISO_OBJECTS[id]).toMatchObject(FIXED_FARM_SEATS[id]);
    }
    generateFieldPathNetwork({ seed: 1 });
    for (const id of FARM_CLUSTER_OBJECT_IDS) {
      expect(FIELD_ISO_OBJECTS[id]).toMatchObject(FIXED_FARM_SEATS[id]);
    }
  });

  it("is deterministic for a seed and changes when the seed changes", () => {
    const a = generateFieldPathNetwork({ seed: 11 });
    const b = generateFieldPathNetwork({ seed: 11 });
    const c = generateFieldPathNetwork({ seed: 99 });
    expect(a.cells).toEqual(b.cells);
    expect(a.edges.map((edge) => `${edge.kind}:${edge.from}->${edge.to}`)).toEqual(
      b.edges.map((edge) => `${edge.kind}:${edge.from}->${edge.to}`),
    );
    const aKeys = a.cells.map((cell) => cellKey(cell.cellX, cell.cellY)).join("|");
    const cKeys = c.cells.map((cell) => cellKey(cell.cellX, cell.cellY)).join("|");
    expect(aKeys).not.toEqual(cKeys);
    expect(createSeededRng(4)()).toBe(createSeededRng(4)());
  });

  it("connects farms, locked lots, and a few deco dead-ends as a 1-cell tree", () => {
    const network = generateFieldPathNetwork({
      seed: FIELD_PATH_NETWORK_DEFAULTS.seed,
    });
    expect(network.cells.length).toBeGreaterThan(16);
    expect(pathHasTwoCellBlock(network.cells)).toBe(false);
    expect(pathGraphIsConnected(network.cells)).toBe(true);
    expect(
      requiredNodesConnected(
        network.nodes,
        network.cells,
        network.options.objectBlockRadius,
      ),
    ).toBe(true);

    const farms = network.nodes.filter((node) => node.kind === "farm");
    const stubs = network.nodes.filter((node) => node.kind === "stub");
    const deco = network.nodes.filter((node) => node.kind === "deco");
    expect(farms.map((node) => node.id)).toEqual([...FARM_CLUSTER_OBJECT_IDS]);
    expect(stubs.length).toBe(FIELD_STUB_SEATS.length);
    expect(deco.length).toBeGreaterThan(0);
    expect(deco.length).toBeLessThanOrEqual(network.options.decorativeDeadEnds);
    expect(network.edges.some((edge) => edge.kind === "mst")).toBe(true);
    expect(network.edges.some((edge) => edge.kind === "spur")).toBe(true);
    expect(network.edges.some((edge) => edge.kind === "deco")).toBe(true);
    expect(network.edges.filter((edge) => edge.kind === "deco").length).toBe(
      deco.length,
    );

    const blocked = collectBlockedCells(
      fieldPathObstacles(),
      network.options.objectBlockRadius,
    );
    for (const cell of network.cells) {
      expect(Number.isInteger(cell.cellX)).toBe(true);
      expect(Number.isInteger(cell.cellY)).toBe(true);
      expect(isCellActive(cell.cellX, cell.cellY)).toBe(true);
      expect(blocked.has(cellKey(cell.cellX, cell.cellY))).toBe(false);
    }
    for (const seat of FIELD_STUB_SEATS) {
      expect(blocked.has(cellKey(seat.cellX, seat.cellY))).toBe(true);
    }
    const keys = new Set(network.cells.map((cell) => cellKey(cell.cellX, cell.cellY)));
    for (const cell of FIELD_PATH_DVORISHCHE_APPROACH) {
      expect(keys.has(cellKey(cell.cellX, cell.cellY))).toBe(true);
    }
    expect(FIELD_PATH_DVORISHCHE_APPROACH).toHaveLength(2);
  });

  it("exposes generator knobs for deco, length, and blocked pads", () => {
    expect(FIELD_PATH_NETWORK_DEFAULTS).toMatchObject({
      extraConnections: 0,
      decorativeDeadEnds: 4,
      objectBlockRadius: 0,
    });
    const none = generateFieldPathNetwork({
      seed: 5,
      decorativeDeadEnds: 0,
    });
    const more = generateFieldPathNetwork({
      seed: 5,
      decorativeDeadEnds: 4,
    });
    expect(none.nodes.filter((node) => node.kind === "deco")).toHaveLength(0);
    expect(more.nodes.filter((node) => node.kind === "deco").length).toBeGreaterThan(0);
    expect(more.cells.length).toBeGreaterThan(none.cells.length);

    const seats = new Set(
      fieldPathObstacles().map((node) => cellKey(node.cellX, node.cellY)),
    );
    for (const cell of more.cells) {
      expect(seats.has(cellKey(cell.cellX, cell.cellY))).toBe(false);
    }
  });

  it("plants a 1-cell slab whose top stays under the farm pads", () => {
    expect(existsSync(join(here, "../assets/path-tile.webp"))).toBe(true);
    expect(PATH_TILE_FACE_WIDTH).toBe(ISO_TILE_WIDTH);
    expect(PATH_TILE_FACE_HEIGHT).toBe(ISO_TILE_HEIGHT);
    expect(PATH_TILE_ASSET.nativeWidth).toBe(1024);
    expect(pathTileArtScale()).toBeCloseTo(ISO_TILE_WIDTH / PATH_TILE_ASSET.faceWidth);
    const padSide =
      (ISO_TILE_ASSET.nativeHeight - ISO_TILE_ASSET.faceHeight) *
      ((2 * ISO_TILE_WIDTH) / ISO_TILE_ASSET.faceWidth);
    expect(PATH_TILE_HEIGHT).toBeGreaterThan(0);
    expect(PATH_TILE_HEIGHT).toBeLessThanOrEqual(2);
    expect(PATH_TILE_HEIGHT).toBeLessThan(padSide);
    const host = pathTileHostStyle();
    expect(host.width).toBe(ISO_TILE_WIDTH);
    expect(host.height).toBe(pathTileSlabHeight());
    expect(pathTileFaceStyle().clipPath).toBe(PATH_TILE_DIAMOND_CLIP);
    const style = pathTileArtStyle();
    expect(Number(style.width)).toBeCloseTo(
      PATH_TILE_ASSET.nativeWidth * pathTileArtScale(),
    );

    expect(pageSrc).toContain('from "@/components/FieldPathLayer"');
    const pathIdx = pageSrc.indexOf("<FieldPathLayer");
    const tileIdx = pageSrc.indexOf("<FieldIsoTileLayer");
    const stubIdx = pageSrc.indexOf("<FieldStubLots");
    expect(pathIdx).toBeGreaterThan(-1);
    expect(pathIdx).toBeLessThan(tileIdx);
    expect(tileIdx).toBeLessThan(stubIdx);
    expect(cssSrc).toMatch(/\.field-path-layer\s*\{[\s\S]*?z-index:\s*4/);
    expect(cssSrc).toMatch(/\.field-path-host\s*\{[\s\S]*?overflow:\s*hidden/);
    expect(cssSrc).toContain(".field-path-side");
    expect(cssSrc).toContain(".field-path-face");

    const html = renderToStaticMarkup(createElement(FieldPathLayer));
    expect(html).toContain('data-field-path-layer="true"');
    expect(html).toContain(`data-path-tile-height="${PATH_TILE_HEIGHT}"`);
    expect(html).toContain('data-field-path-clip="slab"');
    expect(html).toContain("path-tile.webp");
    expect(html).toContain('data-field-path-side="se"');
    expect(html).toContain('data-field-path-side="sw"');
    const painted = html.match(/data-field-path-cell="true"/g)?.length ?? 0;
    expect(painted).toBe(generateFieldPathNetwork().cells.length);
    expect(painted).toBeGreaterThan(16);
  });
});
