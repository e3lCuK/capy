/**
 * Economy v3 roots + activity reserves — domain types, pure helpers, settle math.
 *
 * Stage 6A: Care availability preview from reserves (no spend / no Care session).
 */

import {
  parseV3CareActivityResult,
  type V3CareActivityResult,
} from "./economy-v3-care-activity-result";
import {
  excessLedgerSecondsFromElapsedMs,
  generateEnergyFromElapsed,
  secondsPerGameSecondForCapital,
} from "./economy-v2";
import { readCycleDurationDeltas } from "./economy-v3-cycle-duration-delta";
import {
  readObjectCycleProgress,
  settleIndependentObjectCycles,
} from "./economy-v3-object-cycles";
import {
  normalizeExcessSeconds,
} from "./economy-v2-excess";
import {
  normalizeExcessElapsedMs,
  reconcileExcessSecondsWithElapsedMs,
} from "./economy-v2-excess-income";
import {
  buildV3EffectiveCapacityBreakdown,
  clampV3CapacitySeconds,
  computeV3EffectivePresetSeconds,
  normalizeV3BasePresetSeconds,
  normalizeV3StorageToEffectiveCapacity,
  splitV3SharedPoolOverflow,
  tutorialFertilizerStorageCapacity,
  v3SharedPoolRootFreeRoom,
  V3_ACTIVITY_DURATION_MAX,
  V3_BASE_PRESET_DEFAULT,
  V3_BASE_PRESET_MAX,
  V3_BASE_PRESET_MIN,
  V3_EFFECTIVE_CAPACITY_MAX,
} from "./economy-v3-effective-capacity";
import {
  areAllV3RootsTransferred,
  areV3EnergyColumnsFull,
  buildV3ExcessGatePublic,
  canAcceptV3OrdinaryRootUnit,
  computeV3CapitalBackedExcessGate,
  computeV3OrdinaryFullState,
  isV3RootOrdinaryEligible,
  isV3SharedPoolEnergyAtMaximum,
  v3CapitalBackedFillKinds,
  shouldRouteV3GeneratedToExcess,
  shouldSuppressV3ExcessForCarePhase,
  splitV3ElapsedOrdinaryAndExcess,
  type V3ReservesFullMap,
} from "./economy-v3-excess-gate";
import {
  buildV3MetelkaCyclePublic,
  computeV3RootsFull,
  readV3MetelkaCompletedForCycle,
  readV3MetelkaRequired,
} from "./economy-v3-metelka-cycle";
import {
  resolvePersistedTreeStage,
  clampAppleProgressRemainder,
  clampTreeStage,
} from "./economy-v3-apple-production";
import {
  buildEconomyV3CareRewardPreview,
  type EconomyV3CareRewardEconomyContext,
  type EconomyV3CareRewardPreview,
} from "./economy-v3-care-reward-preview";

import {
  applyEnergyOriginSettle,
  alignEnergyOriginLocation,
  consumeEnergyOriginReserveFifo,
  energyOriginCountsFromSeconds,
  hydrateEnergyOriginLedger,
  parseCycleEnergySnapshots,
  parseEnergyOriginLedger,
  parseEnergySpendSnapshot,
  summarizeEnergyOriginEntries,
  moveEnergyOriginRootSecondsToReserve,
  transferEnergyOriginRootToReserve,
  type EnergyOriginLedger,
  type EnergyOriginPublic,
  type EnergySpendSnapshot,
} from "./economy-v3-energy-origin";

export type {
  EconomyV3CareRewardEconomyContext,
  EconomyV3CareRewardPreview,
} from "./economy-v3-care-reward-preview";

export {
  V3_EFFECTIVE_CAPACITY_MAX,
  computeV3EffectivePresetSeconds,
  buildV3EffectiveCapacityBreakdown,
  normalizeV3BasePresetSeconds,
  normalizeV3StorageToEffectiveCapacity,
} from "./economy-v3-effective-capacity";

export const V3_ROOT_KINDS = ["water", "sun", "fertilizer"] as const;
export type RootKind = (typeof V3_ROOT_KINDS)[number];

/** Ordinary T(K) per root: water ← juice, sun ← tree, fertilizer ← storage. */
export type EconomyV3RootCapitals = {
  water: number;
  sun: number;
  fertilizer: number;
};

export function generationCapitalForRootKind(
  capital: number,
  kind: RootKind,
  rootCapitals?: EconomyV3RootCapitals,
): number {
  if (!rootCapitals) return capital;
  const n = Number(rootCapitals[kind]);
  return Number.isFinite(n) && n >= 0 ? n : capital;
}

/**
 * T(K) for this settle window: prefer a capital-backed object that still has
 * ordinary room so offline catch-up uses working capital, not a K=0 cursor.
 */
export function pickV3OrdinaryGenerationCapital(input: {
  capital: number;
  cursorKind: RootKind;
  rootCapitals?: EconomyV3RootCapitals;
  backedKinds: readonly RootKind[];
  ordinaryFreeGameSeconds: number;
}): number {
  const { capital, cursorKind, rootCapitals, backedKinds } = input;
  if (backedKinds.length === 0 || input.ordinaryFreeGameSeconds <= 0) {
    return generationCapitalForRootKind(capital, cursorKind, rootCapitals);
  }
  if (backedKinds.includes(cursorKind)) {
    return generationCapitalForRootKind(capital, cursorKind, rootCapitals);
  }
  return generationCapitalForRootKind(capital, backedKinds[0]!, rootCapitals);
}

/**
 * Energy objects with K = 0. They stay in RR as free T(0) streams and never
 * participate in the Excess gate. Empty when per-object capitals are omitted
 * (legacy single-bucket settle).
 */
export function v3ZeroCapitalKinds(
  rootCapitals?: EconomyV3RootCapitals | null,
): RootKind[] {
  if (!rootCapitals) return [];
  const zero: RootKind[] = [];
  const backed: RootKind[] = [];
  for (const kind of V3_ROOT_KINDS) {
    if (generationCapitalForRootKind(0, kind, rootCapitals) > 0) {
      backed.push(kind);
    } else {
      zero.push(kind);
    }
  }
  // All-free farm: the ordinary T(0) RR stream already covers every slot.
  if (backed.length === 0) return [];
  return zero;
}

/** Absolute max game-seconds on one root / reserve (20 + visit bonus, max 25).
 * Not a daily capacity SoT — use effectivePresetSeconds for ledger writes. */
export const V3_ROOT_CAPACITY_SECONDS = V3_EFFECTIVE_CAPACITY_MAX;
/** Absolute max for one activity reserve / Care preset. */
export const V3_RESERVE_CAPACITY_SECONDS = V3_EFFECTIVE_CAPACITY_MAX;
export const V3_SEGMENT_SECONDS = 5;
export const V3_SEGMENT_COUNT = 5;
/** Minimum reserve seconds required to launch an activity (future Care). */
export const V3_PLAYABLE_MIN_SECONDS = 5;
/** Root is collectible/transferable once it holds ≥ 1 whole game-second. */
export const V3_ROOT_PLAYABLE_MIN_SECONDS = 1;

export const V3_DAILY_CAP_MIN = V3_BASE_PRESET_MIN;
export const V3_DAILY_CAP_MAX = V3_BASE_PRESET_MAX;
export const V3_DAILY_CAP_DEFAULT = V3_BASE_PRESET_DEFAULT;

/**
 * Insurance window after first transfer (wall-clock ms).
 * Deadline is stored on first transfer; settle thaws freeze when due.
 * Cell energy is never auto-collected onto activity buttons.
 */
export const V3_TRANSFER_INSURANCE_MS = 60_000;
/** Same window in seconds — kept for docs / snapshot helpers. */
export const V3_INSURANCE_INTERVAL_SECONDS = V3_TRANSFER_INSURANCE_MS / 1000;

export type V3SegmentSplit = {
  fullSegments: number;
  partialSegmentSeconds: number;
};

export type V3RootState = {
  seconds: number;
  fullSegments: number;
  partialSegmentSeconds: number;
  capacitySeconds: number;
  /** seconds / capacitySeconds in [0, 1]. */
  fillFraction: number;
  /** True when the root holds ≥ 1 whole game-second. */
  playableFromRoot: boolean;
  transferred: boolean;
  frozen: boolean;
  /** Origin of stored seconds; omitted on sparse client fixtures. */
  origin?: EnergyOriginPublic;
};

export type V3ActivityReserve = {
  seconds: number;
  capacitySeconds: number;
  /** True when reserve has enough seconds to start the activity (≥ 5). */
  playable: boolean;
  origin?: EnergyOriginPublic;
};

/** Preview of Care launch options from a reserve — no spend. */
export type V3CareAvailabilityEntry = {
  reserveSeconds: number;
  playable: boolean;
  /** Max whole-second preset that can be launched; 0 when not playable. */
  maxPresetSeconds: number;
};

export type V3CareActivityStatus = "active" | "completed";

export type V3CareSessionState = {
  active: boolean;
  activity: RootKind | null;
  presetSeconds: number | null;
  startedAt: string | null;
  finishedAt: string | null;
  status: V3CareActivityStatus | null;
  /** Mini-game skill in [0, 1]; set on finish. */
  skill: number | null;
  /** Origin of energy spent into this session (fixed at start). */
  energySnapshot?: EnergySpendSnapshot | null;
  /**
   * Exact reward written with the completing finish. Null while the session
   * is active, and null for a completed session that predates the snapshot.
   */
  result: V3CareActivityResult | null;
};

/** Persisted per-activity result inside the current Care cycle. */
export type V3CareCycleActivityResult = {
  completed: boolean;
  presetSeconds: number | null;
  skill: number | null;
};

export type V3CareCycleStatus = "in_progress" | "ready" | "finished";

export type V3CareCycleClaimState = {
  claimed: boolean;
  claimedAt: string | null;
  xp: number;
  treeGrowth: number;
  income: {
    base: number;
    bonus: number;
    total: number;
  };
};

export type V3CareCycleState = {
  startedAt: string | null;
  completedAt: string | null;
  finishedAt: string | null;
  status: V3CareCycleStatus | null;
  /**
   * Latched at Care start when energy was at shared-pool / ordinary max —
   * keep financial excess while activities spend below max.
   */
  holdExcess: boolean;
  allCompleted: boolean;
  readyToFinish: boolean;
  totalPresetSeconds: number | null;
  averageSkill: number | null;
  activities: Record<RootKind, V3CareCycleActivityResult>;
  /** Read-only Care reward estimate from v2 formulas; never awards. */
  rewardPreview: EconomyV3CareRewardPreview;
  /** Persisted claim snapshot after claim-cycle (not recalculated). */
  claim: V3CareCycleClaimState;
};

export type V3GenerationState = {
  anchorAt: string | null;
  /** Fractional progress toward next whole game-second [0, 1). */
  progress: number;
  /**
   * Fractional T(0) progress for K = 0 objects. Independent of `progress`
   * (gold / capital-backed). Missing on legacy snapshots → 0.
   */
  freeProgress?: number;
  /** Round-robin cursor: 0=water, 1=sun, 2=fertilizer — next whole second target. */
  rrCursor: number;
  nextRoot: RootKind;
  frozenAt: string | null;
  insuranceDeadlineAt: string | null;
  firstTransferredRoot: RootKind | null;
  transferredRoots: RootKind[];
  /** Wall-clock seconds until next whole game-second; null when not accumulating. */
  secondsUntilNextWholeSecond: number | null;
  /**
   * Absolute wall deadline for the current full energy-unit cycle
   * (`now + secondsUntilNextWholeSecond`). Null when not accumulating.
   * Same semantic family as v2 `secondsUntilNextSection` countdown.
   */
  nextWholeSecondAt: string | null;
  /**
   * Full real-seconds length of one energy-unit cycle at current capital
   * (`T(K)=3600/(1+4·(K/10000)^0.15)`). Null when not accumulating.
   */
  cycleDurationSeconds: number | null;
  accumulating: boolean;
  /** Independent cycle fraction of each object. Absent on a legacy snapshot. */
  objectProgress?: {
    water: number;
    sun: number;
    fertilizer: number;
  };
};

/** Excess / Metelka gate derived from reserves + roots. */
export type V3ExcessGateState = {
  /** All three activity reserves ≥ effectivePreset. */
  ordinaryFull: boolean;
  /** All three roots at effective capacity — Metelka product gate. */
  rootsFull: boolean;
  reservesFull: Record<RootKind, boolean>;
  generatingExcess: boolean;
};

export type EconomyV3MetelkaCyclePublic = {
  required: boolean;
  completedForCycle: boolean;
  transferLocked: boolean;
  careLocked: boolean;
  phase:
    | "roots_accumulating"
    | "roots_full_waiting_excess"
    | "metelka_available"
    | "metelka_active"
    | "metelka_pending_result"
    | "root_transfer_unlocked";
};

export type EconomyV3RootsPublicState = {
  enabled: true;
  /**
   * Monotonic order of the game_state write this snapshot was built from.
   * Not the generation clock. A higher number is a later commit.
   */
  stateRevision: number;
  /** Persisted base preset (`v3_daily_cap_seconds`, 5…25). */
  dailyCapSeconds: number;
  /** Same as dailyCapSeconds — shared base for all three activities. */
  basePresetSeconds: number;
  /** Visit streak bonus seconds (0…5). */
  activeDailyBonusSeconds: number;
  /** 1-based visit day that produced activeDailyBonusSeconds. */
  currentVisitDay: number;
  /** min(25, 20 + visit bonus) — one root + matching reserve. */
  effectivePresetSeconds: number;
  dayKey: string | null;
  roots: Record<RootKind, V3RootState>;
  reserves: Record<RootKind, V3ActivityReserve>;
  /** Care launch preview from reserves — does not spend or start a session. */
  careAvailability: Record<RootKind, V3CareAvailabilityEntry>;
  /** At most one v3 Care activity session (active or last completed). */
  careSession: V3CareSessionState;
  /** Journal of completed activities in the current Care cycle. */
  careCycle: V3CareCycleState;
  generation: V3GenerationState;
  excessGate: V3ExcessGateState;
  /** Roots-full → Metelka-before-transfer cycle. */
  metelkaCycle: EconomyV3MetelkaCyclePublic;
  /**
   * Last confirmed full-cycle change per farm object, in whole seconds.
   * Null until that object's capital changes. Independent of the open fraction.
   */
  cycleDurationDeltas: {
    tree: number | null;
    storage: number | null;
    juice: number | null;
  };
};

export type EconomyV3RootsRow = {
  tutorial_done?: unknown;
  tutorial_warehouse_lesson_at?: unknown;
  tutorial_sun_catch_ready_at?: unknown;
  tutorial_sun_reward_at?: unknown;
  tutorial_water_reward_ready_at?: unknown;
  tutorial_water_reward_at?: unknown;
  sprout_planted?: unknown;
  v3_root_water_seconds?: unknown;
  v3_root_sun_seconds?: unknown;
  v3_root_fertilizer_seconds?: unknown;
  v3_reserve_water_seconds?: unknown;
  v3_reserve_sun_seconds?: unknown;
  v3_reserve_fertilizer_seconds?: unknown;
  v3_daily_cap_seconds?: unknown;
  v3_day_key?: unknown;
  v3_generation_anchor_at?: unknown;
  v3_state_revision?: unknown;
  v3_cycle_delta_tree_seconds?: unknown;
  v3_cycle_delta_storage_seconds?: unknown;
  v3_cycle_delta_juice_seconds?: unknown;
  v3_generation_frozen_at?: unknown;
  v3_insurance_deadline_at?: unknown;
  v3_generation_progress?: unknown;
  v3_free_generation_progress?: unknown;
  /** Null until the shared clocks have been split onto the three objects. */
  v3_water_cycle_progress?: unknown;
  v3_sun_cycle_progress?: unknown;
  v3_fertilizer_cycle_progress?: unknown;
  v3_generation_rr_cursor?: unknown;
  v3_first_transferred_root?: unknown;
  v3_transferred_roots?: unknown;
  v3_metelka_required?: unknown;
  v3_metelka_completed_for_cycle?: unknown;
  v3_care_activity_kind?: unknown;
  v3_care_activity_preset_seconds?: unknown;
  v3_care_activity_started_at?: unknown;
  v3_care_activity_status?: unknown;
  v3_care_activity_skill?: unknown;
  v3_care_activity_finished_at?: unknown;
  v3_care_activity_energy_snapshot?: unknown;
  v3_care_activity_result?: unknown;
  v3_energy_ledger?: unknown;
  v3_care_cycle_energy_snapshots?: unknown;
  v3_care_cycle_water_completed?: unknown;
  v3_care_cycle_water_preset_seconds?: unknown;
  v3_care_cycle_water_skill?: unknown;
  v3_care_cycle_sun_completed?: unknown;
  v3_care_cycle_sun_preset_seconds?: unknown;
  v3_care_cycle_sun_skill?: unknown;
  v3_care_cycle_fertilizer_completed?: unknown;
  v3_care_cycle_fertilizer_preset_seconds?: unknown;
  v3_care_cycle_fertilizer_skill?: unknown;
  v3_care_cycle_started_at?: unknown;
  v3_care_cycle_completed_at?: unknown;
  v3_care_cycle_finished_at?: unknown;
  v3_care_cycle_status?: unknown;
  /** Capacity-path Care: keep excess minting while activities run. */
  v3_care_hold_excess?: unknown;
  /** Pause root refill after transfer trio until Care. */
  v3_post_collect_pause?: unknown;
  v3_care_cycle_total_preset_seconds?: unknown;
  v3_care_cycle_average_skill?: unknown;
  v3_care_cycle_claimed_at?: unknown;
  v3_care_cycle_claimed_xp?: unknown;
  v3_care_cycle_claimed_tree_growth?: unknown;
  v3_care_cycle_claimed_base_income?: unknown;
  v3_care_cycle_claimed_bonus_income?: unknown;
  v3_care_cycle_claimed_total_income?: unknown;
  /** Optional Care income context (read-only for rewardPreview). */
  v2_income_anchor_at?: unknown;
  v2_freshness?: unknown;
  v2_ordinary_income_elapsed_ms?: unknown;
  player_xp?: unknown;
  player_level?: unknown;
  pending_base_reward?: unknown;
  pending_bonus_reward?: unknown;
  total_apples?: unknown;
  warehouse_capacity?: unknown;
  warehouse_gear_count?: unknown;
  warehouse_gear_progress?: unknown;
  warehouse_juice?: unknown;
  factory_loaded_apples?: unknown;
  /** Apples already spent from the current factory charge. */
  factory_water_consumed_charge?: unknown;
  /** Tree stage frozen when the factory water session started. */
  factory_water_session_stage?: unknown;
  factory_juice_progress?: unknown;
  factory_lifetime_juice?: unknown;
  tree_growth_mm?: unknown;
  tree_growth_remainder?: unknown;
  tree_stage?: unknown;
  apple_progress?: unknown;
  v3_care_sun_session_stage?: unknown;
  /** Lifetime successful Care claims (LongCare N). */
  v3_long_care_cycles?: unknown;
  /** Visit streak — drives daily preset bonus (0…5). */
  streak_days?: unknown;
};

