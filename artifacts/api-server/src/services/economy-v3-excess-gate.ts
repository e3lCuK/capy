/**
 * Economy v3 ordinary-full gate for excess.
 *
 * Metelka / ordinaryFull opens only when all three activity reserves are at
 * effectivePreset. Roots alone never open that product gate.
 *
 * Kapitsa v0.4 Excess financial time / ledger minting:
 * - K_total > 0, AND
 * - every energy object with K_object > 0 has no shared-pool room for new
 *   capital-backed energy (sun ← tree, fertilizer ← storage, water ← juice).
 * - Objects with K = 0 (including full free energy) do not participate.
 * - Safe / cleaner are not energy banks and do not gate Excess.
 * - Care already latched excess at capacity (holdExcess) keeps minting.
 *
 * After the transfer trio is complete (all roots transferred) and capital-
 * backed streams still have room, generation pauses — do NOT mint excess.
 *
 * Reuses v2 split / elapsed-share helpers without changing the v2 cap-60 path.
 */

import { splitGeneratedIntoOrdinaryAndExcess } from "./economy-v2-excess";
import {
  computeExcessElapsedMsShare,
  computeOrdinaryElapsedMsShare,
} from "./economy-v2-excess-income";
import {
  clampV3CapacitySeconds,
  V3_BASE_PRESET_DEFAULT,
  V3_EFFECTIVE_CAPACITY_MAX,
  v3SharedPoolRootFreeRoom,
} from "./economy-v3-effective-capacity";
import {
  type RootKind,
  V3_ROOT_KINDS,
} from "./economy-v3-roots";
import { computeV3RootsFull } from "./economy-v3-metelka-cycle";

export type V3ReservesFullMap = Record<RootKind, boolean>;

export type V3OrdinaryFullState = {
  ordinaryFull: boolean;
  reservesFull: V3ReservesFullMap;
};

export type V3ExcessGatePublic = {
  /** All three activity reserves ≥ effectivePreset. */
  ordinaryFull: boolean;
  /** All three roots at effective capacity (Metelka product gate). */
  rootsFull: boolean;
  reservesFull: V3ReservesFullMap;
  /** True when this settle window directs new elapsed into the excess ledger. */
  generatingExcess: boolean;
};

/** Ordinary T(K) buckets that can block Excess (not safe / cleaner). */
export type V3EnergyObjectCapitals = {
  water: number;
  sun: number;
  fertilizer: number;
};

export type V3CapitalBackedExcessGate = {
  /** K_total > 0 and every energy object with K > 0 is at capital-backed cap. */
  ready: boolean;
  /** Shared-pool free room on ordinary-eligible objects with K > 0. */
  ordinaryFreeGameSeconds: number;
  /** Energy kinds that currently hold capital (K > 0). */
  backedKinds: RootKind[];
};

function resolveEffectiveCapacity(raw: unknown): number {
  const n = typeof raw === "number" ? raw : Number(raw);
  if (!Number.isFinite(n) || n <= 0) return V3_BASE_PRESET_DEFAULT;
  return Math.min(V3_EFFECTIVE_CAPACITY_MAX, Math.max(1, Math.floor(n)));
}

export function isV3ActivityReserveFull(
  reserveSeconds: unknown,
  capacitySeconds: unknown,
): boolean {
  const cap = resolveEffectiveCapacity(capacitySeconds);
  const seconds = clampV3CapacitySeconds(reserveSeconds, cap);
  return seconds >= cap;
}

/**
 * v3OrdinaryFull = waterFull && sunFull && fertilizerFull
 * Cap is effectivePreset (base + streak bonus), not base-only dailyCap.
 */
export function computeV3OrdinaryFullState(input: {
  reserveWaterSeconds: unknown;
  reserveSunSeconds: unknown;
  reserveFertilizerSeconds: unknown;
  /** Effective capacity (preferred). */
  effectivePresetSeconds?: unknown;
  /** Legacy alias — treated as effective when effectivePresetSeconds omitted. */
  dailyCapSeconds?: unknown;
}): V3OrdinaryFullState {
  const cap =
    input.effectivePresetSeconds ?? input.dailyCapSeconds ?? V3_BASE_PRESET_DEFAULT;
  const reservesFull: V3ReservesFullMap = {
    water: isV3ActivityReserveFull(input.reserveWaterSeconds, cap),
    sun: isV3ActivityReserveFull(input.reserveSunSeconds, cap),
    fertilizer: isV3ActivityReserveFull(input.reserveFertilizerSeconds, cap),
  };
  return {
    ordinaryFull:
      reservesFull.water && reservesFull.sun && reservesFull.fertilizer,
    reservesFull,
  };
}

