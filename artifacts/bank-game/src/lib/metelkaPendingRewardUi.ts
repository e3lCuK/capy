/**
 * Metelka pending reward UI helpers — coin visibility + one-shot XP animation guard.
 * Source of truth for amounts: game.metelkaPendingReward (server).
 */

import { formatRub } from "@/lib/engine";
import type { EconomyV3RootsState } from "@/lib/api";
import { TREE_REWARD_AUTO_COLLECT_MS } from "@/lib/appleCollectDrag";

export type MetelkaPendingRewardUi = {
  active: boolean;
  baseAmount: number;
  bonusAmount: number;
  totalAmount: number;
  xpAmount: number;
  createdAt: number | null;
  claimToken: string | null;
  claimedAt: number | null;
  /** Webs on the result panel. Null until a finish stores the count. */
  clearedCount?: number | null;
};

/** Same 60s as the apple, gear, and juice rewards. The yard coin stays clickable until then. */
export const METELKA_COIN_AUTO_CLAIM_MS = TREE_REWARD_AUTO_COLLECT_MS;

const XP_SHOWN_PREFIX = "metelka-xp-shown:";
const SHOVEL_CONFIRMED_PREFIX = "metelka-shovel-ok:";

/** In-tab fallback when sessionStorage is unavailable (SSR / private mode / tests). */
const xpShownMemory = new Set<string>();

export function isMetelkaPendingRewardActive(
  pending: MetelkaPendingRewardUi | null | undefined,
): boolean {
  // Coin is for money claim — hide when total rounds to 0 (XP may still animate).
  return pending?.active === true && Number(pending.totalAmount) > 0;
}

/** Active pending still needs claim — money, XP, or both. */
export function isMetelkaPendingClaimable(
  pending: MetelkaPendingRewardUi | null | undefined,
): boolean {
  return pending?.active === true && metelkaPendingClaimToken(pending) != null;
}

export function metelkaPendingClaimToken(
  pending: MetelkaPendingRewardUi | null | undefined,
): string | null {
  if (!pending?.active) return null;
  const t = pending.claimToken;
  if (t == null) return null;
  const s = String(t).trim();
  return s.length > 0 ? s : null;
}

/** Coin face: total only (base+bonus already merged server-side). */
export function formatMetelkaCoinAmountLabel(totalAmount: number): string {
  const n = Number(totalAmount);
  if (!Number.isFinite(n) || n < 0) return `+${formatRub(0)}`;
  return `+${formatRub(n)}`;
}

export function metelkaXpShownStorageKey(claimToken: string): string {
  return `${XP_SHOWN_PREFIX}${claimToken}`;
}

export function hasMetelkaXpAnimationShown(claimToken: string): boolean {
  if (xpShownMemory.has(claimToken)) return true;
  if (typeof sessionStorage === "undefined") return false;
  try {
    return sessionStorage.getItem(metelkaXpShownStorageKey(claimToken)) === "1";
  } catch {
    return false;
  }
}

export function markMetelkaXpAnimationShown(claimToken: string): void {
  xpShownMemory.add(claimToken);
  if (typeof sessionStorage === "undefined") return;
  try {
    sessionStorage.setItem(metelkaXpShownStorageKey(claimToken), "1");
  } catch {
    // private mode / quota — memory Set still guards this tab
  }
}

/** Undo mark — used when React Strict Mode cancels the effect before animation commits. */
export function unmarkMetelkaXpAnimationShown(claimToken: string): void {
  xpShownMemory.delete(claimToken);
  if (typeof sessionStorage === "undefined") return;
  try {
    sessionStorage.removeItem(metelkaXpShownStorageKey(claimToken));
  } catch {
    // ignore
  }
}

const shovelConfirmedMemory = new Set<string>();

export function metelkaShovelConfirmedStorageKey(claimToken: string): string {
  return `${SHOVEL_CONFIRMED_PREFIX}${claimToken}`;
}

export function hasMetelkaShovelConfirmed(claimToken: string): boolean {
  if (shovelConfirmedMemory.has(claimToken)) return true;
  if (typeof sessionStorage === "undefined") return false;
  try {
    return sessionStorage.getItem(metelkaShovelConfirmedStorageKey(claimToken)) === "1";
  } catch {
    return false;
  }
}

