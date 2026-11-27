import { describe, expect, it } from "vitest";
import { groveSpriteExtents } from "@/lib/fieldGroveArt";
import {
  ACTIVE_ZONE_CENTER,
  isCellActive,
} from "@/lib/isoActiveZone";
import {
  CENTER_NATURE_DENSITY,
  EDGE_OVERFLOW,
  FIELD_NATURE_DENSITY_SEED,
  FOREST_EDGE_DENSITY,
  FOREST_TOP_BAND_PX,
  FOREST_TOP_CLUSTER_BOOST,
  FOREST_TOP_DENSITY_BOOST,
  FOREST_TOP_GAP_REDUCTION,
  NATURE_LARGE_MIN_GAMEPLAY_DISTANCE,
  NATURE_ZONE_CONFIG,
  getSafePlacementBounds,
  natureBaseDensity,
  natureBoxFitsWorld,
  natureDensity,
  natureEdgeFactor,
  natureGameplayDistance,
  natureIsTopForestBelt,
  natureLayoutClipPath,
  natureSpriteClipLayout,
  natureStageSpacing,
  natureTopFactor,
  natureValueNoise,
  natureZone,
} from "@/lib/fieldNatureDensity";
import { WORLD_HEIGHT, WORLD_WIDTH } from "@/lib/fieldWorld";
import { cellCenter } from "@/lib/isoGrid";
import { rockSpriteExtents } from "@/lib/fieldRockArt";