export type BuildEconomyV3RootsPublicStateOptions = {
  capital?: number;
  /** Per-root T(K). Public cycle follows a capital-backed object with room. */
  rootCapitals?: EconomyV3RootCapitals;
  nowMs?: number;
  incomeAnchorAt?: number | null;
  ordinaryIncomeElapsedMs?: number | null;
  /**
   * When provided (e.g. right after settle), sets excessGate.generatingExcess.
   * Default false — snapshot alone does not invent live settle direction.
   */
  generatingExcess?: boolean;
  /** For metelkaCycle.phase — excess ledger availability. */
  excessAvailable?: boolean;
  metelkaSessionActive?: boolean;
  metelkaPendingResult?: boolean;
  /** Override persisted cycle flags after settle advance. */
  metelkaRequired?: boolean;
  metelkaCompletedForCycle?: boolean;
  /** Override streak_days from row when computing effective capacity. */
  streakDays?: unknown;
  /** Override LongCare N when building Care rewardPreview. */
  longCareCycles?: number;
};

export type EconomyV3InvariantIssue = {
  code: string;
  message: string;
};

export type SettleEconomyV3RootsInput = {
  rootWaterSeconds: number;
  rootSunSeconds: number;
  rootFertilizerSeconds: number;
  generationProgress: number;
  /**
   * Fractional T(0) progress for K = 0 objects. Independent of gold / Excess.
   * Omitted → 0 (legacy callers).
   */
  freeGenerationProgress?: number;
  generationAnchorAt: number | null;
  generationFrozenAt: number | null;
  dayKey: string | null;
  capital: number;
  /**
   * Excess financial K — defaults to `capital` (legacy single-bucket).
   * Farm v0.4 passes K_total so object energy and excess stay unmixed.
   */
  excessCapital?: number;
  /**
   * Per-root ordinary T(K): water ← juice, sun ← tree, fertilizer ← storage.
   * When omitted, every RR tick uses `capital` (legacy single-bucket).
   */
  rootCapitals?: EconomyV3RootCapitals;
  nowMs: number;
  /** Round-robin cursor before this settle (0=water, 1=sun, 2=fertilizer). */
  generationRrCursor?: number;
  /** When true, advance anchor only — no generation / backfill / excess. */
  tutorialActive: boolean;
  /**
   * Tutorial 12:00 force-generate: fill ordinary roots, but never mint excess
   * financial time (that leaked into live play as a sudden jump after complete).
   */
  suppressExcessMinting?: boolean;
  /** Roots already transferred — settle does not grow them. */
  transferredRoots?: readonly RootKind[];
  /** Activity reserves — gate excess when all ≥ effectivePreset. */
  reserveWaterSeconds?: number;
  reserveSunSeconds?: number;
  reserveFertilizerSeconds?: number;
  /** Persisted base preset (5…25). */
  dailyCapSeconds?: number;
  /**
   * Visit streak days → 1-based visit day for bonus (≤0 reads as day 1).
   * Prefer this over visitBonusSeconds in production.
   */
  streakDays?: unknown;
  /**
   * Explicit bonus override (0…5). When set, streakDays is ignored for capacity.
   * Used by tests / debug isolation — production passes streakDays only.
   */
  visitBonusSeconds?: unknown;
  /** Existing excess ledger (v2 columns) before this settle. */
  excessSeconds?: number;
  excessElapsedMs?: number;
  /**
   * Capacity-path Care latch — keep routing generation into excess while
   * activities spend energy below max. Partial Care must leave this false.
   */
  careCycleHoldingExcess?: boolean;
  /** Care cycle status — pause generation while awaiting / running Care. */
  careCycleStatus?: unknown;
  /** Transfer trio just completed — pause until Care / reserves clear. */
  postCollectPause?: boolean;
  /** FIFO origin ledger; hydrated as free when omitted. */
  energyLedger?: unknown;
  /**
   * Per-object cycle fractions. Present only after the profile has left the
   * shared clocks. Absent → the legacy shared settle still runs.
   */
  objectProgress?: {
    water: number;
    sun: number;
    fertilizer: number;
  };
};

export type SettleEconomyV3RootsResult = {
  rootWaterSeconds: number;
  rootSunSeconds: number;
  rootFertilizerSeconds: number;
  /** Reserves after capacity-normalize (may be clamped). */
  reserveWaterSeconds: number;
  reserveSunSeconds: number;
  reserveFertilizerSeconds: number;
  /** Effective capacity used for this settle (base + streak bonus). */
  effectivePresetSeconds: number;
  /** Overflow moved from roots/reserves into excess before generation. */
  capacityNormalizeOverflowSeconds: number;
  generationProgress: number;
  /** Fractional T(0) progress for K = 0 objects after this settle. */
  freeGenerationProgress: number;
  generationAnchorAt: number;
  dayKey: string;
  elapsedMs: number;
  elapsedSeconds: number;
  /** Raw generated game-seconds from elapsed × capital (before progress). */
  generatedRaw: number;
  /** Whole game-second units to distribute this settle (round-robin), not per root. */
  wholeSeconds: number;
  /** Whole T(0) seconds credited to K = 0 objects this settle. */
  freeWholeSeconds: number;
  /** Round-robin cursor after this settle (always present). */
  generationRrCursor: number;
  /** True when generation math ran (not tutorial / frozen / null-anchor init). */
  generated: boolean;
  /** Excess game-seconds after this settle. */
  excessSeconds: number;
  /** Portion of generated that went to excess this window. */
  excessGenerated: number;
  /** Real excess wall-clock ms after this settle. */
  excessElapsedMs: number;
  /** Wall-clock ms share of this window attributed to excessGenerated. */
  excessElapsedMsGenerated: number;
  ordinaryFull: boolean;
  reservesFull: Record<RootKind, boolean>;
  generatingExcess: boolean;
  /** Origin ledger matching the integer counters after this settle. */
  energyLedger: EnergyOriginLedger;
  /** Per-object fractions after this settle, when the independent path ran. */
  objectProgress?: {
    water: number;
    sun: number;
    fertilizer: number;
  };
};

/** Clamp root storage to whole seconds in [0, capacity] (default absolute max 25). */
export function clampRootSeconds(
  raw: unknown,
  capacitySeconds: unknown = V3_ROOT_CAPACITY_SECONDS,
): number {
  return clampV3CapacitySeconds(raw, capacitySeconds);
}

/** Clamp base daily preset to whole seconds in [5, 25]; invalid → default 20. */
export function normalizeDailyCap(raw: unknown): number {
  return normalizeV3BasePresetSeconds(raw);
}

/**
 * Clamp reserve storage to whole seconds in [0, capacitySeconds].
 * `capacitySeconds` may be the effective preset (up to 25).
 */
export function clampReserveSeconds(
  raw: unknown,
  capacitySeconds: unknown = V3_DAILY_CAP_DEFAULT,
): number {
  return clampV3CapacitySeconds(raw, capacitySeconds);
}

/** Fractional generation progress in [0, 1). */
export function normalizeGenerationProgress(raw: unknown): number {
  const n = typeof raw === "number" ? raw : parseFloat(String(raw ?? "0"));
  if (!Number.isFinite(n) || n <= 0) return 0;
  if (n < 1) return n;
  const frac = n - Math.floor(n);
  return frac < 1 ? frac : 0;
}

/** Round-robin generation cursor: 0=water, 1=sun, 2=fertilizer. */
export function normalizeGenerationRrCursor(raw: unknown): 0 | 1 | 2 {
  const n = typeof raw === "number" ? raw : parseInt(String(raw ?? "0"), 10);
  if (n === 1 || n === 2) return n;
  return 0;
}

export type DistributeV3WholeSecondsRoundRobinResult = {
  rootWaterSeconds: number;
  rootSunSeconds: number;
  rootFertilizerSeconds: number;
  generationRrCursor: 0 | 1 | 2;
  acceptedUnits: number;
  discardedUnits: number;
};

/**
 * Assign each whole generated second so energy stays even across activities.
 *
 * Load of a kind = root seconds + matching activity-button (reserve) seconds.
 * Catch-up: the emptiest eligible kind gets the unit; ties go left-to-right
 * (water → sun → fertilizer). When all three activities have the same load,
 * fall back to round-robin from `generationRrCursor` so equal roots stay fair.
 * A unit is discarded only when nobody can take it (transferred / shared-pool
 * cap). Shared pool: root[kind] + reserve[kind] ≤ effectivePreset.
 */
export function distributeV3WholeSecondsRoundRobin(input: {
  wholeSeconds: number;
  generationRrCursor: number;
  rootWaterSeconds: number;
  rootSunSeconds: number;
  rootFertilizerSeconds: number;
  reservesFull: V3ReservesFullMap;
  transferredRoots: ReadonlySet<RootKind> | readonly RootKind[];
  /** Effective root capacity (default absolute max 25). */
  rootCapacitySeconds?: number;
  /** Matching activity reserves — shared pool with roots. */
  reserveWaterSeconds?: number;
  reserveSunSeconds?: number;
  reserveFertilizerSeconds?: number;
  /**
   * When non-empty, only these kinds receive ordinary units (Kapitsa: objects
   * with K > 0). Empty / omitted keeps even-fill across every eligible root.
   */
  capitalBackedKinds?: readonly RootKind[];
}): DistributeV3WholeSecondsRoundRobinResult {
  const rootCap = Math.min(
    V3_EFFECTIVE_CAPACITY_MAX,
    Math.max(
      0,
      Math.floor(
        Number.isFinite(input.rootCapacitySeconds as number)
          ? Number(input.rootCapacitySeconds)
          : V3_ROOT_CAPACITY_SECONDS,
      ) || V3_ROOT_CAPACITY_SECONDS,
    ),
  );
  let cursor = normalizeGenerationRrCursor(input.generationRrCursor);
  const reserveWater = clampRootSeconds(input.reserveWaterSeconds ?? 0, rootCap);
  const reserveSun = clampRootSeconds(input.reserveSunSeconds ?? 0, rootCap);
  const reserveFertilizer = clampRootSeconds(
    input.reserveFertilizerSeconds ?? 0,
    rootCap,
  );
  // Clamp each root to its shared-pool max against the matching reserve.
  let water = Math.min(
    clampRootSeconds(input.rootWaterSeconds, rootCap),
    Math.max(0, rootCap - reserveWater),
  );
  let sun = Math.min(
    clampRootSeconds(input.rootSunSeconds, rootCap),
    Math.max(0, rootCap - reserveSun),
  );
  let fertilizer = Math.min(
    clampRootSeconds(input.rootFertilizerSeconds, rootCap),
    Math.max(0, rootCap - reserveFertilizer),
  );
  const transferred =
    input.transferredRoots instanceof Set
      ? input.transferredRoots
      : new Set(input.transferredRoots);
  const units = Math.max(0, Math.floor(input.wholeSeconds));
  let acceptedUnits = 0;
  let discardedUnits = 0;

  const secondsOf = (kind: RootKind): number =>
    kind === "water" ? water : kind === "sun" ? sun : fertilizer;
  const reserveOf = (kind: RootKind): number =>
    kind === "water"
      ? reserveWater
      : kind === "sun"
        ? reserveSun
        : reserveFertilizer;
  const loadOf = (kind: RootKind): number => secondsOf(kind) + reserveOf(kind);
  const indexOf = (kind: RootKind): 0 | 1 | 2 =>
    kind === "sun" ? 1 : kind === "fertilizer" ? 2 : 0;
  const backedOnly =
    Array.isArray(input.capitalBackedKinds) &&
    input.capitalBackedKinds.length > 0
      ? new Set(input.capitalBackedKinds)
      : null;
  const fillBacked =
    backedOnly == null
      ? null
      : new Set(
          v3CapitalBackedFillKinds({
            backedKinds: [...backedOnly],
            reservesFull: input.reservesFull,
            transferredRoots: transferred,
            roomOf: (kind) => Math.max(0, rootCap - loadOf(kind)),
          }),
        );
  const canTake = (kind: RootKind): boolean => {
    const kindRootCap = Math.max(0, rootCap - reserveOf(kind));
    if (secondsOf(kind) >= kindRootCap) return false;
    if (fillBacked) return fillBacked.has(kind);
    if (backedOnly && !backedOnly.has(kind)) return false;
    return isV3RootOrdinaryEligible({
      kind,
      reservesFull: input.reservesFull,
      transferredRoots: transferred,
    });
  };
  const addOne = (kind: RootKind): void => {
    const kindRootCap = Math.max(0, rootCap - reserveOf(kind));
    if (kind === "water") water = Math.min(water + 1, kindRootCap);
    else if (kind === "sun") sun = Math.min(sun + 1, kindRootCap);
    else fertilizer = Math.min(fertilizer + 1, kindRootCap);
  };
  const pickKind = (): RootKind | null => {
    const eligible: RootKind[] = [];
    for (const kind of V3_ROOT_KINDS) {
      if (canTake(kind)) eligible.push(kind);
    }
    if (eligible.length === 0) return null;
    let minLoad = loadOf(eligible[0]);
    for (let i = 1; i < eligible.length; i++) {
      const load = loadOf(eligible[i]);
      if (load < minLoad) minLoad = load;
    }
    let maxLoad = loadOf(V3_ROOT_KINDS[0]);
    for (let i = 1; i < V3_ROOT_KINDS.length; i++) {
      const load = loadOf(V3_ROOT_KINDS[i]);
      if (load > maxLoad) maxLoad = load;
    }
    // Equal across all three activities → fair RR. Otherwise catch-up the
    // emptiest (root + button), leftmost on a tie.
    if (minLoad === maxLoad) {
      for (let step = 0; step < V3_ROOT_KINDS.length; step++) {
        const idx = ((cursor + step) % 3) as 0 | 1 | 2;
        const kind = V3_ROOT_KINDS[idx];
        if (canTake(kind)) return kind;
      }
      return null;
    }
    for (const kind of V3_ROOT_KINDS) {
      if (canTake(kind) && loadOf(kind) === minLoad) return kind;
    }
    return null;
  };

  for (let i = 0; i < units; i++) {
    const kind = pickKind();
    if (!kind) {
      discardedUnits++;
      cursor = ((cursor + 1) % 3) as 0 | 1 | 2;
      continue;
    }
    addOne(kind);
    acceptedUnits++;
    cursor = ((indexOf(kind) + 1) % 3) as 0 | 1 | 2;
  }

  const nextKind = pickKind();
  if (nextKind) cursor = indexOf(nextKind);

  return {
    rootWaterSeconds: water,
    rootSunSeconds: sun,
    rootFertilizerSeconds: fertilizer,
    generationRrCursor: cursor,
    acceptedUnits,
    discardedUnits,
  };
}

export function splitIntoFiveSegments(secondsRaw: unknown): V3SegmentSplit {
  const seconds = clampRootSeconds(secondsRaw);
  return {
    fullSegments: Math.floor(seconds / V3_SEGMENT_SECONDS),
    partialSegmentSeconds: seconds % V3_SEGMENT_SECONDS,
  };
}

export function validateRootKind(value: unknown): value is RootKind {
  return value === "water" || value === "sun" || value === "fertilizer";
}

export function normalizeTransferredRoots(raw: unknown): RootKind[] {
  if (raw == null) return [];
  const list = Array.isArray(raw)
    ? raw
    : typeof raw === "string"
      ? raw
          .replace(/^\{|\}$/g, "")
          .split(",")
          .map((s) => s.trim().replace(/^"|"$/g, ""))
          .filter(Boolean)
      : [];

  const seen = new Set<RootKind>();
  const out: RootKind[] = [];
  for (const item of list) {
    if (!validateRootKind(item) || seen.has(item)) continue;
    seen.add(item);
    out.push(item);
  }
  return out;
}

/** UTC calendar day key — same convention as Care streak / login (`YYYY-MM-DD`). */
export function economyV3DayKeyUtc(nowMs: number): string {
  const t = Number.isFinite(nowMs) ? Math.trunc(nowMs) : Date.now();
  return new Date(t).toISOString().slice(0, 10);
}

