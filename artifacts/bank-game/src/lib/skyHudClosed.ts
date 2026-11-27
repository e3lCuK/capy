/**
 * Object cloud (яблоня and the other field objects).
 * A fresh visit starts closed. Reopen only by clicking a field object
 * (`enterFieldMode`). The visit-reward modal is separate.
 */

export const SKY_HUD_CLOSED_STORAGE_KEY = "rostok.v3.skyHudClosed";

/** In-tab fallback when localStorage is unavailable. */
let memoryClosed = false;

function readStorage(): string | null {
  if (typeof localStorage === "undefined") return null;
  try {
    return localStorage.getItem(SKY_HUD_CLOSED_STORAGE_KEY);
  } catch {
    return null;
  }
}

function writeStorage(raw: string): void {
  if (typeof localStorage === "undefined") return;
  try {
    localStorage.setItem(SKY_HUD_CLOSED_STORAGE_KEY, raw);
  } catch {
    /* private mode / quota */
  }
}

function removeStorage(): void {
  if (typeof localStorage === "undefined") return;
  try {
    localStorage.removeItem(SKY_HUD_CLOSED_STORAGE_KEY);
  } catch {
    /* ignore */
  }
}

export function persistSkyHudClosed(closed: boolean): void {
  memoryClosed = closed === true;
  writeStorage(memoryClosed ? "1" : "0");
}

export function loadSkyHudClosed(): boolean {
  const raw = readStorage();
  if (raw === "1") return true;
  if (raw === "0") return false;
  return memoryClosed;
}

export function clearSkyHudClosed(): void {
  memoryClosed = false;
  removeStorage();
}