describe("field nature density", () => {
  it("is deterministic for a seed", () => {
    const a = natureDensity(-30, 8, FIELD_NATURE_DENSITY_SEED);
    const b = natureDensity(-30, 8, FIELD_NATURE_DENSITY_SEED);
    expect(a).toBe(b);
    expect(natureValueNoise(4, 9, 1, 6.5)).toBe(natureValueNoise(4, 9, 1, 6.5));
    expect(natureDensity(-30, 8, 1)).not.toBe(natureDensity(-30, 8, 2));
  });

  it("keeps pads and paths thinner than the outer forest", () => {
    const core = natureDensity(
      ACTIVE_ZONE_CENTER.cellX,
      ACTIVE_ZONE_CENTER.cellY,
    );
    const mid = natureDensity(
      ACTIVE_ZONE_CENTER.cellX + 12,
      ACTIVE_ZONE_CENTER.cellY + 12,
    );
    const rim = natureDensity(
      ACTIVE_ZONE_CENTER.cellX + 28,
      ACTIVE_ZONE_CENTER.cellY - 6,
    );
    expect(isCellActive(ACTIVE_ZONE_CENTER.cellX, ACTIVE_ZONE_CENTER.cellY)).toBe(
      true,
    );
    expect(natureGameplayDistance(ACTIVE_ZONE_CENTER.cellX, ACTIVE_ZONE_CENTER.cellY)).toBeLessThan(
      natureGameplayDistance(
        ACTIVE_ZONE_CENTER.cellX + 28,
        ACTIVE_ZONE_CENTER.cellY - 6,
      ),
    );
    expect(natureBaseDensity(ACTIVE_ZONE_CENTER.cellX, ACTIVE_ZONE_CENTER.cellY)).toBeLessThan(
      0.12,
    );
    expect(CENTER_NATURE_DENSITY).toBeLessThan(FOREST_EDGE_DENSITY);
    expect(EDGE_OVERFLOW).toBe(true);
    expect(core).toBeLessThan(mid);
    expect(core).toBeLessThan(0.2);
    expect(rim).toBeGreaterThan(core);
  });

  it("spaces larger stages farther apart", () => {
    expect(natureStageSpacing("small", "small")).toBe(2);
    expect(natureStageSpacing("medium", "small")).toBe(2);
    expect(natureStageSpacing("large", "medium")).toBe(1);
    expect(natureStageSpacing("large", "large")).toBe(1);
  });

  it("gives larger sprites a tighter safe plant range", () => {
    const small = getSafePlacementBounds(groveSpriteExtents("small"));
    const large = getSafePlacementBounds(groveSpriteExtents("large"));
    expect(small.minX).toBeLessThan(large.minX);
    expect(small.maxBottom).toBeGreaterThan(large.maxBottom);
    expect(large.maxBottom).toBeLessThan(WORLD_HEIGHT - 70);
    const rockSmall = getSafePlacementBounds(rockSpriteExtents("small"));
    const rockLarge = getSafePlacementBounds(rockSpriteExtents("large"));
    expect(rockSmall.minX).toBeLessThan(rockLarge.minX);
    expect(NATURE_LARGE_MIN_GAMEPLAY_DISTANCE).toBeGreaterThan(6);
  });

  it("splits the world into farm, meadow, taper, and perimeter forest", () => {
    expect(
      natureZone(ACTIVE_ZONE_CENTER.cellX, ACTIVE_ZONE_CENTER.cellY),
    ).toBe("active");
    expect(
      natureZone(
        ACTIVE_ZONE_CENTER.cellX + 8,
        ACTIVE_ZONE_CENTER.cellY + 8,
      ),
    ).not.toBe("outer_forest");
    expect(
      natureZone(ACTIVE_ZONE_CENTER.cellX + 22, ACTIVE_ZONE_CENTER.cellY),
    ).toBe("outer_forest");
    const rim = natureZone(
      ACTIVE_ZONE_CENTER.cellX + 36,
      ACTIVE_ZONE_CENTER.cellY - 8,
    );
    expect(rim).toBe("outer_forest");
    expect(NATURE_ZONE_CONFIG.outer_forest.large).toBeGreaterThan(
      NATURE_ZONE_CONFIG.inner_clearing.large,
    );
    expect(NATURE_ZONE_CONFIG.inner_clearing.large).toBe(0);
    expect(NATURE_ZONE_CONFIG.active.medium).toBe(0);
  });

  it("packs the world rim more than the farm clearing", () => {
    const coreEdge = natureEdgeFactor(
      ACTIVE_ZONE_CENTER.cellX,
      ACTIVE_ZONE_CENTER.cellY,
    );
    const rimEdge = natureEdgeFactor(
      ACTIVE_ZONE_CENTER.cellX + 32,
      ACTIVE_ZONE_CENTER.cellY - 8,
    );
    expect(coreEdge).toBeLessThan(rimEdge);
    expect(coreEdge).toBeLessThan(0.35);
  });

  it("boosts only the top forest belt, not the global outer density", () => {
    expect(NATURE_ZONE_CONFIG.outer_forest.density).toBe(1);
    expect(NATURE_ZONE_CONFIG.forest_transition.density).toBe(0.94);
    expect(NATURE_ZONE_CONFIG.inner_clearing.density).toBe(0.22);
    expect(FOREST_TOP_BAND_PX).toBe(640);
    expect(FOREST_TOP_DENSITY_BOOST).toBe(0.42);
    expect(FOREST_TOP_CLUSTER_BOOST).toBe(0.28);
    expect(FOREST_TOP_GAP_REDUCTION).toBe(0.94);
    expect(natureTopFactor(-61, -21)).toBeGreaterThan(0.7);
    expect(natureTopFactor(-18, -19)).toBeLessThan(0.2);
    expect(natureIsTopForestBelt(-61, -21)).toBe(true);
    expect(natureIsTopForestBelt(-18, -19)).toBe(false);
    expect(natureDensity(-30, 8)).toBe(natureDensity(-30, 8));
  });

  it("keeps plant points on the world while allowing canopy overflow", () => {
    expect(EDGE_OVERFLOW).toBe(true);
    const plant = cellCenter(ACTIVE_ZONE_CENTER.cellX, ACTIVE_ZONE_CENTER.cellY);
    expect(plant.x).toBeGreaterThan(0);
    expect(plant.x).toBeLessThan(WORLD_WIDTH);
    expect(
      natureBoxFitsWorld({
        left: -1,
        right: 40,
        top: 10,
        bottom: 50,
      }),
    ).toBe(false);
    expect(
      natureBoxFitsWorld({
        left: 10,
        right: 40,
        top: 10,
        bottom: 50,
      }),
    ).toBe(true);
  });

  it("clips overflowing sprite layout to the world box, not the plant point", () => {
    const plant = { x: 0, bottom: 40 };
    const clip = natureLayoutClipPath(plant, {
      offsetLeft: -30,
      offsetBottom: -4,
      width: 80,
      height: 60,
    });
    expect(clip).toBe("inset(0px 0px 0px 30px)");
    expect(
      natureLayoutClipPath(
        { x: 960, bottom: 540 },
        { offsetLeft: -20, offsetBottom: -4, width: 40, height: 50 },
      ),
    ).toBeUndefined();
    const layout = natureSpriteClipLayout(plant, {
      left: 30,
      right: 50,
      above: 56,
      below: 4,
    });
    expect(layout.left).toBe(-30);
    expect(layout.clipPath).toBe("inset(0px 0px 0px 30px)");
  });
});
