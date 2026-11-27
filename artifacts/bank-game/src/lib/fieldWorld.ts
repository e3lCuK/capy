/**
 * Kapitsa play-field world: a fixed 1920×1080 rectangle.
 * Viewport is only a window onto that world. Camera crops; it never
 * resizes the world or rewrites object coordinates.
 *
 * World origin is top-left:
 *   (0, 0)           (1920, 0)
 *   (0, 1080)        (1920, 1080)
 *
 * Iso cell (0, 0) sits on the farm-cluster center (X) and the planting
 * line (72px above the world bottom). Farm objects sit mid-world; their
 * world X is still derived from that origin.
 */

export const WORLD_WIDTH = 1920;
export const WORLD_HEIGHT = 1080;

export const WORLD_LEFT = 0;
export const WORLD_RIGHT = WORLD_WIDTH;
export const WORLD_TOP = 0;
export const WORLD_BOTTOM = WORLD_HEIGHT;

/** Inner inset so future objects are not planted on the world edge. */
export const WORLD_SAFE_MARGIN = 48;

/** Alias used by iso grid / CSS. Same physical world width. */
export const FIELD_WORLD_WIDTH = WORLD_WIDTH;
export const FIELD_WORLD_HEIGHT = WORLD_HEIGHT;

export const FIELD_VIEW_MOBILE = 430;
/** matchMedia: play shell goes full-window. */
export const FIELD_DESKTOP_MQ = "(min-width: 720px)";

/** Left edge of the 430px farm cluster inside the world. */
export const FIELD_SLOT_LEFT =
  (WORLD_WIDTH - FIELD_VIEW_MOBILE) / 2;

/** Center of the farm cluster (also the world center on X). */
export const FIELD_SLOT_CENTER = FIELD_SLOT_LEFT + FIELD_VIEW_MOBILE / 2;

/**
 * World X of each field host — the ground **anchor** (cell center).
 * Source of truth for the cell is FIELD_ISO_OBJECTS; keep these in sync
 * (tested). Hosts use `translateX(-50%)` so `left` is the anchor, not the
 * art's left edge.
 *
 * Values are cellToWorld(cellX, cellY).x with origin at FIELD_SLOT_CENTER.
 */
export const FIELD_WORLD_X = {
  tree: 984,
  vault: 840,
  warehouse: 864,
  factory: 1128,
  dvorishche: 1248,
  mountain: WORLD_WIDTH,
  pier: 0,
} as const;

export type FieldLayout = "desktop" | "mobile";

export type FieldCamera = {
  x: number;
  y: number;
};

/** World point kept at the middle of the view. Scale does not move it. */
export type FieldCameraCenter = {
  x: number;
  y: number;
};

/**
 * Camera scale is a multiplier on screen pixels, not on world coordinates.
 * 1 is the current picture. Pinch zoom stays inside the range below,
 * and never below the scale that still covers the viewport.
 */
export const FIELD_CAMERA_SCALE = 1;

/** Trial pinch range. A viewport can raise the minimum so the world still covers it. */
export const FIELD_CAMERA_SCALE_MIN = 0.65;
export const FIELD_CAMERA_SCALE_MAX = 1.25;

/**
 * Game-area height that keeps the reference scale of 1.
 * Phone portraits and desktop heights are at least this tall, so they stay at 1.
 * A shorter area, such as a phone in landscape, eases back by height / this value.
 */
export const FIELD_CAMERA_REFERENCE_HEIGHT = 450;

/** Pointer travel before a field press becomes a pan. Short taps stay taps. */
export const FIELD_CAMERA_PAN_THRESHOLD_PX = 8;

function finiteScale(scale: number): number {
  return Number.isFinite(scale) && scale > 0 ? scale : FIELD_CAMERA_SCALE;
}

/**
 * Smallest scale at which the 1920×1080 world still covers this viewport.
 * Below it, the world would be smaller than the screen and the area
 * outside the world would show through.
 */
export function fieldCameraCoverScale(
  viewWidth: number,
  viewHeight: number,
): number {
  const w = Math.max(0, viewWidth) / WORLD_WIDTH;
  const h = Math.max(0, viewHeight) / WORLD_HEIGHT;
  return Math.max(w, h);
}

