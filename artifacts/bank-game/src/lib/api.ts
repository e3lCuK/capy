// API client — thin wrapper around fetch for game endpoints
import { localCalendarDateISO } from "@/lib/engine";

const BASE = "/api";

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const { headers: extraHeaders, ...restOptions } = options ?? {};
  const res = await fetch(`${BASE}${path}`, {
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      ...(extraHeaders as Record<string, string> ?? {}),
    },
    ...restOptions,
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw Object.assign(new Error(body.error || `HTTP ${res.status}`), {
      status: res.status,
      code: body.code,
    });
  }
  return res.json();
}

export interface AuthUser {
  id: number;
  username: string;
  nickname: string;
  email?: string | null;
}

export interface GameStateResponse {
  exists: boolean;
  balances?: {
    balance: number;
    vaultBalance?: number;
    farmCapital?: {
      safe: number;
      tree: number;
      storage: number;
      juice: number;
      cleaner: number;
      total: number;
    };
    earned: number;
    totalDaysEarned: number;
    startDate: number;
  };
  game?: {
    lastSessionTime: number | null;
    sessionInProgress: boolean;
    water: boolean;
    sun: boolean;
    fertilizer: boolean;
    streakDays: number;
    missedSessions: number;
    pendingBaseReward: number;
    pendingBonusReward: number;
    /** Separate Metelka pending reward (not Care claimAll). */
    metelkaPendingReward?: {
      active: boolean;
      baseAmount: number;
      bonusAmount: number;
      totalAmount: number;
      xpAmount: number;
      createdAt: number | null;
      claimToken: string | null;
      claimedAt: number | null;
      clearedCount?: number | null;
    };
    pendingStoredSessions: number;
    treeGrowthMM: number;
    treeGrowthRemainder: number;
    /** Persisted development stage 1–5. Not derived live from mm. */
    treeStage?: number;
    /** Leftover Apple Progress toward the next whole apple [0, 100). */
    appleProgress?: number;
    warehouse?: import("@/lib/warehouse").WarehousePublicState;
    factory?: import("@/lib/juiceProduction").FactoryPublicState;
    playerXP: number;
    playerLevel: number;
    xpHistory?: import("@/lib/engine").XpHistoryEntry[];
    totalApples?: number;
    purchasedItems?: string[];
    tutorialDone?: boolean;
    sproutPlanted?: boolean;
    /** Server marks. A browser speech index is not a right to these rewards. */
    tutorialWarehouseLessonAt?: string | null;
    tutorialSunCatchReadyAt?: string | null;
    tutorialSunRewardAt?: string | null;
    tutorialWaterRewardReadyAt?: string | null;
    tutorialWaterRewardAt?: string | null;
    v2EnergySeconds?: number;
    v2EnergyAnchorAt?: number | null;
    /** Economy v2 Care cycle snapshot. */
    v2Care?: EconomyV2CareStateResponse;
    /** Root maturation (ready mask). Collected bank is v2EnergySeconds. */
    v2Roots?: EconomyV2RootsState;
    /** Excess beyond ordinary 60-capacity (t_excess). */
    v2Excess?: EconomyV2ExcessState;
    v2Freshness?: number;
    v2IncomeAnchorAt?: number | null;
    /**
     * Economy v3 parallel roots snapshot — omitted when feature flag is off.
     * Nested careCycle includes rewardPreview + claim.
     */
    v3Roots?: EconomyV3RootsState;
    /** One-shot auto-transfer metadata for this GET only (not persisted). */
    v3AutoTransfer?: EconomyV3AutoTransferPublic;
    /** Legacy v1 scores. */
    sessionWaterScore?: number;
    sessionSunScore?: number;
    sessionFertilizerScore?: number;
  };
  history?: {
    amount: number;
    type:
      | "base"
      | "bonus"
      | "tutorial"
      | "metelka"
      | "excess"
      | "excess_base"
      | "excess_bonus"
      | string;
    date: string;
    /** tree, storage, juice, yard, or tutorial. Absent on older rows. */
    source?: string | null;
  }[];
  /** Server SoT: income for one completed mini-game by duration preset. */
  incomeByPreset?: Array<{
    presetSeconds: number;
    income: number;
    base: number;
    bonus: number;
  }>;
}

export type EconomyV2CareActivity = "water" | "sun" | "fertilizer";

/** Economy v3 root kinds (same labels as Care activities). */
export type EconomyV3RootKind = "water" | "sun" | "fertilizer";

export interface EconomyV3EnergyOrigin {
  freeSeconds: number;
  backedSeconds: number;
  portions: { seconds: number; sourceK: number }[];
}

export interface EconomyV3EnergySpendSnapshot {
  totalSeconds: number;
  freeSeconds: number;
  backedSeconds: number;
  portions: { seconds: number; sourceK: number }[];
}

export interface EconomyV3RootState {
  seconds: number;
  fullSegments: number;
  partialSegmentSeconds: number;
  capacitySeconds: number;
  fillFraction: number;
  playableFromRoot: boolean;
  transferred: boolean;
  frozen: boolean;
  origin?: EconomyV3EnergyOrigin;
}

export interface EconomyV3ActivityReserve {
  seconds: number;
  capacitySeconds: number;
  playable: boolean;
  origin?: EconomyV3EnergyOrigin;
}

export interface EconomyV3CareAvailabilityEntry {
  reserveSeconds: number;
  playable: boolean;
  maxPresetSeconds: number;
}

export type EconomyV3CareActivityStatus = "active" | "completed";

export interface EconomyV3CareActivityResourceCounts {
  apples: number;
  juice: number;
  gears: number;
}

/** Exact reward of one completed activity. Absent on older sessions. */
export interface EconomyV3CareActivityResult {
  version: 1;
  activity: EconomyV3RootKind;
  presetSeconds: number;
  skill: number;
  xp: number;
  income: { base: number; bonus: number; total: number };
  produced: EconomyV3CareActivityResourceCounts;
  stored: EconomyV3CareActivityResourceCounts;
  discarded: EconomyV3CareActivityResourceCounts;
  progress: { apple: number; gear: number; juice: number };
  treeGrowthAwarded: number;
  treeGrowthRemainder: number;
  playerXp: number;
  playerLevel: number;
}

