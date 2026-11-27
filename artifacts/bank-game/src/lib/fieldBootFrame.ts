/**
 * First-frame field art.
 *
 * URLs are the same bindings the field <img> elements use. Which of the
 * building rasters belong on the first paint follows the same conditions as
 * GamePage's first render (tutorialDone, tutorial place, plotLocked).
 * Windows, minigames, and HUD chrome are not in this set.
 *
 * A bitmap counts as decoded only when decode() succeeds and naturalWidth > 0.
 * complete === true with naturalWidth === 0 is a broken image, not success.
 * The timeout is an emergency exit: the field is shown with those images missing.
 */

import { APPLE_TREE_BOOT_URL } from "@/components/AppleTreeStage1Art";
import { WAREHOUSE_FIELD_BOOT_URL } from "@/components/AppleBasket";
import { DVORISHCHE_FIELD_BOOT_URL } from "@/components/Dvorishche";
import { FACTORY_FIELD_BOOT_URL } from "@/components/Factory";
import { FIELD_BUILD_STUB_BOOT_URL } from "@/components/FieldBuildStubs";
import { FIELD_FENCE_BOOT_URL } from "@/components/FieldFences";
import { FIELD_GRASS_BOOT_URL } from "@/components/FieldGrass";
import { FIELD_GROVE_BOOT_URLS } from "@/components/FieldGroveTrees";
import { FIELD_LANTERN_BOOT_URL } from "@/components/FieldLanterns";
import { FIELD_LOG_BOOT_URL } from "@/components/FieldLogs";
import { FIELD_PATH_BOOT_URL } from "@/components/FieldPathLayer";
import { FIELD_ROCK_BOOT_URLS } from "@/components/FieldRocks";
import { FIELD_STUB_BOOT_URL } from "@/components/FieldStubLots";
import { FIELD_STUMP_BOOT_URL } from "@/components/FieldStumps";
import { WORLD_GROUND_BOOT_URL } from "@/components/GameAreaBg";
import { ISO_TILE_BOOT_URL } from "@/components/IsoTilePlatform";
import { MOUNTAIN_BOOT_URL } from "@/components/Mountain";
import { PIER_BOOT_URL } from "@/components/Pier";
import { VAULT_FIELD_BOOT_URL } from "@/components/VaultWidget";
import { FIELD_OBJECT_CAPITAL_BOOT_URL } from "@/components/v2/FieldObjectCapital";
import { DVORISHCHE_FIELD_RASTER_READY } from "@/lib/dvorishcheFieldArt";
import { tutorialStepAfterWelcome } from "@/lib/tutorialFlow";
import {
  isTutorialPlaceAtStart,
  loadTutorialPlace,
  type TutorialPlace,
} from "@/lib/tutorialPlace";
import { WAREHOUSE_FIELD_RASTER_READY } from "@/lib/warehouseFieldArt";

/** Emergency exit if a request never settles. Not a success condition. */
export const BOOT_FRAME_TIMEOUT_MS = 12_000;

export const FIELD_BOOT_ART_SELECTOR = "img[data-field-boot-art]";

export type BootArtStatusName = "decoded" | "error" | "timeout";

export type BootArtStatus = {
  url: string;
  status: BootArtStatusName;
};

export type FieldBootGame = {
  tutorialDone?: boolean;
  sproutPlanted?: boolean;
};

type CameraTarget = {
  style: { getPropertyValue(prop: string): string };
  getBoundingClientRect(): { width: number; height: number };
};

const SCENERY_URLS = [
  WORLD_GROUND_BOOT_URL,
  FIELD_PATH_BOOT_URL,
  FIELD_GRASS_BOOT_URL,
  FIELD_LOG_BOOT_URL,
  FIELD_STUMP_BOOT_URL,
  FIELD_FENCE_BOOT_URL,
  FIELD_LANTERN_BOOT_URL,
  MOUNTAIN_BOOT_URL,
  PIER_BOOT_URL,
  FIELD_STUB_BOOT_URL,
  FIELD_BUILD_STUB_BOOT_URL,
  ...Object.values(FIELD_ROCK_BOOT_URLS),
  ...Object.values(FIELD_GROVE_BOOT_URLS),
];

function uniqueUrls(urls: readonly string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const url of urls) {
    if (!url || seen.has(url)) continue;
    seen.add(url);
    out.push(url);
  }
  return out;
}

/**
 * Mirrors GamePage's first commit:
 * buildPlotsLocked, showVaultOnField, plotLocked on basket / factory / yard,
 * and the sprout gate around AppleTreeStage1Art.
 * tutorialShowAppleBadge starts false, so it does not add a building.
 */