export function parseNullableTimestampMs(raw: unknown): number | null {
  if (raw == null || raw === "") return null;
  if (raw instanceof Date) {
    const t = raw.getTime();
    return Number.isFinite(t) ? t : null;
  }
  if (typeof raw === "number" && Number.isFinite(raw)) {
    return Math.trunc(raw);
  }
  const s = String(raw).trim();
  if (!s) return null;
  const asNum = Number(s);
  if (Number.isFinite(asNum) && /^\d+(\.\d+)?$/.test(s)) {
    return Math.trunc(asNum);
  }
  const d = new Date(s);
  const t = d.getTime();
  return Number.isFinite(t) ? t : null;
}

function parseNullableTimestampIso(raw: unknown): string | null {
  const ms = parseNullableTimestampMs(raw);
  return ms == null ? null : new Date(ms).toISOString();
}

function parseNullableDayKey(raw: unknown): string | null {
  if (raw == null) return null;
  const s = String(raw).trim();
  return s.length > 0 ? s : null;
}

function parseFirstTransferredRoot(raw: unknown): RootKind | null {
  if (raw == null || raw === "") return null;
  return validateRootKind(raw) ? raw : null;
}

/**
 * Real seconds for +1 game-second at capital — SoT in economy-v2.
 * Re-exported for callers that historically imported from this module.
 */
export { secondsPerGameSecondForCapital } from "./economy-v2";


export function computeSecondsUntilNextWholeSecond(input: {
  progress: number;
  capital: number;
  accumulating: boolean;
}): number | null {
  if (!input.accumulating) return null;
  const per = secondsPerGameSecondForCapital(input.capital);
  if (!Number.isFinite(per) || per <= 0) return null;
  const progress = normalizeGenerationProgress(input.progress);
  const remaining = Math.max(0, (1 - progress) * per);
  return remaining;
}

export function buildV3RootState(input: {
  seconds: unknown;
  transferred: boolean;
  frozen: boolean;
  capacitySeconds?: unknown;
  origin?: EnergyOriginPublic;
}): V3RootState {
  const capacitySeconds = Math.min(
    V3_EFFECTIVE_CAPACITY_MAX,
    Math.max(
      V3_DAILY_CAP_MIN,
      Math.floor(Number(input.capacitySeconds)) || V3_ROOT_CAPACITY_SECONDS,
    ),
  );
  const seconds = clampRootSeconds(input.seconds, capacitySeconds);
  const split = splitIntoFiveSegments(seconds);
  return {
    seconds,
    fullSegments: split.fullSegments,
    partialSegmentSeconds: split.partialSegmentSeconds,
    capacitySeconds,
    fillFraction: capacitySeconds > 0 ? seconds / capacitySeconds : 0,
    playableFromRoot: seconds >= V3_ROOT_PLAYABLE_MIN_SECONDS,
    // Empty collected cell stays locked; a refill is a new collect.
    transferred: input.transferred && seconds < V3_ROOT_PLAYABLE_MIN_SECONDS,
    frozen: input.frozen,
    origin: input.origin,
  };
}

export function buildV3ActivityReserve(input: {
  seconds: unknown;
  /** Effective capacity (preferred) or legacy dailyCap field. */
  capacitySeconds?: unknown;
  dailyCapSeconds?: unknown;
  origin?: EnergyOriginPublic;
}): V3ActivityReserve {
  const capacitySeconds = Math.min(
    V3_EFFECTIVE_CAPACITY_MAX,
    Math.max(
      V3_DAILY_CAP_MIN,
      Math.floor(
        Number(
          input.capacitySeconds ??
            input.dailyCapSeconds ??
            V3_DAILY_CAP_DEFAULT,
        ),
      ) || V3_DAILY_CAP_DEFAULT,
    ),
  );
  const seconds = clampReserveSeconds(input.seconds, capacitySeconds);
  return {
    seconds,
    capacitySeconds,
    playable: seconds >= V3_PLAYABLE_MIN_SECONDS,
    origin: input.origin,
  };
}

/**
 * Care availability preview from activity reserves.
 * Does not spend reserves or create a Care session.
 *
 * playable = reserveSeconds >= 5
 * maxPresetSeconds = playable
 *   ? clamp(floor(reserve), 5, min(startCap, 25))
 *   : 0
 * startCap is the account preset, unless tutorial passes activityCapSeconds.
 * That override is the launch duration only. Root and reserve storage stay
 * on their own capacity.
 * Stored reserve may still be 26–30. The extra seconds are not spent
 * and are not deleted when the activity itself is capped at 25.
 */
export function buildEconomyV3CareAvailability(input: {
  reserves: {
    water: unknown;
    sun: unknown;
    fertilizer: unknown;
  };
  /** Effective preset capacity (preferred). */
  effectivePresetSeconds?: unknown;
  dailyCapSeconds?: unknown;
  /**
   * Tutorial launch ceiling for water, sun, and fertilizer together.
   * Omitted: every activity stays on the account preset (20 + visit bonus).
   */
  activityCapSeconds?: unknown;
}): Record<RootKind, V3CareAvailabilityEntry> {
  const effectivePresetSeconds = Math.min(
    V3_EFFECTIVE_CAPACITY_MAX,
    Math.max(
      V3_DAILY_CAP_MIN,
      Math.floor(
        Number(
          input.effectivePresetSeconds ??
            input.dailyCapSeconds ??
            V3_DAILY_CAP_DEFAULT,
        ),
      ) || V3_DAILY_CAP_DEFAULT,
    ),
  );
  const startCap =
    input.activityCapSeconds == null
      ? effectivePresetSeconds
      : Math.min(
          V3_EFFECTIVE_CAPACITY_MAX,
          Math.max(
            V3_DAILY_CAP_MIN,
            Math.floor(Number(input.activityCapSeconds)) ||
              effectivePresetSeconds,
          ),
        );

  const entry = (raw: unknown, cap: number): V3CareAvailabilityEntry => {
    const reserveSeconds = clampReserveSeconds(raw, cap);
    const playable = reserveSeconds >= V3_PLAYABLE_MIN_SECONDS;
    if (!playable) {
      return { reserveSeconds, playable: false, maxPresetSeconds: 0 };
    }
    const maxPresetSeconds = Math.min(
      V3_ACTIVITY_DURATION_MAX,
      Math.min(cap, V3_RESERVE_CAPACITY_SECONDS),
      Math.max(V3_PLAYABLE_MIN_SECONDS, reserveSeconds),
    );
    return { reserveSeconds, playable: true, maxPresetSeconds };
  };

  return {
    water: entry(input.reserves.water, startCap),
    sun: entry(input.reserves.sun, startCap),
    fertilizer: entry(input.reserves.fertilizer, startCap),
  };
}

export function parseV3CareActivityStatus(
  raw: unknown,
): V3CareActivityStatus | null {
  return raw === "active" || raw === "completed" ? raw : null;
}

/** Whole preset seconds for Care start; null when not a finite integer. */
export function parseV3CarePresetSeconds(raw: unknown): number | null {
  if (typeof raw === "number") {
    if (!Number.isFinite(raw) || !Number.isInteger(raw)) return null;
    return raw;
  }
  if (typeof raw === "string" && /^-?\d+$/.test(raw.trim())) {
    return Number.parseInt(raw.trim(), 10);
  }
  return null;
}

/** Skill coefficient in [0, 1]; null when missing / non-finite / out of range. */
export function parseV3CareSkill(raw: unknown): number | null {
  const n =
    typeof raw === "number"
      ? raw
      : typeof raw === "string" && raw.trim() !== ""
        ? Number(raw)
        : NaN;
  if (!Number.isFinite(n) || n < 0 || n > 1) return null;
  return n;
}

export function buildV3CareSession(
  row: EconomyV3RootsRow | null | undefined,
): V3CareSessionState {
  const status = parseV3CareActivityStatus(row?.v3_care_activity_status);
  const kindRaw = row?.v3_care_activity_kind;
  const activity =
    kindRaw != null && validateRootKind(kindRaw) ? kindRaw : null;
  const startedAt = parseNullableTimestampIso(row?.v3_care_activity_started_at);
  const finishedAt = parseNullableTimestampIso(
    row?.v3_care_activity_finished_at,
  );
  const presetRaw = row?.v3_care_activity_preset_seconds;
  let presetSeconds: number | null = null;
  if (presetRaw != null && presetRaw !== "") {
    const n =
      typeof presetRaw === "number"
        ? presetRaw
        : Number.parseInt(String(presetRaw), 10);
    if (Number.isFinite(n) && Number.isInteger(n) && n >= 0) {
      presetSeconds = n;
    }
  }
  const skillRaw = row?.v3_care_activity_skill;
  const skill =
    skillRaw == null || skillRaw === ""
      ? null
      : parseV3CareSkill(
          typeof skillRaw === "number" ? skillRaw : Number(skillRaw),
        );

  if (status == null) {
    return {
      active: false,
      activity: null,
      presetSeconds: null,
      startedAt: null,
      finishedAt: null,
      status: null,
      skill: null,
      result: null,
    };
  }

  const energySnapshot = parseEnergySpendSnapshot(
    row?.v3_care_activity_energy_snapshot,
  );
  const result =
    status === "completed"
      ? parseV3CareActivityResult(row?.v3_care_activity_result)
      : null;

  return {
    active: status === "active",
    activity,
    presetSeconds,
    startedAt,
    finishedAt: status === "completed" ? finishedAt : null,
    status,
    skill: status === "completed" ? skill : null,
    result,
    ...(energySnapshot ? { energySnapshot } : {}),
  };
}

export function parseEconomyV3Bool(raw: unknown): boolean {
  return (
    raw === true ||
    raw === 1 ||
    raw === "1" ||
    raw === "t" ||
    raw === "true" ||
    raw === "TRUE"
  );
}

function parseCareCyclePresetSeconds(raw: unknown): number | null {
  if (raw == null || raw === "") return null;
  const n =
    typeof raw === "number" ? raw : Number.parseInt(String(raw), 10);
  if (!Number.isFinite(n) || !Number.isInteger(n) || n < 0) return null;
  return n;
}

function buildV3CareCycleActivityResult(input: {
  completedRaw: unknown;
  presetRaw: unknown;
  skillRaw: unknown;
}): V3CareCycleActivityResult {
  const completed = parseEconomyV3Bool(input.completedRaw);
  if (!completed) {
    return { completed: false, presetSeconds: null, skill: null };
  }
  return {
    completed: true,
    presetSeconds: parseCareCyclePresetSeconds(input.presetRaw),
    skill:
      input.skillRaw == null || input.skillRaw === ""
        ? null
        : parseV3CareSkill(
            typeof input.skillRaw === "number"
              ? input.skillRaw
              : Number(input.skillRaw),
          ),
  };
}

export function parseV3CareCycleStatus(
  raw: unknown,
): V3CareCycleStatus | null {
  return raw === "in_progress" || raw === "ready" || raw === "finished"
    ? raw
    : null;
}

export function clampAverageSkill(raw: number): number {
  if (!Number.isFinite(raw)) return 0;
  if (raw < 0) return 0;
  if (raw > 1) return 1;
  return raw;
}

export function isV3CareCycleShovelActivity(activity: RootKind): boolean {
  return activity === "sun";
}

export function computeCareCycleTotals(activities: {
  water: V3CareCycleActivityResult;
  sun: V3CareCycleActivityResult;
  fertilizer: V3CareCycleActivityResult;
}): { totalPresetSeconds: number; averageSkill: number } {
  const sunPreset = activities.sun.presetSeconds ?? 0;
  const sunSkill = activities.sun.skill ?? 0;
  return {
    totalPresetSeconds: sunPreset,
    averageSkill: clampAverageSkill(sunSkill),
  };
}

function parseOrdinaryIncomeElapsedMs(raw: unknown): number | null {
  if (raw == null || raw === "") return null;
  const n = typeof raw === "number" ? raw : Number(raw);
  return Number.isFinite(n) ? n : null;
}

/**
 * Resolve Care income context for rewardPreview (capital + v2 income fields).
 * Options override row values when provided.
 */
export function resolveEconomyV3CareRewardEconomyContext(
  row: EconomyV3RootsRow | null | undefined,
  options?: BuildEconomyV3RootsPublicStateOptions,
): EconomyV3CareRewardEconomyContext {
  const capital =
    options?.capital != null && Number.isFinite(options.capital)
      ? Number(options.capital)
      : 0;
  const nowMs =
    options?.nowMs != null && Number.isFinite(options.nowMs)
      ? Math.trunc(options.nowMs)
      : Date.now();
  const incomeAnchorAt =
    options?.incomeAnchorAt !== undefined
      ? options.incomeAnchorAt
      : parseNullableTimestampMs(row?.v2_income_anchor_at);
  const ordinaryIncomeElapsedMs =
    options?.ordinaryIncomeElapsedMs !== undefined
      ? options.ordinaryIncomeElapsedMs
      : parseOrdinaryIncomeElapsedMs(row?.v2_ordinary_income_elapsed_ms);
  const longCareCycles =
    options?.longCareCycles != null && Number.isFinite(options.longCareCycles)
      ? Math.max(0, Math.trunc(Number(options.longCareCycles)))
      : (() => {
          const raw = row?.v3_long_care_cycles;
          if (raw == null || raw === "") return 0;
          const n = typeof raw === "number" ? raw : Number(raw);
          return Number.isFinite(n) && n > 0 ? Math.trunc(n) : 0;
        })();
  const persistedStage = resolvePersistedTreeStage({
    treeStage: row?.tree_stage,
    treeGrowthMm: row?.tree_growth_mm,
  });
  const sessionStageRaw = row?.v3_care_sun_session_stage;
  const sessionStageValid =
    sessionStageRaw != null &&
    sessionStageRaw !== "" &&
    Number.isFinite(Number(sessionStageRaw)) &&
    Number(sessionStageRaw) >= 1 &&
    Number(sessionStageRaw) <= 5;
  return {
    capital,
    incomeAnchorAt,
    nowMs,
    ordinaryIncomeElapsedMs,
    longCareCycles,
    sunEnergySnapshot:
      parseCycleEnergySnapshots(row?.v3_care_cycle_energy_snapshots).sun ??
      parseEnergySpendSnapshot(row?.v3_care_activity_energy_snapshot),
    treeStage: sessionStageValid
      ? clampTreeStage(sessionStageRaw)
      : persistedStage,
    appleProgress: clampAppleProgressRemainder(row?.apple_progress),
  };
}

function parseClaimedMoney(raw: unknown): number {
  if (raw == null || raw === "") return 0;
  const n = typeof raw === "number" ? raw : Number(raw);
  return Number.isFinite(n) ? n : 0;
}

function parseClaimedInt(raw: unknown): number {
  if (raw == null || raw === "") return 0;
  const n =
    typeof raw === "number" ? raw : Number.parseInt(String(raw), 10);
  return Number.isFinite(n) ? Math.trunc(n) : 0;
}

export function buildV3CareCycleClaim(
  row: EconomyV3RootsRow | null | undefined,
): V3CareCycleClaimState {
  const claimedAt = parseNullableTimestampIso(row?.v3_care_cycle_claimed_at);
  if (claimedAt == null) {
    return {
      claimed: false,
      claimedAt: null,
      xp: 0,
      treeGrowth: 0,
      income: { base: 0, bonus: 0, total: 0 },
    };
  }
  return {
    claimed: true,
    claimedAt,
    xp: parseClaimedInt(row?.v3_care_cycle_claimed_xp),
    treeGrowth: parseClaimedInt(row?.v3_care_cycle_claimed_tree_growth),
    income: {
      base: parseClaimedMoney(row?.v3_care_cycle_claimed_base_income),
      bonus: parseClaimedMoney(row?.v3_care_cycle_claimed_bonus_income),
      total: parseClaimedMoney(row?.v3_care_cycle_claimed_total_income),
    },
  };
}

export function buildV3CareCycle(
  row: EconomyV3RootsRow | null | undefined,
  options?: BuildEconomyV3RootsPublicStateOptions,
): V3CareCycleState {
  const activities = {
    water: buildV3CareCycleActivityResult({
      completedRaw: row?.v3_care_cycle_water_completed,
      presetRaw: row?.v3_care_cycle_water_preset_seconds,
      skillRaw: row?.v3_care_cycle_water_skill,
    }),
    sun: buildV3CareCycleActivityResult({
      completedRaw: row?.v3_care_cycle_sun_completed,
      presetRaw: row?.v3_care_cycle_sun_preset_seconds,
      skillRaw: row?.v3_care_cycle_sun_skill,
    }),
    fertilizer: buildV3CareCycleActivityResult({
      completedRaw: row?.v3_care_cycle_fertilizer_completed,
      presetRaw: row?.v3_care_cycle_fertilizer_preset_seconds,
      skillRaw: row?.v3_care_cycle_fertilizer_skill,
    }),
  } satisfies Record<RootKind, V3CareCycleActivityResult>;

  const sunReady = activities.sun.completed === true;

  const status = parseV3CareCycleStatus(row?.v3_care_cycle_status);
  const session = buildV3CareSession(row);
  const sessionPending = session.status != null;
  const finishedAt = parseNullableTimestampIso(row?.v3_care_cycle_finished_at);
  const holdExcess =
    status === "in_progress" && row?.v3_care_hold_excess === true;

  let totalPresetSeconds: number | null = null;
  let averageSkill: number | null = null;
  if (status === "finished" || sunReady) {
    const storedTotal = row?.v3_care_cycle_total_preset_seconds;
    const storedAvg = row?.v3_care_cycle_average_skill;
    if (status === "finished") {
      totalPresetSeconds =
        storedTotal == null || storedTotal === ""
          ? computeCareCycleTotals(activities).totalPresetSeconds
          : Math.trunc(Number(storedTotal));
      averageSkill =
        storedAvg == null || storedAvg === ""
          ? computeCareCycleTotals(activities).averageSkill
          : clampAverageSkill(Number(storedAvg));
    }
  }

  const cycleWithoutPreview = {
    startedAt: parseNullableTimestampIso(row?.v3_care_cycle_started_at),
    completedAt: sunReady
      ? parseNullableTimestampIso(row?.v3_care_cycle_completed_at)
      : null,
    finishedAt: status === "finished" ? finishedAt : null,
    status,
    holdExcess,
    allCompleted: sunReady,
    readyToFinish:
      sunReady && !sessionPending && status !== "finished",
    totalPresetSeconds,
    averageSkill,
    activities,
  };

  return {
    ...cycleWithoutPreview,
    rewardPreview: buildEconomyV3CareRewardPreview(
      cycleWithoutPreview,
      resolveEconomyV3CareRewardEconomyContext(row, options),
    ),
    claim: buildV3CareCycleClaim(row),
  };
}

