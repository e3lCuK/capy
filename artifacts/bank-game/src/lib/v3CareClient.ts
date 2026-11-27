/**
 * Economy v3 Care client helpers: activity lifecycle + full cycle
 * (finish-cycle → rewardPreview → claim-cycle → acknowledge-cycle).
 */

import type {
  EconomyV2ExcessState,
  EconomyV3CareActivityResult,
  EconomyV3CareCycleState,
  EconomyV3CareRewardPreview,
  EconomyV3RootKind,
  EconomyV3RootsState,
} from "@/lib/api";
import { factoryCoveredSeconds } from "@/lib/juiceProduction";
import {
  coerceV3CareSkill,
  computeEconomyV3TreeGrowth,
} from "@/lib/v3TreeGrowth";

/** Minimum reserve / preset seconds (matches server careAvailability). */
export const V3_CARE_PLAYABLE_MIN_SECONDS = 5;
/** Longest single Care activity, including the visit bonus. */
export const V3_ACTIVITY_DURATION_MAX = 25;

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

/** XP = round((Skill / 100) × (5 + 95 × T / 25)) — same as server computeV3ActivityXp. */
export function computeV3ActivityXp(
  presetSeconds: number,
  skill01: number,
): number {
  const T = Math.max(0, Number(presetSeconds) || 0);
  const skill = Number(skill01);
  const s = Number.isFinite(skill) ? Math.min(1, Math.max(0, skill)) : 0;
  return Math.max(0, Math.round(s * (5 + (95 * T) / 25)));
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

/** Server preset for start-activity. Falls back to the live reserve when it already meets the 5s minimum. */
export function resolveV3CareStartPresetSeconds(
  activity: EconomyV3RootKind,
  v3Roots: EconomyV3RootsState,
): number | null {
  const max = v3Roots.careAvailability?.[activity]?.maxPresetSeconds;
  const n = typeof max === "number" ? max : Number(max);
  if (Number.isInteger(n) && n >= V3_CARE_PLAYABLE_MIN_SECONDS) {
    return Math.min(V3_ACTIVITY_DURATION_MAX, n);
  }
  const reserveSeconds = Math.max(
    0,
    Math.floor(Number(v3Roots.reserves?.[activity]?.seconds) || 0),
  );
  if (reserveSeconds >= V3_CARE_PLAYABLE_MIN_SECONDS) {
    return Math.min(V3_ACTIVITY_DURATION_MAX, reserveSeconds);
  }
  return null;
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
  /** Post-tutorial factory water needs charge for at least 5 seconds. */
  tutorialDone?: boolean;
  factoryLoadedApples?: number;
  factoryStage?: number;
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
  const reserve = v3Roots.reserves?.[activity];
  const seconds = Math.max(0, Math.floor(Number(reserve?.seconds) || 0));
  // 5s in the reserve is the activity minimum. A stale playable:false must not
  // keep «Активировать» dim after a cell collect that already moved those seconds.
  if (seconds < V3_CARE_PLAYABLE_MIN_SECONDS) return false;
  if (resolveV3CareStartPresetSeconds(activity, v3Roots) == null) return false;
  if (activity === "water") {
    const covered = factoryCoveredSeconds(
      input.factoryLoadedApples,
      input.factoryStage ?? 1,
    );
    if (covered < V3_CARE_PLAYABLE_MIN_SECONDS) return false;
  }
  return true;
}

export const V3_CARE_ACK_THIS_HINT =
  "Нажмите «Уход», чтобы завершить эту активность.";
export const V3_CARE_ACTIVE_SESSION_HINT =
  "Сначала закончите текущую активность.";
export const V3_CARE_NEED_SECONDS_HINT =
  "Нужно не меньше 5 секунд накопленной энергии.";
export const V3_CARE_SUN_DONE_HINT =
  "Яблоня уже обработана в этом цикле.";
export const V3_CARE_FACTORY_SHORT_HINT = "Сырья не хватает на 5 секунд.";

const V3_CARE_ACTIVITY_PLACE: Record<EconomyV3RootKind, string> = {
  water: "заводе",
  sun: "яблоне",
  fertilizer: "складе",
};

export type V3CareWindowActivate = {
  /** start keeps «Ухаживать» / «Создать»; acknowledge is the pending «Уход». */
  action: "start" | "acknowledge";
  disabled: boolean;
  hint: string | null;
};

/**
 * Object-window button. Does not lower the 5s minimum.
 * A completed session of this activity is «Уход», not a silent disabled start.
 * Another activity's completed session stays disabled and names where «Уход» is.
 */
export function resolveV3CareWindowActivate(input: {
  activity: EconomyV3RootKind;
  v3Roots: EconomyV3RootsState | null | undefined;
  busy: boolean;
  tutorialLocked?: boolean;
  excess?: EconomyV2ExcessState | null;
  tutorialDone?: boolean;
  factoryLoadedApples?: number;
  factoryStage?: number;
}): V3CareWindowActivate {
  const session = input.v3Roots?.careSession;
  const completedHere =
    input.v3Roots != null &&
    input.tutorialDone === true &&
    session?.status === "completed" &&
    session.activity === input.activity;
  if (completedHere) {
    return {
      action: "acknowledge",
      disabled: input.busy || input.tutorialLocked === true,
      hint: V3_CARE_ACK_THIS_HINT,
    };
  }
  if (input.busy) {
    return { action: "start", disabled: true, hint: null };
  }
  if (input.tutorialLocked === true) {
    return {
      action: "start",
      disabled: true,
      hint: ROOTS_COLLECTION_INCOMPLETE_HINT,
    };
  }
  if (
    careBlockedByMetelka({
      excess: input.excess,
      v3Roots: input.v3Roots,
    })
  ) {
    return {
      action: "start",
      disabled: true,
      hint: CARE_BLOCKED_BY_METELKA_HINT,
    };
  }
  if (input.v3Roots == null) {
    return { action: "start", disabled: true, hint: null };
  }
  if (isV3CareSessionBlocking(input.v3Roots)) {
    if (input.tutorialDone !== true) {
      return { action: "start", disabled: true, hint: null };
    }
    if (session?.status === "active") {
      return {
        action: "start",
        disabled: true,
        hint: V3_CARE_ACTIVE_SESSION_HINT,
      };
    }
    if (session?.status === "completed" && session.activity) {
      return {
        action: "start",
        disabled: true,
        hint: `Сначала нажмите «Уход» на ${V3_CARE_ACTIVITY_PLACE[session.activity]}.`,
      };
    }
    return {
      action: "start",
      disabled: true,
      hint: "Сначала нажмите «Уход».",
    };
  }
  if (
    canStartV3CareActivity({
      activity: input.activity,
      v3Roots: input.v3Roots,
      excess: input.excess,
      busy: false,
      tutorialDone: input.tutorialDone,
      factoryLoadedApples: input.factoryLoadedApples,
      factoryStage: input.factoryStage,
    })
  ) {
    return { action: "start", disabled: false, hint: null };
  }
  if (
    input.activity === "sun" &&
    input.v3Roots.careCycle?.activities?.sun?.completed === true
  ) {
    return { action: "start", disabled: true, hint: V3_CARE_SUN_DONE_HINT };
  }
  const seconds = Math.max(
    0,
    Math.floor(Number(input.v3Roots.reserves?.[input.activity]?.seconds) || 0),
  );
  if (seconds < V3_CARE_PLAYABLE_MIN_SECONDS) {
    return { action: "start", disabled: true, hint: V3_CARE_NEED_SECONDS_HINT };
  }
  if (input.activity === "water") {
    const covered = factoryCoveredSeconds(
      input.factoryLoadedApples,
      input.factoryStage ?? 1,
    );
    if (covered < V3_CARE_PLAYABLE_MIN_SECONDS) {
      return {
        action: "start",
        disabled: true,
        hint: V3_CARE_FACTORY_SHORT_HINT,
      };
    }
  }
  return { action: "start", disabled: true, hint: null };
}

export type V3CareStartResponse = {
  started: true;
  activity: EconomyV3RootKind;
  presetSeconds: number;
  spentSeconds: number;
  v3Roots: EconomyV3RootsState;
  factory?: import("@/lib/juiceProduction").FactoryPublicState;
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
  if (status === 409 && code === "activity_awaiting_acknowledge") {
    return "Сначала нажмите «Уход».";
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

function careResultKind(raw: unknown): EconomyV3RootKind | null {
  return raw === "water" || raw === "sun" || raw === "fertilizer" ? raw : null;
}

function careResultWhole(raw: unknown): number | null {
  const n = typeof raw === "number" ? raw : Number(raw);
  if (!Number.isFinite(n) || n < 0) return null;
  return Math.floor(n);
}

function careResultNonNeg(raw: unknown): number | null {
  const n = typeof raw === "number" ? raw : Number(raw);
  if (!Number.isFinite(n) || n < 0) return null;
  return n;
}

function careResultCounts(
  raw: unknown,
): EconomyV3CareActivityResult["stored"] | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const row = raw as Record<string, unknown>;
  const apples = careResultWhole(row.apples);
  const juice = careResultWhole(row.juice);
  const gears = careResultWhole(row.gears);
  if (apples == null || juice == null || gears == null) return null;
  return { apples, juice, gears };
}

/** Null for missing or malformed snapshots. Does not invent a reward. */
export function parseV3CareActivityResult(
  raw: unknown,
): EconomyV3CareActivityResult | null {
  let value = raw;
  if (typeof raw === "string") {
    if (raw.trim() === "") return null;
    try {
      value = JSON.parse(raw);
    } catch {
      return null;
    }
  }
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const row = value as Record<string, unknown>;
  if (row.version !== 1) return null;
  const activity = careResultKind(row.activity);
  const presetSeconds = careResultWhole(row.presetSeconds);
  const skill = careResultNonNeg(row.skill);
  const xp = careResultWhole(row.xp);
  if (
    activity == null ||
    presetSeconds == null ||
    skill == null ||
    skill > 1 ||
    xp == null
  ) {
    return null;
  }
  const incomeRaw = row.income;
  if (!incomeRaw || typeof incomeRaw !== "object" || Array.isArray(incomeRaw)) {
    return null;
  }
  const incomeRow = incomeRaw as Record<string, unknown>;
  const base = careResultNonNeg(incomeRow.base);
  const bonus = careResultNonNeg(incomeRow.bonus);
  const total = careResultNonNeg(incomeRow.total);
  const produced = careResultCounts(row.produced);
  const stored = careResultCounts(row.stored);
  const discarded = careResultCounts(row.discarded);
  const progressRaw = row.progress;
  if (!progressRaw || typeof progressRaw !== "object" || Array.isArray(progressRaw)) {
    return null;
  }
  const progressRow = progressRaw as Record<string, unknown>;
  const apple = careResultNonNeg(progressRow.apple);
  const gear = careResultNonNeg(progressRow.gear);
  const juice = careResultNonNeg(progressRow.juice);
  if (
    base == null ||
    bonus == null ||
    total == null ||
    !produced ||
    !stored ||
    !discarded ||
    apple == null ||
    gear == null ||
    juice == null
  ) {
    return null;
  }
  return {
    version: 1,
    activity,
    presetSeconds,
    skill,
    xp,
    income: { base, bonus, total },
    produced,
    stored,
    discarded,
    progress: { apple, gear, juice },
    treeGrowthAwarded: careResultWhole(row.treeGrowthAwarded) ?? 0,
    treeGrowthRemainder: careResultNonNeg(row.treeGrowthRemainder) ?? 0,
    playerXp: careResultWhole(row.playerXp) ?? 0,
    playerLevel: Math.max(1, careResultWhole(row.playerLevel) ?? 1),
  };
}

/** True when the snapshot has something to show. Zeros are not a reward. */
export function careActivityResultHasVisibleReward(
  result: EconomyV3CareActivityResult | null | undefined,
): boolean {
  if (!result) return false;
  if (result.xp > 0) return true;
  if (result.income.base > 0 || result.income.bonus > 0 || result.income.total > 0) {
    return true;
  }
  if (result.treeGrowthAwarded > 0) return true;
  const bags = [result.stored, result.discarded, result.produced];
  for (const bag of bags) {
    if (bag.apples > 0 || bag.juice > 0 || bag.gears > 0) return true;
  }
  if (
    result.progress.apple > 0 ||
    result.progress.gear > 0 ||
    result.progress.juice > 0
  ) {
    return true;
  }
  return false;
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

/**
 * Care cycle whose tutorial sun reward was already applied.
 * The live «Уход» auto-press must not claim it again after the lesson.
 */
export const TUTORIAL_SETTLED_CARE_CYCLE_KEY =
  "rostok.v3.tutorialSettledCareCycle";

export function rememberTutorialSettledCareCycle(
  startedAt: string | null,
): string {
  const token = startedAt && startedAt.length > 0 ? startedAt : "tutorial-ready";
  try {
    if (typeof localStorage !== "undefined") {
      localStorage.setItem(TUTORIAL_SETTLED_CARE_CYCLE_KEY, token);
    }
  } catch {
    /* private mode */
  }
  return token;
}

export function readTutorialSettledCareCycle(): string | null {
  try {
    if (typeof localStorage === "undefined") return null;
    const raw = localStorage.getItem(TUTORIAL_SETTLED_CARE_CYCLE_KEY);
    return raw && raw.length > 0 ? raw : null;
  } catch {
    return null;
  }
}

export function isTutorialSettledCareCycle(
  startedAt: string | null | undefined,
  settled: string | null | undefined,
): boolean {
  if (settled == null || settled === "") return false;
  if (settled === "tutorial-ready") return startedAt == null || startedAt === "";
  return (startedAt ?? "") === settled;
}

/**
 * Identity of the «Уход» control. Root polls must not change this key,
 * or the 60s auto-press never fires. The lesson sun is not armed.
 */
export function resolveCareShovelAutoPressKey(input: {
  showLegacyShovel: boolean;
  useV3: boolean;
  tutorialDone: boolean;
  v3Roots: EconomyV3RootsState | null | undefined;
  metelkaShovel: boolean;
  /** Cycle already paid in the lesson. Empty means no such cycle. */
  tutorialSettledCycleStartedAt?: string | null;
}): string {
  if (input.showLegacyShovel) return "legacy";
  if (!input.useV3) return "";
  if (shouldRenderV3SunAsShovel(input.v3Roots)) {
    // The lesson already paid this sun. Arming here lets the 60s press
    // land after the lesson and claim the live cycle a second time.
    if (input.tutorialDone !== true) return "";
    const cycle = input.v3Roots?.careCycle;
    if (
      isTutorialSettledCareCycle(
        cycle?.startedAt,
        input.tutorialSettledCycleStartedAt,
      )
    ) {
      return "";
    }
    return `sun:${cycle?.status ?? ""}:${cycle?.finishedAt ?? ""}:${cycle?.claim?.claimed === true ? 1 : 0}`;
  }
  const session = input.v3Roots?.careSession;
  if (
    shouldRenderV3ActivityAsShovel("water", input.v3Roots, input.tutorialDone) ||
    shouldRenderV3ActivityAsShovel(
      "fertilizer",
      input.v3Roots,
      input.tutorialDone,
    )
  ) {
    return `ack:${session?.activity ?? ""}:${session?.finishedAt ?? ""}`;
  }
  if (input.metelkaShovel) return "metelka";
  return "";
}

export type CareShovelAutoPressClock = {
  key: string;
  armedAtMs: number | null;
  fired: boolean;
};

export const IDLE_CARE_SHOVEL_AUTO_PRESS: CareShovelAutoPressClock = {
  key: "",
  armedAtMs: null,
  fired: false,
};

/**
 * One tick of the auto-press clock. The same key keeps `armedAtMs`.
 * A new key starts the wait over. Fire once, then stay quiet.
 */
export function stepCareShovelAutoPress(input: {
  clock: CareShovelAutoPressClock;
  key: string;
  nowMs: number;
  delayMs?: number;
}): { clock: CareShovelAutoPressClock; fire: boolean } {
  const delay = input.delayMs ?? CARE_SHOVEL_AUTO_PRESS_MS;
  if (!input.key) {
    return { clock: IDLE_CARE_SHOVEL_AUTO_PRESS, fire: false };
  }
  if (input.key !== input.clock.key || input.clock.armedAtMs == null) {
    return {
      clock: { key: input.key, armedAtMs: input.nowMs, fired: false },
      fire: false,
    };
  }
  if (input.clock.fired) {
    return { clock: input.clock, fire: false };
  }
  if (input.nowMs - input.clock.armedAtMs >= delay) {
    return {
      clock: { ...input.clock, fired: true },
      fire: true,
    };
  }
  return { clock: input.clock, fire: false };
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

/**
 * Stable id of one Care cycle result. XP is not an id: a repeat claim
 * returns the stored award (for example 100) without paying it again.
 */
export function careCycleRewardQueueKey(
  cycle:
    | {
        startedAt?: string | null;
        finishedAt?: string | null;
        completedAt?: string | null;
      }
    | null
    | undefined,
): string {
  const started =
    typeof cycle?.startedAt === "string" ? cycle.startedAt.trim() : "";
  if (started) return `cycle:${started}`;
  const finished =
    typeof cycle?.finishedAt === "string" ? cycle.finishedAt.trim() : "";
  if (finished) return `cycle-finished:${finished}`;
  const completed =
    typeof cycle?.completedAt === "string" ? cycle.completedAt.trim() : "";
  if (completed) return `cycle-completed:${completed}`;
  return "";
}

/**
 * Whether this claim-cycle body is a new award.
 * `alreadyClaimed` keeps the stored xp / growth / apples in the body and
 * must not start the spectacle. A failed call (409) is not a claim.
 * The same cycle key is queued at most once, even if two paths both
 * receive a fresh body.
 */
export function shouldEnqueueCareCycleReward(input: {
  claimed: boolean;
  alreadyClaimed: boolean;
  cycleKey: string;
  seenCycleKeys: ReadonlySet<string>;
}): boolean {
  if (input.claimed !== true) return false;
  if (input.alreadyClaimed === true) return false;
  if (input.cycleKey !== "" && input.seenCycleKeys.has(input.cycleKey)) {
    return false;
  }
  return true;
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
 * Progress points to print as `+22%` when the sun claim stored no whole apple.
 * A stored apple uses the whole count instead, so this returns 0.
 */
export function appleFractionalAwardPoints(input: {
  progressBefore: unknown;
  progressAfter: unknown;
  wholeApples: unknown;
}): number {
  const whole = Math.max(0, Math.floor(Number(input.wholeApples) || 0));
  if (whole > 0) return 0;
  const before = Number(input.progressBefore);
  const after = Number(input.progressAfter);
  if (!Number.isFinite(before) || !Number.isFinite(after)) return 0;
  const delta = after - before;
  if (delta <= 1e-6) return 0;
  return delta;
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

/**
 * Tokens for one sun result.
 * Live play passes the progress from before the finish. Recovery has only the
 * snapshot: skill 0 did not move the bar, a positive skill with a remainder
 * and no whole apple did.
 */
export function sunCareSpriteCount(input: {
  storedApples: unknown;
  progressAfter: unknown;
  progressBefore?: unknown;
  skill?: unknown;
}): number {
  const stored = Math.max(0, Math.floor(Number(input.storedApples) || 0));
  const afterRaw = Number(input.progressAfter);
  const after = Number.isFinite(afterRaw) ? afterRaw : 0;
  const explicit = Number(input.progressBefore);
  const before = Number.isFinite(explicit)
    ? explicit
    : Number(input.skill) > 0 && stored === 0 && after > 0
      ? after - 1
      : after;
  return resolveCareAppleSpriteCount({
    wholeApples: stored,
    progressBefore: before,
    progressAfter: after,
  });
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
