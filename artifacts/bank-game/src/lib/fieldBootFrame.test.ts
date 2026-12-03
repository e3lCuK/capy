import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { APPLE_TREE_BOOT_URL } from "@/components/AppleTreeStage1Art";
import { WAREHOUSE_FIELD_BOOT_URL } from "@/components/AppleBasket";
import { DVORISHCHE_FIELD_BOOT_URL } from "@/components/Dvorishche";
import { FACTORY_FIELD_BOOT_URL } from "@/components/Factory";
import { FIELD_BUILD_STUB_BOOT_URL } from "@/components/FieldBuildStubs";
import {
  FIELD_BUILD_FILL_BOOT_URL,
  FIELD_BUILD_FRAME_BOOT_URL,
  FIELD_BUILD_HAMMER_BOOT_URL,
} from "@/components/FieldBuildProgress";
import { FIELD_STUB_BOOT_URL } from "@/components/FieldStubLots";
import { WORLD_GROUND_BOOT_URL } from "@/components/GameAreaBg";
import { ISO_TILE_BOOT_URL } from "@/components/IsoTilePlatform";
import { VAULT_FIELD_BOOT_URL } from "@/components/VaultWidget";
import { FIELD_OBJECT_CAPITAL_BOOT_URL } from "@/components/v2/FieldObjectCapital";
import {
  classifyBootBitmap,
  fieldBootArtUrls,
  fieldArtReady,
  fieldBootFrameLabel,
  fieldCameraApplied,
  settleBootImage,
} from "@/lib/fieldBootFrame";
import { loadTutorialPlace } from "@/lib/tutorialPlace";

const page = readFileSync(resolve(__dirname, "../pages/GamePage.tsx"), "utf8");
const app = readFileSync(resolve(__dirname, "../App.tsx"), "utf8");

function includesUrl(urls: readonly string[], url: string): boolean {
  return urls.includes(url);
}

describe("field boot art selection", () => {
  it("uses the same stub url the build lots and the standing stubs draw", () => {
    expect(FIELD_BUILD_STUB_BOOT_URL).toBe(FIELD_STUB_BOOT_URL);
  });

  it("keeps a finished farm's buildings and the shared scenery", () => {
    const urls = fieldBootArtUrls({ tutorialDone: true, sproutPlanted: true });
    expect(new Set(urls).size).toBe(urls.length);
    expect(includesUrl(urls, WORLD_GROUND_BOOT_URL)).toBe(true);
    expect(includesUrl(urls, FIELD_STUB_BOOT_URL)).toBe(true);
    expect(includesUrl(urls, FIELD_BUILD_FRAME_BOOT_URL)).toBe(true);
    expect(includesUrl(urls, FIELD_BUILD_FILL_BOOT_URL)).toBe(true);
    expect(includesUrl(urls, FIELD_BUILD_HAMMER_BOOT_URL)).toBe(true);
    expect(urls.filter((url) => url === FIELD_STUB_BOOT_URL)).toHaveLength(1);
    expect(includesUrl(urls, ISO_TILE_BOOT_URL)).toBe(true);
    expect(includesUrl(urls, WAREHOUSE_FIELD_BOOT_URL)).toBe(true);
    expect(includesUrl(urls, FACTORY_FIELD_BOOT_URL)).toBe(true);
    expect(includesUrl(urls, VAULT_FIELD_BOOT_URL)).toBe(true);
    expect(includesUrl(urls, DVORISHCHE_FIELD_BOOT_URL)).toBe(true);
    expect(includesUrl(urls, APPLE_TREE_BOOT_URL)).toBe(true);
    expect(includesUrl(urls, FIELD_OBJECT_CAPITAL_BOOT_URL)).toBe(true);
  });

  it("keeps a new tutorial on scenery and the unbuilt lot, without built rasters", () => {
    const place = {
      ...loadTutorialPlace(),
      vaultPlaced: false,
      warehousePlaced: false,
      factoryBuildStep: false,
      dvorishcheBuildStep: false,
      appleTreeStep: false,
    };
    const urls = fieldBootArtUrls(
      { tutorialDone: false, sproutPlanted: false },
      place,
    );
    expect(includesUrl(urls, WORLD_GROUND_BOOT_URL)).toBe(true);
    expect(includesUrl(urls, FIELD_STUB_BOOT_URL)).toBe(true);
    expect(includesUrl(urls, FIELD_BUILD_FRAME_BOOT_URL)).toBe(true);
    expect(includesUrl(urls, FIELD_BUILD_FILL_BOOT_URL)).toBe(true);
    expect(includesUrl(urls, FIELD_BUILD_HAMMER_BOOT_URL)).toBe(true);
    expect(includesUrl(urls, WAREHOUSE_FIELD_BOOT_URL)).toBe(false);
    expect(includesUrl(urls, FACTORY_FIELD_BOOT_URL)).toBe(false);
    expect(includesUrl(urls, VAULT_FIELD_BOOT_URL)).toBe(false);
    expect(includesUrl(urls, DVORISHCHE_FIELD_BOOT_URL)).toBe(false);
    expect(includesUrl(urls, APPLE_TREE_BOOT_URL)).toBe(false);
    expect(includesUrl(urls, ISO_TILE_BOOT_URL)).toBe(false);
    expect(includesUrl(urls, FIELD_OBJECT_CAPITAL_BOOT_URL)).toBe(false);
  });

  it("includes only the buildings that are already placed", () => {
    const place = {
      ...loadTutorialPlace(),
      warehousePlaced: true,
      vaultPlaced: true,
    };
    const urls = fieldBootArtUrls(
      { tutorialDone: false, sproutPlanted: false },
      place,
    );
    expect(includesUrl(urls, WAREHOUSE_FIELD_BOOT_URL)).toBe(true);
    expect(includesUrl(urls, VAULT_FIELD_BOOT_URL)).toBe(true);
    expect(includesUrl(urls, ISO_TILE_BOOT_URL)).toBe(true);
    expect(includesUrl(urls, FIELD_OBJECT_CAPITAL_BOOT_URL)).toBe(true);
    expect(includesUrl(urls, FACTORY_FIELD_BOOT_URL)).toBe(false);
    expect(includesUrl(urls, DVORISHCHE_FIELD_BOOT_URL)).toBe(false);
    expect(includesUrl(urls, APPLE_TREE_BOOT_URL)).toBe(false);
  });

  it("still follows the GamePage gates that choose those rasters", () => {
    expect(page).toContain(
      'const buildPlotsLocked = !tutorialDone && tutorialStep === "plant-sprout"',
    );
    expect(page).toContain("const showVaultOnField = tutorialDone || vaultPlaced");
    expect(page).toContain("plotLocked={buildPlotsLocked && !warehousePlaced}");
    expect(page).toContain("plotLocked={buildPlotsLocked && !factoryBuildStep}");
    expect(page).toContain("plotLocked={buildPlotsLocked && !dvorishcheBuildStep}");
    expect(page).toContain("{sproutPlanted ? (");
  });
});