export interface EconomyV3CareSessionState {
  active: boolean;
  activity: EconomyV3RootKind | null;
  presetSeconds: number | null;
  startedAt: string | null;
  finishedAt: string | null;
  status: EconomyV3CareActivityStatus | null;
  skill: number | null;
  energySnapshot?: EconomyV3EnergySpendSnapshot | null;
  /** Completed-session reward. Null when the server has no snapshot. */
  result?: EconomyV3CareActivityResult | null;
}

export type EconomyV3CareCycleStatus = "in_progress" | "ready" | "finished";

export interface EconomyV3CareCycleActivityResult {
  completed: boolean;
  presetSeconds: number | null;
  skill: number | null;
}

export interface EconomyV3CareRewardPreview {
  available: boolean;
  xp: number;
  apples: number;
  appleProgressAfter?: number;
  treeStage?: number;
  treeGrowth: number;
  income: {
    base: number;
    bonus: number;
    total: number;
  };
}

export interface EconomyV3CareCycleClaim {
  claimed: boolean;
  claimedAt: string | null;
  xp: number;
  treeGrowth: number;
  income: {
    base: number;
    bonus: number;
    total: number;
  };
}

export interface EconomyV3CareCycleState {
  startedAt: string | null;
  completedAt: string | null;
  finishedAt: string | null;
  status: EconomyV3CareCycleStatus | null;
  /** Capacity-path Care: keep financial excess while activities spend energy. */
  holdExcess?: boolean;
  allCompleted: boolean;
  readyToFinish: boolean;
  totalPresetSeconds: number | null;
  averageSkill: number | null;
  activities: Record<EconomyV3RootKind, EconomyV3CareCycleActivityResult>;
  rewardPreview: EconomyV3CareRewardPreview;
  claim: EconomyV3CareCycleClaim;
}

export interface EconomyV3GenerationState {
  anchorAt: string | null;
  progress: number;
  /** Fractional T(0) progress for K = 0 objects; independent of gold Excess. */
  freeProgress?: number;
  /** Persisted round-robin cursor: 0=water, 1=sun, 2=fertilizer. */
  rrCursor?: number;
  /** Next root that will receive a generated unit (from rrCursor). */
  nextRoot?: EconomyV3RootKind | null;
  frozenAt: string | null;
  insuranceDeadlineAt: string | null;
  firstTransferredRoot: EconomyV3RootKind | null;
  transferredRoots: EconomyV3RootKind[];
  secondsUntilNextWholeSecond: number | null;
  /** Absolute ISO deadline for the current full energy-unit cycle. */
  nextWholeSecondAt?: string | null;
  /** Full cycle length in real seconds (`T(K)`); null when idle. */
  cycleDurationSeconds?: number | null;
  accumulating: boolean;
  /** Independent cycle fraction of the tree, warehouse and factory. */
  objectProgress?: {
    water: number;
    sun: number;
    fertilizer: number;
  };
}

/** Excess / Metelka gate from server (reserves + roots). */
export interface EconomyV3ExcessGateState {
  ordinaryFull: boolean;
  /** All three roots at capacity 25 — Metelka product gate. */
  rootsFull: boolean;
  reservesFull: Record<EconomyV3RootKind, boolean>;
  generatingExcess: boolean;
}

/** Roots-full → Metelka-before-transfer cycle (server). */
export interface EconomyV3MetelkaCycleState {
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
}

/** Public `game.v3Roots` when Economy v3 is enabled. */
export interface EconomyV3RootsState {
  enabled: true;
  /**
   * Monotonic order of the server write this snapshot came from.
   * Independent of `generation.anchorAt`. Normalize always sets it;
   * a missing value means the snapshot was stored before versioning.
   */
  stateRevision?: number;
  dailyCapSeconds: number;
  /** Same as dailyCapSeconds — shared base preset (5…25). */
  basePresetSeconds?: number;
  /** Visit streak bonus seconds (0…5). */
  activeDailyBonusSeconds?: number;
  /** 1-based visit day used for the daily preset bonus. */
  currentVisitDay?: number;
  /** One accumulator: min(25, 20 + visit bonus). */
  effectivePresetSeconds?: number;
  dayKey: string | null;
  roots: Record<EconomyV3RootKind, EconomyV3RootState>;
  reserves: Record<EconomyV3RootKind, EconomyV3ActivityReserve>;
  careAvailability: Record<EconomyV3RootKind, EconomyV3CareAvailabilityEntry>;
  careSession: EconomyV3CareSessionState;
  careCycle: EconomyV3CareCycleState;
  generation: EconomyV3GenerationState;
  excessGate: EconomyV3ExcessGateState;
  metelkaCycle: EconomyV3MetelkaCycleState;
  /**
   * Last confirmed full-cycle change, whole seconds.
   * Null until that object's capital changes.
   */
  cycleDurationDeltas?: {
    tree: number | null;
    storage: number | null;
    juice: number | null;
  };
}

export interface CycleDurationDeltaCommit {
  stateRevision: number;
  cycleDurationDeltas: {
    tree: number | null;
    storage: number | null;
    juice: number | null;
  };
}

/** One-shot insurance auto-transfer from GET /game/state (sibling of v3Roots). */
export interface EconomyV3AutoTransferPublic {
  applied: true;
  at: string;
  roots: EconomyV3RootKind[];
  acceptedByRoot: Partial<Record<EconomyV3RootKind, number>>;
  discardedByRoot: Partial<Record<EconomyV3RootKind, number>>;
}

export interface EconomyV2RootsState {
  readyMask: string;
  readyCount: number;
  generationProgress: number;
  secondsPerSection: number;
  secondsUntilNextSection: number | null;
  isFull: boolean;
  /** Shared bank+ready+progress capacity is full (server truth). */
  storageFull?: boolean;
  storageOccupied?: number;
  storageFree?: number;
  storageOverCapacity?: boolean;
}

/** Excess (t_excess) snapshot from GET /game/state — server formulas only. */
export interface EconomyV2ExcessWeb {
  id: string;
  x: number;
  y: number;
  size: number;
  rotation: number;
  kind?: "regular" | "special" | "base_income";
  type?: "regular" | "base_income" | "special";
  cleared?: boolean;
}