export function markMetelkaShovelConfirmed(claimToken: string): void {
  shovelConfirmedMemory.add(claimToken);
  if (typeof sessionStorage === "undefined") return;
  try {
    sessionStorage.setItem(metelkaShovelConfirmedStorageKey(claimToken), "1");
  } catch {
    // private mode / quota — memory Set still guards this tab
  }
}

/**
 * After Metelka cleaning: the yard button is «Уход» until the player presses it.
 * Only then XP / coin appear (same gate as Care shovel after sun).
 */
export function shouldRenderMetelkaAsShovel(
  pending: MetelkaPendingRewardUi | null | undefined,
): boolean {
  if (pending?.active !== true) return false;
  const token = metelkaPendingClaimToken(pending);
  if (token == null) return false;
  return !hasMetelkaShovelConfirmed(token);
}

/** @internal test helper */
export function clearMetelkaPendingClientFlags(): void {
  xpShownMemory.clear();
  shovelConfirmedMemory.clear();
}

export function clearMetelkaXpAnimationShownForTests(): void {
  xpShownMemory.clear();
  shovelConfirmedMemory.clear();
  if (typeof sessionStorage === "undefined") return;
  try {
    const keys: string[] = [];
    for (let i = 0; i < sessionStorage.length; i += 1) {
      const k = sessionStorage.key(i);
      if (
        k &&
        (k.startsWith(XP_SHOWN_PREFIX) || k.startsWith(SHOVEL_CONFIRMED_PREFIX))
      ) {
        keys.push(k);
      }
    }
    for (const k of keys) sessionStorage.removeItem(k);
  } catch {
    // ignore
  }
}

/**
 * Whether to play the finish XP animation for this pending reward.
 * Does not mutate playerXp — visual only until claim.
 */
export function shouldShowMetelkaFinishXpAnimation(
  pending: MetelkaPendingRewardUi | null | undefined,
): boolean {
  // XP may play even when money rounds to 0 (no coin).
  if (pending?.active !== true) return false;
  // Wait for «Уход» — same as Care after sun.
  if (shouldRenderMetelkaAsShovel(pending)) return false;
  const token = metelkaPendingClaimToken(pending);
  if (token == null) return false;
  const xp = Math.floor(Number(pending.xpAmount) || 0);
  if (xp <= 0) return false;
  return !hasMetelkaXpAnimationShown(token);
}

/**
 * A fresh snapshot may replace the pending reward, including one that
 * arrives before the finish response. A claim in flight keeps the local
 * reward, so a poll cannot close the result panel. A snapshot that still
 * shows a token already claimed does not put the panel back.
 */
export function resolveMetelkaPendingAfterSnapshot(input: {
  local: MetelkaPendingRewardUi | null | undefined;
  server: MetelkaPendingRewardUi | null | undefined;
  adoptSnapshot: boolean;
  claimBusy: boolean;
  claimedToken: string | null;
}): MetelkaPendingRewardUi | undefined {
  if (input.claimBusy) {
    return normalizeMetelkaPendingReward(input.local);
  }
  const adopted = metelkaPendingFromFreshSnapshot(
    input.local,
    input.server,
    input.adoptSnapshot,
  );
  const serverToken = metelkaPendingClaimToken(adopted);
  if (
    input.claimedToken != null &&
    serverToken != null &&
    serverToken === input.claimedToken
  ) {
    return normalizeMetelkaPendingReward(input.local);
  }
  return adopted;
}

export function metelkaPendingFromFreshSnapshot(
  local: MetelkaPendingRewardUi | null | undefined,
  server: MetelkaPendingRewardUi | null | undefined,
  adoptSnapshot: boolean,
): MetelkaPendingRewardUi | undefined {
  if (!adoptSnapshot || server === undefined) {
    return normalizeMetelkaPendingReward(local ?? undefined);
  }
  return normalizeMetelkaPendingReward(server);
}

/**
 * Finish response may arrive after a poll has already cleared the session key.
 * Still apply that reward unless another attempt is on screen, a different
 * claim is waiting, or this token was already confirmed.
 */