/**
 * True when every root kind is in `transferredRoots` (post-trio, pre-cycle reset).
 * Generation must not mint excess in this state unless reserves are also full.
 */
export function areAllV3RootsTransferred(
  transferredRoots: ReadonlySet<RootKind> | readonly RootKind[],
): boolean {
  const transferred =
    transferredRoots instanceof Set
      ? transferredRoots
      : new Set(transferredRoots);
  return V3_ROOT_KINDS.every((k) => transferred.has(k));
}

/**
 * True when every activity holds max energy in its shared pool
 * (root + matching reserve ≥ effectivePreset). Location does not matter —
 * energy on the root or on the activity button both count.
 */
export function isV3SharedPoolEnergyAtMaximum(input: {
  rootWaterSeconds: unknown;
  rootSunSeconds: unknown;
  rootFertilizerSeconds: unknown;
  reserveWaterSeconds?: unknown;
  reserveSunSeconds?: unknown;
  reserveFertilizerSeconds?: unknown;
  effectivePresetSeconds?: unknown;
  rootCapacitySeconds?: unknown;
}): boolean {
  const cap = resolveEffectiveCapacity(
    input.rootCapacitySeconds ??
      input.effectivePresetSeconds ??
      V3_EFFECTIVE_CAPACITY_MAX,
  );
  for (const kind of V3_ROOT_KINDS) {
    const root =
      kind === "water"
        ? input.rootWaterSeconds
        : kind === "sun"
          ? input.rootSunSeconds
          : input.rootFertilizerSeconds;
    const reserve =
      kind === "water"
        ? input.reserveWaterSeconds
        : kind === "sun"
          ? input.reserveSunSeconds
          : input.reserveFertilizerSeconds;
    if (
      v3SharedPoolRootFreeRoom({
        rootSeconds: root,
        reserveSeconds: reserve ?? 0,
        capacitySeconds: cap,
      }) > 0
    ) {
      return false;
    }
  }
  return true;
}

/**
 * True when every activity has a full energy column: the root is at cap
 * OR the matching activity button is at cap. 10s on the button + 15s on
 * the root does not count — that leftover+refill mix is not a full column.
 *
 * After the farm split, fertilizer may sit on the warehouse root while
 * water/sun sit on Care buttons; this still opens excess.
 *
 * `kinds` limits the check to capital-backed objects (K>0). Empty K=0
 * factory/storage must not block Excess after the tree column is full.
 */
export function areV3EnergyColumnsFull(input: {
  rootWaterSeconds: unknown;
  rootSunSeconds: unknown;
  rootFertilizerSeconds: unknown;
  reserveWaterSeconds?: unknown;
  reserveSunSeconds?: unknown;
  reserveFertilizerSeconds?: unknown;
  effectivePresetSeconds?: unknown;
  rootCapacitySeconds?: unknown;
  /** When set and non-empty, only these kinds must have a full column. */
  kinds?: readonly RootKind[];
}): boolean {
  const cap = resolveEffectiveCapacity(
    input.rootCapacitySeconds ??
      input.effectivePresetSeconds ??
      V3_EFFECTIVE_CAPACITY_MAX,
  );
  const kinds =
    input.kinds && input.kinds.length > 0 ? input.kinds : V3_ROOT_KINDS;
  for (const kind of kinds) {
    const root =
      kind === "water"
        ? input.rootWaterSeconds
        : kind === "sun"
          ? input.rootSunSeconds
          : input.rootFertilizerSeconds;
    const reserve =
      kind === "water"
        ? input.reserveWaterSeconds
        : kind === "sun"
          ? input.reserveSunSeconds
          : input.reserveFertilizerSeconds;
    const rootFull = isV3ActivityReserveFull(root, cap);
    const reserveFull = isV3ActivityReserveFull(reserve ?? 0, cap);
    if (!rootFull && !reserveFull) return false;
  }
  return true;
}