export function isCareCycleActivityCompleted(
  row: EconomyV3RootsRow | null | undefined,
  activity: RootKind,
): boolean {
  return buildV3CareCycle(row).activities[activity].completed;
}

export type RecordCareCycleFinishInput = {
  activity: RootKind;
  presetSeconds: number | null;
  skill: number;
  nowMs: number;
  waterCompleted: boolean;
  waterPresetSeconds: number | null;
  waterSkill: number | null;
  sunCompleted: boolean;
  sunPresetSeconds: number | null;
  sunSkill: number | null;
  fertilizerCompleted: boolean;
  fertilizerPresetSeconds: number | null;
  fertilizerSkill: number | null;
  cycleCompletedAt: number | null;
  cycleStatus: V3CareCycleStatus | null;
};

export type RecordCareCycleFinishResult = {
  waterCompleted: boolean;
  waterPresetSeconds: number | null;
  waterSkill: number | null;
  sunCompleted: boolean;
  sunPresetSeconds: number | null;
  sunSkill: number | null;
  fertilizerCompleted: boolean;
  fertilizerPresetSeconds: number | null;
  fertilizerSkill: number | null;
  cycleCompletedAt: number | null;
  cycleStatus: V3CareCycleStatus;
  allCompleted: boolean;
  /** True when this call newly wrote the activity result. */
  recorded: boolean;
};

/**
 * Persist one activity result into the Care cycle journal.
 * Water / fertilizer do not write the shovel journal (sun-only «Уход»).
 * When sun is recorded, status becomes `ready`.
 */
export function recordCareCycleFinishPure(
  input: RecordCareCycleFinishInput,
): RecordCareCycleFinishResult {
  const nowMs = Number.isFinite(input.nowMs)
    ? Math.trunc(input.nowMs)
    : Date.now();

  let waterCompleted = input.waterCompleted;
  let waterPresetSeconds = input.waterPresetSeconds;
  let waterSkill = input.waterSkill;
  let sunCompleted = input.sunCompleted;
  let sunPresetSeconds = input.sunPresetSeconds;
  let sunSkill = input.sunSkill;
  let fertilizerCompleted = input.fertilizerCompleted;
  let fertilizerPresetSeconds = input.fertilizerPresetSeconds;
  let fertilizerSkill = input.fertilizerSkill;
  let recorded = false;

  if (input.activity !== "sun") {
    const allCompleted = sunCompleted;
    return {
      waterCompleted,
      waterPresetSeconds,
      waterSkill,
      sunCompleted,
      sunPresetSeconds,
      sunSkill,
      fertilizerCompleted,
      fertilizerPresetSeconds,
      fertilizerSkill,
      cycleCompletedAt: input.cycleCompletedAt,
      cycleStatus: input.cycleStatus === "finished" ? "finished" : input.cycleStatus ?? "in_progress",
      allCompleted,
      recorded: false,
    };
  }

  const already = sunCompleted;
  if (!already) {
    recorded = true;
    sunCompleted = true;
    sunPresetSeconds = input.presetSeconds;
    sunSkill = input.skill;
  }

  const allCompleted = sunCompleted;
  let cycleCompletedAt = input.cycleCompletedAt;
  if (allCompleted && cycleCompletedAt == null) {
    cycleCompletedAt = nowMs;
  }

  const cycleStatus: V3CareCycleStatus =
    input.cycleStatus === "finished"
      ? "finished"
      : sunCompleted
        ? "ready"
        : "in_progress";

  return {
    waterCompleted,
    waterPresetSeconds,
    waterSkill,
    sunCompleted,
    sunPresetSeconds,
    sunSkill,
    fertilizerCompleted,
    fertilizerPresetSeconds,
    fertilizerSkill,
    cycleCompletedAt,
    cycleStatus,
    allCompleted,
    recorded,
  };
}

export type FinishEconomyV3CareCycleInput = {
  careSessionStatus: V3CareActivityStatus | null;
  cycleStatus: V3CareCycleStatus | null;
  waterCompleted: boolean;
  waterPresetSeconds: number | null;
  waterSkill: number | null;
  sunCompleted: boolean;
  sunPresetSeconds: number | null;
  sunSkill: number | null;
  fertilizerCompleted: boolean;
  fertilizerPresetSeconds: number | null;
  fertilizerSkill: number | null;
  cycleFinishedAt: number | null;
  totalPresetSeconds: number | null;
  averageSkill: number | null;
  nowMs: number;
};

export type FinishEconomyV3CareCycleResult =
  | { ok: false; code: string; message: string }
  | {
      ok: true;
      alreadyFinished: boolean;
      finishedAt: number;
      totalPresetSeconds: number;
      averageSkill: number;
      cycleStatus: "finished";
    };

/**
 * Explicit Care cycle finish after sun is completed and
 * the transient session is cleared. No rewards.
 */
export function finishEconomyV3CareCyclePure(
  input: FinishEconomyV3CareCycleInput,
): FinishEconomyV3CareCycleResult {
  if (input.careSessionStatus != null) {
    return {
      ok: false,
      code: "activity_session_pending",
      message:
        "Acknowledge the current Care activity session before finishing the cycle",
    };
  }

  if (!input.sunCompleted) {
    return {
      ok: false,
      code: "care_cycle_not_complete",
      message: "Sun Care activity must be completed first",
    };
  }

  const nowMs = Number.isFinite(input.nowMs)
    ? Math.trunc(input.nowMs)
    : Date.now();

  const totals = computeCareCycleTotals({
    water: {
      completed: input.waterCompleted,
      presetSeconds: input.waterPresetSeconds,
      skill: input.waterSkill,
    },
    sun: {
      completed: true,
      presetSeconds: input.sunPresetSeconds,
      skill: input.sunSkill,
    },
    fertilizer: {
      completed: input.fertilizerCompleted,
      presetSeconds: input.fertilizerPresetSeconds,
      skill: input.fertilizerSkill,
    },
  });

  if (input.cycleStatus === "finished") {
    return {
      ok: true,
      alreadyFinished: true,
      finishedAt:
        input.cycleFinishedAt != null && Number.isFinite(input.cycleFinishedAt)
          ? Math.trunc(input.cycleFinishedAt)
          : nowMs,
      totalPresetSeconds:
        input.totalPresetSeconds != null &&
        Number.isFinite(input.totalPresetSeconds)
          ? Math.trunc(input.totalPresetSeconds)
          : totals.totalPresetSeconds,
      averageSkill:
        input.averageSkill != null && Number.isFinite(input.averageSkill)
          ? clampAverageSkill(input.averageSkill)
          : totals.averageSkill,
      cycleStatus: "finished",
    };
  }

  return {
    ok: true,
    alreadyFinished: false,
    finishedAt: nowMs,
    totalPresetSeconds: totals.totalPresetSeconds,
    averageSkill: totals.averageSkill,
    cycleStatus: "finished",
  };
}

export type AcknowledgeEconomyV3CareCycleInput = {
  careSessionStatus: V3CareActivityStatus | null;
  cycleStatus: V3CareCycleStatus | null;
  /** True when claimed_at is set (rewards already taken). */
  cycleClaimed: boolean;
};

export type AcknowledgeEconomyV3CareCycleResult =
  | { ok: false; code: string; message: string }
  | { ok: true; cleared: true };

/**
 * Clear a finished Care cycle journal so a new cycle can start.
 * Does not touch reserves, roots, or rewards. Requires claim first.
 */
export function acknowledgeEconomyV3CareCyclePure(
  input: AcknowledgeEconomyV3CareCycleInput,
): AcknowledgeEconomyV3CareCycleResult {
  if (input.careSessionStatus != null) {
    return {
      ok: false,
      code: "activity_session_pending",
      message:
        "Acknowledge the current Care activity session before acknowledging the cycle",
    };
  }

  if (input.cycleStatus !== "finished") {
    return {
      ok: false,
      code: "care_cycle_not_finished",
      message: "Care cycle must be finished before it can be acknowledged",
    };
  }

  if (!input.cycleClaimed) {
    return {
      ok: false,
      code: "care_cycle_not_claimed",
      message: "Claim Care cycle rewards before acknowledging the cycle",
    };
  }

  return { ok: true, cleared: true };
}

export type ClaimEconomyV3CareCycleSnapshot = {
  claimedAt: number;
  xp: number;
  treeGrowth: number;
  income: { base: number; bonus: number; total: number };
};

export type ClaimEconomyV3CareCycleInput = {
  careSessionStatus: V3CareActivityStatus | null;
  cycleStatus: V3CareCycleStatus | null;
  cycleClaimedAt: number | null;
  /** Persisted claim amounts when already claimed. */
  storedClaim: ClaimEconomyV3CareCycleSnapshot | null;
  rewardPreviewAvailable: boolean;
  rewardPreview: EconomyV3CareRewardPreview;
  nowMs: number;
};

export type ClaimEconomyV3CareCycleResult =
  | { ok: false; code: string; message: string }
  | {
      ok: true;
      alreadyClaimed: boolean;
      snapshot: ClaimEconomyV3CareCycleSnapshot;
      /** Awards to apply only when alreadyClaimed is false. */
      applyAwards: boolean;
    };

/**
 * Pure Care cycle claim gate. Caller applies XP/pending when applyAwards.
 * Idempotent when claimed_at is already set.
 */
export function claimEconomyV3CareCyclePure(
  input: ClaimEconomyV3CareCycleInput,
): ClaimEconomyV3CareCycleResult {
  if (input.careSessionStatus != null) {
    return {
      ok: false,
      code: "activity_session_pending",
      message:
        "Acknowledge the current Care activity session before claiming the cycle",
    };
  }

  if (input.cycleStatus !== "finished") {
    return {
      ok: false,
      code: "care_cycle_not_finished",
      message: "Care cycle must be finished before rewards can be claimed",
    };
  }

  const nowMs = Number.isFinite(input.nowMs)
    ? Math.trunc(input.nowMs)
    : Date.now();

  if (
    input.cycleClaimedAt != null &&
    Number.isFinite(input.cycleClaimedAt)
  ) {
    const stored = input.storedClaim;
    return {
      ok: true,
      alreadyClaimed: true,
      applyAwards: false,
      snapshot: stored ?? {
        claimedAt: Math.trunc(input.cycleClaimedAt),
        xp: 0,
        treeGrowth: 0,
        income: { base: 0, bonus: 0, total: 0 },
      },
    };
  }

  if (!input.rewardPreviewAvailable || !input.rewardPreview.available) {
    return {
      ok: false,
      code: "reward_preview_unavailable",
      message: "Care cycle reward preview is not available",
    };
  }

  const preview = input.rewardPreview;
  return {
    ok: true,
    alreadyClaimed: false,
    applyAwards: true,
    snapshot: {
      claimedAt: nowMs,
      xp: preview.xp,
      treeGrowth: preview.treeGrowth,
      income: {
        base: preview.income.base,
        bonus: preview.income.bonus,
        total: preview.income.total,
      },
    },
  };
}

export type FinishEconomyV3CareActivityInput = {
  activity: unknown;
  skill: unknown;
  careActivityKind: RootKind | null;
  careActivityStatus: V3CareActivityStatus | null;
  careActivityPresetSeconds: number | null;
  careActivityStartedAt: number | null;
  careActivitySkill: number | null;
  careActivityFinishedAt: number | null;
  nowMs: number;
};

export type FinishEconomyV3CareActivityResult =
  | { ok: false; code: string; message: string }
  | {
      ok: true;
      alreadyCompleted: boolean;
      activity: RootKind;
      skill: number;
      presetSeconds: number | null;
      startedAt: number | null;
      finishedAt: number;
      careActivityStatus: "completed";
    };

/**
 * Pure Care activity finish: validate skill, mark session completed.
 * Does not change reserves or award rewards.
 */
export function finishEconomyV3CareActivityPure(
  input: FinishEconomyV3CareActivityInput,
): FinishEconomyV3CareActivityResult {
  if (!validateRootKind(input.activity)) {
    return {
      ok: false,
      code: "unknown_activity",
      message: 'activity must be "water", "sun", or "fertilizer"',
    };
  }
  const activity = input.activity;

  const skill = parseV3CareSkill(input.skill);
  if (skill == null) {
    return {
      ok: false,
      code: "invalid_skill",
      message: "skill must be a finite number in [0, 1]",
    };
  }

  const status = input.careActivityStatus;
  if (status == null) {
    return {
      ok: false,
      code: "no_active_activity",
      message: "No v3 Care activity session to finish",
    };
  }

  if (input.careActivityKind == null || input.careActivityKind !== activity) {
    return {
      ok: false,
      code: "activity_mismatch",
      message: "activity does not match the current v3 Care session",
    };
  }

  if (status === "completed") {
    const finishedAt =
      input.careActivityFinishedAt != null &&
      Number.isFinite(input.careActivityFinishedAt)
        ? Math.trunc(input.careActivityFinishedAt)
        : Number.isFinite(input.nowMs)
          ? Math.trunc(input.nowMs)
          : Date.now();
    const keptSkill =
      input.careActivitySkill != null &&
      Number.isFinite(input.careActivitySkill)
        ? input.careActivitySkill
        : skill;
    return {
      ok: true,
      alreadyCompleted: true,
      activity,
      skill: keptSkill,
      presetSeconds: input.careActivityPresetSeconds,
      startedAt: input.careActivityStartedAt,
      finishedAt,
      careActivityStatus: "completed",
    };
  }

  if (status !== "active") {
    return {
      ok: false,
      code: "no_active_activity",
      message: "No active v3 Care activity session",
    };
  }

  const nowMs = Number.isFinite(input.nowMs)
    ? Math.trunc(input.nowMs)
    : Date.now();

  return {
    ok: true,
    alreadyCompleted: false,
    activity,
    skill,
    presetSeconds: input.careActivityPresetSeconds,
    startedAt: input.careActivityStartedAt,
    finishedAt: nowMs,
    careActivityStatus: "completed",
  };
}

export type AcknowledgeEconomyV3CareActivityInput = {
  activity: unknown;
  careActivityKind: RootKind | null;
  careActivityStatus: V3CareActivityStatus | null;
};

export type AcknowledgeEconomyV3CareActivityResult =
  | { ok: false; code: string; message: string }
  | { ok: true; activity: RootKind; cleared: true };

/**
 * Pure Care activity acknowledge: clear a completed session so the next
 * activity can start. Does not touch reserves or award rewards.
 */
export function acknowledgeEconomyV3CareActivityPure(
  input: AcknowledgeEconomyV3CareActivityInput,
): AcknowledgeEconomyV3CareActivityResult {
  if (!validateRootKind(input.activity)) {
    return {
      ok: false,
      code: "unknown_activity",
      message: 'activity must be "water", "sun", or "fertilizer"',
    };
  }
  const activity = input.activity;

  const status = input.careActivityStatus;
  if (status == null) {
    return {
      ok: false,
      code: "no_completed_activity",
      message: "No completed v3 Care activity session to acknowledge",
    };
  }

  if (input.careActivityKind == null || input.careActivityKind !== activity) {
    return {
      ok: false,
      code: "activity_mismatch",
      message: "activity does not match the current v3 Care session",
    };
  }

  if (status === "active") {
    return {
      ok: false,
      code: "activity_not_completed",
      message: "v3 Care activity session is still active",
    };
  }

  if (status !== "completed") {
    return {
      ok: false,
      code: "no_completed_activity",
      message: "No completed v3 Care activity session to acknowledge",
    };
  }

  return { ok: true, activity, cleared: true };
}

export type StartEconomyV3CareActivityInput = {
  activity: unknown;
  presetSeconds: unknown;
  reserveWaterSeconds: number;
  reserveSunSeconds: number;
  reserveFertilizerSeconds: number;
  dailyCapSeconds: number;
  careActivityStatus: V3CareActivityStatus | null;
  /** True when this activity is already recorded in the current Care cycle. */
  careCycleActivityCompleted?: boolean;
  nowMs: number;
  energyLedger?: unknown;
};

export type StartEconomyV3CareActivityResult =
  | { ok: false; code: string; message: string }
  | {
      ok: true;
      activity: RootKind;
      presetSeconds: number;
      reserveWaterSeconds: number;
      reserveSunSeconds: number;
      reserveFertilizerSeconds: number;
      dailyCapSeconds: number;
      careActivityKind: RootKind;
      careActivityPresetSeconds: number;
      careActivityStartedAt: number;
      careActivityStatus: "active";
      energyLedger: EnergyOriginLedger;
      energySnapshot: EnergySpendSnapshot;
    };

