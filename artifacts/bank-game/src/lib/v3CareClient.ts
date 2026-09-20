/**
 * Economy v3 Care client helpers: activity lifecycle + full cycle
 * (finish-cycle → rewardPreview → claim-cycle → acknowledge-cycle).
 */

import type {
  EconomyV2ExcessState,
  EconomyV3CareCycleState,
  EconomyV3CareRewardPreview,
  EconomyV3RootKind,
  EconomyV3RootsState,
} from "@/lib/api";
import {
  coerceV3CareSkill,
  computeEconomyV3TreeGrowth,
} from "@/lib/v3TreeGrowth";

/** Minimum reserve / preset seconds (matches server careAvailability). */
export const V3_CARE_PLAYABLE_MIN_SECONDS = 5;

/** Auto-press «Уход» shovel if the player never taps it (same 60s as apple auto-collect). */
export const CARE_SHOVEL_AUTO_PRESS_MS = 60_000;

/** Minigame reports skillScore 0…100. Missing / NaN → 0, never a hidden default. */
export function coerceMinigameSkillScore(scoreRaw: unknown): number {
  const n = typeof scoreRaw === "number" ? scoreRaw : Number(scoreRaw);
  if (!Number.isFinite(n)) return 0;
  return Math.min(100, Math.max(0, n));
}

/** Minigame reports skillScore 0…100; server expects skill in [0, 1]. */
export function minigameScoreToV3Skill(scoreRaw: unknown): number {
  return coerceMinigameSkillScore(scoreRaw) / 100;
}

/** XP = round(100 × T / 25 × Skill) — same as server computeV3ActivityXp. */
export function computeV3ActivityXp(
  presetSeconds: number,
  skill01: number,
): number {
  const T = Math.max(0, Number(presetSeconds) || 0);
  const skill = Number(skill01);
  const s = Number.isFinite(skill) ? Math.min(1, Math.max(0, skill)) : 0;
  return Math.max(0, Math.round(((100 * T) / 25) * s));
}

/**
 * Water / fertilizer XP for the shovel popup. Prefer the live session
 * (just finished); fall back to the cycle journal (F5).
 */
export function resolveV3ProductionActivityXp(input: {
  activity: EconomyV3RootKind;
  v3Roots: EconomyV3RootsState | null | undefined;
}): number {
  if (input.activity === "sun") return 0;
  const session = input.v3Roots?.careSession;
  const journal = input.v3Roots?.careCycle?.activities?.[input.activity];
  const fromSession = session?.activity === input.activity;
  const preset = fromSession
    ? Number(session?.presetSeconds ?? journal?.presetSeconds ?? 0)
    : Number(journal?.presetSeconds ?? 0);
  const skill = fromSession
    ? Number(session?.skill ?? journal?.skill ?? 0)
    : Number(journal?.skill ?? 0);
  return computeV3ActivityXp(preset, skill);
}

/** Server preset for start-activity — never invent locally. */
export function resolveV3CareStartPresetSeconds(
  activity: EconomyV3RootKind,
  v3Roots: EconomyV3RootsState,
): number | null {
  const max = v3Roots.careAvailability?.[activity]?.maxPresetSeconds;
  const n = typeof max === "number" ? max : Number(max);
  if (!Number.isInteger(n) || n < V3_CARE_PLAYABLE_MIN_SECONDS) return null;
  return n;
}

/** Transient session blocks starting another activity (active or awaiting ack). */
export function isV3CareSessionBlocking(
  v3Roots: EconomyV3RootsState | null | undefined,
): boolean {
  const s = v3Roots?.careSession;
  if (!s) return false;
  if (s.active === true) return true;
  if (s.status === "active" || s.status === "completed") return true;
  return false;
}

/**
 * Care blocked only while a Metelka session is running.
 * Excess waiting in the ledger does not lock Care (yard is a separate view).
 */
export function careBlockedByMetelka(input: {
  excess?: EconomyV2ExcessState | null;
  v3Roots?: EconomyV3RootsState | null;
}): boolean {
  if (input.v3Roots?.metelkaCycle?.careLocked === true) return true;
  if (input.excess?.session?.active === true) return true;
  return false;
}