function parseObjectCapital(raw: unknown): number {
  const n = typeof raw === "number" ? raw : parseFloat(String(raw ?? "0"));
  if (!Number.isFinite(n) || n <= 0) return 0;
  return n;
}

/**
 * Legacy single-bucket: omitted per-object capitals copy `capital` onto every
 * energy object. Explicit zeros stay zero (farm v0.4 distribution).
 */
export function resolveV3EnergyObjectCapitals(
  capital: unknown,
  rootCapitals?: V3EnergyObjectCapitals | null,
): V3EnergyObjectCapitals {
  const fallback = parseObjectCapital(capital);
  if (!rootCapitals) {
    return { water: fallback, sun: fallback, fertilizer: fallback };
  }
  return {
    water: parseObjectCapital(rootCapitals.water),
    sun: parseObjectCapital(rootCapitals.sun),
    fertilizer: parseObjectCapital(rootCapitals.fertilizer),
  };
}

export function v3CapitalBackedKinds(
  rootCapitals: V3EnergyObjectCapitals,
): RootKind[] {
  return V3_ROOT_KINDS.filter((kind) => parseObjectCapital(rootCapitals[kind]) > 0);
}

function v3KindSeconds(input: {
  kind: RootKind;
  rootWaterSeconds: unknown;
  rootSunSeconds: unknown;
  rootFertilizerSeconds: unknown;
  reserveWaterSeconds?: unknown;
  reserveSunSeconds?: unknown;
  reserveFertilizerSeconds?: unknown;
}): { root: unknown; reserve: unknown } {
  if (input.kind === "water") {
    return { root: input.rootWaterSeconds, reserve: input.reserveWaterSeconds ?? 0 };
  }
  if (input.kind === "sun") {
    return { root: input.rootSunSeconds, reserve: input.reserveSunSeconds ?? 0 };
  }
  return {
    root: input.rootFertilizerSeconds,
    reserve: input.reserveFertilizerSeconds ?? 0,
  };
}

/**
 * Kapitsa v0.4 Excess start condition.
 *
 * Ready when K_total > 0 and every energy object that currently holds capital
 * has no shared-pool room. K = 0 objects are ignored even if their free energy
 * is full. An empty energy-object set (all money in safe / cleaner) is not ready.
 */
export function computeV3CapitalBackedExcessGate(input: {
  capital: unknown;
  /** K_total (safe + tree + storage + juice + cleaner). Defaults to `capital`. */
  excessCapital?: unknown;
  rootCapitals?: V3EnergyObjectCapitals | null;
  rootWaterSeconds: unknown;
  rootSunSeconds: unknown;
  rootFertilizerSeconds: unknown;
  reserveWaterSeconds?: unknown;
  reserveSunSeconds?: unknown;
  reserveFertilizerSeconds?: unknown;
  effectivePresetSeconds?: unknown;
  rootCapacitySeconds?: unknown;
  reservesFull?: V3ReservesFullMap;
  transferredRoots?: ReadonlySet<RootKind> | readonly RootKind[];
}): V3CapitalBackedExcessGate {
  const kTotal = parseObjectCapital(
    input.excessCapital != null ? input.excessCapital : input.capital,
  );
  const objectCapitals = resolveV3EnergyObjectCapitals(
    input.capital,
    input.rootCapitals,
  );
  const backedKinds = v3CapitalBackedKinds(objectCapitals);
  const cap =
    input.rootCapacitySeconds ??
    input.effectivePresetSeconds ??
    V3_EFFECTIVE_CAPACITY_MAX;
  const reservesFull = input.reservesFull ?? {
    water: false,
    sun: false,
    fertilizer: false,
  };
  const transferredRoots = input.transferredRoots ?? [];

  let ordinaryFreeGameSeconds = 0;
  let allBackedFull = backedKinds.length > 0;
  const roomOf = (kind: RootKind): number => {
    const seconds = v3KindSeconds({ ...input, kind });
    return v3SharedPoolRootFreeRoom({
      rootSeconds: seconds.root,
      reserveSeconds: seconds.reserve,
      capacitySeconds: cap,
    });
  };
  for (const kind of backedKinds) {
    if (roomOf(kind) > 0) allBackedFull = false;
  }
  for (const kind of v3CapitalBackedFillKinds({
    backedKinds,
    reservesFull,
    transferredRoots,
    roomOf,
  })) {
    ordinaryFreeGameSeconds += roomOf(kind);
  }

  return {
    ready: kTotal > 0 && allBackedFull,
    ordinaryFreeGameSeconds,
    backedKinds,
  };
}