/** Pinch scale, never under the cover scale and never under the trial minimum. */
export function clampFieldCameraScale(
  scale: number,
  viewWidth: number,
  viewHeight: number,
): number {
  const cover = fieldCameraCoverScale(viewWidth, viewHeight);
  const min = Math.max(FIELD_CAMERA_SCALE_MIN, cover);
  const max = Math.max(FIELD_CAMERA_SCALE_MAX, min);
  return Math.min(max, Math.max(min, finiteScale(scale)));
}

/**
 * Initial scale for this game area. Tall areas stay at 1.
 * Shorter areas ease back in proportion to the available height,
 * then the usual cover and pinch limits apply.
 */
export function fieldCameraBaseScale(
  viewWidth: number,
  viewHeight: number,
): number {
  const height = Math.max(0, viewHeight);
  const byHeight =
    height >= FIELD_CAMERA_REFERENCE_HEIGHT
      ? FIELD_CAMERA_SCALE
      : (height / FIELD_CAMERA_REFERENCE_HEIGHT) * FIELD_CAMERA_SCALE;
  return clampFieldCameraScale(byHeight, viewWidth, viewHeight);
}

/** How far the player has pinched relative to the base scale of this view. */
export function fieldCameraUserZoom(
  scale: number,
  viewWidth: number,
  viewHeight: number,
): number {
  const base = fieldCameraBaseScale(viewWidth, viewHeight);
  if (!(base > 0)) return 1;
  const zoom = finiteScale(scale) / base;
  return Number.isFinite(zoom) && zoom > 0 ? zoom : 1;
}

/** Absolute scale for a saved pinch ratio on this view. */
export function fieldCameraScaleForUserZoom(
  userZoom: number,
  viewWidth: number,
  viewHeight: number,
): number {
  const base = fieldCameraBaseScale(viewWidth, viewHeight);
  const zoom = Number.isFinite(userZoom) && userZoom > 0 ? userZoom : 1;
  return clampFieldCameraScale(zoom * base, viewWidth, viewHeight);
}

/** World width and height currently inside the viewport at this scale. */
export function fieldCameraVisibleSize(
  viewWidth: number,
  viewHeight: number,
  scale: number = FIELD_CAMERA_SCALE,
): { w: number; h: number } {
  const s = finiteScale(scale);
  return {
    w: Math.max(0, viewWidth) / s,
    h: Math.max(0, viewHeight) / s,
  };
}

export function clampFieldCamera(
  camera: FieldCamera,
  viewWidth: number,
  viewHeight: number,
  scale: number = FIELD_CAMERA_SCALE,
): FieldCamera {
  const visible = fieldCameraVisibleSize(viewWidth, viewHeight, scale);
  const maxX = Math.max(0, WORLD_WIDTH - visible.w);
  const maxY = Math.max(0, WORLD_HEIGHT - visible.h);
  return {
    x: Math.min(maxX, Math.max(0, camera.x)),
    y: Math.min(maxY, Math.max(0, camera.y)),
  };
}

/**
 * Default camera: farm cluster centered on X; world mid-height
 * centered in the viewport on Y so the five field objects sit mid-screen.
 * Used for the first open and an explicit reset, not for a resize.
 */
export function fieldCameraStart(
  viewWidth: number,
  viewHeight: number,
  scale: number = FIELD_CAMERA_SCALE,
): FieldCamera {
  const visible = fieldCameraVisibleSize(viewWidth, viewHeight, scale);
  const x =
    visible.w >= WORLD_WIDTH ? 0 : FIELD_SLOT_CENTER - visible.w / 2;
  const y =
    visible.h >= WORLD_HEIGHT ? 0 : (WORLD_HEIGHT - visible.h) / 2;
  return clampFieldCamera({ x, y }, viewWidth, viewHeight, scale);
}

/**
 * World point at the middle of the visible world rect.
 * A viewport larger than the world still reports the world center,
 * because the extra pixels are outside the world.
 */
