/**
 * Economy v3 roots snapshot — frontend normalize only.
 * Does not compute Care/income formulas; clamps unsafe numeric fields.
 */

import { parseV3CareActivityResult } from "./v3CareClient";
import type { UserState } from "./engine";
import { applyWarehouseToState } from "./warehouse";
import type {
  EconomyV3ActivityReserve,
  EconomyV3AutoTransferPublic,
  EconomyV3CareAvailabilityEntry,
  EconomyV3CareCycleActivityResult,
  EconomyV3CareCycleClaim,
  EconomyV3CareCycleState,
  EconomyV3CareCycleStatus,
  EconomyV3CareRewardPreview,
  EconomyV3CareSessionState,
  EconomyV3CareActivityResult,
  CycleDurationDeltaCommit,
  EconomyV3EnergyOrigin,
  EconomyV3EnergySpendSnapshot,
  EconomyV3ExcessGateState,
  EconomyV3GenerationState,
  EconomyV3MetelkaCycleState,
  EconomyV3RootKind,
  EconomyV3RootState,
  EconomyV3RootsState,
} from "./api";

export const V3_ROOT_KINDS: readonly EconomyV3RootKind[] = [
  "water",
  "sun",
  "fertilizer",
] as const;

/** Absolute max root/reserve capacity (20 + visit bonus, max 25). Fallback only. */
export const V3_ROOT_CAPACITY_SECONDS = 25;
export const V3_DAILY_CAP_MIN = 5;
export const V3_DAILY_CAP_MAX = 25;
export const V3_DAILY_CAP_DEFAULT = 20;
export const V3_EFFECTIVE_CAPACITY_MIN = 5;
export const V3_EFFECTIVE_CAPACITY_MAX = 25;

function floorNonNeg(raw: unknown): number {
  const n = typeof raw === "number" ? raw : Number(raw);
  if (!Number.isFinite(n) || n <= 0) return 0;
  return Math.floor(n);
}

/**
 * Soft “please collect” pulse threshold — same 5s bar as Care playable min.
 * (Server may allow transfer earlier; pulse is recommendation only.)
 */
export const V3_ROOT_COLLECT_PULSE_MIN_SECONDS = 5;

/**
 * Left→right recommend among roots ready to collect (≥5s, not transferred).
 * Same pattern as activity-button recommend: only one pulses at a time.
 */
export function recommendedV3RootToCollect(
  v3Roots: EconomyV3RootsState | null | undefined,
): EconomyV3RootKind | null {
  if (!v3Roots || v3Roots.enabled !== true) return null;
  if (v3Roots.metelkaCycle?.transferLocked === true) return null;
  for (const kind of V3_ROOT_KINDS) {
    const root = v3Roots.roots?.[kind];
    if (!root || root.transferred === true) continue;
    const seconds = floorNonNeg(root.seconds);
    if (seconds >= V3_ROOT_COLLECT_PULSE_MIN_SECONDS) return kind;
  }
  return null;
}

/** Clamp root seconds to whole [0, capacity] (capacity default absolute max 25). */
export function clampV3RootSeconds(
  raw: unknown,
  capacityRaw: unknown = V3_ROOT_CAPACITY_SECONDS,
): number {
  const cap = Math.min(
    V3_EFFECTIVE_CAPACITY_MAX,
    Math.max(
      0,
      floorNonNeg(capacityRaw) || V3_ROOT_CAPACITY_SECONDS,
    ),
  );
  return Math.min(cap, floorNonNeg(raw));
}

/** Clamp server capacitySeconds into [5, 25]; invalid → 25 fallback. */
export function clampV3CapacitySecondsField(raw: unknown): number {
  const n = typeof raw === "number" ? raw : Number(raw);
  if (!Number.isFinite(n)) return V3_ROOT_CAPACITY_SECONDS;
  const whole = Math.floor(n);
  return Math.min(
    V3_EFFECTIVE_CAPACITY_MAX,
    Math.max(V3_EFFECTIVE_CAPACITY_MIN, whole),
  );
}

/** Clamp daily cap to whole [5, 25]; invalid → 20. */
export function clampV3DailyCap(raw: unknown): number {
  const n = typeof raw === "number" ? raw : Number.parseInt(String(raw ?? ""), 10);
  if (!Number.isFinite(n)) return V3_DAILY_CAP_DEFAULT;
  const whole = Math.floor(n);
  return Math.min(V3_DAILY_CAP_MAX, Math.max(V3_DAILY_CAP_MIN, whole));
}

/** Clamp reserve seconds to whole [0, capacity]. */
export function clampV3ReserveSeconds(
  raw: unknown,
  capacityRaw: unknown = V3_DAILY_CAP_DEFAULT,
): number {
  const cap = clampV3CapacitySecondsField(capacityRaw);
  return Math.min(cap, floorNonNeg(raw));
}

/**
 * True when every activity holds max energy in its shared pool
 * (root + matching reserve ≥ effectivePreset). Energy on the root or on the
 * activity button both count. Metelka / all-column checks still use this;
 * Excess minting uses {@link isV3CapitalBackedExcessReady}.
 */
