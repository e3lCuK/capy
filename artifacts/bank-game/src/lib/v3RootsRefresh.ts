/**
 * Client refresh gates for Economy v3 roots.
 * Does not invent economy — only decides when to re-fetch server SoT.
 */

import type { EconomyV3RootsState } from "@/lib/api";
import {
  isV3CapitalBackedExcessReady,
  isV3SharedPoolEnergyAtMaximum,
} from "@/lib/v3Roots";
import type { FarmCapitalPublic } from "@/lib/farmCapital";

export type V3RootsRefreshDecision = {
  refresh: boolean;
  reason: "none" | "insurance-elapsed" | "accumulating";
};

/**
 * Whether the client should re-fetch /game/state so waiting/generate stay
 * aligned with server time (insurance unfreeze, accumulating ticks).
 */
export function shouldRefreshV3RootsFromClock(
  v3Roots: EconomyV3RootsState | null | undefined,
  nowMs: number,
  lastRefreshAtMs = 0,
  farmCapital?: FarmCapitalPublic | null,
): V3RootsRefreshDecision {
  if (!v3Roots || v3Roots.enabled !== true) {
    return { refresh: false, reason: "none" };
  }
  const gen = v3Roots.generation;
  if (!gen) return { refresh: false, reason: "none" };

  const since = Math.max(0, nowMs - lastRefreshAtMs);

  if (gen.frozenAt != null && gen.insuranceDeadlineAt) {
    const deadline = Date.parse(gen.insuranceDeadlineAt);
    if (Number.isFinite(deadline) && deadline <= nowMs && since >= 2000) {
      return { refresh: true, reason: "insurance-elapsed" };
    }
  }

  // Keep settling while capital-backed Excess is minting, even during
  // transfer-freeze — otherwise financial time stays 0 until F5.
  // K=0 factory/storage keep T(0) while gold is paused (Care wait).
  const zeroCapitalEnergyLive =
    farmCapital != null &&
    ((Number(farmCapital.juice) || 0) <= 0 ||
      (Number(farmCapital.storage) || 0) <= 0);
  if (
    (gen.accumulating === true ||
      zeroCapitalEnergyLive ||
      v3Roots.excessGate?.generatingExcess === true ||
      isV3CapitalBackedExcessReady(v3Roots, farmCapital) ||
      isV3SharedPoolEnergyAtMaximum(v3Roots)) &&
    since >= 5000
  ) {
    return { refresh: true, reason: "accumulating" };
  }

  return { refresh: false, reason: "none" };
}

/**
 * After a transfer commit, excess / financial time may need a fresh getState.
 * ordinaryFull alone is too narrow — capital-backed fullness starts excess.
 */
export function shouldRefreshV3ExcessAfterTransfer(
  v3Roots: EconomyV3RootsState | null | undefined,
  farmCapital?: FarmCapitalPublic | null,
): boolean {
  if (!v3Roots || v3Roots.enabled !== true) return false;
  if (v3Roots.excessGate?.ordinaryFull === true) return true;
  if (v3Roots.excessGate?.generatingExcess === true) return true;
  if (isV3CapitalBackedExcessReady(v3Roots, farmCapital)) return true;
  return isV3SharedPoolEnergyAtMaximum(v3Roots);
}