export function fieldBootArtUrls(
  game: FieldBootGame,
  placeOverride?: TutorialPlace,
): string[] {
  const tutorialDone = game.tutorialDone ?? true;
  const place = tutorialDone ? null : (placeOverride ?? loadTutorialPlace());
  const tutorialStep = tutorialDone ? null : tutorialStepAfterWelcome(true);
  const buildPlotsLocked = !tutorialDone && tutorialStep === "plant-sprout";
  const vaultPlaced = place?.vaultPlaced === true;
  const warehousePlaced = place?.warehousePlaced === true;
  const factoryBuildStep = place?.factoryBuildStep === true;
  const dvorishcheBuildStep = place?.dvorishcheBuildStep === true;
  const appleTreeStep = place?.appleTreeStep === true;
  const hideOrphanSprout =
    !tutorialDone &&
    game.sproutPlanted === true &&
    place != null &&
    isTutorialPlaceAtStart(place);
  const sproutPlanted =
    tutorialDone || (game.sproutPlanted === true && !hideOrphanSprout);
  const showVault = tutorialDone || vaultPlaced;
  const tutorialShowAppleBadge = false;
  const showFarmPair =
    tutorialDone || tutorialShowAppleBadge || buildPlotsLocked;
  const warehouseVisible =
    showFarmPair &&
    !(buildPlotsLocked && !warehousePlaced) &&
    WAREHOUSE_FIELD_RASTER_READY;
  const factoryVisible =
    showFarmPair && !(buildPlotsLocked && !factoryBuildStep);
  const yardVisible =
    !(buildPlotsLocked && !dvorishcheBuildStep) &&
    DVORISHCHE_FIELD_RASTER_READY;
  const treeVisible = sproutPlanted;
  const tutorialTreeBuilt =
    !tutorialDone &&
    tutorialStep === "plant-sprout" &&
    appleTreeStep &&
    sproutPlanted;
  const capitalVisible =
    warehouseVisible ||
    factoryVisible ||
    (treeVisible && (tutorialDone || tutorialTreeBuilt));
  const tileVisible =
    warehouseVisible || factoryVisible || yardVisible || treeVisible || showVault;

  return uniqueUrls([
    ...SCENERY_URLS,
    ...(tileVisible ? [ISO_TILE_BOOT_URL] : []),
    ...(warehouseVisible ? [WAREHOUSE_FIELD_BOOT_URL] : []),
    ...(factoryVisible ? [FACTORY_FIELD_BOOT_URL] : []),
    ...(yardVisible ? [DVORISHCHE_FIELD_BOOT_URL] : []),
    ...(showVault ? [VAULT_FIELD_BOOT_URL] : []),
    ...(treeVisible ? [APPLE_TREE_BOOT_URL] : []),
    ...(capitalVisible ? [FIELD_OBJECT_CAPITAL_BOOT_URL] : []),
  ]);
}

/** Broken and failed decodes stay errors. naturalWidth 0 is never decoded. */
export function classifyBootBitmap(
  naturalWidth: number,
  decodeOk: boolean,
): "decoded" | "error" {
  if (!decodeOk || !(naturalWidth > 0)) return "error";
  return "decoded";
}

type BootImage = {
  src: string;
  currentSrc?: string;
  complete: boolean;
  naturalWidth: number;
  decode?: () => Promise<void>;
  addEventListener?(type: string, listener: () => void): void;
  removeEventListener?(type: string, listener: () => void): void;
};

function imageUrl(img: BootImage): string {
  return img.currentSrc || img.src;
}

async function acceptDecoded(img: BootImage, url: string): Promise<BootArtStatus> {
  let decodeOk = true;
  if (img.naturalWidth > 0 && img.decode) {
    try {
      await img.decode();
    } catch {
      decodeOk = false;
    }
  }
  return {
    url,
    status: classifyBootBitmap(img.naturalWidth, decodeOk && img.naturalWidth > 0),
  };
}

export function settleBootImage(
  img: BootImage,
  deadline: number,
): Promise<BootArtStatus> {
  const url = imageUrl(img);
  if (img.complete) return acceptDecoded(img, url);

  return new Promise((resolve) => {
    let done = false;
    const finish = (status: BootArtStatus) => {
      if (done) return;
      done = true;
      img.removeEventListener?.("load", onLoad);
      img.removeEventListener?.("error", onError);
      clearTimeout(timer);
      resolve(status);
    };
    const onLoad = () => {
      void acceptDecoded(img, url).then(finish);
    };
    const onError = () => finish({ url, status: "error" });
    const timer = setTimeout(
      () => finish({ url, status: "timeout" }),
      Math.max(0, deadline - Date.now()),
    );
    img.addEventListener?.("load", onLoad);
    img.addEventListener?.("error", onError);
  });
}

function loadBootUrl(url: string, deadline: number): Promise<BootArtStatus> {
  const img = new Image();
  img.src = url;
  return settleBootImage(img, deadline);
}

export async function preloadFieldBootArt(
  urls: readonly string[],
  deadline: number,
): Promise<BootArtStatus[]> {
  return Promise.all(uniqueUrls(urls).map((url) => loadBootUrl(url, deadline)));
}

export async function confirmFieldBootImages(
  root: ParentNode,
  deadline: number,
): Promise<BootArtStatus[]> {
  const nodes = root.querySelectorAll(FIELD_BOOT_ART_SELECTOR);
  const byUrl = new Map<string, BootImage>();
  nodes.forEach((node) => {
    if (!(node instanceof HTMLImageElement)) return;
    const url = node.currentSrc || node.src;
    if (!url || byUrl.has(url)) return;
    byUrl.set(url, node);
  });
  return Promise.all(
    [...byUrl.values()].map((img) => settleBootImage(img, deadline)),
  );
}

/** Inline scale is written by paintCamera. The stylesheet default is not proof. */
export function fieldCameraApplied(area: CameraTarget): boolean {
  const inline = area.style.getPropertyValue("--field-camera-scale").trim();
  const scale = Number(inline);
  const box = area.getBoundingClientRect();
  return inline !== "" && Number.isFinite(scale) && scale > 0 && box.width >= 1 && box.height >= 1;
}

export function waitForFieldCamera(
  area: CameraTarget,
  deadline: number,
): Promise<"applied" | "timeout"> {
  return new Promise((resolve) => {
    const check = () => {
      if (fieldCameraApplied(area)) {
        resolve("applied");
        return;
      }
      if (Date.now() >= deadline) {
        resolve("timeout");
        return;
      }
      requestAnimationFrame(check);
    };
    check();
  });
}

export function fieldBootFrameLabel(
  arts: readonly BootArtStatus[],
  camera: "applied" | "timeout",
): "ready" | "partial" {
  if (camera === "timeout") return "partial";
  if (arts.some((art) => art.status !== "decoded")) return "partial";
  return "ready";
}