export function isV3SharedPoolEnergyAtMaximum(
  v3Roots: EconomyV3RootsState | null | undefined,
): boolean {
  if (!v3Roots || v3Roots.enabled !== true) return false;
  const cap = clampV3CapacitySecondsField(
    v3Roots.effectivePresetSeconds ??
      v3Roots.roots?.water?.capacitySeconds ??
      v3Roots.dailyCapSeconds,
  );
  for (const kind of V3_ROOT_KINDS) {
    const root = clampV3RootSeconds(v3Roots.roots?.[kind]?.seconds, cap);
    const reserve = clampV3ReserveSeconds(
      v3Roots.reserves?.[kind]?.seconds,
      cap,
    );
    if (root + reserve < cap) return false;
  }
  return true;
}

/** Shared pool of one activity (root + button) is at today's effective cap. */
export function isV3KindSharedPoolFull(
  v3Roots: EconomyV3RootsState | null | undefined,
  kind: EconomyV3RootKind,
): boolean {
  if (!v3Roots || v3Roots.enabled !== true) return false;
  const cap = clampV3CapacitySecondsField(
    v3Roots.effectivePresetSeconds ??
      v3Roots.roots?.[kind]?.capacitySeconds ??
      v3Roots.dailyCapSeconds,
  );
  const root = clampV3RootSeconds(v3Roots.roots?.[kind]?.seconds, cap);
  const reserve = clampV3ReserveSeconds(
    v3Roots.reserves?.[kind]?.seconds,
    cap,
  );
  return root + reserve >= cap;
}

/**
 * Excess-phase flask / capital stone-grey. Prefer live capital-backed gate so
 * the flask greys as soon as every object with K > 0 is full — do not wait
 * for K = 0 free energy, and do not wait for the next settle tick.
 * Care keeps grey + financial clock only when the cycle latched holdExcess
 * at start (capacity path — never during tutorial / partial-fill Care).
 */
export function isV3CareCycleHoldingExcess(
  v3Roots: EconomyV3RootsState | null | undefined,
  tutorialDone: boolean = true,
): boolean {
  if (tutorialDone === false) return false;
  if (v3Roots?.careCycle?.status !== "in_progress") return false;
  return v3Roots.careCycle?.holdExcess === true;
}

export function isV3CapitalBackedExcessReady(
  v3Roots: EconomyV3RootsState | null | undefined,
  farmCapital?: {
    tree?: number;
    storage?: number;
    juice?: number;
    total?: number;
  } | null,
): boolean {
  if (!v3Roots || v3Roots.enabled !== true) return false;
  const hasFarm = farmCapital != null;
  const tree = Math.max(0, Number(farmCapital?.tree) || 0);
  const storage = Math.max(0, Number(farmCapital?.storage) || 0);
  const juice = Math.max(0, Number(farmCapital?.juice) || 0);
  const kTotal = Math.max(0, Number(farmCapital?.total) || 0);
  const caps = hasFarm
    ? { water: juice, sun: tree, fertilizer: storage }
    : { water: 1, sun: 1, fertilizer: 1 };
  const total = hasFarm ? kTotal : 1;
  if (!(total > 0)) return false;
  const backed = (["water", "sun", "fertilizer"] as const).filter(
    (kind) => caps[kind] > 0,
  );
  if (backed.length === 0) return false;
  const cap = clampV3CapacitySecondsField(
    v3Roots.effectivePresetSeconds ??
      v3Roots.roots?.water?.capacitySeconds ??
      v3Roots.dailyCapSeconds,
  );
  for (const kind of backed) {
    const root = clampV3RootSeconds(v3Roots.roots?.[kind]?.seconds, cap);
    const reserve = clampV3ReserveSeconds(
      v3Roots.reserves?.[kind]?.seconds,
      cap,
    );
    if (root + reserve < cap) return false;
  }
  return true;
}

export function shouldGreyV3ExcessFlask(input: {
  v3Roots?: EconomyV3RootsState | null;
  excessCleaning?: boolean;
  excessAvailable?: boolean;
  farmCapital?: {
    tree?: number;
    storage?: number;
    juice?: number;
    total?: number;
  } | null;
  /** Tutorial must never enter excess / grey-flask UX. */
  tutorialDone?: boolean;
}): boolean {
  if (input.tutorialDone === false) return false;
  if (input.excessCleaning === true) return true;
  if (isV3CareCycleHoldingExcess(input.v3Roots, true)) return true;
  const gate = input.v3Roots?.excessGate;
  if (gate?.generatingExcess === true) return true;
  return isV3CapitalBackedExcessReady(input.v3Roots, input.farmCapital);
}

function asFiniteNumber(raw: unknown, fallback = 0): number {
  const n = typeof raw === "number" ? raw : Number(raw);
  return Number.isFinite(n) ? n : fallback;
}

function asNullableString(raw: unknown): string | null {
  if (raw == null || raw === "") return null;
  return String(raw);
}

function asBool(raw: unknown): boolean {
  return raw === true || raw === "true" || raw === 1 || raw === "1";
}

function parseRootKind(raw: unknown): EconomyV3RootKind | null {
  return raw === "water" || raw === "sun" || raw === "fertilizer" ? raw : null;
}

function emptyRootState(): EconomyV3RootState {
  return {
    seconds: 0,
    fullSegments: 0,
    partialSegmentSeconds: 0,
    capacitySeconds: V3_ROOT_CAPACITY_SECONDS,
    fillFraction: 0,
    playableFromRoot: false,
    transferred: false,
    frozen: false,
  };
}