export const CARE_BLOCKED_BY_METELKA_HINT = "Сначала уберите избыток";
export const ROOTS_COLLECTION_INCOMPLETE_HINT =
  "Сначала соберите энергию корня";

/**
 * Mid root-transfer (1st…2nd collect). Care is no longer blocked on this —
 * a playable reserve can start its activity after any single collect.
 * Kept as a snapshot helper (freeze / transferredRoots) for tests and Metelka.
 */
export function isV3RootCollectionIncomplete(
  v3Roots: EconomyV3RootsState | null | undefined,
): boolean {
  if (!v3Roots || v3Roots.enabled !== true) return false;
  const gen = v3Roots.generation;
  if (gen?.frozenAt != null) return true;
  const n = gen?.transferredRoots?.length ?? 0;
  return n === 1 || n === 2;
}

export function canStartV3CareActivity(input: {
  activity: EconomyV3RootKind;
  v3Roots: EconomyV3RootsState;
  busy: boolean;
  /** Optional excess snapshot — same SoT as Metelka card / careLocked. */
  excess?: EconomyV2ExcessState | null;
  /** Post-tutorial factory water needs at least 3 warehouse apples. */
  tutorialDone?: boolean;
  warehouseApples?: number;
}): boolean {
  if (input.busy) return false;
  if (
    careBlockedByMetelka({
      excess: input.excess,
      v3Roots: input.v3Roots,
    })
  ) {
    return false;
  }
  if (isV3CareSessionBlocking(input.v3Roots)) return false;
  const { activity, v3Roots } = input;
  if (
    activity === "sun" &&
    v3Roots.careCycle?.activities?.sun?.completed === true
  ) {
    return false;
  }
  const avail = v3Roots.careAvailability?.[activity];
  const reserve = v3Roots.reserves?.[activity];
  const seconds = Math.max(0, Math.floor(Number(reserve?.seconds) || 0));
  const playable =
    typeof avail?.playable === "boolean"
      ? avail.playable
      : seconds >= V3_CARE_PLAYABLE_MIN_SECONDS;
  if (!playable || seconds < V3_CARE_PLAYABLE_MIN_SECONDS) return false;
  if (resolveV3CareStartPresetSeconds(activity, v3Roots) == null) return false;
  if (
    activity === "water" &&
    input.tutorialDone === true &&
    Math.max(0, Math.floor(Number(input.warehouseApples) || 0)) < 3
  ) {
    return false;
  }
  return true;
}

export type V3CareStartResponse = {
  started: true;
  activity: EconomyV3RootKind;
  presetSeconds: number;
  spentSeconds: number;
  v3Roots: EconomyV3RootsState;
};

export type V3CareFinishResponse = {
  finished: true;
  alreadyCompleted: boolean;
  activity: EconomyV3RootKind;
  skill: number;
  v3Roots: EconomyV3RootsState;
};

export type V3CareAcknowledgeResponse = {
  acknowledged: true;
  activity: EconomyV3RootKind;
  v3Roots: EconomyV3RootsState;
};

/** 409 codes that mean client/server cycle state drifted — refresh, don't toast. */
export function isV3CareStateConflict(err: unknown): boolean {
  const anyErr = err as { status?: number; code?: string; message?: string };
  if (Number(anyErr?.status) !== 409) return false;
  const code = String(anyErr?.code ?? "");
  return (
    code === "reward_preview_unavailable" ||
    code === "activity_session_pending" ||
    code === "care_cycle_not_finished" ||
    code === "care_cycle_not_complete" ||
    code === "care_cycle_already_finished" ||
    code === "care_cycle_already_claimed"
  );
}

/**
 * User-facing Care error — never expose raw HTTP/status/stack to the scene.
 * Backend logs remain the diagnostic source of truth.
 */
