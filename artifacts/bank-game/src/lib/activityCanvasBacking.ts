/** Device pixels for an activity field. Drawing stays in logical units. */
export const ACTIVITY_CANVAS_DPR_CAP = 3;

export type ActivityCanvasBox = {
  width: number;
  height: number;
};

export type ActivityCanvasSync = {
  ready: boolean;
  resized: boolean;
  scaleX: number;
  scaleY: number;
  backingWidth: number;
  backingHeight: number;
};

type ActivityCanvasSurface = ActivityCanvasBox & {
  getBoundingClientRect(): ActivityCanvasBox;
};

/** Actual screen density, never above the cap. Invalid values fall back to 1. */
export function activityCanvasDeviceRatio(devicePixelRatio: number): number {
  const ratio = Number(devicePixelRatio);
  if (!Number.isFinite(ratio) || ratio <= 0) return 1;
  return Math.min(ACTIVITY_CANVAS_DPR_CAP, ratio);
}

/** Backing store in device pixels. Null until the field has a layout box. */
export function activityCanvasBackingSize(
  cssWidth: number,
  cssHeight: number,
  devicePixelRatio: number,
): ActivityCanvasBox | null {
  if (!(cssWidth > 0) || !(cssHeight > 0)) return null;
  const ratio = activityCanvasDeviceRatio(devicePixelRatio);
  return {
    width: Math.max(1, Math.round(cssWidth * ratio)),
    height: Math.max(1, Math.round(cssHeight * ratio)),
  };
}

/**
 * Map logical playfield units onto the backing store.
 * A taller logical field on a square canvas keeps its vertical squeeze.
 */
export function activityCanvasLogicalScale(
  backingWidth: number,
  backingHeight: number,
  logicalWidth: number,
  logicalHeight: number,
): { scaleX: number; scaleY: number } {
  return {
    scaleX: backingWidth / logicalWidth,
    scaleY: backingHeight / logicalHeight,
  };
}

/** Pointer position in logical units. Ignores the backing-store size. */
export function activityPointerToLogical(
  client: number,
  origin: number,
  cssSize: number,
  logicalSize: number,
): number {
  if (!(cssSize > 0)) return 0;
  return ((client - origin) * logicalSize) / cssSize;
}

export function applyActivityCanvasQuality(
  ctx: CanvasRenderingContext2D,
  scaleX: number,
  scaleY: number,
): void {
  ctx.setTransform(scaleX, 0, 0, scaleY, 0, 0);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
}

/**
 * Resize the bitmap only when the CSS box or the density changed.
 * Assigning the size clears the context, so quality is put back immediately.
 */
export function syncActivityCanvasBacking(
  canvas: ActivityCanvasSurface,
  ctx: CanvasRenderingContext2D,
  logicalWidth: number,
  logicalHeight: number,
  devicePixelRatio: number,
): ActivityCanvasSync {
  const rect = canvas.getBoundingClientRect();
  const next = activityCanvasBackingSize(rect.width, rect.height, devicePixelRatio);
  if (!next) {
    const scale = activityCanvasLogicalScale(
      canvas.width,
      canvas.height,
      logicalWidth,
      logicalHeight,
    );
    applyActivityCanvasQuality(ctx, scale.scaleX, scale.scaleY);
    return {
      ready: false,
      resized: false,
      scaleX: scale.scaleX,
      scaleY: scale.scaleY,
      backingWidth: canvas.width,
      backingHeight: canvas.height,
    };
  }

  const resized = canvas.width !== next.width || canvas.height !== next.height;
  if (resized) {
    canvas.width = next.width;
    canvas.height = next.height;
  }
  const scale = activityCanvasLogicalScale(
    canvas.width,
    canvas.height,
    logicalWidth,
    logicalHeight,
  );
  applyActivityCanvasQuality(ctx, scale.scaleX, scale.scaleY);
  return {
    ready: true,
    resized,
    scaleX: scale.scaleX,
    scaleY: scale.scaleY,
    backingWidth: canvas.width,
    backingHeight: canvas.height,
  };
}

/** Fires when the screen density changes, including a move between monitors. */
export function watchActivityCanvasRatio(onChange: () => void): () => void {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return () => {};
  }
  let media: MediaQueryList | null = null;
  const onMedia = () => {
    media?.removeEventListener("change", onMedia);
    onChange();
    listen();
  };
  const listen = () => {
    media = window.matchMedia(`(resolution: ${window.devicePixelRatio || 1}dppx)`);
    media.addEventListener("change", onMedia);
  };
  listen();
  return () => media?.removeEventListener("change", onMedia);
}