/**
 * True when this settle window should mint excess (ledger + financial elapsed).
 *
 * Kapitsa v0.4: capital-backed gate (objects with K > 0 are full) is the
 * production start condition. Care-hold keeps minting through a cycle.
 * When `capitalBackedExcessReady` is omitted, legacy all-column / ordinaryFull
 * checks still apply (tests / pre-farm callers).
 */
export function shouldRouteV3GeneratedToExcess(input: {
  ordinaryFull: boolean;
  ordinaryAcceptBlocked: boolean;
  allRootsTransferred: boolean;
  /** Each activity has root-at-cap or button-at-cap. */
  energyColumnsFull?: boolean;
  /** root+reserve ≥ cap on every activity (buttons count). */
  sharedPoolEnergyAtMaximum?: boolean;
  /**
   * Farm v0.4: every energy object with K > 0 has no capital-backed room.
   * When set, this replaces ordinaryFull / columns / shared-pool-all as the
   * start condition (K = 0 objects must not block).
   */
  capitalBackedExcessReady?: boolean;
  /**
   * Care activities running after financial excess already started from
   * capacity — keep minting until the cycle leaves in_progress.
   * Must not be set for partial-fill Care (no prior excess clock).
   */
  careCycleHoldingExcess?: boolean;
}): boolean {
  if (input.careCycleHoldingExcess === true) return true;
  if (input.capitalBackedExcessReady === true) return true;
  if (input.capitalBackedExcessReady === false) {
    if (input.allRootsTransferred === true) return false;
    return false;
  }
  if (input.ordinaryFull === true) return true;
  if (input.energyColumnsFull === true) return true;
  if (input.allRootsTransferred === true) return false;
  if (input.sharedPoolEnergyAtMaximum === true) return true;
  return false;
}

/**
 * Care may keep minting financial excess only when the cycle was latched at
 * start from capacity (shared-pool / ordinary max). Partial-fill Care must
 * not invent or continue excess from leftover ledger alone.
 */
export function isV3CareCycleHoldingExcess(input: {
  careCycleStatus: unknown;
  /** Persisted latch from Care start at capacity. */
  careHoldExcess?: boolean;
}): boolean {
  if (input.careCycleStatus !== "in_progress") return false;
  return input.careHoldExcess === true;
}

/**
 * Soft Care / post-collect window: keep ordinary (gold flask) accruing, but do
 * not mint excess unless capacity was already latched (care hold), reserves
 * are truly full, or each activity already has a full column (root or button).
 * Leftover button energy + a refilling root must not reopen excess.
 *
 * Callers should pass energyColumnsFull scoped to K>0 objects so a full tree
 * on the button is not blocked by empty K=0 factory/storage after a long
 * absence / auto-collect.
 */
export function shouldSuppressV3ExcessForCarePhase(input: {
  careCycleStatus?: unknown;
  careHoldExcess?: boolean;
  /** Latched when transfer trio completed; awaiting Care / shovel ack. */
  postCollectPause?: boolean;
  ordinaryFull: boolean;
  /** Root-at-cap or button-at-cap on every activity (or every K>0 object). */
  energyColumnsFull?: boolean;
}): boolean {
  if (input.careHoldExcess === true) return false;
  if (input.ordinaryFull === true) return false;
  if (input.energyColumnsFull === true) return false;
  if (input.careCycleStatus === "in_progress") return true;
  return input.postCollectPause === true;
}

/**
 * @deprecated Full generation pause removed — capital stays productive via gold.
 * Kept as a thin wrapper: never pauses (always false). Prefer
 * {@link shouldSuppressV3ExcessForCarePhase}.
 */
export function shouldPauseV3GenerationForCarePhase(_input: {
  careCycleStatus?: unknown;
  careHoldExcess?: boolean;
  postCollectPause?: boolean;
  ordinaryFull: boolean;
  sharedPoolEnergyAtMaximum?: boolean;
}): boolean {
  return false;
}