export function formatV3CareError(err: unknown): string {
  const anyErr = err as { status?: number; message?: string; code?: string };
  const status = Number(anyErr?.status) || 0;
  const code = String(anyErr?.code ?? "");
  const msg = String(anyErr?.message ?? "");
  const hay = `${code} ${msg}`;

  if (status === 409 && /roots_collection_incomplete/i.test(hay)) {
    return ROOTS_COLLECTION_INCOMPLETE_HINT;
  }
  if (status === 409 && /reserve|energy|insufficient/i.test(hay)) {
    return "Недостаточно энергии в запасе для ухода.";
  }
  // Only real unclaimed Care money — NOT reward_preview_* / activity_session_pending.
  if (
    status === 409 &&
    (code === "pending_rewards" ||
      code === "pending_reward" ||
      /unclaimed_reward|pending_rewards?/i.test(code))
  ) {
    return "Сначала заберите награду за прошлый уход.";
  }
  if (status === 409 && code === "activity_session_pending") {
    return "Уход уже выполняется. Дождитесь завершения.";
  }
  if (status === 409 && /busy|in_progress|active/i.test(hay)) {
    return "Уход уже выполняется. Дождитесь завершения.";
  }
  if (
    status === 409 &&
    /metelka_required_before_care|metelka/i.test(hay)
  ) {
    return "Сначала уберите избыток";
  }
  if (status === 409) {
    return "Сейчас нельзя продолжить уход. Обновите состояние и попробуйте ещё раз.";
  }
  if (status === 400) {
    return "Некорректный запрос ухода.";
  }
  if (status === 401 || status === 403) {
    return "Сессия устарела. Войдите снова.";
  }
  // 5xx / network / unknown — short neutral copy (no "HTTP 500: …").
  return "Не удалось выполнить уход. Попробуйте ещё раз.";
}

/**
 * F5 recovery: open minigame when session is active; await ack when completed.
 */
export type V3CareRecoveryAction =
  | { type: "open-minigame"; activity: EconomyV3RootKind; presetSeconds: number }
  | { type: "await-acknowledge"; activity: EconomyV3RootKind; skill: number | null }
  | { type: "none" };

export function resolveV3CareRecovery(
  v3Roots: EconomyV3RootsState | null | undefined,
): V3CareRecoveryAction {
  const s = v3Roots?.careSession;
  if (!s || !s.activity) return { type: "none" };
  if (s.status === "active") {
    const preset = Math.max(
      V3_CARE_PLAYABLE_MIN_SECONDS,
      Math.floor(Number(s.presetSeconds) || 0),
    );
    return {
      type: "open-minigame",
      activity: s.activity,
      presetSeconds: preset,
    };
  }
  if (s.status === "completed") {
    return {
      type: "await-acknowledge",
      activity: s.activity,
      skill: s.skill,
    };
  }
  return { type: "none" };
}

/**
 * Shovel «Уход» to finish the cycle — server-only.
 * Never true once status is `finished` (that stage uses claim / acknowledge).
 *
 * Use `readyToFinish` only (not bare `status === "ready"`). After the third
 * activity finish the cycle is already `ready` while the session is still
 * pending ack — treating that as shovel-ready hides the activity row before
 * ack and blocks the converge → «Уход» path (especially on a second cycle).
 */
export function shouldShowV3CareShovel(
  v3Roots: EconomyV3RootsState | null | undefined,
): boolean {
  const cycle = v3Roots?.careCycle;
  if (!cycle) return false;
  if (cycle.status === "finished") return false;
  return cycle.readyToFinish === true;
}

/**
 * Which Care-cycle action the shovel «Уход» must run for the current snapshot.
 * Single button, ordered steps: finish → claim → acknowledge.
 */
export type V3CareShovelAction =
  | "finish-cycle"
  | "claim-cycle"
  | "acknowledge-cycle"
  | "none";

export function resolveV3CareShovelAction(
  v3Roots: EconomyV3RootsState | null | undefined,
): V3CareShovelAction {
  if (shouldShowV3CareShovel(v3Roots)) return "finish-cycle";
  if (shouldShowV3RewardPreview(v3Roots)) return "claim-cycle";
  if (shouldAcknowledgeV3CareCycle(v3Roots)) return "acknowledge-cycle";
  return "none";
}

