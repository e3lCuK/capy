/**
 * Visible hole of the Metelka stone frame on `.game-area--metelka-play`.
 *
 * The source tile is 420px. The straight stone is 48px thick and the inner
 * corner radius is 54px. `border-image-slice: 102` is drawn at 34px, so the
 * screen frame is 48×34/102 = 16px and the corner radius is 54×34/102 = 18px.
 * Those match `--metelka-frame` and `--metelka-hole-radius`.
 *
 * Web positions are fractions of the whole field. A fixed fraction does not
 * clear a fixed pixel frame on a narrow screen, so each web is placed from
 * its own painted and clickable extent.
 */
export const METELKA_FRAME_PX = 16;
export const METELKA_HOLE_RADIUS_PX = 18;

/** Peak of `excess-web-pulse` (`transform: scale(1.34)`). */
export const EXCESS_WEB_PULSE_SCALE = 1.34;

/** Half-size of the painted, rotated, pulsing glyph and of the hit box. */
export function excessWebExtentPx(
  visualPx: number,
  hitPx: number,
  rotationDeg: number,
): number {
  const visual = Number.isFinite(visualPx) ? Math.max(0, visualPx) : 0;
  const hit = Number.isFinite(hitPx) ? Math.max(0, hitPx) : 0;
  const rad = ((Number.isFinite(rotationDeg) ? rotationDeg : 0) * Math.PI) / 180;
  const rotated = Math.abs(Math.cos(rad)) + Math.abs(Math.sin(rad));
  const paintedHalf = (visual / 2) * rotated * EXCESS_WEB_PULSE_SCALE;
  return Math.max(hit / 2, paintedHalf);
}

/**
 * CSS position along one axis. Percentages and the inherited frame variable
 * stay in the same box, so browser zoom and DPR do not pull the web under
 * the stone. The hit box is at least 44px, so the extent is wider than the
 * 18px corner and a straight inset also clears the rounded corners.
 */
export function excessWebAxisCss(normalized: number, extentPx: number): string {
  const fraction = Number.isFinite(normalized) ? normalized : 0.5;
  const extent = Number.isFinite(extentPx) ? Math.max(0, extentPx) : 0;
  const pct = `${(fraction * 100).toFixed(3)}%`;
  const frame = `var(--metelka-frame, ${METELKA_FRAME_PX}px)`;
  const edge = `calc(${frame} + ${extent.toFixed(2)}px)`;
  return `clamp(${edge}, ${pct}, calc(100% - ${frame} - ${extent.toFixed(2)}px))`;
}

/** Pixel result of `excessWebAxisCss` for a measured field length. */
export function resolveExcessWebAxisPx(
  normalized: number,
  fieldPx: number,
  extentPx: number,
  framePx: number = METELKA_FRAME_PX,
): number {
  const field = Number.isFinite(fieldPx) ? fieldPx : 0;
  const extent = Number.isFinite(extentPx) ? Math.max(0, extentPx) : 0;
  const frame = Number.isFinite(framePx) ? framePx : METELKA_FRAME_PX;
  const min = frame + extent;
  const max = field - frame - extent;
  const raw = (Number.isFinite(normalized) ? normalized : 0.5) * field;
  if (!(max > min)) return field / 2;
  return Math.min(max, Math.max(min, raw));
}