/**
 * True when at least one ordinary-eligible root still has shared-pool room
 * (root + matching reserve < effectivePreset).
 * When false, settle must not discard generated seconds into the void
 * (unless all roots are already transferred — then pause instead of excess).
 */
export function canAcceptV3OrdinaryRootUnit(input: {
  rootWaterSeconds: unknown;
  rootSunSeconds: unknown;
  rootFertilizerSeconds: unknown;
  reserveWaterSeconds?: unknown;
  reserveSunSeconds?: unknown;
  reserveFertilizerSeconds?: unknown;
  reservesFull: V3ReservesFullMap;
  transferredRoots: ReadonlySet<RootKind> | readonly RootKind[];
  /** Effective root capacity (default absolute max 30). */
  rootCapacitySeconds?: unknown;
  effectivePresetSeconds?: unknown;
}): boolean {
  const cap = resolveEffectiveCapacity(
    input.rootCapacitySeconds ??
      input.effectivePresetSeconds ??
      V3_EFFECTIVE_CAPACITY_MAX,
  );
  for (const kind of V3_ROOT_KINDS) {
    if (
      !isV3RootOrdinaryEligible({
        kind,
        reservesFull: input.reservesFull,
        transferredRoots: input.transferredRoots,
      })
    ) {
      continue;
    }
    const root =
      kind === "water"
        ? input.rootWaterSeconds
        : kind === "sun"
          ? input.rootSunSeconds
          : input.rootFertilizerSeconds;
    const reserve =
      kind === "water"
        ? input.reserveWaterSeconds
        : kind === "sun"
          ? input.reserveSunSeconds
          : input.reserveFertilizerSeconds;
    if (
      v3SharedPoolRootFreeRoom({
        rootSeconds: root,
        reserveSeconds: reserve ?? 0,
        capacitySeconds: cap,
      }) > 0
    ) {
      return true;
    }
  }
  return false;
}

/**
 * A root receives ordinary generation only when its matching reserve is not
 * yet full and the root has not been transferred.
 * (Shared-pool free room is checked by callers via v3SharedPoolRootFreeRoom.)
 *
 * Farm split: if every capital-backed kind is already collected, those empty
 * cells still refill — see {@link v3CapitalBackedFillKinds}.
 */
export function isV3RootOrdinaryEligible(input: {
  kind: RootKind;
  reservesFull: V3ReservesFullMap;
  transferredRoots: ReadonlySet<RootKind> | readonly RootKind[];
}): boolean {
  const transferred =
    input.transferredRoots instanceof Set
      ? input.transferredRoots
      : new Set(input.transferredRoots);
  if (transferred.has(input.kind)) return false;
  return !input.reservesFull[input.kind];
}

/**
 * Capital-backed kinds that should receive gold this window.
 * Prefer untransferred objects with room (trio collect still skips a
 * collected slot while siblings fill). If no such slot remains — capital
 * only in the tree after collecting sun — refill those empty cells.
 */
export function v3CapitalBackedFillKinds(input: {
  backedKinds: readonly RootKind[];
  reservesFull: V3ReservesFullMap;
  transferredRoots: ReadonlySet<RootKind> | readonly RootKind[];
  roomOf: (kind: RootKind) => number;
}): RootKind[] {
  const withRoom = input.backedKinds.filter(
    (kind) => input.roomOf(kind) > 0 && input.reservesFull[kind] !== true,
  );
  const live = withRoom.filter((kind) =>
    isV3RootOrdinaryEligible({
      kind,
      reservesFull: input.reservesFull,
      transferredRoots: input.transferredRoots,
    }),
  );
  if (live.length > 0) return live;
  return withRoom;
}

/**
 * Adapter over splitGeneratedIntoOrdinaryAndExcess for the v3 reserve gate.
 *
 * - ordinaryFull → freeCapacity 0 (all generated → excess)
 * - !ordinaryFull → freeCapacity ∞ (all generated → ordinary; excess 0)
 * - optional ordinaryFreeGameSeconds enables a mid-window partial split
 *   (ordinary brings the system exactly to full, remainder → excess)
 *
 * Does not use the v2 storage cap of 60.
 */