/**
 * Pure Care activity start: validate preset, debit matching reserve, open session.
 * Does not complete the mini-game or award rewards.
 */
export function startEconomyV3CareActivityPure(
  input: StartEconomyV3CareActivityInput,
): StartEconomyV3CareActivityResult {
  if (!validateRootKind(input.activity)) {
    return {
      ok: false,
      code: "unknown_activity",
      message: 'activity must be "water", "sun", or "fertilizer"',
    };
  }
  const activity = input.activity;

  if (input.careCycleActivityCompleted) {
    return {
      ok: false,
      code: "activity_already_completed",
      message: `Care cycle activity "${activity}" is already completed`,
    };
  }

  const presetSeconds = parseV3CarePresetSeconds(input.presetSeconds);
  if (presetSeconds == null) {
    return {
      ok: false,
      code: "invalid_preset",
      message: "presetSeconds must be a whole integer",
    };
  }
  if (presetSeconds < V3_PLAYABLE_MIN_SECONDS) {
    return {
      ok: false,
      code: "preset_below_min",
      message: `presetSeconds must be >= ${V3_PLAYABLE_MIN_SECONDS}`,
    };
  }
  // dailyCapSeconds here is the effective preset capacity (20 + visit bonus).
  const dailyCapSeconds = Math.min(
    V3_EFFECTIVE_CAPACITY_MAX,
    Math.max(
      V3_DAILY_CAP_MIN,
      Math.floor(Number(input.dailyCapSeconds)) || V3_DAILY_CAP_DEFAULT,
    ),
  );
  if (
    presetSeconds > dailyCapSeconds &&
    dailyCapSeconds < V3_RESERVE_CAPACITY_SECONDS
  ) {
    return {
      ok: false,
      code: "preset_above_daily_cap",
      message: `presetSeconds must be <= dailyCapSeconds (${dailyCapSeconds})`,
    };
  }
  if (presetSeconds > V3_RESERVE_CAPACITY_SECONDS) {
    return {
      ok: false,
      code: "preset_above_max",
      message: `presetSeconds must be <= ${V3_RESERVE_CAPACITY_SECONDS}`,
    };
  }
  if (presetSeconds > dailyCapSeconds) {
    return {
      ok: false,
      code: "preset_above_daily_cap",
      message: `presetSeconds must be <= dailyCapSeconds (${dailyCapSeconds})`,
    };
  }
  if (presetSeconds > V3_ACTIVITY_DURATION_MAX) {
    return {
      ok: false,
      code: "preset_above_max",
      message: `presetSeconds must be <= ${V3_ACTIVITY_DURATION_MAX}`,
    };
  }

  if (input.careActivityStatus === "active") {
    return {
      ok: false,
      code: "activity_in_progress",
      message: "A v3 Care activity session is already active",
    };
  }
  // A finished activity still owns the session until «Уход». Starting now
  // would replace that result. Same gate as the client session block.
  if (input.careActivityStatus === "completed") {
    return {
      ok: false,
      code: "activity_awaiting_acknowledge",
      message:
        "Acknowledge the completed Care activity before starting another",
    };
  }

  const reserves = {
    water: clampReserveSeconds(input.reserveWaterSeconds, dailyCapSeconds),
    sun: clampReserveSeconds(input.reserveSunSeconds, dailyCapSeconds),
    fertilizer: clampReserveSeconds(
      input.reserveFertilizerSeconds,
      dailyCapSeconds,
    ),
  };

  if (reserves[activity] < presetSeconds) {
    return {
      ok: false,
      code: "insufficient_reserve",
      message: `reserve ${activity} has ${reserves[activity]}s; need ${presetSeconds}`,
    };
  }

  reserves[activity] = clampReserveSeconds(
    reserves[activity] - presetSeconds,
    dailyCapSeconds,
  );

  const nowMs = Number.isFinite(input.nowMs)
    ? Math.trunc(input.nowMs)
    : Date.now();

  const originReserve = consumeEnergyOriginReserveFifo(
    alignEnergyOriginLocation(
      parseEnergyOriginLedger(input.energyLedger),
      activity,
      "reserve",
      clampReserveSeconds(
        activity === "water"
          ? input.reserveWaterSeconds
          : activity === "sun"
            ? input.reserveSunSeconds
            : input.reserveFertilizerSeconds,
        dailyCapSeconds,
      ),
      0,
    ),
    activity,
    presetSeconds,
  );

  return {
    ok: true,
    activity,
    presetSeconds,
    reserveWaterSeconds: reserves.water,
    reserveSunSeconds: reserves.sun,
    reserveFertilizerSeconds: reserves.fertilizer,
    dailyCapSeconds,
    careActivityKind: activity,
    careActivityPresetSeconds: presetSeconds,
    careActivityStartedAt: nowMs,
    careActivityStatus: "active",
    energyLedger: originReserve.ledger,
    energySnapshot: originReserve.snapshot,
  };
}

/**
 * Whether the generation clock is running.
 * Freeze/insurance is a transfer-trio state only — it does not pause accumulation.
 */
export function isEconomyV3Accumulating(input: {
  tutorialActive: boolean;
  /** Ignored for the clock (kept for call-site compatibility). */
  frozen?: boolean;
  capital: number;
}): boolean {
  if (input.tutorialActive) return false;
  // K=0 still accrues (T=60 min); only invalid / negative capital freezes.
  return Number.isFinite(input.capital) && input.capital >= 0;
}

/**
 * Build public `game.v3Roots` snapshot from a game_state row (+ optional capital
 * for countdown). Does not mutate storage or run generation.
 */
export function buildEconomyV3RootsPublicState(
  row: EconomyV3RootsRow | null | undefined,
  options?: BuildEconomyV3RootsPublicStateOptions,
): EconomyV3RootsPublicState {
  const basePresetSeconds = normalizeDailyCap(row?.v3_daily_cap_seconds);
  const streakDays =
    options?.streakDays !== undefined
      ? options.streakDays
      : row?.streak_days;
  const capacity = buildV3EffectiveCapacityBreakdown({
    basePresetSeconds,
    streakDays,
  });
  const effectivePresetSeconds = capacity.effectivePresetSeconds;
  const transferredRoots = normalizeTransferredRoots(row?.v3_transferred_roots);
  const transferredSet = new Set(transferredRoots);
  const frozenAt = parseNullableTimestampIso(row?.v3_generation_frozen_at);
  const frozen = frozenAt != null;
  const progress = normalizeGenerationProgress(row?.v3_generation_progress);
  const freeProgress = normalizeGenerationProgress(
    row?.v3_free_generation_progress,
  );
  const rrCursor = normalizeGenerationRrCursor(row?.v3_generation_rr_cursor);
  const capital =
    options?.capital != null && Number.isFinite(options.capital)
      ? Number(options.capital)
      : 0;
  const tutorialActive = row?.tutorial_done === false;
  const allTransferred = V3_ROOT_KINDS.every((k) => transferredSet.has(k));
  const accumulating =
    isEconomyV3Accumulating({
      tutorialActive,
      frozen,
      capital,
    }) && !allTransferred;

  const originLedger = hydrateEnergyOriginLedger(
    row?.v3_energy_ledger,
    energyOriginCountsFromSeconds({
      rootWaterSeconds: Number(row?.v3_root_water_seconds) || 0,
      rootSunSeconds: Number(row?.v3_root_sun_seconds) || 0,
      rootFertilizerSeconds: Number(row?.v3_root_fertilizer_seconds) || 0,
      reserveWaterSeconds: Number(row?.v3_reserve_water_seconds) || 0,
      reserveSunSeconds: Number(row?.v3_reserve_sun_seconds) || 0,
      reserveFertilizerSeconds: Number(row?.v3_reserve_fertilizer_seconds) || 0,
    }),
  );

  const tutorialCellCapacity = tutorialActive
    ? tutorialFertilizerStorageCapacity(effectivePresetSeconds)
    : effectivePresetSeconds;
  const roots = {
    water: buildV3RootState({
      seconds: row?.v3_root_water_seconds,
      transferred: transferredSet.has("water"),
      frozen,
      capacitySeconds: tutorialCellCapacity,
      origin: summarizeEnergyOriginEntries(originLedger.water.root),
    }),
    sun: buildV3RootState({
      seconds: row?.v3_root_sun_seconds,
      transferred: transferredSet.has("sun"),
      frozen,
      capacitySeconds: tutorialCellCapacity,
      origin: summarizeEnergyOriginEntries(originLedger.sun.root),
    }),
    fertilizer: buildV3RootState({
      seconds: row?.v3_root_fertilizer_seconds,
      transferred: transferredSet.has("fertilizer"),
      frozen,
      capacitySeconds: tutorialCellCapacity,
      origin: summarizeEnergyOriginEntries(originLedger.fertilizer.root),
    }),
  } satisfies Record<RootKind, V3RootState>;

  const reserves = {
    water: buildV3ActivityReserve({
      seconds: row?.v3_reserve_water_seconds,
      capacitySeconds: tutorialCellCapacity,
      origin: summarizeEnergyOriginEntries(originLedger.water.reserve),
    }),
    sun: buildV3ActivityReserve({
      seconds: row?.v3_reserve_sun_seconds,
      capacitySeconds: tutorialCellCapacity,
      origin: summarizeEnergyOriginEntries(originLedger.sun.reserve),
    }),
    fertilizer: buildV3ActivityReserve({
      seconds: row?.v3_reserve_fertilizer_seconds,
      capacitySeconds: tutorialCellCapacity,
      origin: summarizeEnergyOriginEntries(originLedger.fertilizer.reserve),
    }),
  } satisfies Record<RootKind, V3ActivityReserve>;

  const careAvailability = buildEconomyV3CareAvailability({
    reserves: {
      water: reserves.water.seconds,
      sun: reserves.sun.seconds,
      fertilizer: reserves.fertilizer.seconds,
    },
    effectivePresetSeconds,
    // Tutorial launch may use the rocket grant. Storage capacity is unchanged.
    activityCapSeconds: tutorialActive ? tutorialCellCapacity : undefined,
  });

  const ordinaryGate = computeV3OrdinaryFullState({
    reserveWaterSeconds: reserves.water.seconds,
    reserveSunSeconds: reserves.sun.seconds,
    reserveFertilizerSeconds: reserves.fertilizer.seconds,
    dailyCapSeconds: effectivePresetSeconds,
    effectivePresetSeconds,
  });
  const rootsFull = computeV3RootsFull({
    rootWaterSeconds: roots.water.seconds,
    rootSunSeconds: roots.sun.seconds,
    rootFertilizerSeconds: roots.fertilizer.seconds,
    capacitySeconds: effectivePresetSeconds,
  });
  const excessGate = buildV3ExcessGatePublic({
    ordinaryFull: ordinaryGate.ordinaryFull,
    rootsFull,
    reservesFull: ordinaryGate.reservesFull,
    generatingExcess: options?.generatingExcess === true,
  });

  const metelkaRequired =
    options?.metelkaRequired != null
      ? options.metelkaRequired === true
      : readV3MetelkaRequired(row?.v3_metelka_required);
  const metelkaCompletedForCycle =
    options?.metelkaCompletedForCycle != null
      ? options.metelkaCompletedForCycle === true
      : readV3MetelkaCompletedForCycle(row?.v3_metelka_completed_for_cycle);
  const metelkaSessionActive =
    options?.metelkaSessionActive != null
      ? options.metelkaSessionActive === true
      : (row as { v2_excess_session_active?: unknown })
          ?.v2_excess_session_active === true;
  const metelkaPendingResult =
    options?.metelkaPendingResult != null
      ? options.metelkaPendingResult === true
      : (row as { v2_excess_session_finished_at?: unknown })
          ?.v2_excess_session_finished_at != null;
  const metelkaCycle = buildV3MetelkaCyclePublic({
    rootsFull,
    required: metelkaRequired,
    completedForCycle: metelkaCompletedForCycle,
    excessAvailable: options?.excessAvailable === true,
    metelkaSessionActive,
    metelkaPendingResult,
  });

  const nowMs =
    options?.nowMs != null && Number.isFinite(options.nowMs)
      ? Math.trunc(options.nowMs)
      : Date.now();
  const capitalsKnown = options?.rootCapitals != null;
  const freeKinds = capitalsKnown
    ? v3ZeroCapitalKinds(options?.rootCapitals)
    : [];
  const capitalBackedGate = computeV3CapitalBackedExcessGate({
    capital,
    rootCapitals: options?.rootCapitals,
    rootWaterSeconds: roots.water.seconds,
    rootSunSeconds: roots.sun.seconds,
    rootFertilizerSeconds: roots.fertilizer.seconds,
    reserveWaterSeconds: reserves.water.seconds,
    reserveSunSeconds: reserves.sun.seconds,
    reserveFertilizerSeconds: reserves.fertilizer.seconds,
    rootCapacitySeconds: effectivePresetSeconds,
    reservesFull: ordinaryGate.reservesFull,
    transferredRoots: transferredSet,
  });
  const cycleCapital = pickV3OrdinaryGenerationCapital({
    capital,
    cursorKind: V3_ROOT_KINDS[rrCursor],
    rootCapitals: options?.rootCapitals,
    backedKinds: capitalBackedGate.backedKinds,
    ordinaryFreeGameSeconds: capitalBackedGate.ordinaryFreeGameSeconds,
  });
  // Independent T(0) stream when some object has K > 0. All-free farm
  // (money in the vault) uses ordinary gold progress at T(0). When farm
  // capitals were omitted, keep the dedicated clock — do not publish
  // Excess-zeroed gold as a fresh 60:00 T(0).
  const publishedFreeProgress =
    !capitalsKnown || freeKinds.length > 0 ? freeProgress : progress;
  const secondsUntilNextWholeSecond = computeSecondsUntilNextWholeSecond({
    progress: cycleCapital > 0 ? progress : publishedFreeProgress,
    capital: cycleCapital,
    accumulating,
  });
  const cycleDurationSeconds =
    accumulating && Number.isFinite(cycleCapital) && cycleCapital >= 0
      ? secondsPerGameSecondForCapital(cycleCapital)
      : null;
  const nextWholeSecondAt =
    secondsUntilNextWholeSecond != null &&
    Number.isFinite(secondsUntilNextWholeSecond)
      ? new Date(
          nowMs + Math.max(0, secondsUntilNextWholeSecond) * 1000,
        ).toISOString()
      : null;

  const stateRevisionRaw = Math.trunc(Number(row?.v3_state_revision));
  const stateRevision =
    Number.isFinite(stateRevisionRaw) && stateRevisionRaw > 0
      ? stateRevisionRaw
      : 0;

  return {
    enabled: true,
    stateRevision,
    dailyCapSeconds: basePresetSeconds,
    basePresetSeconds: capacity.basePresetSeconds,
    activeDailyBonusSeconds: capacity.activeDailyBonusSeconds,
    currentVisitDay: capacity.currentVisitDay,
    effectivePresetSeconds,
    dayKey: parseNullableDayKey(row?.v3_day_key),
    roots,
    reserves,
    careAvailability,
    careSession: buildV3CareSession(row),
    careCycle: buildV3CareCycle(row, options),
    generation: {
      anchorAt: parseNullableTimestampIso(row?.v3_generation_anchor_at),
      progress,
      freeProgress: publishedFreeProgress,
      rrCursor,
      nextRoot: V3_ROOT_KINDS[rrCursor],
      frozenAt,
      insuranceDeadlineAt: parseNullableTimestampIso(
        row?.v3_insurance_deadline_at,
      ),
      firstTransferredRoot: parseFirstTransferredRoot(
        row?.v3_first_transferred_root,
      ),
      transferredRoots,
      secondsUntilNextWholeSecond,
      nextWholeSecondAt,
      cycleDurationSeconds:
        cycleDurationSeconds != null && Number.isFinite(cycleDurationSeconds)
          ? cycleDurationSeconds
          : null,
      accumulating,
      objectProgress:
        readObjectCycleProgress({
          water: row?.v3_water_cycle_progress,
          sun: row?.v3_sun_cycle_progress,
          fertilizer: row?.v3_fertilizer_cycle_progress,
        }) ?? undefined,
    },
    excessGate,
    metelkaCycle,
    cycleDurationDeltas: readCycleDurationDeltas(row),
  };
}

function attachEnergyOriginToSettle(
  input: SettleEconomyV3RootsInput,
  result: Omit<SettleEconomyV3RootsResult, "energyLedger">,
): SettleEconomyV3RootsResult {
  const energyLedger = applyEnergyOriginSettle({
    ledger: input.energyLedger,
    before: energyOriginCountsFromSeconds({
      rootWaterSeconds: input.rootWaterSeconds,
      rootSunSeconds: input.rootSunSeconds,
      rootFertilizerSeconds: input.rootFertilizerSeconds,
      reserveWaterSeconds: input.reserveWaterSeconds ?? 0,
      reserveSunSeconds: input.reserveSunSeconds ?? 0,
      reserveFertilizerSeconds: input.reserveFertilizerSeconds ?? 0,
    }),
    after: energyOriginCountsFromSeconds({
      rootWaterSeconds: result.rootWaterSeconds,
      rootSunSeconds: result.rootSunSeconds,
      rootFertilizerSeconds: result.rootFertilizerSeconds,
      reserveWaterSeconds: result.reserveWaterSeconds,
      reserveSunSeconds: result.reserveSunSeconds,
      reserveFertilizerSeconds: result.reserveFertilizerSeconds,
    }),
    sourceKByKind: {
      water: generationCapitalForRootKind(
        input.capital,
        "water",
        input.rootCapitals,
      ),
      sun: generationCapitalForRootKind(
        input.capital,
        "sun",
        input.rootCapitals,
      ),
      fertilizer: generationCapitalForRootKind(
        input.capital,
        "fertilizer",
        input.rootCapitals,
      ),
    },
  });
  return {
    ...result,
    energyLedger,
    excessSeconds: reconcileExcessSecondsWithElapsedMs(
      result.excessSeconds,
      result.excessElapsedMs,
    ),
  };
}

