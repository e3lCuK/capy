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
  tree: 864,
  vault: 960,
  warehouse: 936,
  factory: 1032,
  dvorishche: 1104,
  mountain: WORLD_WIDTH,
  pier: 0,
} as const;

export type FieldLayout = "desktop" | "mobile";

export type FieldCamera = {
  x: number;
  y: number;
};

export function clampFieldCamera(
  camera: FieldCamera,
  viewWidth: number,
  viewHeight: number,
): FieldCamera {
  const vw = Math.max(0, viewWidth);
  const vh = Math.max(0, viewHeight);
  const maxX = Math.max(0, WORLD_WIDTH - vw);
  const maxY = Math.max(0, WORLD_HEIGHT - vh);
  return {
    x: Math.min(maxX, Math.max(0, camera.x)),
    y: Math.min(maxY, Math.max(0, camera.y)),
  };
}

/**
 * Default camera: farm cluster centered on X; world mid-height
 * centered in the viewport on Y so the five field objects sit mid-screen.
 */
export function fieldCameraStart(
  viewWidth: number,
  viewHeight: number,
): FieldCamera {
  const x =
    viewWidth >= WORLD_WIDTH ? 0 : FIELD_SLOT_CENTER - viewWidth / 2;
  const y =
    viewHeight >= WORLD_HEIGHT ? 0 : (WORLD_HEIGHT - viewHeight) / 2;
  return clampFieldCamera({ x, y }, viewWidth, viewHeight);
}

/** screen = world − camera. Does not mutate world coordinates. */
export function worldToViewport(
  world: { x: number; y: number },
  camera: FieldCamera,
): { x: number; y: number } {
  return {
    x: world.x - camera.x,
    y: world.y - camera.y,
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
): {
  left: number;
  top: number;
  right: number;
  bottom: number;
  width: number;
  height: number;
} {
  const vw = Math.min(Math.max(0, viewWidth), WORLD_WIDTH);
  const vh = Math.min(Math.max(0, viewHeight), WORLD_HEIGHT);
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