export function splitV3GeneratedIntoOrdinaryAndExcess(input: {
  generated: number;
  ordinaryFull: boolean;
  /**
   * Remaining ordinary game-seconds before the system is full.
   * When set, enables partial ordinary/excess split inside one window.
   */
  ordinaryFreeGameSeconds?: number | null;
}): { ordinaryAccepted: number; excessGenerated: number } {
  const generated =
    Number.isFinite(input.generated) && input.generated > 0
      ? input.generated
      : 0;

  if (
    input.ordinaryFreeGameSeconds != null &&
    Number.isFinite(input.ordinaryFreeGameSeconds)
  ) {
    return splitGeneratedIntoOrdinaryAndExcess({
      generated,
      freeCapacity: Math.max(0, Number(input.ordinaryFreeGameSeconds)),
    });
  }

  if (input.ordinaryFull) {
    return splitGeneratedIntoOrdinaryAndExcess({
      generated,
      freeCapacity: 0,
    });
  }

  // Not full: excess must not receive generation.
  return { ordinaryAccepted: generated, excessGenerated: 0 };
}

/**
 * Split wall-clock elapsed for a v3 ordinary→excess transition.
 * Reuses v2 elapsed-share helpers; does not invent a second Metelka ledger.
 */
export function splitV3ElapsedOrdinaryAndExcess(input: {
  elapsedMs: number;
  generatedGameSeconds: number;
  ordinaryFull: boolean;
  ordinaryFreeGameSeconds?: number | null;
}): {
  ordinaryAccepted: number;
  excessGenerated: number;
  ordinaryElapsedMs: number;
  excessElapsedMs: number;
} {
  const { ordinaryAccepted, excessGenerated } =
    splitV3GeneratedIntoOrdinaryAndExcess({
      generated: input.generatedGameSeconds,
      ordinaryFull: input.ordinaryFull,
      ordinaryFreeGameSeconds: input.ordinaryFreeGameSeconds,
    });

  const excessElapsedMs = computeExcessElapsedMsShare({
    elapsedMs: input.elapsedMs,
    generatedGameSeconds: input.generatedGameSeconds,
    excessGenerated,
  });
  const ordinaryElapsedMs = computeOrdinaryElapsedMsShare({
    elapsedMs: input.elapsedMs,
    excessElapsedMs,
  });

  return {
    ordinaryAccepted,
    excessGenerated,
    ordinaryElapsedMs,
    excessElapsedMs,
  };
}

export function buildV3ExcessGatePublic(input: {
  ordinaryFull: boolean;
  rootsFull: boolean;
  reservesFull: V3ReservesFullMap;
  generatingExcess: boolean;
}): V3ExcessGatePublic {
  return {
    ordinaryFull: input.ordinaryFull === true,
    rootsFull: input.rootsFull === true,
    reservesFull: {
      water: input.reservesFull.water === true,
      sun: input.reservesFull.sun === true,
      fertilizer: input.reservesFull.fertilizer === true,
    },
    generatingExcess: input.generatingExcess === true,
  };
}

/** Empty / default gate when snapshot has no settle context. */
export function emptyV3ExcessGatePublic(
  dailyCapSeconds?: unknown,
  reserves?: {
    water?: unknown;
    sun?: unknown;
    fertilizer?: unknown;
  },
  roots?: {
    water?: unknown;
    sun?: unknown;
    fertilizer?: unknown;
  },
  effectivePresetSeconds?: unknown,
): V3ExcessGatePublic {
  const cap =
    effectivePresetSeconds ?? dailyCapSeconds ?? V3_BASE_PRESET_DEFAULT;
  const state = computeV3OrdinaryFullState({
    reserveWaterSeconds: reserves?.water ?? 0,
    reserveSunSeconds: reserves?.sun ?? 0,
    reserveFertilizerSeconds: reserves?.fertilizer ?? 0,
    effectivePresetSeconds: cap,
  });
  return buildV3ExcessGatePublic({
    ordinaryFull: state.ordinaryFull,
    rootsFull: computeV3RootsFull({
      rootWaterSeconds: roots?.water ?? 0,
      rootSunSeconds: roots?.sun ?? 0,
      rootFertilizerSeconds: roots?.fertilizer ?? 0,
      capacitySeconds: cap,
    }),
    reservesFull: state.reservesFull,
    generatingExcess: false,
  });
}

export function allV3RootKinds(): readonly RootKind[] {
  return V3_ROOT_KINDS;
}