function applyV3ZeroCapitalFreeEnergy(input: {
  elapsedSeconds: number;
  freeGenerationProgress: number;
  generationRrCursor: number;
  rootWaterSeconds: number;
  rootSunSeconds: number;
  rootFertilizerSeconds: number;
  reserveWaterSeconds: number;
  reserveSunSeconds: number;
  reserveFertilizerSeconds: number;
  reservesFull: V3ReservesFullMap;
  transferredRoots: ReadonlySet<RootKind> | readonly RootKind[];
  rootCapacitySeconds: number;
  freeKinds: readonly RootKind[];
}): {
  rootWaterSeconds: number;
  rootSunSeconds: number;
  rootFertilizerSeconds: number;
  generationRrCursor: number;
  freeGenerationProgress: number;
  freeWholeSeconds: number;
} {
  const freeProgress = normalizeGenerationProgress(input.freeGenerationProgress);
  const secondsOf = (kind: RootKind): { root: number; reserve: number } =>
    kind === "water"
      ? { root: input.rootWaterSeconds, reserve: input.reserveWaterSeconds }
      : kind === "sun"
        ? { root: input.rootSunSeconds, reserve: input.reserveSunSeconds }
        : {
            root: input.rootFertilizerSeconds,
            reserve: input.reserveFertilizerSeconds,
          };
  const freeKindsHaveRoom = input.freeKinds.some((kind) => {
    const { root, reserve } = secondsOf(kind);
    return (
      v3SharedPoolRootFreeRoom({
        rootSeconds: root,
        reserveSeconds: reserve,
        capacitySeconds: input.rootCapacitySeconds,
      }) > 0
    );
  });
  if (
    input.freeKinds.length === 0 ||
    !(input.elapsedSeconds > 0) ||
    !freeKindsHaveRoom
  ) {
    return {
      rootWaterSeconds: input.rootWaterSeconds,
      rootSunSeconds: input.rootSunSeconds,
      rootFertilizerSeconds: input.rootFertilizerSeconds,
      generationRrCursor: normalizeGenerationRrCursor(input.generationRrCursor),
      freeGenerationProgress: freeProgress,
      freeWholeSeconds: 0,
    };
  }
  const freeRaw = generateEnergyFromElapsed(0, input.elapsedSeconds);
  const totalFree = freeProgress + freeRaw;
  const freeWholeSeconds = Math.max(0, Math.floor(totalFree));
  const nextFreeProgress = normalizeGenerationProgress(
    totalFree - freeWholeSeconds,
  );
  if (freeWholeSeconds <= 0) {
    return {
      rootWaterSeconds: input.rootWaterSeconds,
      rootSunSeconds: input.rootSunSeconds,
      rootFertilizerSeconds: input.rootFertilizerSeconds,
      generationRrCursor: normalizeGenerationRrCursor(input.generationRrCursor),
      freeGenerationProgress: nextFreeProgress,
      freeWholeSeconds: 0,
    };
  }
  // Gold transfer-trio must not freeze T(0). Factory/storage keep filling
  // while Care waits — otherwise a multi-day absence leaves K=0 columns empty
  // and only the on-tab hourglass appears to accumulate.
  const transferredList =
    input.transferredRoots instanceof Set
      ? [...input.transferredRoots]
      : [...input.transferredRoots];
  const freeKindSet = new Set(input.freeKinds);
  const transferredExceptFree = transferredList.filter(
    (kind) => !freeKindSet.has(kind),
  );
  const distributed = distributeV3WholeSecondsRoundRobin({
    wholeSeconds: freeWholeSeconds,
    generationRrCursor: input.generationRrCursor,
    rootWaterSeconds: input.rootWaterSeconds,
    rootSunSeconds: input.rootSunSeconds,
    rootFertilizerSeconds: input.rootFertilizerSeconds,
    reserveWaterSeconds: input.reserveWaterSeconds,
    reserveSunSeconds: input.reserveSunSeconds,
    reserveFertilizerSeconds: input.reserveFertilizerSeconds,
    reservesFull: input.reservesFull,
    transferredRoots: transferredExceptFree,
    rootCapacitySeconds: input.rootCapacitySeconds,
    capitalBackedKinds: input.freeKinds,
  });
  return {
    rootWaterSeconds: distributed.rootWaterSeconds,
    rootSunSeconds: distributed.rootSunSeconds,
    rootFertilizerSeconds: distributed.rootFertilizerSeconds,
    generationRrCursor: distributed.generationRrCursor,
    freeGenerationProgress: nextFreeProgress,
    freeWholeSeconds: distributed.acceptedUnits,
  };
}

/**
 * Pure even-fill root settle. One wall-clock window → shared generation;
 * each whole second is assigned sequentially Water → Sun → Fertilizer → …

 *
 * Excess gate (Kapitsa v0.4 capital-backed):
 * - while any object with K > 0 has shared-pool room → ordinary seconds fill
 *   those capital-backed streams;
 * - leftover elapsed after capital-backed capacity is full → global Excess;
 * - when every energy object with K > 0 is full → Excess;
 * - objects with K = 0 keep forming free energy at T(0) in parallel with Excess
 *   and stay in RR — they do not participate in the Excess gate;
 * - K_total = 0 → Excess does not grow;
 * - after all three roots are transferred and capital-backed room remains → pause
 *   (no excess mint; matches generation.accumulating=false);
 *
 * Before generation: roots/reserves above effective capacity are clamped and
 * overflow is added to the excess ledger (does not clear prior excess).
 *
 * When routing to excess, generated capital-backed game-seconds skip root growth.
 * Free T(0) seconds still distribute to K = 0 objects.
 */
