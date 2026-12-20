/**
 * Approved capybara clips and the pen fence, already cropped to WebP.
 * GIF sources are not imported, so they stay out of the production bundle.
 * Every frame of a clip shares one canvas and one foot anchor.
 */

import type { CSSProperties } from "react";
import isoTileUrl from "@/assets/iso-tile.webp";
import fenceUrl from "@/assets/capy/fence.webp";
import idle0 from "@/assets/capy/idle-0.webp";
import idle1 from "@/assets/capy/idle-1.webp";
import idle2 from "@/assets/capy/idle-2.webp";
import idle3 from "@/assets/capy/idle-3.webp";
import walk0 from "@/assets/capy/walk-0.webp";
import walk1 from "@/assets/capy/walk-1.webp";
import walk2 from "@/assets/capy/walk-2.webp";
import walk3 from "@/assets/capy/walk-3.webp";
import eat0 from "@/assets/capy/eat-0.webp";
import eat1 from "@/assets/capy/eat-1.webp";
import eat2 from "@/assets/capy/eat-2.webp";
import eat3 from "@/assets/capy/eat-3.webp";
import drink0 from "@/assets/capy/drink-0.webp";
import drink1 from "@/assets/capy/drink-1.webp";
import drink2 from "@/assets/capy/drink-2.webp";
import drink3 from "@/assets/capy/drink-3.webp";
import { CAPY_FACE_WIDTH } from "@/lib/capyEnclosure";
import type { CapyFacing, CapyFootprint, CapyHole } from "@/lib/capyWander";
import { GRID_PLATFORM_SCALE_Y } from "@/lib/isoGrid";
import { ISO_TILE_ASSET } from "@/lib/isoTilePlatform";

export const CAPY_FLOOR_URL = isoTileUrl;
export const CAPY_FENCE_URL = fenceUrl;

/** Ear-to-feet span the clips were normalized to, in source pixels. */
export const CAPY_REF_SPAN = 410;

/** On-field ear-to-feet before the per-clip body correction. */
export const CAPY_EAR_TO_FEET = 48;

export const CAPY_SPRITE_SCALE = CAPY_EAR_TO_FEET / CAPY_REF_SPAN;

/**
 * Opaque area of frame 0, as sqrt(pixels). The rear view is scaled by
 * sqrt(walk / idle) so the linear size follows the silhouette area.
 */
export const CAPY_BODY_MASS = {
  idle: 282,
  walk: 341,
  eat: 341,
  drink: 341,
} as const;

export const CAPY_IDLE_BODY_SCALE = Math.sqrt(
  CAPY_BODY_MASS.walk / CAPY_BODY_MASS.idle,
);

export type CapyClipName = "idle" | "walk" | "eat" | "drink";

export type CapyHold = "idle" | "left" | "right" | "up" | "eat" | "drink";

export type CapyClip = {
  urls: readonly string[];
  durationMs: readonly number[];
  width: number;
  height: number;
  anchorX: number;
  anchorY: number;
  /** Multiplier on top of the shared ear-to-feet scale. 1 keeps the profile. */
  bodyScale: number;
};

export const CAPY_CLIPS: Record<CapyClipName, CapyClip> = {
  idle: {
    urls: [idle0, idle1, idle2, idle3],
    durationMs: [200, 200, 200, 200],
    width: 537,
    height: 528,
    anchorX: 266,
    anchorY: 474,
    bodyScale: CAPY_IDLE_BODY_SCALE,
  },
  walk: {
    urls: [walk0, walk1, walk2, walk3],
    durationMs: [180, 180, 180, 180],
    width: 914,
    height: 453,
    anchorX: 484,
    anchorY: 431,
    bodyScale: 1,
  },
  eat: {
    urls: [eat0, eat1, eat2, eat3],
    durationMs: [450, 450, 450, 450],
    width: 911,
    height: 457,
    anchorX: 483,
    anchorY: 428,
    bodyScale: 1,
  },
  drink: {
    urls: [drink0, drink1, drink2, drink3],
    durationMs: [350, 350, 350, 350],
    width: 830,
    height: 419,
    anchorX: 405,
    anchorY: 413,
    bodyScale: 1,
  },
};

/**
 * Cropped fence. Stone tips are slightly taller than a 2:1 diamond,
 * so the sprite is scaled in Y around the stone center until the tips match.
 */
export const CAPY_FENCE = {
  width: 883,
  height: 581,
  anchorX: 441,
  anchorY: 332,
  splitY: 316,
  stoneWidth: 876,
  stoneHeight: 464,
  hole: { left: 149, top: 117, right: 729, bottom: 454 },
} as const;

export const CAPY_FENCE_SCALE = CAPY_FACE_WIDTH / CAPY_FENCE.stoneWidth;

/** 2:1 cell face over the stone's own aspect. */
export const CAPY_FENCE_SCALE_Y =
  0.5 / (CAPY_FENCE.stoneHeight / CAPY_FENCE.stoneWidth);

export function capyFrameIndex(clip: CapyClip, elapsedMs: number): number {
  const total = clip.durationMs.reduce((sum, ms) => sum + ms, 0);
  let time = ((elapsedMs % total) + total) % total;
  for (let index = 0; index < clip.durationMs.length; index += 1) {
    const frame = clip.durationMs[index] ?? 0;
    if (time < frame) return index;
    time -= frame;
  }
  return 0;
}