export interface EconomyV2ExcessSessionState {
  active: boolean;
  /** 2 = new model; null/1 = legacy. */
  version?: number | null;
  startedAt: number | null;
  sourceSeconds: number | null;
  sourceElapsedMs?: number | null;
  capital?: number | null;
  /** Snapshot of excess-base ledger at start (version=2). */
  baseIncome?: number | null;
  baseWebCleared?: boolean;
  baseWebCollectionMode?: "manual" | "automatic" | null;
  presetSeconds: number | null;
  rate: number | null;
  /** Regular Skill/XP webs only (excludes red base-income web). */
  webCount?: number | null;
  whiteWebCount?: number | null;
  layoutSeed?: number | null;
  clearedWebIds?: string[];
  clearedWebCount?: number;
  remainingWebCount?: number;
  specialWebId?: string | null;
  baseWebId?: string | null;
  specialCleared?: boolean;
  /** Version=2: cumulative raw bonus unlocked by white clears (not yet credited). */
  bonusRawUnlocked?: number | null;
  /** Version=2: integer XP already applied this session. */
  xpAwarded?: number | null;
  webs?: EconomyV2ExcessWeb[];
}

/** Version=2 clear payload — visual/raw shares from server (no local formulas). */
export interface EconomyV2ExcessRewardDelta {
  kind: "regular" | "base_income" | "progress";
  bonusRawDelta?: number;
  xpRawDelta?: number;
  clearedWhiteCount?: number;
  whiteWebCount?: number;
  cumulativeBonusRaw?: number;
  cumulativeXpRaw?: number;
  baseIncomeAmount?: number;
  collectionMode?: "manual" | "automatic";
}

export interface EconomyV2ExcessResultXp {
  max: number | null;
  raw: number | null;
  awarded: number | null;
  applied: boolean;
}

export interface EconomyV2ExcessResultIncomeBase {
  amount: number | null;
  collectionMode: "manual" | "automatic" | null;
  applied: boolean;
}

export interface EconomyV2ExcessResultIncomeBonus {
  gross: number | null;
  skill: number | null;
  paid: number | null;
  applied: boolean;
}

export interface EconomyV2ExcessResultIncomeTotal {
  paid: number | null;
  applied: boolean;
}

export interface EconomyV2ExcessResultIncome {
  available: boolean;
  reason?: "ok" | "missing_excess_elapsed_history" | "zero" | null;
  capital: number | null;
  excessElapsedMs: number | null;
  annualRate: number | null;
  gross: number | null;
  paymentFactor: number | null;
  paid: number | null;
  applied: boolean;
  base?: EconomyV2ExcessResultIncomeBase;
  bonus?: EconomyV2ExcessResultIncomeBonus;
  total?: EconomyV2ExcessResultIncomeTotal;
}

export interface EconomyV2ExcessResultState {
  available: boolean;
  sessionVersion?: number | null;
  finishedAt: number | null;
  reason: "time_expired" | "all_webs_cleared" | null;
  clearedCount: number | null;
  clearedWhiteCount?: number | null;
  webCount: number | null;
  whiteWebCount?: number | null;
  skill: number | null;
  sourceSeconds: number | null;
  presetSeconds: number | null;
  rate: number | null;
  xp?: EconomyV2ExcessResultXp;
  income?: EconomyV2ExcessResultIncome;
}

export interface EconomyV2ExcessState {
  excessSeconds: number;
  excessElapsedMs?: number;
  /** Accrued Care-rate base income for excess-period wall-clock (server ledger). */
  excessBaseIncome?: number;
  excessFinanciallyValid?: boolean;
  excessCycle: number;
  excessAvailable: boolean;
  /**
   * Live Metelka duration T(n) — derived from excessSeconds on server/client.
   * Not a DB column. Session freeze uses session.presetSeconds only.
   */
  excessPresetSeconds: number;
  excessRate: number;
  session?: EconomyV2ExcessSessionState;
  result?: EconomyV2ExcessResultState;
}

export interface EconomyV2RootsCollectResponse {
  collected: true;
  collectedSectionIndex: number;
  energySeconds: number;
  roots: EconomyV2RootsState;
}

export interface EconomyV2CareAllocationResponse {
  waterSeconds: number;
  sunSeconds: number;
  fertilizerSeconds: number;
  totalAllocatedSeconds: number;
}

export interface EconomyV2CareCompletedResponse {
  water: boolean;
  sun: boolean;
  fertilizer: boolean;
}

export interface EconomyV2CareScoresResponse {
  water: number | null;
  sun: number | null;
  fertilizer: number | null;
}

export interface EconomyV2CareStateResponse {
  inProgress: boolean;
  cycleId: string | null;
  allocation: EconomyV2CareAllocationResponse;
  completed: EconomyV2CareCompletedResponse;
  allCompleted: boolean;
  scores?: EconomyV2CareScoresResponse;
}

export interface EconomyV2CareStartResponse {
  cycleId: string;
  allocation: EconomyV2CareAllocationResponse;
  completed: EconomyV2CareCompletedResponse;
  allCompleted: boolean;
  energySeconds: number;
  scores?: EconomyV2CareScoresResponse;
}

export interface EconomyV2CareActivityResultPayload {
  skillScore: number;
  collected?: number;
  maximum?: number;
}

export interface EconomyV2CareActivityResponse {
  cycleId: string;
  activity: EconomyV2CareActivity;
  spentSeconds: number;
  energySeconds: number;
  skillScore: number;
  activityXp: number;
  totalCycleXp: number;
  cycleSkill: number;
  completed: EconomyV2CareCompletedResponse;
  allCompleted: boolean;
  sessionComplete: boolean;
  scores: EconomyV2CareScoresResponse;
  baseReward: number;
  bonusReward: number;
  pendingBaseReward: number;
  pendingBonusReward: number;
  /** Always 0 in Economy v2 income path. */
  pendingStoredSessions: number;
  /** @deprecated Not used for v2 money. */
  storedSessions?: number;
  xpGained: number;
  playerXp: number;
  playerLevel: number;
  freshness?: number;
  prevLevel?: number;
  newLevel?: number;
  levelUp?: boolean;
  xpHistory?: import("@/lib/engine").XpHistoryEntry[];
}

