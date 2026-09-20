/**
 * Apple leftover (0–99) that survives F5 when GET omits appleProgress
 * (stale API) or the first paint happens before poll.
 * Server apple_progress is still SoT when the field is present.
 */

export const APPLE_PROGRESS_STORAGE_KEY = "rostok.v3.appleProgress";
const UNIT = 100;

let memoryProgress = 0;

function clampRemainder(raw: unknown): number {
  const n = typeof raw === "number" ? raw : Number(raw);
  if (!Number.isFinite(n) || n <= 0) return 0;
  if (n >= UNIT) return n % UNIT;
  return n;
}

function readStorage(): string | null {
  if (typeof localStorage === "undefined") return null;
  try {
    return localStorage.getItem(APPLE_PROGRESS_STORAGE_KEY);
  } catch {
    return null;
  }
}

function writeStorage(raw: string): void {
  if (typeof localStorage === "undefined") return;
  try {
    localStorage.setItem(APPLE_PROGRESS_STORAGE_KEY, raw);
  } catch {
    /* private mode / quota */
  }
}

function removeStorage(): void {
  if (typeof localStorage === "undefined") return;
  try {
    localStorage.removeItem(APPLE_PROGRESS_STORAGE_KEY);
  } catch {
    /* ignore */
  }
}

export function persistAppleProgress(progress: unknown): void {
  const n = clampRemainder(progress);
  memoryProgress = n;
  if (n <= 0) {
    removeStorage();
    return;
  }
  writeStorage(String(n));
}

export function loadPersistedAppleProgress(): number {
  const raw = readStorage();
  if (raw != null && raw !== "") {
    const n = clampRemainder(raw);
    memoryProgress = n;
    return n;
  }
  return clampRemainder(memoryProgress);
}

export function clearPersistedAppleProgress(): void {
  memoryProgress = 0;
  removeStorage();
}

/**
 * Prefer an explicit server leftover (including 0). If GET omitted the
 * field, keep the F5 cache so the sky button does not empty.
 */
export function hydrateAppleProgress(serverProgress: unknown): number {
  if (serverProgress != null && serverProgress !== "") {
    const n = Number(serverProgress);
    if (Number.isFinite(n)) {
      persistAppleProgress(n);
      return clampRemainder(n);
    }
  }
  return loadPersistedAppleProgress();
}
