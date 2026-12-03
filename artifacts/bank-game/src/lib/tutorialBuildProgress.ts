import type { CSSProperties } from "react";
import {
  STUB_LOT_FIELD_ASSET,
  stubLotFieldArtImageStyle,
} from "@/lib/stubLotFieldArt";

/** Tutorial lots that play the hammer bar between the stub and the building. */
export const TUTORIAL_BUILD_OBJECTS = [
  "vault",
  "warehouse",
  "tree",
  "factory",
  "dvorishche",
] as const;

export type TutorialBuildObjectId = (typeof TUTORIAL_BUILD_OBJECTS)[number];

/** Gold fill, left to right. Linear. */
export const TUTORIAL_BUILD_FILL_MS = 3000;

/** Existing field-object fade. The next tutorial action waits this out too. */
export const TUTORIAL_BUILD_REVEAL_MS = 2600;

/**
 * Construction canvas. The stone, the lock and the border are the locked
 * stub. The trough, the fill and the hammer are overlays on that picture,
 * so the pad does not move when construction starts.
 */
export const BUILD_LOT_ASSET = {
  nativeWidth: STUB_LOT_FIELD_ASSET.nativeWidth,
  nativeHeight: STUB_LOT_FIELD_ASSET.nativeHeight,
  faceWidth: STUB_LOT_FIELD_ASSET.bodyWidth,
  faceCenterX: STUB_LOT_FIELD_ASSET.baseX,
  faceCenterY: STUB_LOT_FIELD_ASSET.baseY,
} as const;

/** Same plant as the locked stub. The bar rides that sprite; it is not a second pad. */
export function buildLotArtStyle(): CSSProperties {
  return stubLotFieldArtImageStyle();
}

/** Same opacity curve for the finished building and its isometric tile. */
export function tutorialBuildRevealStyle(): CSSProperties {
  return {
    animation: `field-object-appear ${TUTORIAL_BUILD_REVEAL_MS}ms ease-in-out both`,
    transition: "none",
  };
}

export type TutorialBuildPhase = "locked" | "constructing" | "revealing" | "built";

/** The locked pad is only the pre-build stub. Construction art replaces it. */
export function tutorialBuildStubVisible(phase: TutorialBuildPhase): boolean {
  return phase === "locked";
}

/**
 * Visual only. `placedOnLoad` (or a missing clock) means the server already
 * confirmed the lot, so a reload shows the finished building and does not
 * replay the bar.
 */
export function tutorialBuildPhase(input: {
  placed: boolean;
  placedOnLoad: boolean;
  startedAt: number | null;
  now: number;
}): TutorialBuildPhase {
  if (!input.placed) return "locked";
  if (input.placedOnLoad || input.startedAt == null) return "built";
  const elapsed = input.now - input.startedAt;
  if (elapsed < TUTORIAL_BUILD_FILL_MS) return "constructing";
  if (elapsed < TUTORIAL_BUILD_FILL_MS + TUTORIAL_BUILD_REVEAL_MS) return "revealing";
  return "built";
}

export function tutorialBuildFill(startedAt: number, now: number): number {
  const elapsed = now - startedAt;
  if (!(elapsed > 0)) return 0;
  if (elapsed >= TUTORIAL_BUILD_FILL_MS) return 1;
  return elapsed / TUTORIAL_BUILD_FILL_MS;
}

export function tutorialBuildHoldsAdvance(phase: TutorialBuildPhase): boolean {
  return phase === "constructing" || phase === "revealing";
}

/** Full construction canvas. The orange fill is the only part that grows. */
export const BUILD_BAR_CANVAS = { w: 1024, h: 682 } as const;
/** Inner well of the new trough, in pixels of the locked-stub canvas. */
export const BUILD_BAR_INNER = { x: 304, y: 412, w: 412, h: 30 } as const;
/**
 * Left edge of the hammer head on the stub canvas.
 * Shift 0 keeps the hammer where it was drawn, on the end of the gold.
 */
export const BUILD_BAR_SOURCE_EDGE = (510 - BUILD_BAR_INNER.x) / BUILD_BAR_INNER.w;

export function buildBarFillWindow(progress: number): {
  left: number;
  top: number;
  width: number;
  height: number;
} {
  const p = Math.min(1, Math.max(0, progress));
  return {
    left: BUILD_BAR_INNER.x / BUILD_BAR_CANVAS.w,
    top: BUILD_BAR_INNER.y / BUILD_BAR_CANVAS.h,
    width: (p * BUILD_BAR_INNER.w) / BUILD_BAR_CANVAS.w,
    height: BUILD_BAR_INNER.h / BUILD_BAR_CANVAS.h,
  };
}

/** Fraction of the bar width. Negative at 0 so the hammer starts on the left cap. */
export function buildBarHammerShift(progress: number): number {
  const p = Math.min(1, Math.max(0, progress));
  return (p - BUILD_BAR_SOURCE_EDGE) * (BUILD_BAR_INNER.w / BUILD_BAR_CANVAS.w);
}

export function tutorialBuildHostStyle(
  phase: TutorialBuildPhase,
  fade: CSSProperties | undefined,
): CSSProperties | undefined {
  if (phase === "constructing") {
    return { visibility: "hidden", opacity: 0, pointerEvents: "none" };
  }
  if (phase === "revealing") {
    return { ...(fade ?? tutorialBuildRevealStyle()), pointerEvents: "none" };
  }
  return fade;
}