describe("field boot bitmap", () => {
  it("does not treat a complete broken image as decoded", () => {
    expect(classifyBootBitmap(0, true)).toBe("error");
    expect(classifyBootBitmap(1024, false)).toBe("error");
    expect(classifyBootBitmap(1024, true)).toBe("decoded");
  });

  it("reports a settled broken image as an error", async () => {
    const status = await settleBootImage(
      { src: "broken.png", complete: true, naturalWidth: 0 },
      Date.now() + 1000,
    );
    expect(status).toEqual({ url: "broken.png", status: "error" });
  });

  it("requires the inline camera scale and a laid-out field", () => {
    expect(
      fieldCameraApplied({
        style: { getPropertyValue: () => "" },
        getBoundingClientRect: () => ({ width: 375, height: 667 }),
      }),
    ).toBe(false);
    expect(
      fieldCameraApplied({
        style: { getPropertyValue: () => "0.8333" },
        getBoundingClientRect: () => ({ width: 0, height: 0 }),
      }),
    ).toBe(false);
    expect(
      fieldCameraApplied({
        style: { getPropertyValue: () => "1" },
        getBoundingClientRect: () => ({ width: 375, height: 667 }),
      }),
    ).toBe(true);
  });

  it("keeps a failed asset or a missed camera out of the ready label", () => {
    expect(fieldBootFrameLabel([{ url: "a", status: "decoded" }], "applied")).toBe(
      "ready",
    );
    expect(fieldBootFrameLabel([{ url: "a", status: "error" }], "applied")).toBe(
      "partial",
    );
    expect(fieldBootFrameLabel([{ url: "a", status: "timeout" }], "applied")).toBe(
      "partial",
    );
    expect(fieldBootFrameLabel([{ url: "a", status: "decoded" }], "timeout")).toBe(
      "partial",
    );
  });

  it("does not treat a timeout or an error as a ready field", () => {
    expect(fieldArtReady([])).toBe(false);
    expect(fieldArtReady([{ url: "a", status: "timeout" }])).toBe(false);
    expect(fieldArtReady([{ url: "a", status: "error" }])).toBe(false);
    expect(fieldArtReady([{ url: "a", status: "decoded" }])).toBe(true);
  });
});

describe("boot gate", () => {
  it("fades only after the frame is ready and still drops the overlay on an API error", () => {
    expect(app).toContain("const ready = dataReady && (onboarding || frameReady)");
    expect(app).toContain("const failed = !loading && state === null && !onboarding");
    expect(app).toContain("setBootHold(false)");
    expect(app).toContain("preloadFieldBootArt");
    expect(app).toContain("fieldArtReady");
    expect(app).toContain("confirmFieldBootImages");
    expect(app).toContain("waitForFieldCamera");
    expect(app).toContain("setBootArtError(true)");
    expect(app).toContain("Повторить загрузку");
    expect(app).not.toContain("BOOT_FRAME_TIMEOUT_MS");
    expect(app).toContain("bootArtError || loading || (bootHold && !bootFading && !mountWorld)");
  });
});
