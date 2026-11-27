import { energyWaitSecondsForCapital } from "@/lib/vaultCapitalCurve";
import { formatRootTimer } from "@/lib/v2Roots";

const BUILT_KEY = "tutorial-factory-built-at";
const TRANSFER_AT_KEY = "tutorial-factory-capital-at";
const TRANSFER_AMOUNT_KEY = "tutorial-factory-capital-amount";
const FROZEN_AT_KEY = "tutorial-factory-boost-frozen-at";

let factoryBuiltAtMs: number | null = null;
let capitalTransferAtMs: number | null = null;
let capitalTransferAmount = -1;
let frozenAtMs: number | null = null;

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

/** Red hourglass: the cycle begins when the factory is built. */
export function markTutorialFactoryBuilt(now = Date.now()) {
  if (factoryBuiltAtMs == null) factoryBuiltAtMs = storedMs(BUILT_KEY);
  if (factoryBuiltAtMs != null) return;
  factoryBuiltAtMs = now;
  storageSet(BUILT_KEY, String(now));
}

/**
 * Gold hourglass: the cycle begins when capital is moved onto the factory.
 * A later transfer of a different amount starts that cycle over.
 */
export function markTutorialFactoryCapital(amount: number, now = Date.now()) {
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

/** Tutorial accelerator filled the cells, so the hourglass stays on 11:59. */
export function freezeTutorialFactoryClock(now = Date.now()) {
  if (frozenAtMs == null) frozenAtMs = storedMs(FROZEN_AT_KEY);
  if (frozenAtMs != null) return;
  frozenAtMs = now;
  storageSet(FROZEN_AT_KEY, String(now));
}

export function unfreezeTutorialFactoryClock() {
  frozenAtMs = null;
  storageRemove(FROZEN_AT_KEY);
}

export function resetTutorialFactoryClock() {
  factoryBuiltAtMs = null;
  capitalTransferAtMs = null;
  capitalTransferAmount = -1;
  frozenAtMs = null;
  storageRemove(BUILT_KEY);
  storageRemove(TRANSFER_AT_KEY);
  storageRemove(TRANSFER_AMOUNT_KEY);
  storageRemove(FROZEN_AT_KEY);
}

/** Remaining T(K) for the factory, from build or from the capital transfer. */
export function tutorialFactoryCountdownLabel(
  capital: number,
  now = Date.now(),
): string {
  if (frozenAtMs == null) frozenAtMs = storedMs(FROZEN_AT_KEY);
  // A full tutorial cell row stands one second into the gold cycle.
  if (frozenAtMs != null) return "11:59";
  const amount = Math.max(0, Number(capital) || 0);
  const totalSeconds = energyWaitSecondsForCapital(amount);
  if (amount > 0 && capitalTransferAtMs == null) {
    capitalTransferAtMs = storedMs(TRANSFER_AT_KEY);
  }
  if (amount <= 0 && factoryBuiltAtMs == null) {
    factoryBuiltAtMs = storedMs(BUILT_KEY);
  }
  const start = amount > 0 ? capitalTransferAtMs : factoryBuiltAtMs;
  const origin = start ?? now;
  const elapsed = Math.max(0, (now - origin) / 1000);
  const intoCycle = totalSeconds > 0 ? elapsed % totalSeconds : 0;
  const remaining = Math.max(0, totalSeconds - intoCycle);
  return formatRootTimer(remaining, totalSeconds);
}
