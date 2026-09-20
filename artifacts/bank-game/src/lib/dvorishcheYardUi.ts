/**
 * Yard Metelka collect is client-side (ledger on the server does not move).
 * Persist so F5 / view-switch does not dump energy back onto the grey column.
 */

import type { FieldMode } from "@/lib/fieldMode";

export const DVORISHCHE_YARD_UI_STORAGE_KEY = "rostok.v3.dvorishcheYardUi";

export type DvorishcheYardUiState = {
  reserveSeconds: number;
  fieldMode: FieldMode;
};

const FALLBACK: DvorishcheYardUiState = {
  reserveSeconds: 0,
  fieldMode: "care",
};

/** In-tab fallback when sessionStorage is unavailable. */
let memoryUi: DvorishcheYardUiState | null = null;

function readStorage(): string | null {
  if (typeof sessionStorage === "undefined") return null;
  try {
    return sessionStorage.getItem(DVORISHCHE_YARD_UI_STORAGE_KEY);
  } catch {
    return null;
  }
}

function writeStorage(raw: string): void {
  if (typeof sessionStorage === "undefined") return;
  try {
    sessionStorage.setItem(DVORISHCHE_YARD_UI_STORAGE_KEY, raw);
  } catch {
    /* private mode / quota */
  }
}

function removeStorage(): void {
  if (typeof sessionStorage === "undefined") return;
  try {
    sessionStorage.removeItem(DVORISHCHE_YARD_UI_STORAGE_KEY);
  } catch {
    /* ignore */
  }
}

function asFieldMode(raw: unknown): FieldMode {
  if (raw === "dvorishche") return "dvorishche";
  if (raw === "warehouse") return "warehouse";
  if (raw === "factory") return "factory";
  if (raw === "vault") return "vault";
  return "care";
}

export function clampDvorishcheMetelkaReserve(
  reserveSeconds: number,
  liveSeconds: number,
): number {
  const reserve = Math.max(0, Math.floor(Number(reserveSeconds) || 0));
  const live = Math.max(0, Math.floor(Number(liveSeconds) || 0));
  return Math.min(reserve, live);
}

export function persistDvorishcheYardUi(next: DvorishcheYardUiState): void {
  const state: DvorishcheYardUiState = {
    reserveSeconds: Math.max(0, Math.floor(Number(next.reserveSeconds) || 0)),
    fieldMode: asFieldMode(next.fieldMode),
  };
  memoryUi = state;
  writeStorage(JSON.stringify(state));
}

export function loadDvorishcheYardUi(): DvorishcheYardUiState {
  let parsed: Partial<DvorishcheYardUiState> | null = memoryUi;
  const raw = readStorage();
  if (raw) {
    try {
      parsed = JSON.parse(raw) as Partial<DvorishcheYardUiState>;
    } catch {
      parsed = memoryUi;
    }
  }
  if (!parsed) return { ...FALLBACK };
  return {
    reserveSeconds: Math.max(0, Math.floor(Number(parsed.reserveSeconds) || 0)),
    fieldMode: asFieldMode(parsed.fieldMode),
  };
}

export function clearDvorishcheYardUi(): void {
  memoryUi = null;
  removeStorage();
}
