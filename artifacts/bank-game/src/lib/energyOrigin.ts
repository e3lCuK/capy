/**
 * Client helpers for mixed free / capital-backed energy.
 * Backend is the source of truth; this only reads the public snapshot.
 */

import type {
  EconomyV3EnergyOrigin,
  EconomyV3EnergySpendSnapshot,
  EconomyV3RootKind,
  EconomyV3RootsState,
} from "@/lib/api";

export function energyOriginTotal(
  origin: EconomyV3EnergyOrigin | undefined,
): number {
  if (!origin) return 0;
  return origin.freeSeconds + origin.backedSeconds;
}

export function restoreEnergyOriginAfterReload(
  v3Roots: EconomyV3RootsState,
  kind: EconomyV3RootKind,
): {
  root: EconomyV3EnergyOrigin | undefined;
  reserve: EconomyV3EnergyOrigin | undefined;
  session: EconomyV3EnergySpendSnapshot | null | undefined;
} {
  return {
    root: v3Roots.roots[kind]?.origin,
    reserve: v3Roots.reserves[kind]?.origin,
    session: v3Roots.careSession.energySnapshot,
  };
}

export function formatEnergyOriginLedgerLines(
  origin: EconomyV3EnergyOrigin | undefined,
): string[] {
  if (!origin || origin.portions.length === 0) return [];
  return origin.portions.map(
    (p) => `${p.seconds} сек @ sourceK=${p.sourceK}`,
  );
}