/**
 * Live factory / warehouse: after the minigame, keep the completed session
 * until the player presses «Уход» (same gate as sun on the Care field).
 * Tutorial still auto-acks water / fertilizer so the trio can continue.
 */
export function shouldAutoAckV3CareActivity(
  activity: EconomyV3RootKind,
  tutorialDone: boolean,
): boolean {
  if (activity === "sun") return true;
  return tutorialDone !== true;
}

/** Sun cycle shovel, or live water/fertilizer pending-ack «Уход». */
export function shouldRenderV3ActivityAsShovel(
  kind: EconomyV3RootKind,
  v3Roots: EconomyV3RootsState | null | undefined,
  tutorialDone: boolean,
): boolean {
  if (kind === "sun") return resolveV3CareShovelAction(v3Roots) !== "none";
  if (tutorialDone !== true) return false;
  const session = v3Roots?.careSession;
  return session?.activity === kind && session?.status === "completed";
}

/** Sun cube becomes «Уход»; water / fertilizer stay in the same row. */
export function shouldRenderV3SunAsShovel(
  v3Roots: EconomyV3RootsState | null | undefined,
): boolean {
  return shouldRenderV3ActivityAsShovel("sun", v3Roots, true);
}

/** Reward preview after finish-cycle (status finished, not yet claimed). */
export function shouldShowV3RewardPreview(
  v3Roots: EconomyV3RootsState | null | undefined,
): boolean {
  const cycle = v3Roots?.careCycle;
  if (!cycle || cycle.status !== "finished") return false;
  if (cycle.claim?.claimed) return false;
  return cycle.rewardPreview?.available === true;
}

/** After claim: acknowledge-cycle should run (no re-claim). */
export function shouldAcknowledgeV3CareCycle(
  v3Roots: EconomyV3RootsState | null | undefined,
): boolean {
  const cycle = v3Roots?.careCycle;
  if (!cycle || cycle.status !== "finished") return false;
  return cycle.claim?.claimed === true;
}

export type V3CareCycleRecoveryAction =
  | { type: "show-shovel" }
  | { type: "show-reward-preview" }
  | { type: "acknowledge-cycle" }
  | { type: "none" };

/**
 * F5 recovery for the full Care cycle (finish → claim → ack).
 * Activity-session recovery ({@link resolveV3CareRecovery}) takes precedence.
 */
export function resolveV3CareCycleRecovery(
  v3Roots: EconomyV3RootsState | null | undefined,
): V3CareCycleRecoveryAction {
  if (!v3Roots?.enabled) return { type: "none" };
  if (resolveV3CareRecovery(v3Roots).type !== "none") return { type: "none" };
  if (shouldAcknowledgeV3CareCycle(v3Roots)) return { type: "acknowledge-cycle" };
  if (shouldShowV3RewardPreview(v3Roots)) return { type: "show-reward-preview" };
  if (shouldShowV3CareShovel(v3Roots)) return { type: "show-shovel" };
  return { type: "none" };
}

/** Existing GamePage sessionScores shape — values come from server only. */
export type V3CareSessionScoreUi = {
  water: number;
  sun: number;
  fert: number;
  xp: number;
  base: number;
  bonus: number;
  mm: number;
  /** Whole apples this sun claim added — not the post-ack preview. */
  apples?: number;
};

/** Minigame fill 0–100 (or 0–1) → skill ∈ [0, 1]. */
export function skillFromActivityFillPercent(
  pct: number | null | undefined,
): number | null {
  if (pct == null || !Number.isFinite(Number(pct))) return null;
  const n = Number(pct);
  if (n < 0) return 0;
  return coerceV3CareSkill(n);
}

