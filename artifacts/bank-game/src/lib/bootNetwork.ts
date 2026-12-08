/** How many times a boot fetch may be attempted, including the first try. */
export const BOOT_STATE_ATTEMPTS = 3;

/** Automatic reloads when the document went offline before the app module ran. */
export const BOOT_RELOAD_ATTEMPTS = 3;

/**
 * After the network returns, wait before reloading a document whose module
 * never started. A request the browser actually resumes can finish in this
 * window. A request that stays frozen is restarted.
 */
export const BOOT_RELOAD_GRACE_MS = 2_000;

/**
 * Retry a failed boot fetch. A missing status is a network failure.
 * 401 and 403 are final. Other 4xx are final except 408 and 429.
 */
export function shouldRetryBootFetch(
  status: number | undefined,
  attempt: number,
  maxAttempts = BOOT_STATE_ATTEMPTS,
): boolean {
  if (attempt + 1 >= maxAttempts) return false;
  if (status === 401 || status === 403) return false;
  if (
    status != null &&
    status >= 400 &&
    status < 500 &&
    status !== 408 &&
    status !== 429
  ) {
    return false;
  }
  return true;
}

export function bootRetryDelayMs(attempt: number): number {
  return 400 * (attempt + 1);
}

/**
 * True when nothing new has decoded for the whole stall window.
 * A later decode moves `lastProgressAt` forward, so a slow download that
 * keeps finishing images does not expire.
 */
export function bootArtStallExpired(
  now: number,
  lastProgressAt: number,
  stallMs: number,
): boolean {
  return now - lastProgressAt >= stallMs;
}

/**
 * Reload only a document that actually lost the network before the app
 * module started. A slow link that never goes offline is left alone.
 */
export function shouldReloadUnbootedDocument(input: {
  started: boolean;
  sawOffline: boolean;
  reloads: number;
  maxReloads?: number;
}): boolean {
  if (input.started || !input.sawOffline) return false;
  return input.reloads < (input.maxReloads ?? BOOT_RELOAD_ATTEMPTS);
}