export function resolveExcessWebCenter(input: {
  x: number;
  y: number;
  fieldWidth: number;
  fieldHeight: number;
  extentPx: number;
  framePx?: number;
  holeRadiusPx?: number;
}): { x: number; y: number } {
  const frame = input.framePx ?? METELKA_FRAME_PX;
  const radius = input.holeRadiusPx ?? METELKA_HOLE_RADIUS_PX;
  const extent = Math.max(0, input.extentPx);
  let x = resolveExcessWebAxisPx(input.x, input.fieldWidth, extent, frame);
  let y = resolveExcessWebAxisPx(input.y, input.fieldHeight, extent, frame);
  const width = input.fieldWidth;
  const height = input.fieldHeight;
  if (extent < radius && width > 0 && height > 0) {
    const inner = radius - extent;
    const arcs: Array<[number, number, boolean, boolean]> = [
      [frame + radius, frame + radius, true, true],
      [width - frame - radius, frame + radius, false, true],
      [frame + radius, height - frame - radius, true, false],
      [width - frame - radius, height - frame - radius, false, false],
    ];
    for (const [ax, ay, lowX, lowY] of arcs) {
      const inCornerX = lowX ? x < ax : x > ax;
      const inCornerY = lowY ? y < ay : y > ay;
      if (!inCornerX || !inCornerY) continue;
      const dx = x - ax;
      const dy = y - ay;
      const dist = Math.hypot(dx, dy);
      if (dist > inner && dist > 0) {
        x = ax + (dx / dist) * inner;
        y = ay + (dy / dist) * inner;
      }
    }
    x = resolveExcessWebAxisPx(x / width, width, extent, frame);
    y = resolveExcessWebAxisPx(y / height, height, extent, frame);
  }
  return { x, y };
}

/** Previous placement: keep only the hit box inside the outer field edge. */
export function legacyWebAxisPx(
  normalized: number,
  fieldPx: number,
  hitHalfPx: number,
): number {
  const field = Number.isFinite(fieldPx) ? fieldPx : 0;
  const half = Number.isFinite(hitHalfPx) ? Math.max(0, hitHalfPx) : 0;
  const min = half;
  const max = field - half;
  const raw = (Number.isFinite(normalized) ? normalized : 0.5) * field;
  if (!(max > min)) return field / 2;
  return Math.min(max, Math.max(min, raw));
}

export function pointInMetelkaHole(
  x: number,
  y: number,
  fieldWidth: number,
  fieldHeight: number,
  framePx: number = METELKA_FRAME_PX,
  holeRadiusPx: number = METELKA_HOLE_RADIUS_PX,
): boolean {
  const left = framePx;
  const top = framePx;
  const right = fieldWidth - framePx;
  const bottom = fieldHeight - framePx;
  if (x < left - 1e-4 || y < top - 1e-4 || x > right + 1e-4 || y > bottom + 1e-4) {
    return false;
  }
  const arcs: Array<[number, number, boolean, boolean]> = [
    [left + holeRadiusPx, top + holeRadiusPx, true, true],
    [right - holeRadiusPx, top + holeRadiusPx, false, true],
    [left + holeRadiusPx, bottom - holeRadiusPx, true, false],
    [right - holeRadiusPx, bottom - holeRadiusPx, false, false],
  ];
  for (const [ax, ay, beforeX, beforeY] of arcs) {
    const inX = beforeX ? x < ax : x > ax;
    const inY = beforeY ? y < ay : y > ay;
    if (inX && inY) {
      return Math.hypot(x - ax, y - ay) <= holeRadiusPx + 1e-4;
    }
  }
  return true;
}

/** True when the whole disk of `extentPx` stays inside the rounded hole. */
export function webDiskInsideMetelkaHole(
  centerX: number,
  centerY: number,
  extentPx: number,
  fieldWidth: number,
  fieldHeight: number,
  framePx: number = METELKA_FRAME_PX,
  holeRadiusPx: number = METELKA_HOLE_RADIUS_PX,
): boolean {
  if (
    !pointInMetelkaHole(
      centerX,
      centerY,
      fieldWidth,
      fieldHeight,
      framePx,
      holeRadiusPx,
    )
  ) {
    return false;
  }
  const steps = 64;
  for (let i = 0; i < steps; i++) {
    const angle = (i / steps) * Math.PI * 2;
    const x = centerX + Math.cos(angle) * extentPx;
    const y = centerY + Math.sin(angle) * extentPx;
    if (
      !pointInMetelkaHole(x, y, fieldWidth, fieldHeight, framePx, holeRadiusPx)
    ) {
      return false;
    }
  }
  return true;
}
