/**
 * Play-field view:
 * - Care — tree (sun after tutorial; water → factory, fertilizer → warehouse)
 * - Dvorishche — excess column + Metelka
 * - Warehouse — one fertilizer root + fertilizer activity
 * - Factory — one water root + water activity
 * - Vault — farm capital map (safe ↔ objects)
 */

import type { EconomyV3RootKind } from "@/lib/api";
import { clampTreeStage } from "@/lib/appleProduction";
import { TREE_STAGE_NAMES } from "@/lib/engine";
import {
  V3_ACTIVITY_ACCENT_COLORS,
  V3_METELKA_RIM,
} from "@/lib/v3ActivityColors";
import {
  clampFactoryStage,
  factoryStageName,
} from "@/lib/juiceProduction";
import { clampWarehouseStage, warehouseStageName } from "@/lib/warehouse";

export type FieldMode =
  | "care"
  | "dvorishche"
  | "warehouse"
  | "factory"
  | "vault";

export function canEnterDvorishche(tutorialDone: boolean): boolean {
  return tutorialDone === true;
}

export function canEnterWarehouse(tutorialDone: boolean): boolean {
  return tutorialDone === true;
}

export function canEnterFactory(tutorialDone: boolean): boolean {
  return tutorialDone === true;
}

export function canEnterVault(tutorialDone: boolean): boolean {
  return tutorialDone === true;
}

/** Tree (canopy + trunk) returns to Care HUD; blocked while cobweb cleaning. */
export function canExitDvorishche(excessCleaning: boolean): boolean {
  return excessCleaning !== true;
}

export function canExitWarehouse(excessCleaning: boolean): boolean {
  return excessCleaning !== true;
}

export function canExitFactory(excessCleaning: boolean): boolean {
  return excessCleaning !== true;
}

export function canExitVault(excessCleaning: boolean): boolean {
  return excessCleaning !== true;
}

/** Roots shown under the tree for this field view. */
export function v3VisibleRootKinds(
  mode: FieldMode,
  tutorialDone: boolean,
): EconomyV3RootKind[] {
  if (mode === "warehouse") return ["fertilizer"];
  if (mode === "factory") return ["water"];
  if (mode === "dvorishche" || mode === "vault") return [];
  if (!tutorialDone) return ["water", "sun", "fertilizer"];
  return ["sun"];
}

/** Activity buttons in the soil row for this field view. */
export function v3VisibleActivityKinds(
  mode: FieldMode,
  tutorialDone: boolean,
): EconomyV3RootKind[] {
  if (mode === "warehouse") return ["fertilizer"];
  if (mode === "factory") return ["water"];
  if (mode === "dvorishche" || mode === "vault") return [];
  if (!tutorialDone) return ["water", "sun", "fertilizer"];
  return ["sun"];
}

/** Default flask/capital chrome while the tutorial trio is on screen. */
export const V3_FLASK_DEFAULT_CHROME = "#c9920a";

/** @deprecated Stage is derived from lifetime juice; kept for older tests. */
export const FACTORY_STAGE_ROMAN = "I";

/** used/capacity under «Склад I» — stays on the stock page, not a flip flash. */
export function shouldShowWarehousePageFill(input: {
  stockOpen?: boolean;
  capacityGain?: number;
}): boolean {
  return (
    input.stockOpen === true || (Number(input.capacityGain) || 0) > 0
  );
}

/** Stages-help modal opens on the object the player is looking at. */
export function farmStagesHelpInitialTab(
  mode: FieldMode,
): "tree" | "warehouse" | "factory" {
  if (mode === "warehouse") return "warehouse";
  if (mode === "factory") return "factory";
  return "tree";
}

/**
 * Cloud caption: object name + Roman stage when the object has stages.
 * Yard and vault have no stages.
 */
export function skyObjectStageLabel(input: {
  mode: FieldMode;
  treeStage?: unknown;
  warehouseStage?: unknown;
  factoryStage?: unknown;
}): string | null {
  if (input.mode === "care") {
    const stage = clampTreeStage(input.treeStage);
    return `Яблоня ${TREE_STAGE_NAMES[stage - 1]}`;
  }
  if (input.mode === "warehouse") {
    return `Склад ${warehouseStageName(clampWarehouseStage(input.warehouseStage))}`;
  }
  if (input.mode === "factory") {
    return `Завод ${factoryStageName(clampFactoryStage(input.factoryStage))}`;
  }
  if (input.mode === "dvorishche") return "Дворище";
  return null;
}

/** Activity button copy. Warehouse fertilizer is «Шестерёнки»; kind stays fertilizer. */
export function v3ActivityButtonLabel(
  kind: EconomyV3RootKind,
  mode: FieldMode,
): string {
  if (kind === "water") {
    return mode === "factory" ? "Полив" : "Вода";
  }
  if (kind === "sun") return "Свет";
  if (kind === "fertilizer") {
    return mode === "warehouse" ? "Шестерёнки" : "Удобрение";
  }
  return "";
}

/**
 * Rim + labels on the sky flask / capital button — same --ac as the
 * visible activity (sun / water / fertilizer) or Metelka in the yard.
 */
export function v3SkyChromeAccent(
  mode: FieldMode,
  tutorialDone: boolean,
): string {
  if (mode === "dvorishche") return V3_METELKA_RIM;
  if (mode === "vault") return V3_FLASK_DEFAULT_CHROME;
  const kinds = v3VisibleActivityKinds(mode, tutorialDone);
  if (kinds.length === 1) return V3_ACTIVITY_ACCENT_COLORS[kinds[0]];
  return V3_FLASK_DEFAULT_CHROME;
}

/** Gold flask on the object that holds capital. Yard stays on its grey accent. */
export function v3ObjectFlaskChrome(input: {
  accent: string;
  capital: number;
  grey?: boolean;
}): string {
  if (input.grey) return input.accent;
  if ((Number(input.capital) || 0) > 0) return V3_FLASK_DEFAULT_CHROME;
  return input.accent;
}

/**
 * Column → Metelka collect: ≥1s still on the stem, not cleaning.
 */
export function canTransferDvorishcheExcess(input: {
  remainingSeconds: number;
  transferring?: boolean;
  cleaning?: boolean;
  busy?: boolean;
}): boolean {
  if (input.busy === true) return false;
  if (input.cleaning === true) return false;
  if (input.transferring === true) return false;
  return input.remainingSeconds >= 1;
}

/**
 * Metelka start: ≥5s already on the button, idle Care.
 */
export function canPressDvorishcheMetelka(input: {
  metelkaReserveSeconds: number;
  careBlocksMetelka: boolean;
  transferring?: boolean;
  busy?: boolean;
}): boolean {
  if (input.busy === true) return false;
  if (input.transferring === true) return false;
  if (input.careBlocksMetelka) return false;
  return input.metelkaReserveSeconds >= 5;
}
