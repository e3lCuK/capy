import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import FieldStubLots from "@/components/FieldStubLots";
import {
  FARM_CLUSTER_OBJECT_IDS,
  FARM_OBJECT_MIN_CELL_GAP,
  FIELD_ISO_OBJECTS,
  farmObjectEmptyCellGap,
} from "@/lib/fieldIsoObjects";
import { capyStubIsReplaced } from "@/lib/capyEnclosure";
import {
  FIELD_STUB_SEATS,
  STUB_LATTICE_STEP,
  STUB_REMOVE_RATIO,
  buildFieldStubSeats,
} from "@/lib/fieldStubs";
import { FIELD_PLATFORM_LIFT_PX } from "@/lib/isoGrid";
import { isCellActive } from "@/lib/isoActiveZone";
import { setIsoGridVisible } from "@/lib/isoGridDebug";
import {
  STUB_LOT_DISPLAY_SIZE,
  STUB_LOT_FIELD_ASSET,
  stubLotFieldArtImageStyle,
} from "@/lib/stubLotFieldArt";

const here = dirname(fileURLToPath(import.meta.url));
const pageSrc = readFileSync(join(here, "../pages/GamePage.tsx"), "utf8");
const cssSrc = readFileSync(join(here, "../bank.css"), "utf8");

describe("active-zone locked-lot stubs", () => {
  it("keeps the frozen locked-lot seats in the active zone", () => {
    expect(STUB_LATTICE_STEP).toBe(5);
    expect(STUB_REMOVE_RATIO).toBe(0.66);
    expect(FIELD_STUB_SEATS.length).toBe(10);
    expect(FIELD_STUB_SEATS).toEqual(buildFieldStubSeats());
    for (const seat of FIELD_STUB_SEATS) {
      expect(isCellActive(seat.cellX, seat.cellY)).toBe(true);
      expect(
        FARM_CLUSTER_OBJECT_IDS.some((id) => {
          const farm = FIELD_ISO_OBJECTS[id];
          return farm.cellX === seat.cellX && farm.cellY === seat.cellY;
        }),
      ).toBe(false);
    }
  });

  it("keeps at least two empty cells from farm objects and other stubs", () => {
    const farm = FARM_CLUSTER_OBJECT_IDS.map((id) => FIELD_ISO_OBJECTS[id]);
    for (const seat of FIELD_STUB_SEATS) {
      for (const other of farm) {
        expect(farmObjectEmptyCellGap(seat, other)).toBeGreaterThanOrEqual(
          FARM_OBJECT_MIN_CELL_GAP,
        );
      }
    }
    for (let i = 0; i < FIELD_STUB_SEATS.length; i += 1) {
      for (let j = i + 1; j < FIELD_STUB_SEATS.length; j += 1) {
        expect(
          farmObjectEmptyCellGap(FIELD_STUB_SEATS[i], FIELD_STUB_SEATS[j]),
        ).toBeGreaterThanOrEqual(FARM_OBJECT_MIN_CELL_GAP);
      }
    }
  });

  it("plants the diamond center on the shared 2×2 grid face", () => {
    expect(STUB_LOT_DISPLAY_SIZE).toEqual([96, 48]);
    const style = stubLotFieldArtImageStyle();
    const scale = STUB_LOT_DISPLAY_SIZE[0] / STUB_LOT_FIELD_ASSET.bodyWidth;
    expect(STUB_LOT_FIELD_ASSET.baseY).toBe(346);
    expect(STUB_LOT_FIELD_ASSET.bodyWidth).toBe(858);
    expect(Number(style.left) + STUB_LOT_FIELD_ASSET.baseX * scale).toBeCloseTo(
      0,
      5,
    );
    expect(style.transform).toBeUndefined();
    expect(style.transformOrigin).toBeUndefined();
    expect(style.clipPath).toBeUndefined();
    expect(Number(style.bottom)).toBeCloseTo(
      -(STUB_LOT_FIELD_ASSET.nativeHeight * scale -
        STUB_LOT_FIELD_ASSET.baseY * scale) + FIELD_PLATFORM_LIFT_PX,
      5,
    );
    expect(existsSync(join(here, "../assets/stub-lot-field.webp"))).toBe(true);
  });

  it("mounts behind farm sprites on the play field", () => {
    expect(pageSrc).toContain("<FieldStubLots");
    expect(pageSrc).toContain('from "@/components/FieldStubLots"');
    const tileIdx = pageSrc.indexOf("<FieldIsoTileLayer");
    const stubIdx = pageSrc.indexOf("<FieldStubLots");
    const treeIdx = pageSrc.indexOf("<AppleTreeStage1Art");
    expect(stubIdx).toBeGreaterThan(tileIdx);
    expect(treeIdx).toBeGreaterThan(stubIdx);
    expect(cssSrc).toContain(".field-stub-layer");
    expect(cssSrc).toMatch(
      /\.field-stub-layer\s*\{[\s\S]*?z-index:\s*4/,
    );
    const html = renderToStaticMarkup(createElement(FieldStubLots));
    const painted = FIELD_STUB_SEATS.filter((seat) => !capyStubIsReplaced(seat));
    expect(html).toContain('data-field-stub-layer="true"');
    expect(html).toContain("stub-lot-field.webp");
    expect(html).toContain('data-grid-platform="true"');
    expect(html).not.toContain("scaleX(");
    expect(html).not.toContain("rotate(");
    expect(html).not.toContain("scaleY(");
    expect(html).not.toContain("skew(");
    expect(html).not.toContain("clip-path");
    expect(html.match(/data-field-stub="true"/g)?.length).toBe(painted.length);
    expect(html).not.toContain('data-iso-cell-x="-18"');
  });

  it("labels stub cells and index while the grid debug toggle is on", () => {
    setIsoGridVisible(false);
    expect(renderToStaticMarkup(createElement(FieldStubLots))).not.toContain(
      "data-iso-anchor-kind=\"stub\"",
    );
    setIsoGridVisible(true);
    const html = renderToStaticMarkup(createElement(FieldStubLots));
    const painted = FIELD_STUB_SEATS.filter((seat) => !capyStubIsReplaced(seat));
    const first = painted[0]!;
    expect(html).toContain('data-iso-anchor-kind="stub"');
    expect(html).toContain(`${first.cellX},${first.cellY} (1)`);
    expect(html.match(/data-iso-anchor-kind="stub"/g)?.length).toBe(painted.length);
    setIsoGridVisible(false);
  });
});