export function fieldCameraCenter(
  camera: FieldCamera,
  viewWidth: number,
  viewHeight: number,
  scale: number = FIELD_CAMERA_SCALE,
): FieldCameraCenter {
  const rect = cameraViewWorldRect(camera, viewWidth, viewHeight, scale);
  return {
    x: rect.left + rect.width / 2,
    y: rect.top + rect.height / 2,
  };
}

/** Place `center` in the middle of the view, then keep the window inside the world. */
export function fieldCameraForCenter(
  center: FieldCameraCenter,
  viewWidth: number,
  viewHeight: number,
  scale: number = FIELD_CAMERA_SCALE,
): FieldCamera {
  const visible = fieldCameraVisibleSize(viewWidth, viewHeight, scale);
  return clampFieldCamera(
    {
      x: center.x - visible.w / 2,
      y: center.y - visible.h / 2,
    },
    viewWidth,
    viewHeight,
    scale,
  );
}

/**
 * Change scale while keeping the world point under (anchorX, anchorY)
 * on that screen point. The result is clamped to the world, so a pinch
 * at the edge may let the point drift once the window hits the border.
 */
export function zoomFieldCamera(
  camera: FieldCamera,
  viewWidth: number,
  viewHeight: number,
  scale: number,
  nextScale: number,
  anchorX: number,
  anchorY: number,
): { camera: FieldCamera; scale: number } {
  const current = finiteScale(scale);
  const target = clampFieldCameraScale(nextScale, viewWidth, viewHeight);
  const worldX = camera.x + anchorX / current;
  const worldY = camera.y + anchorY / current;
  return {
    scale: target,
    camera: clampFieldCamera(
      {
        x: worldX - anchorX / target,
        y: worldY - anchorY / target,
      },
      viewWidth,
      viewHeight,
      target,
    ),
  };
}

/** Finger delta is in screen pixels. World coordinates move by dx / scale. */
export function panFieldCamera(
  camera: FieldCamera,
  viewWidth: number,
  viewHeight: number,
  dx: number,
  dy: number,
  scale: number = FIELD_CAMERA_SCALE,
): FieldCamera {
  const s = finiteScale(scale);
  const visible = fieldCameraVisibleSize(viewWidth, viewHeight, s);
  return fieldCameraForCenter(
    {
      x: camera.x + visible.w / 2 - dx / s,
      y: camera.y + visible.h / 2 - dy / s,
    },
    viewWidth,
    viewHeight,
    s,
  );
}

export function fieldCameraPanPastThreshold(dx: number, dy: number): boolean {
  return (
    dx * dx + dy * dy >=
    FIELD_CAMERA_PAN_THRESHOLD_PX * FIELD_CAMERA_PAN_THRESHOLD_PX
  );
}

/** screen = (world − camera) × scale. Does not mutate world coordinates. */
export function worldToViewport(
  world: { x: number; y: number },
  camera: FieldCamera,
  scale: number = FIELD_CAMERA_SCALE,
): { x: number; y: number } {
  const s = finiteScale(scale);
  return {
    x: (world.x - camera.x) * s,
    y: (world.y - camera.y) * s,
  };
}

/**
 * Visible WORLD rectangle for a camera window.
 * screen = world − camera; this is the world crop currently on screen.
 */
export function cameraViewWorldRect(
  camera: FieldCamera,
  viewWidth: number,
  viewHeight: number,
  scale: number = FIELD_CAMERA_SCALE,
): {
  left: number;
  top: number;
  right: number;
  bottom: number;
  width: number;
  height: number;
} {
  const visible = fieldCameraVisibleSize(viewWidth, viewHeight, scale);
  const vw = Math.min(visible.w, WORLD_WIDTH);
  const vh = Math.min(visible.h, WORLD_HEIGHT);
  const left = camera.x;
  const top = camera.y;
  return {
    left,
    top,
    right: left + vw,
    bottom: top + vh,
    width: vw,
    height: vh,
  };
}

/** Top-origin world Y from CSS `bottom` (distance from the world floor). */
export function worldYFromBottom(bottom: number): number {
  return WORLD_HEIGHT - bottom;
}

export function isFieldDesktopLayout(
  matchesDesktop: boolean,
): FieldLayout {
  return matchesDesktop ? "desktop" : "mobile";
}