export function capySpriteStyle(clip: CapyClip, flip: boolean): CSSProperties {
  const scale = CAPY_SPRITE_SCALE * clip.bodyScale;
  const width = clip.width * scale;
  const height = clip.height * scale;
  const originX = clip.anchorX * scale;
  const originY = clip.anchorY * scale;
  return {
    width,
    height,
    left: -originX,
    bottom: -(height - originY),
    transform: flip ? "scaleX(-1)" : undefined,
    transformOrigin: `${originX}px ${originY}px`,
  };
}

export function capyFenceStyle(half: "far" | "near"): CSSProperties {
  const { width, height, anchorX, anchorY, splitY } = CAPY_FENCE;
  const scale = CAPY_FENCE_SCALE;
  const boxW = width * scale;
  const boxH = height * scale;
  const originX = anchorX * scale;
  const originY = anchorY * scale;
  const split = splitY / height;
  return {
    width: boxW,
    height: boxH,
    left: -originX,
    bottom: -(boxH - originY),
    transform: `scaleY(${CAPY_FENCE_SCALE_Y})`,
    transformOrigin: `${originX}px ${originY}px`,
    clipPath:
      half === "far"
        ? `inset(0 0 ${(1 - split) * 100}% 0)`
        : `inset(${split * 100}% 0 0 0)`,
  };
}

/** Interior of the pen, in field pixels. +y points at the far fence. */
export function capyHole(): CapyHole {
  const scale = CAPY_FENCE_SCALE;
  const scaleY = scale * CAPY_FENCE_SCALE_Y;
  const { hole, anchorX, anchorY } = CAPY_FENCE;
  return {
    cx: ((hole.left + hole.right) / 2 - anchorX) * scale,
    cy: (anchorY - (hole.top + hole.bottom) / 2) * scaleY,
    halfW: ((hole.right - hole.left) * scale) / 2,
    halfH: ((hole.bottom - hole.top) * scaleY) / 2,
  };
}

export const CAPY_HOLE = capyHole();

/**
 * Left and right edges of the lower body, in field pixels from the foot
 * anchor. Measured on every frame at the body scale above, from the feet
 * up to 6px. The chest and ears rise over the far rail and are not part
 * of this footprint. +y is toward the far fence.
 */
export const CAPY_FOOTPRINT: {
  idle: CapyFootprint;
  walkRight: CapyFootprint;
  walkLeft: CapyFootprint;
} = {
  idle: [
    { dx: -12.61, dy: 0 },
    { dx: -9.39, dy: 0 },
    { dx: -17.38, dy: 2 },
    { dx: -5.67, dy: 2 },
    { dx: -18.28, dy: 4 },
    { dx: -5.02, dy: 4 },
    { dx: -21.24, dy: 6 },
    { dx: -6.05, dy: 6 },
  ],
  walkRight: [
    { dx: -3.75, dy: 0 },
    { dx: 9.01, dy: 0 },
    { dx: -8.08, dy: 2 },
    { dx: 12.41, dy: 2 },
    { dx: -21.42, dy: 4 },
    { dx: 11.94, dy: 4 },
    { dx: -27.63, dy: 6 },
    { dx: 10.89, dy: 6 },
  ],
  walkLeft: [
    { dx: 3.75, dy: 0 },
    { dx: -9.01, dy: 0 },
    { dx: 8.08, dy: 2 },
    { dx: -12.41, dy: 2 },
    { dx: 21.42, dy: 4 },
    { dx: -11.94, dy: 4 },
    { dx: 27.63, dy: 6 },
    { dx: -10.89, dy: 6 },
  ],
};

/** Footprint of the clip that is actually on screen for this facing. */
export function capyShownFootprint(facing: CapyFacing): CapyFootprint {
  if (facing === "left") return CAPY_FOOTPRINT.walkLeft;
  if (facing === "right") return CAPY_FOOTPRINT.walkRight;
  return CAPY_FOOTPRINT.idle;
}

/**
 * Shift that puts the lower body on the hole center.
 * The foot anchor is not under the middle of the body.
 */
const CAPY_HOLD_SHIFT: Record<CapyHold, number> = {
  idle: 13.65,
  up: 13.65,
  right: 8.37,
  left: -8.37,
  eat: -1.76,
  drink: -9.95,
};

export function capyHoldAnchor(hold: CapyHold): { x: number; y: number } {
  return {
    x: CAPY_HOLE.cx + CAPY_HOLD_SHIFT[hold],
    y: CAPY_HOLE.cy,
  };
}

/** Stone floor, a little larger than the opening so the border covers the edge. */
export function capyFloorStyle(): CSSProperties {
  const scale = CAPY_FENCE_SCALE;
  const scaleY = scale * CAPY_FENCE_SCALE_Y;
  const { hole, anchorX, anchorY } = CAPY_FENCE;
  const holeW = (hole.right - hole.left) * scale;
  const faceW = holeW + 14;
  const art = faceW / ISO_TILE_ASSET.faceWidth;
  const width = ISO_TILE_ASSET.nativeWidth * art;
  const height = ISO_TILE_ASSET.nativeHeight * art;
  const originX = ISO_TILE_ASSET.faceCenterX * art;
  const originY = ISO_TILE_ASSET.faceCenterY * art;
  const holeCx = (hole.left + hole.right) / 2;
  const holeCy = (hole.top + hole.bottom) / 2;
  const dx = (holeCx - anchorX) * scale;
  const dy = (anchorY - holeCy) * scaleY;
  return {
    width,
    height,
    left: dx - originX,
    bottom: dy - (height - originY),
    transform: `scaleY(${GRID_PLATFORM_SCALE_Y})`,
    transformOrigin: `${originX}px ${originY}px`,
  };
}