function normalizeOriginPortions(
  raw: unknown,
): { seconds: number; sourceK: number }[] {
  if (!Array.isArray(raw)) return [];
  const out: { seconds: number; sourceK: number }[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const row = item as { seconds?: unknown; sourceK?: unknown };
    const seconds = floorNonNeg(row.seconds);
    if (seconds <= 0) continue;
    const k = asFiniteNumber(row.sourceK, 0);
    out.push({ seconds, sourceK: k > 0 ? Math.round(k * 100) / 100 : 0 });
  }
  return out;
}

function normalizeEnergyOrigin(
  raw: unknown,
): EconomyV3EnergyOrigin | undefined {
  if (!raw || typeof raw !== "object") return undefined;
  const o = raw as {
    freeSeconds?: unknown;
    backedSeconds?: unknown;
    portions?: unknown;
  };
  const portions = normalizeOriginPortions(o.portions);
  const freeSeconds = floorNonNeg(o.freeSeconds);
  const backedSeconds = floorNonNeg(o.backedSeconds);
  if (portions.length === 0 && freeSeconds === 0 && backedSeconds === 0) {
    return undefined;
  }
  return { freeSeconds, backedSeconds, portions };
}

function normalizeEnergySpendSnapshot(
  raw: unknown,
): EconomyV3EnergySpendSnapshot | null {
  if (raw == null || raw === "") return null;
  const origin = normalizeEnergyOrigin(raw);
  if (!origin) return null;
  const row = raw as { totalSeconds?: unknown };
  const totalSeconds = Math.max(
    origin.freeSeconds + origin.backedSeconds,
    floorNonNeg(row.totalSeconds),
  );
  return { ...origin, totalSeconds };
}

function originReadoutFromBank(
  origin: EconomyV3EnergyOrigin | undefined,
  seconds: number,
): EconomyV3EnergyOrigin {
  if (origin) return origin;
  const whole = Math.max(0, Math.floor(seconds) || 0);
  if (whole <= 0) {
    return { freeSeconds: 0, backedSeconds: 0, portions: [] };
  }
  return {
    freeSeconds: whole,
    backedSeconds: 0,
    portions: [{ seconds: whole, sourceK: 0 }],
  };
}

function normalizeRootState(raw: unknown): EconomyV3RootState {
  if (!raw || typeof raw !== "object") return emptyRootState();
  const o = raw as Record<string, unknown>;
  const capacitySeconds = clampV3CapacitySecondsField(
    o.capacitySeconds ?? V3_ROOT_CAPACITY_SECONDS,
  );
  const seconds = clampV3RootSeconds(o.seconds, capacitySeconds);
  const origin = normalizeEnergyOrigin(o.origin);
  return {
    seconds,
    fullSegments: floorNonNeg(o.fullSegments),
    partialSegmentSeconds: floorNonNeg(o.partialSegmentSeconds),
    capacitySeconds,
    // Prefer server fillFraction; do not recompute from seconds.
    fillFraction: Math.min(
      1,
      Math.max(0, asFiniteNumber(o.fillFraction, seconds / capacitySeconds)),
    ),
    playableFromRoot: asBool(o.playableFromRoot),
    transferred: asBool(o.transferred),
    frozen: asBool(o.frozen),
    ...(origin != null ? { origin } : {}),
  };
}

function normalizeReserve(
  raw: unknown,
  fallbackCapacity: number,
): EconomyV3ActivityReserve {
  if (!raw || typeof raw !== "object") {
    return { seconds: 0, capacitySeconds: fallbackCapacity, playable: false };
  }
  const o = raw as Record<string, unknown>;
  const capacitySeconds = clampV3CapacitySecondsField(
    o.capacitySeconds ?? fallbackCapacity,
  );
  const seconds = clampV3ReserveSeconds(o.seconds, capacitySeconds);
  const origin = normalizeEnergyOrigin(o.origin);
  return {
    seconds,
    capacitySeconds,
    playable: asBool(o.playable),
    ...(origin != null ? { origin } : {}),
  };
}

function normalizeCareAvailability(
  raw: unknown,
): EconomyV3CareAvailabilityEntry {
  if (!raw || typeof raw !== "object") {
    return { reserveSeconds: 0, playable: false, maxPresetSeconds: 0 };
  }
  const o = raw as Record<string, unknown>;
  return {
    reserveSeconds: floorNonNeg(o.reserveSeconds),
    playable: asBool(o.playable),
    maxPresetSeconds: floorNonNeg(o.maxPresetSeconds),
  };
}

