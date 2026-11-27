import { energyWaitSecondsForCapital } from "@/lib/vaultCapitalCurve";
import { formatRootTimer } from "@/lib/v2Roots";

const BUILT_KEY = "tutorial-warehouse-built-at";
const TRANSFER_AT_KEY = "tutorial-warehouse-capital-at";
const TRANSFER_AMOUNT_KEY = "tutorial-warehouse-capital-amount";
const FROZEN_AT_KEY = "tutorial-warehouse-boost-frozen-at";
const RELEASED_KEY = "tutorial-warehouse-boost-released";

let warehouseBuiltAtMs: number | null = null;
let capitalTransferAtMs: number | null = null;
let capitalTransferAmount = -1;
let frozenAtMs: number | null = null;
let boostHoldReleased = false;

function storageGet(key: string): string | null {
  try {
    if (typeof sessionStorage === "undefined") return null;
    return sessionStorage.getItem(key);
  } catch {
    return null;
  }
}

function storageSet(key: string, value: string) {
  try {
    if (typeof sessionStorage === "undefined") return;
    sessionStorage.setItem(key, value);
  } catch {
    // Private mode can reject storage; the in-memory anchor still runs.
  }
}

function storageRemove(key: string) {
  try {
    if (typeof sessionStorage === "undefined") return;
    sessionStorage.removeItem(key);
  } catch {
    // ignore
  }
}

function storedMs(key: string): number | null {
  const n = Number(storageGet(key));
  return Number.isFinite(n) && n > 0 ? n : null;
}

/** Red hourglass: the cycle begins when the warehouse is built. */
export function markTutorialWarehouseBuilt(now = Date.now()) {
  if (warehouseBuiltAtMs == null) {
    warehouseBuiltAtMs = storedMs(BUILT_KEY);
  }
  if (warehouseBuiltAtMs != null) return;
  warehouseBuiltAtMs = now;
  storageSet(BUILT_KEY, String(now));
}

/**
 * Gold hourglass: the cycle begins when capital is moved onto the warehouse.
 * A later transfer of a different amount starts that cycle over.
 */
export function markTutorialWarehouseCapital(amount: number, now = Date.now()) {
  const next = Math.max(0, Math.round(Number(amount) || 0));
  if (!(next > 0)) return;
  if (capitalTransferAtMs == null) {
    capitalTransferAtMs = storedMs(TRANSFER_AT_KEY);
    const storedAmount = Number(storageGet(TRANSFER_AMOUNT_KEY));
    if (Number.isFinite(storedAmount)) capitalTransferAmount = storedAmount;
  }
  if (capitalTransferAtMs != null && capitalTransferAmount === next) return;
  capitalTransferAmount = next;
  capitalTransferAtMs = now;
  storageSet(TRANSFER_AT_KEY, String(now));
  storageSet(TRANSFER_AMOUNT_KEY, String(next));
}

function boostHoldWasReleased(): boolean {
  if (boostHoldReleased) return true;
  if (storageGet(RELEASED_KEY) === "1") {
    boostHoldReleased = true;
    return true;
  }
  return false;
}

/** Tutorial accelerator filled the cells, so the hourglass stays on that second. */
export function freezeTutorialWarehouseClock(now = Date.now()) {
  if (boostHoldWasReleased()) return;
  if (frozenAtMs == null) frozenAtMs = storedMs(FROZEN_AT_KEY);
  if (frozenAtMs != null) return;
  frozenAtMs = now;
  storageSet(FROZEN_AT_KEY, String(now));
}

/** True after the warehouse rocket has filled the cell row. */
export function tutorialWarehouseRocketSpent(): boolean {
  if (frozenAtMs != null) return true;
  return storedMs(FROZEN_AT_KEY) != null;
}

export function unfreezeTutorialWarehouseClock() {
  frozenAtMs = null;
  storageRemove(FROZEN_AT_KEY);
}

/**
 * Gear minigame is over: leave 11:59 and let the gold cycle tick.
 * One second is already spent, so the next label is 11:59 and then 11:58.
 */
export function resumeTutorialWarehouseClock(amount: number, now = Date.now()) {
  boostHoldReleased = true;
  storageSet(RELEASED_KEY, "1");
  unfreezeTutorialWarehouseClock();
  const next = Math.max(0, Math.round(Number(amount) || 0));
  if (!(next > 0)) return;
  capitalTransferAmount = next;
  capitalTransferAtMs = now - 1000;
  storageSet(TRANSFER_AT_KEY, String(capitalTransferAtMs));
  storageSet(TRANSFER_AMOUNT_KEY, String(next));
}

export function resetTutorialWarehouseClock() {
  warehouseBuiltAtMs = null;
  capitalTransferAtMs = null;
  capitalTransferAmount = -1;
  frozenAtMs = null;
  boostHoldReleased = false;
  storageRemove(BUILT_KEY);
  storageRemove(TRANSFER_AT_KEY);
  storageRemove(TRANSFER_AMOUNT_KEY);
  storageRemove(FROZEN_AT_KEY);
  storageRemove(RELEASED_KEY);
}

/** Remaining T(K), measured from build or from the capital transfer. */
export function tutorialWarehouseCountdownLabel(
  capital: number,
  now = Date.now(),
): string {
  if (frozenAtMs == null) frozenAtMs = storedMs(FROZEN_AT_KEY);
  // A full tutorial cell row stands one second into the gold cycle.
  if (frozenAtMs != null) return "11:59";
  const clockNow = now;
  const amount = Math.max(0, Number(capital) || 0);
  const totalSeconds = energyWaitSecondsForCapital(amount);
  if (amount > 0 && capitalTransferAtMs == null) {
    capitalTransferAtMs = storedMs(TRANSFER_AT_KEY);
  }
  if (amount <= 0 && warehouseBuiltAtMs == null) {
    warehouseBuiltAtMs = storedMs(BUILT_KEY);
  }
  const start =
    amount > 0 ? capitalTransferAtMs : warehouseBuiltAtMs;
  const origin = start ?? clockNow;
  const elapsed = Math.max(0, (clockNow - origin) / 1000);
  const intoCycle =
    totalSeconds > 0 ? elapsed % totalSeconds : 0;
  const remaining = Math.max(0, totalSeconds - intoCycle);
  return formatRootTimer(remaining, totalSeconds);
}