export function settleEconomyV3Roots(
  input: SettleEconomyV3RootsInput,
): SettleEconomyV3RootsResult {
  const nowMs = Number.isFinite(input.nowMs)
    ? Math.trunc(input.nowMs)
    : Date.now();
  const dayKey = input.dayKey?.trim()
    ? String(input.dayKey).trim()
    : economyV3DayKeyUtc(nowMs);

  const basePresetSeconds = normalizeDailyCap(input.dailyCapSeconds);
  const effectivePresetSeconds = computeV3EffectivePresetSeconds({
    basePresetSeconds,
    streakDays: input.streakDays,
    visitBonusSeconds: input.visitBonusSeconds,
  });

  const normalized = normalizeV3StorageToEffectiveCapacity({
    rootWaterSeconds: input.rootWaterSeconds,
    rootSunSeconds: input.rootSunSeconds,
    rootFertilizerSeconds: input.rootFertilizerSeconds,
    reserveWaterSeconds: input.reserveWaterSeconds ?? 0,
    reserveSunSeconds: input.reserveSunSeconds ?? 0,
    reserveFertilizerSeconds: input.reserveFertilizerSeconds ?? 0,
    effectivePresetSeconds,
  });

  let rootWater = normalized.rootWaterSeconds;
  let rootSun = normalized.rootSunSeconds;
  let rootFertilizer = normalized.rootFertilizerSeconds;
  let reserveWaterSeconds = normalized.reserveWaterSeconds;
  let reserveSunSeconds = normalized.reserveSunSeconds;
  let reserveFertilizerSeconds = normalized.reserveFertilizerSeconds;
  let capacityNormalizeOverflowSeconds = normalized.overflowSeconds;
  // Tutorial accelerators may hold one full cell row (25s) above the daily
  // preset. Keep it on the water, sun and fertilizer roots and do not spill
  // it into excess.
  if (input.tutorialActive) {
    const boostCap = tutorialFertilizerStorageCapacity(effectivePresetSeconds);
    const originalWater = splitV3SharedPoolOverflow({
      rootSeconds: input.rootWaterSeconds,
      reserveSeconds: input.reserveWaterSeconds ?? 0,
      capacitySeconds: effectivePresetSeconds,
    });
    const boostedWater = splitV3SharedPoolOverflow({
      rootSeconds: input.rootWaterSeconds,
      reserveSeconds: input.reserveWaterSeconds ?? 0,
      capacitySeconds: boostCap,
    });
    rootWater = boostedWater.rootSeconds;
    reserveWaterSeconds = boostedWater.reserveSeconds;
    const originalFertilizer = splitV3SharedPoolOverflow({
      rootSeconds: input.rootFertilizerSeconds,
      reserveSeconds: input.reserveFertilizerSeconds ?? 0,
      capacitySeconds: effectivePresetSeconds,
    });
    const boostedFertilizer = splitV3SharedPoolOverflow({
      rootSeconds: input.rootFertilizerSeconds,
      reserveSeconds: input.reserveFertilizerSeconds ?? 0,
      capacitySeconds: boostCap,
    });
    rootFertilizer = boostedFertilizer.rootSeconds;
    reserveFertilizerSeconds = boostedFertilizer.reserveSeconds;
    const originalSun = splitV3SharedPoolOverflow({
      rootSeconds: input.rootSunSeconds,
      reserveSeconds: input.reserveSunSeconds ?? 0,
      capacitySeconds: effectivePresetSeconds,
    });
    const boostedSun = splitV3SharedPoolOverflow({
      rootSeconds: input.rootSunSeconds,
      reserveSeconds: input.reserveSunSeconds ?? 0,
      capacitySeconds: boostCap,
    });
    rootSun = boostedSun.rootSeconds;
    reserveSunSeconds = boostedSun.reserveSeconds;
    capacityNormalizeOverflowSeconds = Math.max(
      0,
      capacityNormalizeOverflowSeconds -
        originalWater.overflowSeconds +
        boostedWater.overflowSeconds -
        originalFertilizer.overflowSeconds +
        boostedFertilizer.overflowSeconds -
        originalSun.overflowSeconds +
        boostedSun.overflowSeconds,
    );
  }

  const progress = normalizeGenerationProgress(input.generationProgress);
  const freeProgressIn = normalizeGenerationProgress(
    input.freeGenerationProgress,
  );
  const inputCursor = normalizeGenerationRrCursor(input.generationRrCursor);
  const transferred = new Set(normalizeTransferredRoots(input.transferredRoots));
  const ordinaryGate = computeV3OrdinaryFullState({
    reserveWaterSeconds,
    reserveSunSeconds,
    reserveFertilizerSeconds,
    dailyCapSeconds: effectivePresetSeconds,
    effectivePresetSeconds,
  });
  const excessBefore = normalizeExcessSeconds(
    (input.excessSeconds ?? 0) + capacityNormalizeOverflowSeconds,
  );
  const excessElapsedBefore = normalizeExcessElapsedMs(input.excessElapsedMs);

  const base: Omit<SettleEconomyV3RootsResult, "energyLedger"> = {
    rootWaterSeconds: rootWater,
    rootSunSeconds: rootSun,
    rootFertilizerSeconds: rootFertilizer,
    reserveWaterSeconds,
    reserveSunSeconds,
    reserveFertilizerSeconds,
    effectivePresetSeconds,
    capacityNormalizeOverflowSeconds,
    generationProgress: progress,
    freeGenerationProgress: freeProgressIn,
    generationAnchorAt: nowMs,
    dayKey,
    elapsedMs: 0,
    elapsedSeconds: 0,
    generatedRaw: 0,
    wholeSeconds: 0,
    freeWholeSeconds: 0,
    generationRrCursor: inputCursor,
    generated: false,
    excessSeconds: excessBefore,
    excessGenerated: 0,
    excessElapsedMs: excessElapsedBefore,
    excessElapsedMsGenerated: 0,
    ordinaryFull: ordinaryGate.ordinaryFull,
    reservesFull: ordinaryGate.reservesFull,
    generatingExcess: false,
  };

  // Tutorial (before 12:00 wait is armed): no generation / excess / backfill.
  // Preserve anchor + progress so an armed wait start is not wiped by polls.
  if (input.tutorialActive) {
    const preserveAnchor =
      input.generationAnchorAt != null &&
      Number.isFinite(Number(input.generationAnchorAt))
        ? Math.trunc(Number(input.generationAnchorAt))
        : nowMs;
    return attachEnergyOriginToSettle(input, {
      ...base,
      generationAnchorAt: preserveAnchor,
      generationProgress: progress,
    });
  }

  const anchorRaw = input.generationAnchorAt;
  if (anchorRaw == null || !Number.isFinite(anchorRaw)) {
    // First settle: set anchor to now without backfill.
    return attachEnergyOriginToSettle(input, base);
  }

  const anchorMs = Math.trunc(Number(anchorRaw));
  if (!Number.isFinite(anchorMs) || anchorMs > nowMs) {
    return attachEnergyOriginToSettle(input, base);
  }

  const elapsedMs = Math.max(0, nowMs - anchorMs);
  const elapsedSeconds = elapsedMs / 1000;

  if (input.objectProgress) {
    const independent = settleIndependentObjectCycles({
      elapsedSeconds,
      capitals: input.rootCapitals ?? {
        water: Math.max(0, input.capital),
        sun: Math.max(0, input.capital),
        fertilizer: Math.max(0, input.capital),
      },
      excessCapital: Number(input.excessCapital ?? input.capital),
      progress: input.objectProgress,
      rootWaterSeconds: rootWater,
      rootSunSeconds: rootSun,
      rootFertilizerSeconds: rootFertilizer,
      reserveWaterSeconds,
      reserveSunSeconds,
      reserveFertilizerSeconds,
      capacitySeconds: effectivePresetSeconds,
      transferred,
      careHoldExcess: input.careCycleHoldingExcess === true,
      suppressExcess: input.suppressExcessMinting === true,
    });
    const awarded =
      independent.awarded.water +
      independent.awarded.sun +
      independent.awarded.fertilizer;
    return attachEnergyOriginToSettle(input, {
      ...base,
      rootWaterSeconds: independent.rootWaterSeconds,
      rootSunSeconds: independent.rootSunSeconds,
      rootFertilizerSeconds: independent.rootFertilizerSeconds,
      generationProgress: progress,
      freeGenerationProgress: freeProgressIn,
      generationAnchorAt: nowMs,
      elapsedMs,
      elapsedSeconds,
      generatedRaw: awarded,
      wholeSeconds: awarded,
      freeWholeSeconds:
        (input.rootCapitals && input.rootCapitals.water <= 0
          ? independent.awarded.water
          : 0) +
        (input.rootCapitals && input.rootCapitals.sun <= 0
          ? independent.awarded.sun
          : 0) +
        (input.rootCapitals && input.rootCapitals.fertilizer <= 0
          ? independent.awarded.fertilizer
          : 0),
      generationRrCursor: inputCursor,
      generated: true,
      excessSeconds: normalizeExcessSeconds(
        excessBefore + independent.excessGenerated,
      ),
      excessGenerated: independent.excessGenerated,
      excessElapsedMs: normalizeExcessElapsedMs(
        excessElapsedBefore + independent.excessElapsedMs,
      ),
      excessElapsedMsGenerated: independent.excessElapsedMs,
      ordinaryFull: ordinaryGate.ordinaryFull,
      reservesFull: ordinaryGate.reservesFull,
      generatingExcess:
        independent.excessAfterSeconds != null &&
        Number(input.excessCapital ?? input.capital) > 0,
      objectProgress: independent.objectProgress,
    });
  }

  const capitalBackedGate = computeV3CapitalBackedExcessGate({
    capital: input.capital,
    excessCapital: input.excessCapital,
    rootCapitals: input.rootCapitals,
    rootWaterSeconds: rootWater,
    rootSunSeconds: rootSun,
    rootFertilizerSeconds: rootFertilizer,
    reserveWaterSeconds,
    reserveSunSeconds,
    reserveFertilizerSeconds,
    rootCapacitySeconds: effectivePresetSeconds,
    reservesFull: ordinaryGate.reservesFull,
    transferredRoots: transferred,
  });
  const generationCapital = pickV3OrdinaryGenerationCapital({
    capital: input.capital,
    cursorKind: V3_ROOT_KINDS[inputCursor],
    rootCapitals: input.rootCapitals,
    backedKinds: capitalBackedGate.backedKinds,
    ordinaryFreeGameSeconds: capitalBackedGate.ordinaryFreeGameSeconds,
  });
  const generatedRaw = generateEnergyFromElapsed(
    generationCapital,
    elapsedSeconds,
  );

  const allRootsTransferred = areAllV3RootsTransferred(transferred);
  const sharedPoolEnergyAtMaximum = isV3SharedPoolEnergyAtMaximum({
    rootWaterSeconds: rootWater,
    rootSunSeconds: rootSun,
    rootFertilizerSeconds: rootFertilizer,
    reserveWaterSeconds,
    reserveSunSeconds,
    reserveFertilizerSeconds,
    rootCapacitySeconds: effectivePresetSeconds,
  });
  const energyColumnsFull = areV3EnergyColumnsFull({
    rootWaterSeconds: rootWater,
    rootSunSeconds: rootSun,
    rootFertilizerSeconds: rootFertilizer,
    reserveWaterSeconds,
    reserveSunSeconds,
    reserveFertilizerSeconds,
    rootCapacitySeconds: effectivePresetSeconds,
    kinds: capitalBackedGate.backedKinds,
  });
  const ordinaryAcceptBlocked = !canAcceptV3OrdinaryRootUnit({
    rootWaterSeconds: rootWater,
    rootSunSeconds: rootSun,
    rootFertilizerSeconds: rootFertilizer,
    reserveWaterSeconds,
    reserveSunSeconds,
    reserveFertilizerSeconds,
    reservesFull: ordinaryGate.reservesFull,
    transferredRoots: transferred,
    rootCapacitySeconds: effectivePresetSeconds,
  });
  const careCycleHoldingExcess = input.careCycleHoldingExcess === true;
  const routeGeneratedToExcess =
    input.suppressExcessMinting === true
      ? false
      : shouldRouteV3GeneratedToExcess({
          ordinaryFull: ordinaryGate.ordinaryFull,
          ordinaryAcceptBlocked,
          allRootsTransferred,
          energyColumnsFull,
          sharedPoolEnergyAtMaximum,
          capitalBackedExcessReady: capitalBackedGate.ready,
          careCycleHoldingExcess,
        });

  // Soft Care / post-collect: keep gold accruing; block false excess when roots
  // refill on top of button energy. Capacity hold / ordinaryFull / full columns
  // (K>0 objects only) still mint so a long absence after auto-collect cannot
  // burn Excess while the tree sits full on the button.
  const suppressExcessForCarePhase = shouldSuppressV3ExcessForCarePhase({
    careCycleStatus: input.careCycleStatus,
    careHoldExcess: careCycleHoldingExcess,
    postCollectPause: input.postCollectPause === true,
    ordinaryFull: ordinaryGate.ordinaryFull,
    energyColumnsFull,
  });
  const mintExcess =
    routeGeneratedToExcess && !suppressExcessForCarePhase;

  // Mid-trio only: all roots transferred and capital-backed streams still have
  // room — wait for Care without minting excess.
  if (
    allRootsTransferred &&
    !capitalBackedGate.ready &&
    !ordinaryGate.ordinaryFull &&
    !energyColumnsFull &&
    !careCycleHoldingExcess &&
    !suppressExcessForCarePhase
  ) {
    // Gold / Excess pause until Care, but K=0 objects keep T(0). Burning
    // the offline window here left factory/storage flasks frozen after a
    // server-off absence.
    const free = applyV3ZeroCapitalFreeEnergy({
      elapsedSeconds,
      freeGenerationProgress: freeProgressIn,
      generationRrCursor: inputCursor,
      rootWaterSeconds: rootWater,
      rootSunSeconds: rootSun,
      rootFertilizerSeconds: rootFertilizer,
      reserveWaterSeconds,
      reserveSunSeconds,
      reserveFertilizerSeconds,
      reservesFull: ordinaryGate.reservesFull,
      transferredRoots: transferred,
      rootCapacitySeconds: effectivePresetSeconds,
      freeKinds: v3ZeroCapitalKinds(input.rootCapitals),
    });
    return attachEnergyOriginToSettle(input, {
      ...base,
      rootWaterSeconds: free.rootWaterSeconds,
      rootSunSeconds: free.rootSunSeconds,
      rootFertilizerSeconds: free.rootFertilizerSeconds,
      freeGenerationProgress: free.freeGenerationProgress,
      freeWholeSeconds: free.freeWholeSeconds,
      generationAnchorAt: nowMs,
      elapsedMs,
      elapsedSeconds,
      generatedRaw,
      wholeSeconds: 0,
      generationRrCursor: free.generationRrCursor,
      generated: false,
      excessSeconds: excessBefore,
      excessGenerated: 0,
      excessElapsedMs: excessElapsedBefore,
      excessElapsedMsGenerated: 0,
      ordinaryFull: false,
      reservesFull: ordinaryGate.reservesFull,
      generatingExcess: false,
    });
  }

  const kTotal = Number(input.excessCapital ?? input.capital);
  // Leftover after filling K>0 objects is real Excess even during Care /
  // post-collect suppress — that suppress only blocks minting *while* room
  // remains (leftover button + refill). A days-long window must still
  // overflow into the ledger once the gate opens mid-settle.
  const canSplitLeftoverToExcess =
    input.suppressExcessMinting !== true &&
    Number.isFinite(kTotal) &&
    kTotal > 0 &&
    capitalBackedGate.backedKinds.length > 0 &&
    capitalBackedGate.ordinaryFreeGameSeconds > 0;

  const split = splitV3ElapsedOrdinaryAndExcess({
    elapsedMs,
    generatedGameSeconds: generatedRaw,
    ordinaryFull: mintExcess,
    ordinaryFreeGameSeconds:
      mintExcess || !canSplitLeftoverToExcess
        ? null
        : capitalBackedGate.ordinaryFreeGameSeconds,
  });

  // When ordinary is full or roots cannot accept: do not grow roots.
  // Gold ~12:00 cycle progress must NOT advance during excess — the grey flask
  // uses financial elapsed. Advancing here left a mid-cycle save so after Care
  // «Уход» the gold timer resumed at e.g. 11:39 instead of a fresh 12:00.
  //
  // - Capacity / capital-backed excess → reset progress to 0 (next gold starts 12:00).
  // - Care-hold-only (partial fill → activities) → freeze prior ordinary progress
  //   so gold can resume from that save after the shovel.
  if (mintExcess) {
    const capacityBasedExcess =
      capitalBackedGate.ready === true ||
      ordinaryGate.ordinaryFull === true ||
      sharedPoolEnergyAtMaximum === true ||
      (ordinaryAcceptBlocked && !careCycleHoldingExcess);
    const nextProgress = capacityBasedExcess
      ? 0
      : progress; /* care-hold-only: keep pre-Care ordinary save */
    const excessGenerated = excessLedgerSecondsFromElapsedMs(elapsedMs);
    const free = applyV3ZeroCapitalFreeEnergy({
      elapsedSeconds,
      freeGenerationProgress: freeProgressIn,
      generationRrCursor: inputCursor,
      rootWaterSeconds: rootWater,
      rootSunSeconds: rootSun,
      rootFertilizerSeconds: rootFertilizer,
      reserveWaterSeconds,
      reserveSunSeconds,
      reserveFertilizerSeconds,
      reservesFull: ordinaryGate.reservesFull,
      transferredRoots: transferred,
      rootCapacitySeconds: effectivePresetSeconds,
      freeKinds: v3ZeroCapitalKinds(input.rootCapitals),
    });
    return attachEnergyOriginToSettle(input, {
      ...base,
      rootWaterSeconds: free.rootWaterSeconds,
      rootSunSeconds: free.rootSunSeconds,
      rootFertilizerSeconds: free.rootFertilizerSeconds,
      generationProgress: nextProgress,
      freeGenerationProgress: free.freeGenerationProgress,
      freeWholeSeconds: free.freeWholeSeconds,
      generationAnchorAt: nowMs,
      elapsedMs,
      elapsedSeconds,
      generatedRaw,
      wholeSeconds: 0,
      generationRrCursor: free.generationRrCursor,
      generated: true,
      excessSeconds: normalizeExcessSeconds(excessBefore + excessGenerated),
      excessGenerated,
      excessElapsedMs: normalizeExcessElapsedMs(
        excessElapsedBefore + elapsedMs,
      ),
      excessElapsedMsGenerated: elapsedMs,
      generatingExcess: true,
    });
  }

  const totalGenerated = progress + split.ordinaryAccepted;
  const wholeSeconds = Math.max(0, Math.floor(totalGenerated));
  const newProgress = normalizeGenerationProgress(totalGenerated - wholeSeconds);

  const distributed = distributeV3WholeSecondsRoundRobin({
    wholeSeconds,
    generationRrCursor: inputCursor,
    rootWaterSeconds: rootWater,
    rootSunSeconds: rootSun,
    rootFertilizerSeconds: rootFertilizer,
    reserveWaterSeconds,
    reserveSunSeconds,
    reserveFertilizerSeconds,
    reservesFull: ordinaryGate.reservesFull,
    transferredRoots: transferred,
    rootCapacitySeconds: effectivePresetSeconds,
    capitalBackedKinds:
      capitalBackedGate.backedKinds.length > 0
        ? capitalBackedGate.backedKinds
        : undefined,
  });

  const leftoverExcessElapsedMs = canSplitLeftoverToExcess
    ? split.excessElapsedMs
    : 0;
  const leftoverExcessGenerated =
    leftoverExcessElapsedMs > 0
      ? excessLedgerSecondsFromElapsedMs(leftoverExcessElapsedMs)
      : 0;

  const capitalBackedAfter = computeV3CapitalBackedExcessGate({
    capital: input.capital,
    excessCapital: input.excessCapital,
    rootCapitals: input.rootCapitals,
    rootWaterSeconds: distributed.rootWaterSeconds,
    rootSunSeconds: distributed.rootSunSeconds,
    rootFertilizerSeconds: distributed.rootFertilizerSeconds,
    reserveWaterSeconds,
    reserveSunSeconds,
    reserveFertilizerSeconds,
    rootCapacitySeconds: effectivePresetSeconds,
    reservesFull: ordinaryGate.reservesFull,
    transferredRoots: transferred,
  });
  const generatingExcess =
    leftoverExcessGenerated > 0 ||
    (capitalBackedAfter.ready &&
      !suppressExcessForCarePhase &&
      input.suppressExcessMinting !== true);
  // All-free farm at the cap has nowhere to put the next second and no
  // Excess to mint. Same as a capital-backed full pool: drop the mid-cycle
  // fraction so the next second is a fresh T(0), not the 49:49 remainder.
  const allFreePoolsFull =
    capitalBackedAfter.backedKinds.length === 0 &&
    (
      [
        [distributed.rootWaterSeconds, reserveWaterSeconds],
        [distributed.rootSunSeconds, reserveSunSeconds],
        [distributed.rootFertilizerSeconds, reserveFertilizerSeconds],
      ] as const
    ).every(
      ([rootSeconds, reserveSeconds]) =>
        v3SharedPoolRootFreeRoom({
          rootSeconds,
          reserveSeconds,
          capacitySeconds: effectivePresetSeconds,
        }) <= 0,
    );
  const nextProgress =
    leftoverExcessGenerated > 0 ||
    (capitalBackedAfter.ready && !suppressExcessForCarePhase) ||
    allFreePoolsFull
      ? 0
      : newProgress;

  const free = applyV3ZeroCapitalFreeEnergy({
    elapsedSeconds,
    freeGenerationProgress: freeProgressIn,
    generationRrCursor: distributed.generationRrCursor,
    rootWaterSeconds: distributed.rootWaterSeconds,
    rootSunSeconds: distributed.rootSunSeconds,
    rootFertilizerSeconds: distributed.rootFertilizerSeconds,
    reserveWaterSeconds,
    reserveSunSeconds,
    reserveFertilizerSeconds,
    reservesFull: ordinaryGate.reservesFull,
    transferredRoots: transferred,
    rootCapacitySeconds: effectivePresetSeconds,
    freeKinds: v3ZeroCapitalKinds(input.rootCapitals),
  });

  return attachEnergyOriginToSettle(input, {
    rootWaterSeconds: free.rootWaterSeconds,
    rootSunSeconds: free.rootSunSeconds,
    rootFertilizerSeconds: free.rootFertilizerSeconds,
    reserveWaterSeconds,
    reserveSunSeconds,
    reserveFertilizerSeconds,
    effectivePresetSeconds,
    capacityNormalizeOverflowSeconds,
    generationProgress: nextProgress,
    freeGenerationProgress: free.freeGenerationProgress,
    generationAnchorAt: nowMs,
    dayKey,
    elapsedMs,
    elapsedSeconds,
    generatedRaw,
    wholeSeconds,
    freeWholeSeconds: free.freeWholeSeconds,
    generationRrCursor: free.generationRrCursor,
    generated: true,
    excessSeconds: normalizeExcessSeconds(
      excessBefore + leftoverExcessGenerated,
    ),
    excessGenerated: leftoverExcessGenerated,
    excessElapsedMs: normalizeExcessElapsedMs(
      excessElapsedBefore + leftoverExcessElapsedMs,
    ),
    excessElapsedMsGenerated: leftoverExcessElapsedMs,
    ordinaryFull: ordinaryGate.ordinaryFull,
    reservesFull: ordinaryGate.reservesFull,
    generatingExcess,
  });
}

export type TransferEconomyV3RootInput = {
  root: unknown;
  rootWaterSeconds: number;
  rootSunSeconds: number;
  rootFertilizerSeconds: number;
  reserveWaterSeconds: number;
  reserveSunSeconds: number;
  reserveFertilizerSeconds: number;
  /**
   * Effective capacity for free-room / clamp (base + streak bonus).
   * Also accepted as `capacitySeconds`.
   */
  dailyCapSeconds: number;
  capacitySeconds?: number;
  transferredRoots: readonly RootKind[] | unknown;
  firstTransferredRoot: RootKind | null;
  /** Epoch ms — used for freeze / insurance / cycle restart timestamps. */
  nowMs: number;
  /** Existing freeze timestamp (epoch ms), if any. */
  generationFrozenAt: number | null;
  /** Existing insurance deadline (epoch ms), if any. */
  insuranceDeadlineAt: number | null;
  /** Shared generation progress before this transfer. */
  generationProgress: number;
  /** Generation anchor before this transfer (epoch ms). */
  generationAnchorAt: number | null;
  /** FIFO origin ledger; hydrated as free when omitted. */
  energyLedger?: unknown;
  /**
   * Segment collect size. Omitted means one full cell (5s).
   * A partial cell sends the seconds sitting in that cell (1–5).
   */
  seconds?: number;
};

export type TransferEconomyV3RootSuccess = {
  ok: true;
  root: RootKind;
  /** Whole seconds taken from the root before clearing it. */
  transferredSeconds: number;
  /** Whole seconds actually added to the matching reserve (≤ free room). */
  acceptedSeconds: number;
  /**
   * Whole seconds that did not fit reserve — routed to excess at persist.
   * Root is always cleared to 0 on success.
   */
  discardedSeconds: number;
  rootWaterSeconds: number;
  rootSunSeconds: number;
  rootFertilizerSeconds: number;
  reserveWaterSeconds: number;
  reserveSunSeconds: number;
  reserveFertilizerSeconds: number;
  dailyCapSeconds: number;
  transferredRoots: RootKind[];
  firstTransferredRoot: RootKind | null;
  generationFrozenAt: number | null;
  insuranceDeadlineAt: number | null;
  generationProgress: number;
  generationAnchorAt: number;
  /** True when this was the first transfer of the current cycle. */
  startedFreeze: boolean;
  /** True when all three roots transferred and a new cycle was opened. */
  cycleCompleted: boolean;
  energyLedger: EnergyOriginLedger;
};

export type TransferEconomyV3RootFailure = {
  ok: false;
  code:
    | "unknown_root"
    | "already_transferred"
    | "empty_root"
    | "reserve_full"
    | "invalid_segment";
  message: string;
};

/**
 * Pure manual transfer of one root into its matching activity reserve.
 *
 * First transfer of a cycle sets transfer-freeze + insurance for the trio
 * (waiting UI). Cell energy is never auto-collected. Generation clock keeps running.
 * Completing the trio clears freeze/transferred markers only — progress and
 * anchor are preserved.
 *
 * On success the root is cleared to 0. Overflow past effective capacity is
 * returned as discardedSeconds for the caller to ADD to the excess ledger
 * (prior excess is never cleared).
 */
