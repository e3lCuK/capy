/** Minimum time the post-login boot screen stays up. */
export const BOOT_MIN_MS = 1500;

/** Green tip, as a fraction of the progress-bar image width. */
export const BOOT_FILL_START = 0.022;
export const BOOT_FILL_END = 0.976;

/** Where the rounded green cap starts inside the full-bar image. */
export const BOOT_CAP_LEFT = 0.946;

/** Ease toward 90% and never cross it. Real completion is a separate step. */
export function bootCreep(elapsedMs: number): number {
  if (elapsedMs <= 0) return 0;
  return Math.min(0.9, 0.9 * (1 - Math.exp(-elapsedMs / 850)));
}

/** Share of the boot images that have actually decoded. */
export function bootArtProgress(decoded: number, total: number): number {
  if (!(total > 0) || decoded <= 0) return 0;
  return Math.min(1, decoded / total);
}

/**
 * 100% only after the load has finished and the minimum time has elapsed.
 * Until then the bar stays on the creep curve, at or below 90%.
 */
export function bootProgress(elapsedMs: number, ready: boolean): number {
  const creep = bootCreep(elapsedMs);
  if (!ready || elapsedMs < BOOT_MIN_MS) return creep;
  return 1;
}

/** Right-edge inset so the green grows from BOOT_FILL_START to BOOT_FILL_END. */
export function bootFillEdge(progress: number): number {
  const p = Math.max(0, Math.min(1, progress));
  return BOOT_FILL_START + p * (BOOT_FILL_END - BOOT_FILL_START);
}