export function shouldKeepLateMetelkaFinish(input: {
  liveSessionKey: string | null;
  requestedSessionKey: string;
  localPending: MetelkaPendingRewardUi | null | undefined;
  responsePending: MetelkaPendingRewardUi | null | undefined;
}): boolean {
  const responseToken = metelkaPendingClaimToken(input.responsePending);
  if (responseToken == null) {
    return input.liveSessionKey === input.requestedSessionKey;
  }
  if (hasMetelkaShovelConfirmed(responseToken)) return false;
  const localToken = metelkaPendingClaimToken(input.localPending);
  if (localToken != null && localToken !== responseToken) return false;
  if (
    input.liveSessionKey != null &&
    input.liveSessionKey !== input.requestedSessionKey
  ) {
    return false;
  }
  return true;
}

/** Normalize API / finish / claim snapshot into game state field. */
export function normalizeMetelkaPendingReward(
  raw: MetelkaPendingRewardUi | null | undefined,
): MetelkaPendingRewardUi | undefined {
  if (raw == null) return undefined;
  const baseAmount = Number(raw.baseAmount) || 0;
  const bonusAmount = Number(raw.bonusAmount) || 0;
  const totalAmount = Number.isFinite(Number(raw.totalAmount))
    ? Number(raw.totalAmount)
    : baseAmount + bonusAmount;
  return {
    active: raw.active === true,
    baseAmount,
    bonusAmount,
    totalAmount,
    xpAmount: Math.max(0, Math.floor(Number(raw.xpAmount) || 0)),
    createdAt: raw.createdAt == null ? null : Number(raw.createdAt) || null,
    claimToken: raw.claimToken == null ? null : String(raw.claimToken),
    claimedAt: raw.claimedAt == null ? null : Number(raw.claimedAt) || null,
    clearedCount:
      raw.clearedCount == null || !Number.isFinite(Number(raw.clearedCount))
        ? null
        : Math.max(0, Math.floor(Number(raw.clearedCount))),
  };
}

/**
 * Apply Metelka claim response onto game slice.
 * Uses server playerXp/playerLevel as SoT (field name playerXP for LevelWidget).
 * Immediately unlocks grey Metelka root lock (do not wait for the next poll).
 */
export function applyMetelkaClaimToGameState<
  G extends {
    playerXP?: number;
    playerLevel?: number;
    metelkaPendingReward?: MetelkaPendingRewardUi;
    v3Roots?: EconomyV3RootsState | null;
  },
>(
  game: G,
  res: {
    playerXp: number;
    playerLevel: number;
    metelkaPendingReward?: MetelkaPendingRewardUi | null;
  },
): G {
  return {
    ...game,
    playerXP: Math.max(0, Math.floor(Number(res.playerXp) || 0)),
    playerLevel: Math.max(1, Math.floor(Number(res.playerLevel) || 1)),
    metelkaPendingReward: normalizeMetelkaPendingReward(
      res.metelkaPendingReward ?? undefined,
    ),
    v3Roots: unlockV3RootsAfterMetelkaClaim(game.v3Roots),
  };
}

/**
 * Clear Metelka grey-lock on roots as soon as the reward coin is claimed.
 * Finish alone can leave a stale careLocked/transferLocked until the next settle.
 */
export function unlockV3RootsAfterMetelkaClaim(
  v3Roots: EconomyV3RootsState | null | undefined,
): EconomyV3RootsState | null {
  if (v3Roots == null || v3Roots.enabled !== true) {
    return v3Roots ?? null;
  }
  const cycle = v3Roots.metelkaCycle;
  if (cycle == null) return v3Roots;
  return {
    ...v3Roots,
    metelkaCycle: {
      ...cycle,
      required: false,
      completedForCycle: true,
      transferLocked: false,
      careLocked: false,
      phase:
        v3Roots.excessGate?.rootsFull === true
          ? "root_transfer_unlocked"
          : "roots_accumulating",
    },
  };
}

export function metelkaClaimErrorMessage(err: unknown): string {
  const e = err as { status?: number; message?: string; code?: string };
  const code = String(e?.code ?? "");
  if (code === "invalid_metelka_claim_token") {
    return "Не удалось подтвердить награду. Попробуйте ещё раз.";
  }
  if (
    code === "metelka_pending_reward_already_claimed" ||
    code === "metelka_pending_reward_not_found"
  ) {
    return "Награда уже собрана или недоступна.";
  }
  if (!e?.status || e.status >= 500) {
    return "Сеть или сервер недоступны. Попробуйте ещё раз.";
  }
  return e.message || "Не удалось забрать награду Метёлки.";
}