export function transferEconomyV3RootPure(
  input: TransferEconomyV3RootInput,
): TransferEconomyV3RootSuccess | TransferEconomyV3RootFailure {
  if (!validateRootKind(input.root)) {
    return {
      ok: false,
      code: "unknown_root",
      message: 'root must be "water", "sun", or "fertilizer"',
    };
  }
  const root = input.root;
  const nowMs = Number.isFinite(input.nowMs)
    ? Math.trunc(input.nowMs)
    : Date.now();
  const capacitySeconds = Math.min(
    V3_EFFECTIVE_CAPACITY_MAX,
    Math.max(
      V3_DAILY_CAP_MIN,
      Math.floor(
        Number(input.capacitySeconds ?? input.dailyCapSeconds),
      ) || V3_DAILY_CAP_DEFAULT,
    ),
  );
  const dailyCapSeconds = capacitySeconds;
  const transferredRoots = normalizeTransferredRoots(input.transferredRoots);
  const roots = {
    water: clampRootSeconds(input.rootWaterSeconds, capacitySeconds),
    sun: clampRootSeconds(input.rootSunSeconds, capacitySeconds),
    fertilizer: clampRootSeconds(input.rootFertilizerSeconds, capacitySeconds),
  };
  const reserves = {
    water: clampReserveSeconds(input.reserveWaterSeconds, capacitySeconds),
    sun: clampReserveSeconds(input.reserveSunSeconds, capacitySeconds),
    fertilizer: clampReserveSeconds(
      input.reserveFertilizerSeconds,
      capacitySeconds,
    ),
  };

  const transferredSeconds = roots[root];
  if (transferredSeconds < V3_ROOT_PLAYABLE_MIN_SECONDS) {
    if (transferredRoots.includes(root)) {
      return {
        ok: false,
        code: "already_transferred",
        message: `Root ${root} was already transferred`,
      };
    }
    return {
      ok: false,
      code: "empty_root",
      message: `Root ${root} must hold at least ${V3_ROOT_PLAYABLE_MIN_SECONDS} second to transfer`,
    };
  }

  const freeRoom = Math.max(0, capacitySeconds - reserves[root]);
  const acceptedSeconds = Math.min(transferredSeconds, freeRoom);
  const discardedSeconds = transferredSeconds - acceptedSeconds;

  if (acceptedSeconds <= 0) {
    return {
      ok: false,
      code: "reserve_full",
      message: `Reserve ${root} is full — transfer does not move or destroy excess`,
    };
  }

  // Clear root to 0; overflow becomes discardedSeconds → excess at persist.
  roots[root] = 0;
  reserves[root] = clampReserveSeconds(
    reserves[root] + acceptedSeconds,
    capacitySeconds,
  );

  const nextTransferred = normalizeTransferredRoots([
    ...transferredRoots,
    root,
  ]);
  const isFirstOfCycle = transferredRoots.length === 0;

  let firstTransferredRoot: RootKind | null =
    input.firstTransferredRoot != null &&
    validateRootKind(input.firstTransferredRoot)
      ? input.firstTransferredRoot
      : null;

  let generationFrozenAt =
    input.generationFrozenAt != null && Number.isFinite(input.generationFrozenAt)
      ? Math.trunc(input.generationFrozenAt)
      : null;
  let insuranceDeadlineAt =
    input.insuranceDeadlineAt != null &&
    Number.isFinite(input.insuranceDeadlineAt)
      ? Math.trunc(input.insuranceDeadlineAt)
      : null;
  let generationProgress = normalizeGenerationProgress(input.generationProgress);
  let generationAnchorAt =
    input.generationAnchorAt != null && Number.isFinite(input.generationAnchorAt)
      ? Math.trunc(input.generationAnchorAt)
      : nowMs;
  let startedFreeze = false;
  let cycleCompleted = false;
  let finalTransferredRoots = nextTransferred;

  if (isFirstOfCycle) {
    startedFreeze = true;
    firstTransferredRoot = root;
    generationFrozenAt = nowMs;
    insuranceDeadlineAt = nowMs + V3_TRANSFER_INSURANCE_MS;
  } else {
    // Keep freeze markers from the first transfer of this cycle.
    if (firstTransferredRoot == null) {
      firstTransferredRoot = root;
    }
    if (generationFrozenAt == null) {
      generationFrozenAt = nowMs;
    }
    if (insuranceDeadlineAt == null) {
      insuranceDeadlineAt = generationFrozenAt + V3_TRANSFER_INSURANCE_MS;
    }
  }

  if (nextTransferred.length >= V3_ROOT_KINDS.length) {
    // Clear transfer-cycle markers only — keep generation clock (progress/anchor).
    cycleCompleted = true;
    startedFreeze = false;
    generationFrozenAt = null;
    insuranceDeadlineAt = null;
    firstTransferredRoot = null;
    finalTransferredRoots = [];
  }

  return {
    ok: true,
    root,
    transferredSeconds,
    acceptedSeconds,
    discardedSeconds,
    rootWaterSeconds: roots.water,
    rootSunSeconds: roots.sun,
    rootFertilizerSeconds: roots.fertilizer,
    reserveWaterSeconds: reserves.water,
    reserveSunSeconds: reserves.sun,
    reserveFertilizerSeconds: reserves.fertilizer,
    dailyCapSeconds,
    transferredRoots: finalTransferredRoots,
    firstTransferredRoot,
    generationFrozenAt,
    insuranceDeadlineAt,
    generationProgress,
    generationAnchorAt,
    startedFreeze,
    cycleCompleted,
    energyLedger: transferEnergyOriginRootToReserve(
      hydrateEnergyOriginLedger(
        input.energyLedger,
        energyOriginCountsFromSeconds({
          rootWaterSeconds: input.rootWaterSeconds,
          rootSunSeconds: input.rootSunSeconds,
          rootFertilizerSeconds: input.rootFertilizerSeconds,
          reserveWaterSeconds: input.reserveWaterSeconds,
          reserveSunSeconds: input.reserveSunSeconds,
          reserveFertilizerSeconds: input.reserveFertilizerSeconds,
        }),
      ),
      root,
      acceptedSeconds,
    ),
  };
}

/**
 * Collect one full energy cell (5s) into the matching reserve.
 * Does not finish the root or advance the transfer cycle.
 */
export function transferEconomyV3RootSegmentPure(
  input: TransferEconomyV3RootInput,
): TransferEconomyV3RootSuccess | TransferEconomyV3RootFailure {
  if (!validateRootKind(input.root)) {
    return {
      ok: false,
      code: "unknown_root",
      message: 'root must be "water", "sun", or "fertilizer"',
    };
  }
  const root = input.root;
  const nowMs = Number.isFinite(input.nowMs)
    ? Math.trunc(input.nowMs)
    : Date.now();
  const capacitySeconds = Math.min(
    V3_EFFECTIVE_CAPACITY_MAX,
    Math.max(
      V3_DAILY_CAP_MIN,
      Math.floor(
        Number(input.capacitySeconds ?? input.dailyCapSeconds),
      ) || V3_DAILY_CAP_DEFAULT,
    ),
  );
  const roots = {
    water: clampRootSeconds(input.rootWaterSeconds, capacitySeconds),
    sun: clampRootSeconds(input.rootSunSeconds, capacitySeconds),
    fertilizer: clampRootSeconds(input.rootFertilizerSeconds, capacitySeconds),
  };
  const reserves = {
    water: clampReserveSeconds(input.reserveWaterSeconds, capacitySeconds),
    sun: clampReserveSeconds(input.reserveSunSeconds, capacitySeconds),
    fertilizer: clampReserveSeconds(
      input.reserveFertilizerSeconds,
      capacitySeconds,
    ),
  };
  const requested =
    input.seconds == null ? V3_SEGMENT_SECONDS : Math.floor(Number(input.seconds));
  if (
    !Number.isInteger(requested) ||
    requested < 1 ||
    requested > V3_SEGMENT_SECONDS
  ) {
    return {
      ok: false,
      code: "invalid_segment",
      message: `Segment collect must be 1–${V3_SEGMENT_SECONDS} seconds`,
    };
  }
  if (roots[root] < requested) {
    return {
      ok: false,
      code: "empty_root",
      message: `Root ${root} needs ${requested}s to collect`,
    };
  }
  const freeRoom = Math.max(0, capacitySeconds - reserves[root]);
  if (freeRoom < requested) {
    return {
      ok: false,
      code: "reserve_full",
      message: `Reserve ${root} has no room for ${requested}s`,
    };
  }
  roots[root] -= requested;
  reserves[root] = clampReserveSeconds(
    reserves[root] + requested,
    capacitySeconds,
  );
  const transferredRoots = normalizeTransferredRoots(input.transferredRoots);
  const firstTransferredRoot =
    input.firstTransferredRoot != null &&
    validateRootKind(input.firstTransferredRoot)
      ? input.firstTransferredRoot
      : null;
  const generationFrozenAt =
    input.generationFrozenAt != null && Number.isFinite(input.generationFrozenAt)
      ? Math.trunc(input.generationFrozenAt)
      : null;
  const insuranceDeadlineAt =
    input.insuranceDeadlineAt != null &&
    Number.isFinite(input.insuranceDeadlineAt)
      ? Math.trunc(input.insuranceDeadlineAt)
      : null;
  const generationAnchorAt =
    input.generationAnchorAt != null && Number.isFinite(input.generationAnchorAt)
      ? Math.trunc(input.generationAnchorAt)
      : nowMs;
  return {
    ok: true,
    root,
    transferredSeconds: requested,
    acceptedSeconds: requested,
    discardedSeconds: 0,
    rootWaterSeconds: roots.water,
    rootSunSeconds: roots.sun,
    rootFertilizerSeconds: roots.fertilizer,
    reserveWaterSeconds: reserves.water,
    reserveSunSeconds: reserves.sun,
    reserveFertilizerSeconds: reserves.fertilizer,
    dailyCapSeconds: capacitySeconds,
    transferredRoots,
    firstTransferredRoot,
    generationFrozenAt,
    insuranceDeadlineAt,
    generationProgress: normalizeGenerationProgress(input.generationProgress),
    generationAnchorAt,
    startedFreeze: false,
    cycleCompleted: false,
    energyLedger: moveEnergyOriginRootSecondsToReserve(
      hydrateEnergyOriginLedger(
        input.energyLedger,
        energyOriginCountsFromSeconds({
          rootWaterSeconds: input.rootWaterSeconds,
          rootSunSeconds: input.rootSunSeconds,
          rootFertilizerSeconds: input.rootFertilizerSeconds,
          reserveWaterSeconds: input.reserveWaterSeconds,
          reserveSunSeconds: input.reserveSunSeconds,
          reserveFertilizerSeconds: input.reserveFertilizerSeconds,
        }),
      ),
      root,
      requested,
    ),
  };
}

export type EconomyV3AutoTransferPublic = {
  applied: true;
  at: string;
  roots: RootKind[];
  acceptedByRoot: Partial<Record<RootKind, number>>;
  discardedByRoot: Partial<Record<RootKind, number>>;
};

export type AutoTransferEconomyV3Input = {
  nowMs: number;
  rootWaterSeconds: number;
  rootSunSeconds: number;
  rootFertilizerSeconds: number;
  reserveWaterSeconds: number;
  reserveSunSeconds: number;
  reserveFertilizerSeconds: number;
  /** Effective capacity (base + streak). Also accepted as capacitySeconds. */
  dailyCapSeconds: number;
  capacitySeconds?: number;
  transferredRoots: readonly RootKind[] | unknown;
  firstTransferredRoot: RootKind | null;
  generationFrozenAt: number | null;
  insuranceDeadlineAt: number | null;
  generationProgress: number;
  generationAnchorAt: number | null;
  energyLedger?: unknown;
};

export type AutoTransferEconomyV3Result =
  | { applied: false }
  | {
      applied: true;
      atMs: number;
      roots: RootKind[];
      acceptedByRoot: Partial<Record<RootKind, number>>;
      discardedByRoot: Partial<Record<RootKind, number>>;
      rootWaterSeconds: number;
      rootSunSeconds: number;
      rootFertilizerSeconds: number;
      reserveWaterSeconds: number;
      reserveSunSeconds: number;
      reserveFertilizerSeconds: number;
      dailyCapSeconds: number;
      transferredRoots: RootKind[];
      firstTransferredRoot: RootKind | null;
      generationFrozenAt: null;
      insuranceDeadlineAt: null;
      generationProgress: number;
      generationAnchorAt: number;
      cycleCompleted: false;
      energyLedger: EnergyOriginLedger;
    };

/**
 * After insurance deadline, thaw transfer-freeze without collecting cell energy.
 * Remaining roots stay on the cells until the player transfers them.
 */
export function autoTransferEconomyV3RemainingPure(
  input: AutoTransferEconomyV3Input,
): AutoTransferEconomyV3Result {
  const nowMs = Number.isFinite(input.nowMs)
    ? Math.trunc(input.nowMs)
    : Date.now();
  const frozenAt =
    input.generationFrozenAt != null && Number.isFinite(input.generationFrozenAt)
      ? Math.trunc(input.generationFrozenAt)
      : null;
  const deadlineAt =
    input.insuranceDeadlineAt != null &&
    Number.isFinite(input.insuranceDeadlineAt)
      ? Math.trunc(input.insuranceDeadlineAt)
      : null;

  if (frozenAt == null || deadlineAt == null || nowMs < deadlineAt) {
    return { applied: false };
  }

  const capacitySeconds = Math.min(
    V3_EFFECTIVE_CAPACITY_MAX,
    Math.max(
      V3_DAILY_CAP_MIN,
      Math.floor(
        Number(input.capacitySeconds ?? input.dailyCapSeconds),
      ) || V3_DAILY_CAP_DEFAULT,
    ),
  );
  const dailyCapSeconds = capacitySeconds;
  const transferredRoots = normalizeTransferredRoots(input.transferredRoots);
  const firstTransferredRoot =
    input.firstTransferredRoot != null &&
    validateRootKind(input.firstTransferredRoot)
      ? input.firstTransferredRoot
      : null;
  const roots = {
    water: clampRootSeconds(input.rootWaterSeconds, capacitySeconds),
    sun: clampRootSeconds(input.rootSunSeconds, capacitySeconds),
    fertilizer: clampRootSeconds(input.rootFertilizerSeconds, capacitySeconds),
  };
  const reserves = {
    water: clampReserveSeconds(input.reserveWaterSeconds, capacitySeconds),
    sun: clampReserveSeconds(input.reserveSunSeconds, capacitySeconds),
    fertilizer: clampReserveSeconds(
      input.reserveFertilizerSeconds,
      capacitySeconds,
    ),
  };

  const progress = normalizeGenerationProgress(input.generationProgress);
  const anchorAt =
    input.generationAnchorAt != null && Number.isFinite(input.generationAnchorAt)
      ? Math.trunc(input.generationAnchorAt)
      : nowMs;
  const energyLedger = hydrateEnergyOriginLedger(
    input.energyLedger,
    energyOriginCountsFromSeconds({
      rootWaterSeconds: input.rootWaterSeconds,
      rootSunSeconds: input.rootSunSeconds,
      rootFertilizerSeconds: input.rootFertilizerSeconds,
      reserveWaterSeconds: input.reserveWaterSeconds,
      reserveSunSeconds: input.reserveSunSeconds,
      reserveFertilizerSeconds: input.reserveFertilizerSeconds,
    }),
  );

  return {
    applied: true,
    atMs: nowMs,
    roots: [],
    acceptedByRoot: {},
    discardedByRoot: {},
    rootWaterSeconds: roots.water,
    rootSunSeconds: roots.sun,
    rootFertilizerSeconds: roots.fertilizer,
    reserveWaterSeconds: reserves.water,
    reserveSunSeconds: reserves.sun,
    reserveFertilizerSeconds: reserves.fertilizer,
    dailyCapSeconds,
    transferredRoots,
    firstTransferredRoot,
    generationFrozenAt: null,
    insuranceDeadlineAt: null,
    generationProgress: progress,
    generationAnchorAt: anchorAt,
    cycleCompleted: false,
    energyLedger,
  };
}

export function toEconomyV3AutoTransferPublic(
  auto: Extract<AutoTransferEconomyV3Result, { applied: true }>,
): EconomyV3AutoTransferPublic {
  return {
    applied: true,
    at: new Date(auto.atMs).toISOString(),
    roots: auto.roots,
    acceptedByRoot: auto.acceptedByRoot,
    discardedByRoot: auto.discardedByRoot,
  };
}

/**
 * Pure invariant checks for persisted / assembled v3 state.
 * Returns an empty array when valid.
 */
export function validateEconomyV3RootsState(
  state: EconomyV3RootsPublicState,
): EconomyV3InvariantIssue[] {
  const issues: EconomyV3InvariantIssue[] = [];
  const dailyCap = normalizeDailyCap(state.dailyCapSeconds);

  if (state.dailyCapSeconds !== dailyCap) {
    issues.push({
      code: "daily_cap_out_of_range",
      message: `dailyCapSeconds must be in [${V3_DAILY_CAP_MIN}, ${V3_DAILY_CAP_MAX}]`,
    });
  }

  const progress = state.generation.progress;
  if (
    !Number.isFinite(progress) ||
    progress < 0 ||
    progress >= 1
  ) {
    issues.push({
      code: "progress_out_of_range",
      message: "generation.progress must be in [0, 1)",
    });
  }

  if (
    state.generation.secondsUntilNextWholeSecond != null &&
    state.generation.secondsUntilNextWholeSecond < 0
  ) {
    issues.push({
      code: "seconds_until_negative",
      message: "secondsUntilNextWholeSecond must not be negative",
    });
  }

  for (const kind of V3_ROOT_KINDS) {
    const root = state.roots[kind];
    const effectiveCap = Math.min(
      V3_EFFECTIVE_CAPACITY_MAX,
      Math.max(
        0,
        Math.floor(Number(state.effectivePresetSeconds)) ||
          Math.floor(Number(state.dailyCapSeconds)) ||
          V3_DAILY_CAP_DEFAULT,
      ),
    );
    const rootCap = effectiveCap;
    if (
      root.seconds < 0 ||
      root.seconds > rootCap ||
      !Number.isInteger(root.seconds)
    ) {
      issues.push({
        code: "root_seconds_out_of_range",
        message: `root ${kind} seconds must be an integer in [0, ${rootCap}]`,
      });
    }
    const reserve = state.reserves[kind];
    const reserveCap = effectiveCap;
    if (
      reserve.seconds < 0 ||
      reserve.seconds > reserveCap ||
      !Number.isInteger(reserve.seconds)
    ) {
      issues.push({
        code: "reserve_seconds_out_of_range",
        message: `reserve ${kind} seconds must be an integer in [0, capacity=${reserveCap}]`,
      });
    }
  }

  for (const kind of state.generation.transferredRoots) {
    if (!validateRootKind(kind)) {
      issues.push({
        code: "unknown_transferred_root",
        message: `transferredRoots contains unknown kind: ${String(kind)}`,
      });
    }
  }

  const first = state.generation.firstTransferredRoot;
  if (first != null && !validateRootKind(first)) {
    issues.push({
      code: "unknown_first_transferred_root",
      message: `firstTransferredRoot must be a known root kind or null`,
    });
  }

  if (
    state.generation.frozenAt == null &&
    state.generation.insuranceDeadlineAt != null
  ) {
    issues.push({
      code: "insurance_without_freeze",
      message: "insuranceDeadlineAt must be null when frozenAt is null",
    });
  }

  return issues;
}

export function isEconomyV3RootsStateValid(
  state: EconomyV3RootsPublicState,
): boolean {
  return validateEconomyV3RootsState(state).length === 0;
}
