/**
 * Yard Metelka collect is client-side (ledger on the server does not move).
 * Persist so F5 / view-switch does not dump energy back onto the grey column.
 */

import type { FieldMode } from "@/lib/fieldMode";

export const DVORISHCHE_YARD_UI_STORAGE_KEY = "rostok.v3.dvorishcheYardUi";
/** Tutorial speech 5: yard cells filled by the rocket. null means the rocket is still unused. */
export const TUTORIAL_YARD_CELL_SECONDS_KEY = "rostok.v3.tutorialYardCells";
/** Set when the yard coin is claimed, so a refresh still opens the final speech. */
export const TUTORIAL_YARD_REWARD_CLAIMED_KEY = "rostok.v3.tutorialYardRewardClaimed";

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

export type YardSecondsView = {
  /** «Накоплено» — seconds the player already moved onto the button. */
  collectedSeconds: number;
  /** Seconds still sitting in the yard cells. */
  columnSeconds: number;
};

/**
 * The collected pile is spent when a Metelka attempt uses it.
 * The server may still report the same visible T afterwards, because one
 * paid snapshot does not always drop the ledger below the next preset.
 * Those spent seconds must leave the bar. Whatever the ledger still has
 * stays on the column, including seconds that were never collected.
 */
export function yardViewAfterCollectedSpend(input: {
  collectedSeconds: number;
  liveSecondsAfter: number;
}): YardSecondsView {
  const live = Math.max(0, Math.floor(Number(input.liveSecondsAfter) || 0));
  return {
    collectedSeconds: 0,
    columnSeconds: live,
  };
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

export function loadTutorialYardCellSeconds(): number | null {
  if (typeof sessionStorage === "undefined") return null;
  try {
    const raw = sessionStorage.getItem(TUTORIAL_YARD_CELL_SECONDS_KEY);
    if (raw == null || raw === "") return null;
    const n = Number(raw);
    if (!Number.isFinite(n) || n < 0) return null;
    return Math.min(25, Math.floor(n));
  } catch {
    return null;
  }
}

export function saveTutorialYardCellSeconds(seconds: number): void {
  if (typeof sessionStorage === "undefined") return;
  try {
    sessionStorage.setItem(
      TUTORIAL_YARD_CELL_SECONDS_KEY,
      String(Math.max(0, Math.min(25, Math.floor(seconds)))),
    );
  } catch {
    /* ignore */
  }
}

export function markTutorialYardRewardClaimed(): void {
  if (typeof sessionStorage === "undefined") return;
  try {
    sessionStorage.setItem(TUTORIAL_YARD_REWARD_CLAIMED_KEY, "1");
  } catch {
    /* ignore */
  }
}

export function loadTutorialYardRewardClaimed(): boolean {
  if (typeof sessionStorage === "undefined") return false;
  try {
    return sessionStorage.getItem(TUTORIAL_YARD_REWARD_CLAIMED_KEY) === "1";
  } catch {
    return false;
  }
}

export function clearTutorialYardRewardClaimed(): void {
  if (typeof sessionStorage === "undefined") return;
  try {
    sessionStorage.removeItem(TUTORIAL_YARD_REWARD_CLAIMED_KEY);
  } catch {
    /* ignore */
  }
}

export function clearDvorishcheYardUi(): void {
  memoryUi = null;
  removeStorage();
  clearTutorialYardRewardClaimed();
  if (typeof sessionStorage === "undefined") return;
  try {
    sessionStorage.removeItem(TUTORIAL_YARD_CELL_SECONDS_KEY);
  } catch {
    /* ignore */
  }
}