export interface EconomyV2CareFinishResponse {
  finished: true;
  energySeconds: number;
}

export interface AchievementClaimResult {
  success: boolean;
  rewardKind: import("@/lib/achievements").AchievementRewardKind;
  amount: number;
  applesAwarded: number;
  totalApples: number;
  warehouse?: import("@/lib/warehouse").WarehousePublicState;
}

export const api = {
  // Auth
  authMe: () => request<AuthUser>("/auth/me"),
  login: (username: string, password: string) =>
    request<AuthUser>("/auth/login", {
      method: "POST",
      body: JSON.stringify({ username, password }),
    }),
  register: (username: string, nickname: string, password: string) =>
    request<AuthUser>("/auth/register", {
      method: "POST",
      body: JSON.stringify({ username, nickname, password }),
    }),
  logout: () =>
    request<{ success: boolean }>("/auth/logout", { method: "POST" }),

  // Game
  /** Energy and account snapshot. Does not register a daily visit. */
  getState: () => request<GameStateResponse>("/game/state"),

  /**
   * Register the player’s local calendar day. Call only while the tab is
   * visible. The server ignores this unless recordVisit=1 and the date is
   * UTC today or UTC tomorrow.
   */
  recordVisibleVisit: () =>
    request<GameStateResponse>(
      `/game/state?recordVisit=1&visitDate=${encodeURIComponent(localCalendarDateISO())}`,
    ),

  initAccount: (startingCapital: number) =>
    request<{ success: boolean }>("/game/init", {
      method: "POST",
      body: JSON.stringify({ startingCapital }),
    }),

  /** Tutorial warehouse accelerator: fill the fertilizer cells to 25 seconds. */
  boostTutorialWarehouse: () =>
    request<{
      granted: true;
      alreadyPrepared: boolean;
      changed: boolean;
      rootsSeconds: Record<EconomyV3RootKind, number>;
      v3Roots: EconomyV3RootsState;
    }>("/game/tutorial/v3/warehouse-boost", { method: "POST" }),

  /** Tutorial yard: start Metelka after the rocket cells are collected. */
  startTutorialDvorishcheMetelka: () =>
    request<{
      excessSeconds: number;
      excess: EconomyV2ExcessState;
      session: EconomyV2ExcessSessionState;
    }>("/game/tutorial/v3/dvorishche-metelka", { method: "POST" }),

  /** Tutorial yard: stop the attempt. No payout and no cycle completion. */
  cancelTutorialDvorishcheMetelka: () =>
    request<{
      excessSeconds: number;
      excess: EconomyV2ExcessState;
      session: EconomyV2ExcessSessionState;
    }>("/game/tutorial/v3/dvorishche-metelka/cancel", { method: "POST" }),

  /** Tutorial factory accelerator: fill the water cells to 25 seconds. */
  boostTutorialFactory: () =>
    request<{
      granted: true;
      alreadyPrepared: boolean;
      changed: boolean;
      rootsSeconds: Record<EconomyV3RootKind, number>;
      v3Roots: EconomyV3RootsState;
    }>("/game/tutorial/v3/factory-boost", { method: "POST" }),

  /** Tutorial apple-tree accelerator: fill the sun cells to 25 seconds. */
  boostTutorialApple: () =>
    request<{
      granted: true;
      alreadyPrepared: boolean;
      changed: boolean;
      rootsSeconds: Record<EconomyV3RootKind, number>;
      v3Roots: EconomyV3RootsState;
    }>("/game/tutorial/v3/apple-boost", { method: "POST" }),

  /**
   * Stage 11. Finish the tutorial and zero accumulated energy once.
   * A repeat returns alreadyComplete and does not clear energy again.
   */
  completeV3FarmTutorial: () =>
    request<{
      completed: true;
      alreadyComplete: boolean;
    }>("/game/tutorial/v3/complete", { method: "POST" }),

  /** First-line restart: pull capital back into the safe and unplant the tree. */
  rewindAbandonedTutorial: () =>
    request<{
      rewound: true;
      alreadyReset: boolean;
      sproutPlanted: false;
      farmCapital: {
        safe: number;
        tree: number;
        storage: number;
        juice: number;
        cleaner: number;
        total: number;
      };
      balances: {
        balance: number;
        vaultBalance: number;
        earned: number;
      };
    }>("/game/tutorial/v3/rewind", { method: "POST" }),

  /** Tutorial: tap plant pad → unlock tree + underground. */
  plantTutorialSprout: () =>
    request<{
      planted: true;
      alreadyPlanted: boolean;
      sproutPlanted: true;
      balances: {
        balance: number;
        vaultBalance: number;
        earned: number;
      };
    }>("/game/tutorial/v3/plant-sprout", { method: "POST" }),

  /** Set one object's capital; vault and other objects rebalance. */
  assignFarmCapital: (input: {
    object: "safe" | "tree" | "storage" | "juice" | "cleaner";
    amount: number;
  }) =>
    request<{
      assigned: true;
      object: string;
      amount: number;
      farmCapital: {
        safe: number;
        tree: number;
        storage: number;
        juice: number;
        cleaner: number;
        total: number;
      };
      balances: {
        balance: number;
        vaultBalance: number;
        earned: number;
      };
      cycleDurationDelta?: CycleDurationDeltaCommit | null;
    }>("/game/farm-capital/assign", {
      method: "POST",
      body: JSON.stringify(input),
    }),

  /** Fill every free whole-apple slot from the warehouse. The server chooses the count. */
  fillFactory: () =>
    request<{
      moved: true;
      direction: "load";
      count: number;
      factory: import("@/lib/juiceProduction").FactoryPublicState;
      warehouse: import("@/lib/warehouse").WarehousePublicState;
    }>("/game/factory/fill", {
      method: "POST",
      body: JSON.stringify({}),
    }),

  /** Move a chosen whole-apple count from the warehouse into the factory. */
  loadFactoryApples: (count: number = 3) =>
    request<{
      moved: true;
      direction: "load";
      count: number;
      factory: import("@/lib/juiceProduction").FactoryPublicState;
      warehouse: import("@/lib/warehouse").WarehousePublicState;
    }>("/game/factory/load-apples", {
      method: "POST",
      body: JSON.stringify({ count }),
    }),

  /** Return 3 loaded apples from the factory buffer to the warehouse. */
  unloadFactoryApples: (count: number = 3) =>
    request<{
      moved: true;
      direction: "unload";
      count: number;
      factory: import("@/lib/juiceProduction").FactoryPublicState;
      warehouse: import("@/lib/warehouse").WarehousePublicState;
    }>("/game/factory/unload-apples", {
      method: "POST",
      body: JSON.stringify({ count }),
    }),

  /** Spend whole warehouse gears: 1 gear → +1 capacity. */
  useWarehouseGears: (count: number = 1) =>
    request<{
      used: true;
      spent: number;
      warehouse: import("@/lib/warehouse").WarehousePublicState;
    }>("/game/warehouse/use-gears", {
      method: "POST",
      body: JSON.stringify({ count }),
    }),

  /** Redistribute farm capital after tutorial (safe ↔ object). */
  transferFarmCapital: (input: {
    from: "safe" | "tree" | "storage" | "juice" | "cleaner";
    to: "safe" | "tree" | "storage" | "juice" | "cleaner";
    amount: number;
  }) =>
    request<{
      transferred: true;
      from: string;
      to: string;
      amount: number;
      farmCapital: {
        safe: number;
        tree: number;
        storage: number;
        juice: number;
        cleaner: number;
        total: number;
      };
      balances: {
        balance: number;
        vaultBalance: number;
        earned: number;
      };
      cycleDurationDelta?: CycleDurationDeltaCommit | null;
    }>("/game/farm-capital/transfer", {
      method: "POST",
      body: JSON.stringify(input),
    }),

  accrue: () =>
    request<{ accrued: number; days: number }>("/game/accrue", { method: "POST" }),

  startSession: () =>
    request<{ success: boolean }>("/game/session/start", { method: "POST" }),

  /**
   * Economy v2 Care — atomic spend + result + XP (+ pending rewards on 3rd).
   */
  startV2Care: () =>
    request<EconomyV2CareStartResponse>("/game/v2/care/start", { method: "POST" }),

  completeV2CareActivity: (
    cycleId: string,
    activity: EconomyV2CareActivity,
    result: EconomyV2CareActivityResultPayload,
  ) =>
    request<EconomyV2CareActivityResponse>("/game/v2/care/activity", {
      method: "POST",
      body: JSON.stringify({ cycleId, activity, result }),
    }),

  finishV2Care: (cycleId: string) =>
    request<EconomyV2CareFinishResponse>("/game/v2/care/finish", {
      method: "POST",
      body: JSON.stringify({ cycleId }),
    }),

  /** Collect one matured root section into the Care energy bank. */
  collectV2RootSection: (sectionIndex: number) =>
    request<EconomyV2RootsCollectResponse>("/game/v2/roots/collect", {
      method: "POST",
      body: JSON.stringify({ sectionIndex }),
    }),

  doAction: (action: "water" | "sun" | "fertilizer", skillScore?: number, count?: number) =>
    request<{
      success: boolean;
      sessionComplete: boolean;
      baseReward: number;
      bonusReward: number;
      storedSessions: number;
      xpGained?: number;
      newLevel?: number;
      prevLevel?: number;
      levelUp?: boolean;
      xpHistory?: import("@/lib/engine").XpHistoryEntry[];
    }>(
      "/game/session/action",
      { method: "POST", body: JSON.stringify({ action, skillScore, count }) },
    ),

  claim: (type: "base" | "bonus") =>
    request<{ success: boolean; amount: number; treeGrowthMM: number; treeGrowthRemainder: number }>(
      "/game/session/claim",
      { method: "POST", body: JSON.stringify({ type }) },
    ),

  claimAll: (
    applesCollected?: number,
    incomeObject?: "tree" | "storage" | "juice",
  ) =>
    request<{
      success: boolean;
      totalAmount: number;
      baseAmount: number;
      bonusAmount: number;
      treeGrowthMM: number;
      treeGrowthRemainder: number;
      applesCollected?: number;
      totalApples?: number;
      balance?: number;
      vaultBalance?: number;
      earned?: number;
      farmCapital?: {
        safe: number;
        tree: number;
        storage: number;
        juice: number;
        cleaner: number;
        total: number;
      };
      cycleDurationDelta?: CycleDurationDeltaCommit | null;
    }>(
      "/game/session/claimAll",
      {
        method: "POST",
        body: JSON.stringify({
          applesCollected: applesCollected ?? 0,
          incomeObject,
        }),
      },
    ),

  forgotPassword: (email: string) =>
    request<{ success: boolean }>("/auth/forgot-password", { method: "POST", body: JSON.stringify({ email }) }),

  resetPassword: (token: string, newPassword: string) =>
    request<{ success: boolean }>("/auth/reset-password", { method: "POST", body: JSON.stringify({ token, newPassword }) }),

  updateNickname: (nickname: string) =>
    request<AuthUser>("/auth/nickname", { method: "PATCH", body: JSON.stringify({ nickname }) }),

  updateEmail: (email: string) =>
    request<AuthUser>("/auth/email", { method: "PATCH", body: JSON.stringify({ email }) }),

  changePassword: (currentPassword: string, newPassword: string) =>
    request<{ success: boolean }>("/auth/password", { method: "PATCH", body: JSON.stringify({ currentPassword, newPassword }) }),

  getAchievements: () =>
    request<{
      counts: import("@/lib/achievements").AchievementCounts;
      claimed: string[];
      totalApples: number;
      warehouse?: { used: number; capacity: number };
    }>("/game/achievements"),

  claimAchievement: (id: string) =>
    request<AchievementClaimResult>(
      "/game/achievements/claim",
      { method: "POST", body: JSON.stringify({ id }) },
    ),

  getLeaderboard: () =>
    request<{ players: LeaderboardPlayer[] }>("/game/leaderboard"),

  // Debug (server endpoints available only outside production)
  debugAddXP: (xp: number) =>
    request<{ success: boolean; playerXP: number; playerLevel: number }>(
      "/game/debug/add-xp",
      { method: "POST", body: JSON.stringify({ xp }) },
    ),

  debugAddApples: (amount: number) =>
    request<{ success: boolean; totalApples: number }>(
      "/game/debug/add-apples",
      { method: "POST", body: JSON.stringify({ amount }) },
    ),

  debugAddSessions: () =>
    request<{ success: boolean; missedSessions: number }>(
      "/game/debug/add-sessions",
      { method: "POST" },
    ),

  resetProgress: () =>
    request<{ success: boolean }>("/game/reset-progress", { method: "DELETE" }),

  debugResetAll: () =>
    request<{ success: boolean }>("/game/debug/reset-all", { method: "DELETE" }),

  debugResetTutorial: () =>
    request<{ success: boolean }>("/game/debug/reset-tutorial", { method: "POST" }),

  /**
   * Dev-only: mutate Economy v2 stored energy (game seconds 0–60).
   * Backend gated by areDebugRoutesEnabled(); returns authoritative state.
   */
  debugEconomyV2Energy: (body: { deltaSeconds?: number; setSeconds?: number }) =>
    request<{
      success: boolean;
      economyV2: {
        energySeconds: number;
        energyAnchorAt: number;
        lastSessionTime: number | null;
        missedSessions: number;
      };
      capacity?: {
        bankSeconds: number;
        readyCount: number;
        generationProgress: number;
        occupied: number;
        freeCapacity: number;
        storageFull: boolean;
        storageOverCapacity: boolean;
      };
      game: {
        v2EnergySeconds: number;
        v2EnergyAnchorAt: number;
        lastSessionTime: number | null;
        missedSessions: number;
        v2Roots: EconomyV2RootsState;
      };
    }>("/game/debug/economy-v2/energy", {
      method: "POST",
      body: JSON.stringify(body),
    }),

  /**
   * Dev-only: mutate server readyMask (reset / add free sections).
   * Does not change the Care energy bank. Backend gated by areDebugRoutesEnabled().
   */
  debugEconomyV2Roots: (
    body: { action: "reset" } | { action: "add"; count: number },
  ) =>
    request<{
      success: boolean;
      readyMask: string;
      readyCount: number;
      generationProgress: number;
      energySeconds: number;
      anchorAt: number;
      roots: EconomyV2RootsState;
      game: {
        v2EnergySeconds: number;
        v2EnergyAnchorAt: number;
        v2Roots: EconomyV2RootsState;
      };
    }>("/game/debug/economy-v2/roots", {
      method: "POST",
      body: JSON.stringify(body),
    }),

  /**
   * Dev-only: mutate v2_excess_seconds / Metelka preset via min ledger /
   * or clear Metelka session fields (resetSession).
   * Backend gated by areDebugRoutesEnabled().
   *
   * addPresetSeconds: +N ledger seconds + fill v3 roots to capacity + natural elapsed.
   * Legacy: setPreset / setElapsed / add (raw ledger).
   */
  debugEconomyV2Excess: (
    body:
      | { action: "reset" }
      | { action: "addPresetSeconds"; seconds: number }
      | { action: "add"; seconds: number }
      | { action: "set"; seconds: number }
      | {
          action: "setPreset";
          presetSeconds: number;
          /** Omit → natural elapsed; 0 → zero-money test. */
          elapsedMs?: number;
        }
      | { action: "setElapsed"; elapsedMs: number }
      | { action: "setFinancial"; seconds: number; elapsedMs: number }
      | { action: "resetSession" },
  ) =>
    request<{
      success: boolean;
      excessSeconds: number;
      excessElapsedMs?: number;
      excess: EconomyV2ExcessState;
      capacitySeconds?: number;
      v3Roots?: EconomyV3RootsState;
      game: {
        v2Excess: EconomyV2ExcessState;
        v3Roots?: EconomyV3RootsState;
      };
    }>("/game/debug/economy-v2/excess", {
      method: "POST",
      body: JSON.stringify(body),
    }),

  /**
   * Dev-only: set/reset Economy v3 root + reserve seconds.
   * Requires ENABLE_ECONOMY_V3_ROOTS + debug routes. Does not touch Economy v2.
   */
  debugEconomyV3Roots: (
    body:
      | { action: "reset" }
      | {
          action?: "set";
          roots?: { water?: number; sun?: number; fertilizer?: number };
          reserves?: { water?: number; sun?: number; fertilizer?: number };
        }
      | {
          action: "add";
          roots?: { water?: number; sun?: number; fertilizer?: number };
          reserves?: { water?: number; sun?: number; fertilizer?: number };
        }
      | {
          action: "fillToCapacity";
          roots?: boolean;
          reserves?: boolean;
          /** Live FE financial elapsed — fill pins max(db, client). */
          clientExcessElapsedMs?: number;
        },
  ) =>
    request<{
      success: boolean;
      v3Roots: EconomyV3RootsState;
      capacitySeconds?: number;
      clamp?: {
        capacitySeconds: number;
        roots?: Partial<
          Record<
            EconomyV3RootKind,
            {
              requestedSeconds: number;
              appliedSeconds: number;
              capacitySeconds: number;
              clamped: boolean;
            }
          >
        >;
        reserves?: Partial<
          Record<
            EconomyV3RootKind,
            {
              requestedSeconds: number;
              appliedSeconds: number;
              capacitySeconds: number;
              clamped: boolean;
            }
          >
        >;
        addRoots?: Partial<
          Record<
            EconomyV3RootKind,
            {
              requestedAddition: number;
              appliedAddition: number;
              discardedDebugAddition: number;
              beforeSeconds: number;
              afterSeconds: number;
              capacitySeconds: number;
            }
          >
        >;
        addReserves?: Partial<
          Record<
            EconomyV3RootKind,
            {
              requestedAddition: number;
              appliedAddition: number;
              discardedDebugAddition: number;
              beforeSeconds: number;
              afterSeconds: number;
              capacitySeconds: number;
            }
          >
        >;
      };
      game: { v3Roots: EconomyV3RootsState; v2Excess?: EconomyV2ExcessState };
      excess?: EconomyV2ExcessState;
      excessElapsedMs?: number;
    }>("/game/debug/economy-v3/roots", {
      method: "POST",
      body: JSON.stringify(body),
    }),

  /**
   * Dev-only: mint free or capital-backed energy origin into a v3 root.
   * Default +1 game-second. Backend is the source of truth for sourceK.
   */
  debugEconomyV3EnergyOrigin: (body: {
    action: "addFreeEnergy" | "addBackedEnergy";
    kind: EconomyV3RootKind;
    seconds?: number;
  }) =>
    request<{
      success: boolean;
      v3Roots: EconomyV3RootsState;
      kind: EconomyV3RootKind;
      action: "addFreeEnergy" | "addBackedEnergy";
      sourceK: number;
      requestedSeconds: number;
      appliedSeconds: number;
      origin: EconomyV3EnergyOrigin;
      farmK: { water: number; sun: number; fertilizer: number };
      clamp?: {
        requestedAddition: number;
        appliedAddition: number;
        discardedDebugAddition: number;
        beforeSeconds: number;
        afterSeconds: number;
        capacitySeconds: number;
      };
      game: { v3Roots: EconomyV3RootsState };
    }>("/game/debug/economy-v3/energy-origin", {
      method: "POST",
      body: JSON.stringify(body),
    }),

  /**
   * Start one Metelka (excess) attempt. Production route (auth required).
   * Freezes source/preset/rate; does not deduct excess.
   */
  startEconomyV2ExcessSession: () =>
    request<{
      excessSeconds: number;
      excess: EconomyV2ExcessState;
      session: EconomyV2ExcessSessionState;
    }>("/game/v2/excess/start", {
      method: "POST",
      body: JSON.stringify({}),
    }),

  /**
   * Clear one Metelka cobweb.
   * Version=2: record-only progress (moneyGained/xpGained = 0).
   * Legacy: per-click XP/money via reward.
   */
  clearEconomyV2ExcessWeb: (webId: string) =>
    request<{
      excessSeconds: number;
      excess: EconomyV2ExcessState;
      session: EconomyV2ExcessSessionState;
      clearedWebId: string;
      reward: {
        kind: "regular" | "special" | "base_income" | "progress";
        xpGained: number;
        moneyGained: number;
      };
      /** Version=2 only; null/absent for legacy. */
      rewardDelta?: EconomyV2ExcessRewardDelta | null;
      playerXp: number;
      playerLevel: number;
      balances: { balance: number; earned: number };
    }>("/game/v2/excess/webs/clear", {
      method: "POST",
      body: JSON.stringify({ webId }),
    }),

  /**
   * Finish Metelka (timer / all regular webs).
   * Version=2: writes separate metelkaPendingReward; deducts excess; clears session.
   * Does not credit balance / player_xp yet. Legacy: auto-collect special.
   */
  finishEconomyV2ExcessSession: () =>
    request<{
      excessSeconds: number;
      excessElapsedMs?: number;
      excess: EconomyV2ExcessState;
      result: EconomyV2ExcessResultState;
      playerXp: number;
      playerLevel: number;
      xpGained: number;
      balances: { balance: number; earned: number };
      moneyGained: number;
      finishReason: "time_expired" | "all_webs_cleared" | null;
      /** Ledger seconds deducted this finish (not a game preset T). */
      consumedExcessSeconds?: number;
      income?: {
        base: number;
        bonus: number;
        total: number;
      };
      pendingBaseReward?: number;
      pendingBonusReward?: number;
      automaticReward?: { baseIncomeAppliedNow: number };
      bonusIncomeAppliedNow?: number;
      metelkaPendingReward?: {
        active: boolean;
        baseAmount: number;
        bonusAmount: number;
        totalAmount: number;
        xpAmount: number;
        createdAt: number | null;
        claimToken: string | null;
        claimedAt: number | null;
        clearedCount?: number | null;
      };
    }>("/game/v2/excess/finish", {
      method: "POST",
      body: JSON.stringify({}),
    }),

  /**
   * Claim Metelka pending reward by claimToken.
   * Credits balance + XP + income_history; closes pending. No tree growth.
   */
  claimMetelkaPendingReward: (claimToken: string) =>
    request<{
      success: true;
      reward: {
        baseAmount: number;
        bonusAmount: number;
        totalAmount: number;
        xpAmount: number;
        claimedAt: number;
        claimToken: string;
      };
      moneyGained: number;
      xpGained: number;
      balances: { balance: number; vaultBalance?: number; earned: number };
      farmCapital?: {
        safe: number;
        tree: number;
        storage: number;
        juice: number;
        cleaner: number;
        total: number;
      };
      playerXp: number;
      playerLevel: number;
      metelkaPendingReward: {
        active: boolean;
        baseAmount: number;
        bonusAmount: number;
        totalAmount: number;
        xpAmount: number;
        createdAt: number | null;
        claimToken: string | null;
        claimedAt: number | null;
        clearedCount?: number | null;
      };
    }>("/game/v2/excess/metelka/claim", {
      method: "POST",
      body: JSON.stringify({ claimToken }),
    }),

  /**
   * Acknowledge finished Metelka result — legacy pending card / old pending v2.
   * New version=2 finishes settle in finish itself.
   */
  acknowledgeEconomyV2ExcessResult: () =>
    request<{
      excessSeconds: number;
      excessElapsedMs?: number;
      excess: EconomyV2ExcessState;
      result: EconomyV2ExcessResultState;
      balances: { balance: number; earned: number };
      paidIncomeApplied: number;
    }>("/game/v2/excess/result/acknowledge", {
      method: "POST",
      body: JSON.stringify({}),
    }),

  /**
   * Economy v3: transfer one finished root into its activity reserve.
   * Response includes fresh `v3Roots` for commitState (no UI yet).
   */
  transferV3Root: (root: EconomyV3RootKind) =>
    request<{
      transferred: true;
      root: EconomyV3RootKind;
      acceptedSeconds: number;
      discardedSeconds: number;
      v3Roots: EconomyV3RootsState;
      /** Settled excess ledger — apply so financial time does not roll back. */
      excess?: EconomyV2ExcessState;
      excessElapsedMs?: number;
      excessSeconds?: number;
    }>("/game/v3/roots/transfer", {
      method: "POST",
      body: JSON.stringify({ root }),
    }),

  /** Collect one energy cell into the reserve. The root stays open. */
  transferV3RootSegment: (
    root: EconomyV3RootKind,
    seconds?: number,
    preserveFertilizerRow?: boolean,
    preserveSunRow?: boolean,
  ) =>
    request<{
      transferred: true;
      root: EconomyV3RootKind;
      acceptedSeconds: number;
      discardedSeconds: number;
      v3Roots: EconomyV3RootsState;
      excess?: EconomyV2ExcessState;
      excessElapsedMs?: number;
      excessSeconds?: number;
    }>("/game/v3/roots/transfer", {
      method: "POST",
      body: JSON.stringify({
        root,
        segment: true,
        ...(seconds != null ? { seconds } : {}),
        ...(preserveFertilizerRow === true
          ? { preserveFertilizerRow: true }
          : {}),
        ...(preserveSunRow === true ? { preserveSunRow: true } : {}),
      }),
    }),

  /**
   * Economy v3 Care — start one activity (spends reserve on server).
   * Body presetSeconds must come from careAvailability[activity].maxPresetSeconds.
   */
  startV3CareActivity: (activity: EconomyV3RootKind, presetSeconds: number) =>
    request<{
      started: true;
      activity: EconomyV3RootKind;
      presetSeconds: number;
      spentSeconds: number;
      v3Roots: EconomyV3RootsState;
      factory?: import("@/lib/juiceProduction").FactoryPublicState;
    }>("/game/v3/care/start-activity", {
      method: "POST",
      body: JSON.stringify({ activity, presetSeconds }),
    }),

  /** Economy v3 Care — finish active activity with skill in [0, 1]. */
  finishV3CareActivity: (
    activity: EconomyV3RootKind,
    skill: number,
    /** Items caught — counted toward catch achievements (incl. tutorial). */
    count: number = 0,
    /**
     * Sent for the scripted sun and water lessons. The server does not treat
     * it as the right to the apple catch, the warehouse lesson, or the water.
     */
    fixedTutorialReward: boolean = false,
  ) =>
    request<{
      finished: true;
      alreadyCompleted: boolean;
      activity: EconomyV3RootKind;
      skill: number;
      /** Calculated into pending; not yet on balance. */
      income: {
        base: number;
        bonus: number;
        total: number;
        presetSeconds: number;
      };
      balances: { balance: number; earned: number };
      treeGrowthMM: number;
      pendingBaseReward: number;
      pendingBonusReward: number;
      xp: number;
      playerXp: number;
      playerLevel: number;
      v3Roots: EconomyV3RootsState;
      warehouse?: import("@/lib/warehouse").WarehousePublicState;
      factory?: import("@/lib/juiceProduction").FactoryPublicState;
      gearsAwarded?: number;
      gearProgressAwarded?: number;
      juiceAwarded?: number;
      juiceDiscarded?: number;
      juiceProgressAwarded?: number;
      /** Whole apples stored on this sun finish. */
      applesAwarded?: number;
      /** Whole apples produced and destroyed because the warehouse was full. */
      applesDiscarded?: number;
      /** Apple Progress 0–99 after this sun finish. */
      appleProgress?: number;
      /** Integer millimetres added on this sun finish. */
      treeGrowthAwarded?: number;
      treeGrowthRemainder?: number;
      tutorialWarehouseLessonAt?: string | null;
    }>("/game/v3/care/finish-activity", {
      method: "POST",
      body: JSON.stringify({
        activity,
        skill,
        count,
        ...(fixedTutorialReward ? { fixedTutorialReward: true } : {}),
      }),
    }),

  /** Economy v3 Care — clear completed transient session after result UI. */
  acknowledgeV3CareActivity: (activity: EconomyV3RootKind) =>
    request<{
      acknowledged: true;
      activity: EconomyV3RootKind;
      v3Roots: EconomyV3RootsState;
    }>("/game/v3/care/acknowledge-activity", {
      method: "POST",
      body: JSON.stringify({ activity }),
    }),

  /** Economy v3 Care — finish cycle after sun (shovel «Уход»). */
  finishV3CareCycle: () =>
    request<{
      finished: true;
      cycle: {
        status: "finished";
        finishedAt: string;
        totalPresetSeconds: number;
        averageSkill: number;
      };
      rewardPreview: EconomyV3CareRewardPreview;
      v3Roots: EconomyV3RootsState;
    }>("/game/v3/care/finish-cycle", {
      method: "POST",
      body: JSON.stringify({}),
    }),

  /** Economy v3 Care — claim cycle rewards (XP + Growth_mm; money stays pending). */
  claimV3CareCycle: () =>
    request<{
      claimed: true;
      alreadyClaimed: boolean;
      xp: number;
      income: { base: number; bonus: number; total: number };
      treeGrowth: number;
      playerXp: number;
      playerLevel: number;
      pendingBaseReward: number;
      pendingBonusReward: number;
      totalApples: number;
      apples?: number;
      appleProgress?: number;
      treeStage?: number;
      treeGrowthMm: number;
      treeGrowthRemainder: number;
      warehouse?: import("@/lib/warehouse").WarehousePublicState;
      v3Roots: EconomyV3RootsState;
    }>("/game/v3/care/claim-cycle", {
      method: "POST",
      body: JSON.stringify({}),
    }),

  /** Economy v3 Care — clear finished cycle after claim UI. */
  acknowledgeV3CareCycle: () =>
    request<{
      acknowledged: true;
      v3Roots: EconomyV3RootsState;
    }>("/game/v3/care/acknowledge-cycle", {
      method: "POST",
      body: JSON.stringify({}),
    }),

};

export interface LeaderboardPlayer {
  rank: number;
  nickname: string;
  xp: number;
  level: number;
  /** Distinct calendar days the player opened the game. */
  loginDays: number;
  lastSessionXp: number;
  isMe: boolean;
}
