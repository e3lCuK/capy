import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { FIELD_ISO_OBJECTS, SAFE_SCALE } from "@/lib/fieldIsoObjects";
import { padPlantPoint } from "@/lib/objectGroundAnchors";
import {
  VAULT_ART_FIT,
  VAULT_DISPLAY_SIZE,
  VAULT_FIELD_ASSET,
  vaultFieldArtImageStyle,
  vaultFieldArtScale,
} from "./vaultFieldArt";

const here = dirname(fileURLToPath(import.meta.url));
const cssSrc = readFileSync(join(here, "../bank.css"), "utf8");
const vaultSrc = readFileSync(
  join(here, "../components/VaultWidget.tsx"),
  "utf8",
);

describe("field vault raster", () => {
  it("plants the safe on the existing 52×44 box without moving the cell", () => {
    expect(VAULT_DISPLAY_SIZE).toEqual([52, 44]);
    expect(SAFE_SCALE).toBe(1.5);
    expect(VAULT_ART_FIT).toBe(0.8);
    expect(FIELD_ISO_OBJECTS.vault).toEqual({
      cellX: -19,
      cellY: -14,
      artBackCells: 0,
    });
    const [boxW, boxH] = VAULT_DISPLAY_SIZE;
    const asset = VAULT_FIELD_ASSET;
    const style = vaultFieldArtImageStyle();
    const scale = vaultFieldArtScale();
    expect(scale).toBeCloseTo((boxW * VAULT_ART_FIT) / asset.bodyWidth, 8);
    const plant = padPlantPoint({ x: boxW / 2, y: boxH });
    expect(Number(style.left) + asset.baseX * scale).toBeCloseTo(plant.x, 5);
    expect(Number(style.top) + asset.baseY * scale).toBeCloseTo(plant.y, 5);
    expect(cssSrc).toContain(".vault-field-art");
    expect(cssSrc).toContain("max-width: none !important");
  });

  it("uses the field PNG and keeps the HUD outline icon", () => {
    expect(vaultSrc).toContain("vault-field.webp");
    expect(vaultSrc).toContain('className="vault-field-art"');
    expect(vaultSrc).toContain("export function VaultSafeIcon");
    expect(vaultSrc).not.toContain("VaultSafeSvg");
    expect(vaultSrc).not.toContain("vault-badge-svg");
    expect(vaultSrc).not.toContain('viewBox="0 0 56 48"');
  });
});