function resolveCycleActivitySkill(
  activity: { skill?: number | null } | null | undefined,
  averageSkill: number | null | undefined,
  fillPct?: number | null,
): number {
  if (activity?.skill != null && Number.isFinite(Number(activity.skill))) {
    return coerceV3CareSkill(Number(activity.skill));
  }
  const fromFill = skillFromActivityFillPercent(fillPct);
  if (fromFill != null) return fromFill;
  if (averageSkill != null && Number.isFinite(Number(averageSkill))) {
    return coerceV3CareSkill(Number(averageSkill));
  }
  return 0;
}

/** Growth_mm from the cycle journal (same SoT as the server). */
export function growthMmFromV3CareCycle(
  cycle: EconomyV3CareCycleState | null | undefined,
  longCareCycles: number = 0,
  fillPercents?: {
    water?: number | null;
    sun?: number | null;
    fertilizer?: number | null;
  },
): number {
  const previewMm = Math.max(
    0,
    Math.floor(Number(cycle?.rewardPreview?.treeGrowth) || 0),
  );
  const a = cycle?.activities;
  if (
    !a?.water?.completed ||
    !a.sun?.completed ||
    !a.fertilizer?.completed
  ) {
    return previewMm;
  }
  const fromJournal = computeEconomyV3TreeGrowth({
    water: {
      presetSeconds: a.water.presetSeconds ?? 5,
      skill: resolveCycleActivitySkill(
        a.water,
        cycle?.averageSkill,
        fillPercents?.water,
      ),
    },
    sun: {
      presetSeconds: a.sun.presetSeconds ?? 5,
      skill: resolveCycleActivitySkill(
        a.sun,
        cycle?.averageSkill,
        fillPercents?.sun,
      ),
    },
    fertilizer: {
      presetSeconds: a.fertilizer.presetSeconds ?? 5,
      skill: resolveCycleActivitySkill(
        a.fertilizer,
        cycle?.averageSkill,
        fillPercents?.fertilizer,
      ),
    },
    longCareCycles,
  }).awardedMm;
  return Math.max(previewMm, fromJournal);
}

/**
 * Pick the cycle journal that still has three completed activities
 * (pre-claim snap or claim response — ack clears the journal).
 */
export function pickV3CareCycleForGrowth(
  ...cycles: Array<EconomyV3CareCycleState | null | undefined>
): EconomyV3CareCycleState | null {
  for (const c of cycles) {
    const a = c?.activities;
    if (
      a?.water?.completed &&
      a.sun?.completed &&
      a.fertilizer?.completed
    ) {
      return c ?? null;
    }
  }
  return cycles.find((c) => c != null) ?? null;
}

/**
 * Integer mm to show on the +мм accrual beat for this Care claim.
 * Uses claim.treeGrowth, journal formula, and absolute treeGrowthMm − current.
 */
export function resolveV3CareGrowthMmDelta(input: {
  claimTreeGrowth?: number | null;
  claimTreeGrowthMm?: number | null;
  currentTreeGrowthMm: number;
  cycle?: EconomyV3CareCycleState | null;
  longCareCycles?: number;
  fillPercents?: {
    water?: number | null;
    sun?: number | null;
    fertilizer?: number | null;
  };
}): number {
  const fromClaim = Math.max(
    0,
    Math.floor(Number(input.claimTreeGrowth) || 0),
  );
  const fromJournal = growthMmFromV3CareCycle(
    input.cycle,
    input.longCareCycles ?? 0,
    input.fillPercents,
  );
  const current = Math.max(
    0,
    Math.floor(Number(input.currentTreeGrowthMm) || 0),
  );
  const absolute = Math.max(
    0,
    Math.floor(Number(input.claimTreeGrowthMm) || 0),
  );
  const fromAbsolute =
    absolute > current ? absolute - current : 0;
  return Math.max(fromClaim, fromJournal, fromAbsolute);
}

