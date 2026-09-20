/**
 * Diagnostic layout of the mountain host/art in WORLD space.
 * Does not move the mountain. Screen = world − camera.
 */

import { MOUNTAIN_WORLD_ANCHOR } from "@/lib/fieldIsoObjects";
import {
  WORLD_HEIGHT,
  WORLD_WIDTH,
  worldToViewport,
  worldYFromBottom,
  type FieldCamera,
} from "@/lib/fieldWorld";
import {
  MOUNTAIN_DISPLAY_SIZE,
  MOUNTAIN_FIELD_ASSET,
  MOUNTAIN_VISUAL_OFFSET,
  mountainFieldArtImageStyle,
} from "@/lib/mountainFieldArt";

export type WorldBox = {
  left: number;
  top: number;
  right: number;
  bottom: number;
  width: number;
  height: number;
};

export function mountainWorldAnchorTopLeft(): { x: number; y: number } {
  return {
    x: MOUNTAIN_WORLD_ANCHOR.x,
    y: worldYFromBottom(MOUNTAIN_WORLD_ANCHOR.bottom),
  };
}

/** Wrap box in world top-left coords. Host origin is wrap bottom-center. */
export function mountainWrapWorldBox(): WorldBox {
  const [width, height] = MOUNTAIN_DISPLAY_SIZE;
  const anchor = mountainWorldAnchorTopLeft();
  const left = anchor.x - width / 2 + MOUNTAIN_VISUAL_OFFSET.x;
  const top = anchor.y - height + MOUNTAIN_VISUAL_OFFSET.y;
  return {
    left,
    top,
    right: left + width,
    bottom: top + height,
    width,
    height,
  };
}

/** `<img>` box in world top-left coords (includes transparent PNG padding). */
export function mountainImageWorldBox(): WorldBox {
  const wrap = mountainWrapWorldBox();
  const style = mountainFieldArtImageStyle();
  const width = Number(style.width);
  const height = Number(style.height);
  const left = wrap.left + Number(style.left);
  const top = wrap.top + Number(style.top);
  return {
    left,
    top,
    right: left + width,
    bottom: top + height,
    width,
    height,
  };
}

export function boxIntersectsWorld(box: WorldBox): boolean {
  return (
    box.right > 0 &&
    box.left < WORLD_WIDTH &&
    box.bottom > 0 &&
    box.top < WORLD_HEIGHT
  );
}

export function boxIntersectsViewport(
  box: WorldBox,
  camera: FieldCamera,
  viewW: number,
  viewH: number,
): boolean {
  const tl = worldToViewport({ x: box.left, y: box.top }, camera);
  const br = worldToViewport({ x: box.right, y: box.bottom }, camera);
  return br.x > 0 && tl.x < viewW && br.y > 0 && tl.y < viewH;
}

export type VisibleRgbaBounds = {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
  count: number;
};

/** Opaque / non-key pixels in an RGBA buffer (native PNG space). */
export function visibleBoundsFromRgba(
  width: number,
  height: number,
  rgba: Uint8Array | Uint8ClampedArray,
  opts: { minAlpha?: number; minLum?: number } = {},
): VisibleRgbaBounds | null {
  const minAlpha = opts.minAlpha ?? 8;
  const minLum = opts.minLum ?? 16;
  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;
  let count = 0;
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const i = (y * width + x) * 4;
      const a = rgba[i + 3] ?? 255;
      if (a < minAlpha) continue;
      const lum = Math.max(rgba[i] ?? 0, rgba[i + 1] ?? 0, rgba[i + 2] ?? 0);
      if (lum < minLum) continue;
      count += 1;
      if (x < minX) minX = x;
      if (y < minY) minY = y;
      if (x > maxX) maxX = x;
      if (y > maxY) maxY = y;
    }
  }
  if (count === 0) return null;
  return { minX, minY, maxX, maxY, count };
}

export function nativeVisibleBoxToWorld(
  bounds: VisibleRgbaBounds,
  imageWorld: WorldBox,
): WorldBox {
  const sx = imageWorld.width / MOUNTAIN_FIELD_ASSET.nativeWidth;
  const sy = imageWorld.height / MOUNTAIN_FIELD_ASSET.nativeHeight;
  const left = imageWorld.left + bounds.minX * sx;
  const top = imageWorld.top + bounds.minY * sy;
  const width = (bounds.maxX - bounds.minX + 1) * sx;
  const height = (bounds.maxY - bounds.minY + 1) * sy;
  return {
    left,
    top,
    right: left + width,
    bottom: top + height,
    width,
    height,
  };
}

export function formatWorldPoint(point: { x: number; y: number }): string {
  return `${Math.round(point.x)}, ${Math.round(point.y)}`;
}

export function formatBox(box: WorldBox): string {
  return `${Math.round(box.left)},${Math.round(box.top)} → ${Math.round(box.right)},${Math.round(box.bottom)} (${Math.round(box.width)}×${Math.round(box.height)})`;
}

export type MountainDomProbe = {
  hostMounted: boolean;
  imgMounted: boolean;
  imgComplete: boolean;
  imgNaturalWidth: number;
  imgNaturalHeight: number;
  hostDisplay: string;
  hostVisibility: string;
  hostOpacity: string;
  hostClientWidth: number;
  hostClientHeight: number;
  wrapClientWidth: number;
  wrapClientHeight: number;
  hostZIndex: string;
  overflowClip: string[];
};

export function probeMountainDom(
  root: ParentNode | null = typeof document === "undefined" ? null : document,
): MountainDomProbe | null {
  if (!root) return null;
  const host = root.querySelector<HTMLElement>("[data-mountain-host='true']");
  const wrap = host?.querySelector<HTMLElement>(".mountain-art-wrap") ?? null;
  const img = host?.querySelector<HTMLImageElement>(".mountain-field-art") ?? null;
  const hostCs = host ? getComputedStyle(host) : null;
  const overflowClip: string[] = [];
  let node: HTMLElement | null = host;
  while (node) {
    const cs = getComputedStyle(node);
    const overflow = `${cs.overflow}/${cs.overflowX}/${cs.overflowY}`;
    if (
      cs.overflow === "hidden" ||
      cs.overflowX === "hidden" ||
      cs.overflowY === "hidden"
    ) {
      overflowClip.push(
        `${node.className.split(" ").filter(Boolean)[0] || node.tagName} ${overflow}`,
      );
    }
    node = node.parentElement;
  }
  return {
    hostMounted: Boolean(host),
    imgMounted: Boolean(img),
    imgComplete: Boolean(img?.complete),
    imgNaturalWidth: img?.naturalWidth ?? 0,
    imgNaturalHeight: img?.naturalHeight ?? 0,
    hostDisplay: hostCs?.display ?? "",
    hostVisibility: hostCs?.visibility ?? "",
    hostOpacity: hostCs?.opacity ?? "",
    hostClientWidth: host?.clientWidth ?? 0,
    hostClientHeight: host?.clientHeight ?? 0,
    wrapClientWidth: wrap?.clientWidth ?? 0,
    wrapClientHeight: wrap?.clientHeight ?? 0,
    hostZIndex: hostCs?.zIndex ?? "",
    overflowClip,
  };
}