function normalizeCareSession(raw: unknown): EconomyV3CareSessionState {
  if (!raw || typeof raw !== "object") {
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
  const o = raw as Record<string, unknown>;
  const status =
    o.status === "active" || o.status === "completed" ? o.status : null;
  const skillRaw = o.skill;
  const skill =
    skillRaw == null || skillRaw === ""
      ? null
      : (() => {
          const n = asFiniteNumber(skillRaw, NaN);
          return Number.isFinite(n) && n >= 0 && n <= 1 ? n : null;
        })();
  const presetRaw = o.presetSeconds;
  const presetSeconds =
    presetRaw == null || presetRaw === ""
      ? null
      : Number.isInteger(asFiniteNumber(presetRaw, NaN))
        ? Math.trunc(asFiniteNumber(presetRaw))
        : null;
  const snapshot = normalizeEnergySpendSnapshot(o.energySnapshot);
  const result: EconomyV3CareActivityResult | null =
    status === "completed" ? parseV3CareActivityResult(o.result) : null;
  return {
    active: asBool(o.active),
    activity: parseRootKind(o.activity),
    presetSeconds,
    startedAt: asNullableString(o.startedAt),
    finishedAt: asNullableString(o.finishedAt),
    status,
    skill,
    result,
    ...(snapshot != null ? { energySnapshot: snapshot } : {}),
  };
}

function normalizeActivityResult(raw: unknown): EconomyV3CareCycleActivityResult {
  if (!raw || typeof raw !== "object") {
    return { completed: false, presetSeconds: null, skill: null };
  }
  const o = raw as Record<string, unknown>;
  const completed = asBool(o.completed);
  if (!completed) {
    return { completed: false, presetSeconds: null, skill: null };
  }
  const presetRaw = o.presetSeconds;
  const presetSeconds =
    presetRaw == null || presetRaw === ""
      ? null
      : Number.isFinite(Number(presetRaw))
        ? Math.trunc(Number(presetRaw))
        : null;
  const skillRaw = o.skill;
  const skill =
    skillRaw == null || skillRaw === ""
      ? null
      : (() => {
          const n = Number(skillRaw);
          return Number.isFinite(n) && n >= 0 && n <= 1 ? n : null;
        })();
  return { completed: true, presetSeconds, skill };
}

function emptyRewardPreview(): EconomyV3CareRewardPreview {
  return {
    available: false,
    xp: 0,
    apples: 0,
    treeGrowth: 0,
    income: { base: 0, bonus: 0, total: 0 },
  };
}

function normalizeRewardPreview(raw: unknown): EconomyV3CareRewardPreview {
  if (!raw || typeof raw !== "object") return emptyRewardPreview();
  const o = raw as Record<string, unknown>;
  const income =
    o.income && typeof o.income === "object"
      ? (o.income as Record<string, unknown>)
      : {};
  return {
    available: asBool(o.available),
    xp: floorNonNeg(o.xp),
    apples: floorNonNeg(o.apples),
    ...(o.appleProgressAfter != null
      ? { appleProgressAfter: asFiniteNumber(o.appleProgressAfter) }
      : {}),
    ...(o.treeStage != null
      ? { treeStage: floorNonNeg(o.treeStage) || 1 }
      : {}),
    treeGrowth: floorNonNeg(o.treeGrowth),
    income: {
      base: asFiniteNumber(income.base),
      bonus: asFiniteNumber(income.bonus),
      total: asFiniteNumber(income.total),
    },
  };
}

function emptyClaim(): EconomyV3CareCycleClaim {
  return {
    claimed: false,
    claimedAt: null,
    xp: 0,
    treeGrowth: 0,
    income: { base: 0, bonus: 0, total: 0 },
  };
}

function normalizeClaim(raw: unknown): EconomyV3CareCycleClaim {
  if (!raw || typeof raw !== "object") return emptyClaim();
  const o = raw as Record<string, unknown>;
  const income =
    o.income && typeof o.income === "object"
      ? (o.income as Record<string, unknown>)
      : {};
  return {
    claimed: asBool(o.claimed),
    claimedAt: asNullableString(o.claimedAt),
    xp: floorNonNeg(o.xp),
    treeGrowth: floorNonNeg(o.treeGrowth),
    income: {
      base: asFiniteNumber(income.base),
      bonus: asFiniteNumber(income.bonus),
      total: asFiniteNumber(income.total),
    },
  };
}

function normalizeCareCycle(raw: unknown): EconomyV3CareCycleState {
  if (!raw || typeof raw !== "object") {
    return {
      startedAt: null,
      completedAt: null,
      finishedAt: null,
      status: null,
      holdExcess: false,
      allCompleted: false,
      readyToFinish: false,
      totalPresetSeconds: null,
      averageSkill: null,
      activities: {
        water: { completed: false, presetSeconds: null, skill: null },
        sun: { completed: false, presetSeconds: null, skill: null },
        fertilizer: { completed: false, presetSeconds: null, skill: null },
      },
      rewardPreview: emptyRewardPreview(),
      claim: emptyClaim(),
    };
  }
  const o = raw as Record<string, unknown>;
  const statusRaw = o.status;
  const status: EconomyV3CareCycleStatus | null =
    statusRaw === "in_progress" ||
    statusRaw === "ready" ||
    statusRaw === "finished"
      ? statusRaw
      : null;
  const acts =
    o.activities && typeof o.activities === "object"
      ? (o.activities as Record<string, unknown>)
      : {};
  const totalPreset =
    o.totalPresetSeconds == null || o.totalPresetSeconds === ""
      ? null
      : floorNonNeg(o.totalPresetSeconds);
  const avgSkill =
    o.averageSkill == null || o.averageSkill === ""
      ? null
      : (() => {
          const n = Number(o.averageSkill);
          if (!Number.isFinite(n)) return null;
          return Math.min(1, Math.max(0, n));
        })();
  return {
    startedAt: asNullableString(o.startedAt),
    completedAt: asNullableString(o.completedAt),
    finishedAt: asNullableString(o.finishedAt),
    status,
    holdExcess: asBool(o.holdExcess),
    allCompleted: asBool(o.allCompleted),
    readyToFinish: asBool(o.readyToFinish),
    totalPresetSeconds: totalPreset,
    averageSkill: avgSkill,
    activities: {
      water: normalizeActivityResult(acts.water),
      sun: normalizeActivityResult(acts.sun),
      fertilizer: normalizeActivityResult(acts.fertilizer),
    },
    rewardPreview: normalizeRewardPreview(o.rewardPreview),
    claim: normalizeClaim(o.claim),
  };
}

function normalizeGeneration(raw: unknown): EconomyV3GenerationState {
  if (!raw || typeof raw !== "object") {
    return {
      anchorAt: null,
      progress: 0,
      freeProgress: 0,
      frozenAt: null,
      insuranceDeadlineAt: null,
      firstTransferredRoot: null,
      transferredRoots: [],
      secondsUntilNextWholeSecond: null,
      nextWholeSecondAt: null,
      cycleDurationSeconds: null,
      rrCursor: 0,
      nextRoot: "water",
      accumulating: false,
    };
  }
  const o = raw as Record<string, unknown>;
  const progress = asFiniteNumber(o.progress);
  const transferredRaw = Array.isArray(o.transferredRoots)
    ? o.transferredRoots
    : [];
  const transferredRoots = transferredRaw
    .map(parseRootKind)
    .filter((k): k is EconomyV3RootKind => k != null);
  const until = o.secondsUntilNextWholeSecond;
  const cycleDur = o.cycleDurationSeconds;
  const rrRaw = o.rrCursor;
  const rrCursor =
    rrRaw == null || rrRaw === ""
      ? 0
      : Number.isFinite(Number(rrRaw))
        ? ((Math.trunc(Number(rrRaw)) % 3) + 3) % 3
        : 0;
  const nextRootParsed = parseRootKind(o.nextRoot);
  const nextRootFromCursor: EconomyV3RootKind =
    rrCursor === 1 ? "sun" : rrCursor === 2 ? "fertilizer" : "water";
  return {
    anchorAt: asNullableString(o.anchorAt),
    progress:
      Number.isFinite(progress) && progress >= 0 && progress < 1 ? progress : 0,
    freeProgress: (() => {
      const raw = asFiniteNumber(o.freeProgress);
      return Number.isFinite(raw) && raw >= 0 && raw < 1 ? raw : 0;
    })(),
    rrCursor,
    nextRoot: nextRootParsed ?? nextRootFromCursor,
    frozenAt: asNullableString(o.frozenAt),
    insuranceDeadlineAt: asNullableString(o.insuranceDeadlineAt),
    firstTransferredRoot: parseRootKind(o.firstTransferredRoot),
    transferredRoots,
    secondsUntilNextWholeSecond:
      until == null || until === ""
        ? null
        : Number.isFinite(Number(until))
          ? Number(until)
          : null,
    nextWholeSecondAt: asNullableString(o.nextWholeSecondAt),
    cycleDurationSeconds:
      cycleDur == null || cycleDur === ""
        ? null
        : Number.isFinite(Number(cycleDur)) && Number(cycleDur) > 0
          ? Number(cycleDur)
          : null,
    accumulating: asBool(o.accumulating),
    objectProgress: normalizeObjectCycleProgress(o.objectProgress),
  };
}

function normalizeObjectCycleProgress(
  raw: unknown,
): EconomyV3GenerationState["objectProgress"] {
  if (!raw || typeof raw !== "object") return undefined;
  const row = raw as Record<string, unknown>;
  if (row.water == null || row.sun == null || row.fertilizer == null) {
    return undefined;
  }
  const fraction = (value: unknown): number => {
    const n = asFiniteNumber(value);
    return Number.isFinite(n) && n >= 0 && n < 1 ? n : 0;
  };
  return {
    water: fraction(row.water),
    sun: fraction(row.sun),
    fertilizer: fraction(row.fertilizer),
  };
}

function emptyExcessGate(): EconomyV3ExcessGateState {
  return {
    ordinaryFull: false,
    rootsFull: false,
    reservesFull: { water: false, sun: false, fertilizer: false },
    generatingExcess: false,
  };
}

function normalizeCycleDurationDelta(raw: unknown): number | null {
  if (raw == null || raw === "") return null;
  const value = Math.trunc(Number(raw));
  return Number.isFinite(value) ? value : null;
}

function normalizeCycleDurationDeltas(
  raw: unknown,
): EconomyV3RootsState["cycleDurationDeltas"] {
  const o =
    raw != null && typeof raw === "object"
      ? (raw as Record<string, unknown>)
      : {};
  return {
    tree: normalizeCycleDurationDelta(o.tree),
    storage: normalizeCycleDurationDelta(o.storage),
    juice: normalizeCycleDurationDelta(o.juice),
  };
}

function emptyMetelkaCycle(): EconomyV3MetelkaCycleState {
  return {
    required: false,
    completedForCycle: false,
    transferLocked: false,
    careLocked: false,
    phase: "roots_accumulating",
  };
}

function normalizeExcessGate(raw: unknown): EconomyV3ExcessGateState {
  if (!raw || typeof raw !== "object") return emptyExcessGate();
  const o = raw as Record<string, unknown>;
  const rf =
    o.reservesFull && typeof o.reservesFull === "object"
      ? (o.reservesFull as Record<string, unknown>)
      : {};
  return {
    ordinaryFull: asBool(o.ordinaryFull),
    rootsFull: asBool(o.rootsFull),
    reservesFull: {
      water: asBool(rf.water),
      sun: asBool(rf.sun),
      fertilizer: asBool(rf.fertilizer),
    },
    generatingExcess: asBool(o.generatingExcess),
  };
}

function normalizeMetelkaCycle(raw: unknown): EconomyV3MetelkaCycleState {
  if (!raw || typeof raw !== "object") return emptyMetelkaCycle();
  const o = raw as Record<string, unknown>;
  const phaseRaw = typeof o.phase === "string" ? o.phase : "";
  const phase =
    phaseRaw === "roots_full_waiting_excess" ||
    phaseRaw === "metelka_available" ||
    phaseRaw === "metelka_active" ||
    phaseRaw === "metelka_pending_result" ||
    phaseRaw === "root_transfer_unlocked"
      ? phaseRaw
      : "roots_accumulating";
  return {
    required: asBool(o.required),
    completedForCycle: asBool(o.completedForCycle),
    transferLocked: asBool(o.transferLocked),
    careLocked: asBool(o.careLocked),
    phase,
  };
}

/**
 * Normalize server `game.v3Roots`. Missing / disabled → null.
 * Clamps seconds & dailyCap; does not invent Care/income math.
 */
export function normalizeEconomyV3RootsSnapshot(
  raw: EconomyV3RootsState | null | undefined | unknown,
): EconomyV3RootsState | null {
  if (raw == null || typeof raw !== "object") return null;
  const o = raw as Record<string, unknown>;
  if (o.enabled !== true && o.enabled !== "true") return null;

  const dailyCapSeconds = clampV3DailyCap(o.dailyCapSeconds);
  const basePresetSeconds = clampV3DailyCap(
    o.basePresetSeconds ?? dailyCapSeconds,
  );
  const activeDailyBonusSeconds = Math.min(
    5,
    Math.max(0, floorNonNeg(o.activeDailyBonusSeconds)),
  );
  const currentVisitDay = Math.max(
    1,
    Math.floor(
      typeof o.currentVisitDay === "number" && Number.isFinite(o.currentVisitDay)
        ? o.currentVisitDay
        : activeDailyBonusSeconds > 0
          ? activeDailyBonusSeconds
          : 1,
    ),
  );
  const effectivePresetSeconds = clampV3CapacitySecondsField(
    o.effectivePresetSeconds ??
      Math.min(
        V3_EFFECTIVE_CAPACITY_MAX,
        V3_DAILY_CAP_DEFAULT + activeDailyBonusSeconds,
      ),
  );
  const rootsRaw =
    o.roots && typeof o.roots === "object"
      ? (o.roots as Record<string, unknown>)
      : {};
  const reservesRaw =
    o.reserves && typeof o.reserves === "object"
      ? (o.reserves as Record<string, unknown>)
      : {};
  const availRaw =
    o.careAvailability && typeof o.careAvailability === "object"
      ? (o.careAvailability as Record<string, unknown>)
      : {};

  const revisionRaw = Math.trunc(Number(o.stateRevision));
  const stateRevision =
    Number.isFinite(revisionRaw) && revisionRaw >= 0 ? revisionRaw : 0;

  return {
    enabled: true,
    stateRevision,
    dailyCapSeconds,
    basePresetSeconds,
    activeDailyBonusSeconds,
    currentVisitDay,
    effectivePresetSeconds,
    dayKey: asNullableString(o.dayKey),
    roots: {
      water: normalizeRootState(rootsRaw.water),
      sun: normalizeRootState(rootsRaw.sun),
      fertilizer: normalizeRootState(rootsRaw.fertilizer),
    },
    reserves: {
      water: normalizeReserve(reservesRaw.water, effectivePresetSeconds),
      sun: normalizeReserve(reservesRaw.sun, effectivePresetSeconds),
      fertilizer: normalizeReserve(
        reservesRaw.fertilizer,
        effectivePresetSeconds,
      ),
    },
    careAvailability: {
      water: normalizeCareAvailability(availRaw.water),
      sun: normalizeCareAvailability(availRaw.sun),
      fertilizer: normalizeCareAvailability(availRaw.fertilizer),
    },
    careSession: normalizeCareSession(o.careSession),
    careCycle: normalizeCareCycle(o.careCycle),
    generation: normalizeGeneration(o.generation),
    excessGate: normalizeExcessGate(o.excessGate),
    metelkaCycle: normalizeMetelkaCycle(o.metelkaCycle),
    cycleDurationDeltas: normalizeCycleDurationDeltas(o.cycleDurationDeltas),
  };
}

/**
 * Adopt a capital-change caption only from a newer committed revision.
 * An older response keeps the caption that is already on screen.
 */
export function applyCycleDurationDeltaCommit(
  state: UserState,
  commit: CycleDurationDeltaCommit | null | undefined,
): UserState {
  const current = state.game.v3Roots;
  if (commit == null || current == null) return state;
  const revision = Math.trunc(Number(commit.stateRevision));
  if (!Number.isFinite(revision)) return state;
  const currentRevision = economyV3StateRevision(current);
  if (currentRevision != null && !(revision > currentRevision)) return state;
  return {
    ...state,
    game: {
      ...state.game,
      v3Roots: {
        ...current,
        stateRevision: revision,
        cycleDurationDeltas: {
          tree: normalizeCycleDurationDelta(commit.cycleDurationDeltas?.tree),
          storage: normalizeCycleDurationDelta(
            commit.cycleDurationDeltas?.storage,
          ),
          juice: normalizeCycleDurationDelta(commit.cycleDurationDeltas?.juice),
        },
      },
    },
  };
}

export function normalizeEconomyV3AutoTransfer(
  raw: EconomyV3AutoTransferPublic | null | undefined | unknown,
): EconomyV3AutoTransferPublic | null {
  if (raw == null || typeof raw !== "object") return null;
  const o = raw as Record<string, unknown>;
  if (o.applied !== true && o.applied !== "true") return null;
  const rootsRaw = Array.isArray(o.roots) ? o.roots : [];
  const roots = rootsRaw
    .map(parseRootKind)
    .filter((k): k is EconomyV3RootKind => k != null);
  const accepted =
    o.acceptedByRoot && typeof o.acceptedByRoot === "object"
      ? (o.acceptedByRoot as Record<string, unknown>)
      : {};
  const discarded =
    o.discardedByRoot && typeof o.discardedByRoot === "object"
      ? (o.discardedByRoot as Record<string, unknown>)
      : {};
  const acceptedByRoot: Partial<Record<EconomyV3RootKind, number>> = {};
  const discardedByRoot: Partial<Record<EconomyV3RootKind, number>> = {};
  for (const k of V3_ROOT_KINDS) {
    if (accepted[k] != null) acceptedByRoot[k] = asFiniteNumber(accepted[k]);
    if (discarded[k] != null) discardedByRoot[k] = asFiniteNumber(discarded[k]);
  }
  return {
    applied: true,
    at: asNullableString(o.at) ?? "",
    roots,
    acceptedByRoot,
    discardedByRoot,
  };
}

/** Milliseconds of `generation.anchorAt`. The energy clock, not a state version. */
export function economyV3AnchorMs(
  snapshot: EconomyV3RootsState | null | undefined,
): number | null {
  const raw = snapshot?.generation?.anchorAt;
  if (raw == null || raw === "") return null;
  const ms = Date.parse(raw);
  return Number.isFinite(ms) ? ms : null;
}

/** Committed `stateRevision`, or null when this snapshot was stored before versioning. */
export function economyV3StateRevision(
  snapshot: EconomyV3RootsState | null | undefined,
): number | null {
  if (snapshot == null) return null;
  const raw = snapshot.stateRevision;
  if (typeof raw !== "number" || !Number.isFinite(raw)) return null;
  const revision = Math.trunc(raw);
  return revision >= 0 ? revision : null;
}

/**
 * Whether `incoming` may replace `current`.
 *
 * Order is `stateRevision`: each committed game_state write gets the next
 * number, including finish, «Уход», and tutorial updates that keep the
 * generation clock still. Equal revisions are the same commit and do not apply.
 */
export function economyV3SnapshotSupersedes(
  current: EconomyV3RootsState | null | undefined,
  incoming: EconomyV3RootsState | null | undefined,
): boolean {
  if (incoming == null) return false;
  const currentRev = economyV3StateRevision(current);
  const incomingRev = economyV3StateRevision(incoming);
  if (current == null || currentRev == null) return true;
  if (incomingRev == null) return false;
  return incomingRev > currentRev;
}

/** Merge normalized v3 snapshot (+ optional one-shot autoTransfer) into UserState. */
export function applyEconomyV3RootsToState(
  state: UserState,
  v3Roots: EconomyV3RootsState | null | undefined,
  v3AutoTransfer?: EconomyV3AutoTransferPublic | null,
): UserState {
  if (v3Roots == null) {
    if (economyV3StateRevision(state.game.v3Roots) != null) return state;
    if (state.game.v3Roots == null && v3AutoTransfer === undefined) return state;
  } else if (!economyV3SnapshotSupersedes(state.game.v3Roots, v3Roots)) {
    return state;
  }
  return {
    ...state,
    game: {
      ...state.game,
      v3Roots: v3Roots ?? null,
      ...(v3AutoTransfer !== undefined
        ? { v3AutoTransfer: v3AutoTransfer ?? null }
        : {}),
    },
  };
}

/** Apply raw server game.v3Roots / v3AutoTransfer via normalize + commit-friendly merge. */
export function applyEconomyV3FromServerGame(
  state: UserState,
  game:
    | {
        v3Roots?: EconomyV3RootsState | null;
        v3AutoTransfer?: EconomyV3AutoTransferPublic | null;
        warehouse?: import("./warehouse").WarehousePublicState | null;
      }
    | null
    | undefined,
): UserState {
  if (!game) return state;
  const hasRoots = Object.prototype.hasOwnProperty.call(game, "v3Roots");
  const hasAuto = Object.prototype.hasOwnProperty.call(game, "v3AutoTransfer");
  const hasWarehouse = Object.prototype.hasOwnProperty.call(game, "warehouse");
  if (!hasRoots && !hasAuto && !hasWarehouse) return state;
  const normalizedRoots = hasRoots
    ? normalizeEconomyV3RootsSnapshot(game.v3Roots)
    : undefined;
  const acceptEnergy = !hasRoots
    ? true
    : normalizedRoots == null
      ? economyV3StateRevision(state.game.v3Roots) == null
      : economyV3SnapshotSupersedes(state.game.v3Roots, normalizedRoots);
  const next: UserState = {
    ...state,
    game: {
      ...state.game,
      ...(hasRoots && acceptEnergy
        ? { v3Roots: normalizedRoots ?? null }
        : {}),
      ...(hasAuto && acceptEnergy
        ? {
            v3AutoTransfer: normalizeEconomyV3AutoTransfer(game.v3AutoTransfer),
          }
        : {}),
    },
  };
  return hasWarehouse ? applyWarehouseToState(next, game.warehouse) : next;
}

/** Compact DEV readout from a normalized snapshot (null when disabled). */
export type EconomyV3DebugReadout = {
  enabled: true;
  effectivePresetSeconds: number;
  currentVisitDay: number;
  activeDailyBonusSeconds: number;
  basePresetSeconds: number;
  waterRootSeconds: number;
  sunRootSeconds: number;
  fertilizerRootSeconds: number;
  waterReserveSeconds: number;
  sunReserveSeconds: number;
  fertilizerReserveSeconds: number;
  frozen: boolean;
  accumulating: boolean;
  careCycleStatus: EconomyV3CareCycleStatus | null;
  /** Server excessGate — read-only. */
  ordinaryFull: boolean;
  rootsFull: boolean;
  generatingExcess: boolean;
  /** From server v2Excess.excessAvailable — read-only. */
  excessAvailable: boolean;
  metelkaRequired: boolean;
  metelkaPhase: EconomyV3RootsState["metelkaCycle"]["phase"] | null;
  /** Object K at snapshot time: water←juice, sun←tree, fertilizer←storage. */
  farmK: { water: number; sun: number; fertilizer: number };
  origins: {
    water: EconomyV3EnergyOrigin;
    sun: EconomyV3EnergyOrigin;
    fertilizer: EconomyV3EnergyOrigin;
  };
};

export function economyV3DebugReadout(
  snap: EconomyV3RootsState | null | undefined,
  excess?: { excessAvailable?: boolean } | null,
  farmCapital?: { juice?: number; tree?: number; storage?: number } | null,
): EconomyV3DebugReadout | null {
  if (!snap || snap.enabled !== true) return null;
  const effectivePresetSeconds =
    snap.effectivePresetSeconds ??
    snap.roots.water.capacitySeconds ??
    snap.dailyCapSeconds;
  const basePresetSeconds =
    snap.basePresetSeconds ?? snap.dailyCapSeconds ?? effectivePresetSeconds;
  const activeDailyBonusSeconds = Math.max(
    0,
    Math.min(
      5,
      typeof snap.activeDailyBonusSeconds === "number"
        ? snap.activeDailyBonusSeconds
        : Math.max(0, effectivePresetSeconds - basePresetSeconds),
    ),
  );
  const currentVisitDay = Math.max(
    1,
    typeof snap.currentVisitDay === "number" &&
      Number.isFinite(snap.currentVisitDay)
      ? Math.floor(snap.currentVisitDay)
      : Math.max(1, activeDailyBonusSeconds),
  );
  return {
    enabled: true,
    effectivePresetSeconds,
    currentVisitDay,
    activeDailyBonusSeconds,
    basePresetSeconds,
    waterRootSeconds: snap.roots.water.seconds,
    sunRootSeconds: snap.roots.sun.seconds,
    fertilizerRootSeconds: snap.roots.fertilizer.seconds,
    waterReserveSeconds: snap.reserves.water.seconds,
    sunReserveSeconds: snap.reserves.sun.seconds,
    fertilizerReserveSeconds: snap.reserves.fertilizer.seconds,
    frozen: snap.generation.frozenAt != null,
    accumulating: snap.generation.accumulating,
    careCycleStatus: snap.careCycle.status,
    ordinaryFull: snap.excessGate?.ordinaryFull === true,
    rootsFull: snap.excessGate?.rootsFull === true,
    generatingExcess: snap.excessGate?.generatingExcess === true,
    excessAvailable: excess?.excessAvailable === true,
    metelkaRequired: snap.metelkaCycle?.required === true,
    metelkaPhase: snap.metelkaCycle?.phase ?? null,
    farmK: {
      water: Math.max(0, Number(farmCapital?.juice) || 0),
      sun: Math.max(0, Number(farmCapital?.tree) || 0),
      fertilizer: Math.max(0, Number(farmCapital?.storage) || 0),
    },
    origins: {
      water: originReadoutFromBank(
        snap.roots.water.origin,
        snap.roots.water.seconds,
      ),
      sun: originReadoutFromBank(snap.roots.sun.origin, snap.roots.sun.seconds),
      fertilizer: originReadoutFromBank(
        snap.roots.fertilizer.origin,
        snap.roots.fertilizer.seconds,
      ),
    },
  };
}