/** Map server rewardPreview into existing sessionScores. */
export function sessionScoresFromV3RewardPreview(
  preview: EconomyV3CareRewardPreview | null | undefined,
  cycle?: EconomyV3CareCycleState | null,
): V3CareSessionScoreUi | null {
  if (!preview || !preview.available) return null;
  return {
    water: 0,
    sun: 0,
    fert: 0,
    xp: Math.max(0, Math.floor(Number(preview.xp) || 0)),
    base: Math.max(0, Number(preview.income?.base) || 0),
    bonus: Math.max(0, Number(preview.income?.bonus) || 0),
    mm: Math.max(
      Math.max(0, Math.floor(Number(preview.treeGrowth) || 0)),
      growthMmFromV3CareCycle(cycle),
    ),
    apples: Math.max(0, Math.floor(Number(preview.apples) || 0)),
  };
}

export function sessionScoresFromV3Claim(
  claim: {
    xp: number;
    treeGrowth: number;
    treeGrowthMm?: number;
    apples?: number;
    income?: { base: number; bonus: number; total: number };
    pendingBaseReward?: number;
    pendingBonusReward?: number;
  },
  cycle?: EconomyV3CareCycleState | null,
  currentTreeGrowthMm: number = 0,
): V3CareSessionScoreUi {
  return {
    water: 0,
    sun: 0,
    fert: 0,
    xp: Math.max(0, Math.floor(Number(claim.xp) || 0)),
    base: Math.max(0, Number(claim.income?.base) || 0),
    bonus: Math.max(0, Number(claim.income?.bonus) || 0),
    mm: resolveV3CareGrowthMmDelta({
      claimTreeGrowth: claim.treeGrowth,
      claimTreeGrowthMm: claim.treeGrowthMm,
      currentTreeGrowthMm,
      cycle,
    }),
    apples: Math.max(0, Math.floor(Number(claim.apples) || 0)),
  };
}

/** Whole apples this sun claim will add (leftover included). */
export function applesFromV3RewardPreview(
  preview: EconomyV3CareRewardPreview | null | undefined,
): number {
  if (!preview || !preview.available) return 0;
  return Math.max(0, Math.floor(Number(preview.apples) || 0));
}

/**
 * Sprite count after claim. Prefer the award frozen on scores — ack clears
 * the cycle journal, so reading rewardPreview afterwards is always 0.
 */
export function applesFromV3CareScores(
  scores: Pick<V3CareSessionScoreUi, "apples"> | null | undefined,
  preview?: EconomyV3CareRewardPreview | null,
): number {
  if (scores?.apples != null && Number.isFinite(Number(scores.apples))) {
    return Math.max(0, Math.floor(Number(scores.apples)));
  }
  return applesFromV3RewardPreview(preview);
}

/**
 * Tree sprites for this sun claim.
 * Whole apples → that many tokens. Leftover-only (bar moved, 0 whole) → 1
 * presentation apple so the wave is not coin-only. Sky fill waits for the
 * apple click. Click still does not change total_apples.
 */
export function resolveCareAppleSpriteCount(input: {
  wholeApples: unknown;
  progressBefore: unknown;
  progressAfter: unknown;
}): number {
  const whole = Math.max(0, Math.floor(Number(input.wholeApples) || 0));
  if (whole > 0) return whole;
  const before = Number(input.progressBefore);
  const after = Number(input.progressAfter);
  if (!Number.isFinite(before) || !Number.isFinite(after)) return 0;
  return Math.abs(after - before) > 1e-6 ? 1 : 0;
}

export type V3CareFinishCycleResponse = {
  finished: true;
  cycle: {
    status: "finished";
    finishedAt: string;
    totalPresetSeconds: number;
    averageSkill: number;
  };
  rewardPreview: EconomyV3CareRewardPreview;
  v3Roots: EconomyV3RootsState;
};

export type V3CareClaimCycleResponse = {
  claimed: true;
  claimedAt: string;
  xp: number;
  income: { base: number; bonus: number; total: number };
  treeGrowth: number;
  playerXp: number;
  playerLevel: number;
  pendingBaseReward: number;
  pendingBonusReward: number;
  v3Roots: EconomyV3RootsState;
};

export type V3CareAcknowledgeCycleResponse = {
  acknowledged: true;
  v3Roots: EconomyV3RootsState;
};
