/**
 * Continuous Metelka financial-time readout for debug / grey flask.
 * Never rolls back when generation.anchorAt resets on root transfer.
 *
 * After an explicit wipe (debug fill / reset excess), cold-starts at 0 and
 * ignores settle dumps for a short pin window so financial time cannot jump
 * to leftover wait-clock (e.g. 9s / 3h).
 *
 * Care / transfer may clear minting flags (shared-pool no longer max). While
 * minting is off, freeze at the live projection — never adopt a lower server
 * value or restart from 0 when minting resumes.
 *
 * Critical: if UI already stopped minting but this module still has
 * minting=true (no reader called freeze), a later freeze must NOT add the
 * whole idle wall gap — that caused fill-to-capacity jumps of minutes.
 *
 * Wall clock: when `nowMs` is near real Date.now() (live UI), projection uses
 * Date.now() so GamePage (1s tick) and debug panel do not diverge by 1–3s.
 * Synthetic `nowMs` far from wall (tests) stays fully deterministic.
 */

export type MetelkaFinancialLiveState = {
  /** Last adopted server / projected base (ms). */
  baseElapsedMs: number;
  /** Wall-clock when baseElapsedMs was adopted. */
  baseAtMs: number;
  minting: boolean;
};

const INITIAL: MetelkaFinancialLiveState = Object.freeze({
  baseElapsedMs: 0,
  baseAtMs: 0,
  minting: false,
});

/** After resetMetelkaFinancialLive — first minting sample starts at 0. */
let coldStartFromZero = false;
/** Ignore server values that jump ahead during this window (ms wall clock). */
let pinFromZeroUntilMs = 0;

const PIN_AFTER_WIPE_MS = 4000;
/** Server ahead of live by more than this → treat as dump, keep projecting. */
const PIN_SERVER_JUMP_MS = 1500;
/**
 * Final minting→freeze may project at most this much beyond the stored base
 * when the last tick is stale. Prompt UI freeze (GamePage) keeps gaps small;
 * fill after a forgotten freeze must not dump minutes of idle.
 */
const STALE_MINTING_MAX_CATCHUP_MS = 2500;
/** Injected nowMs farther than this from Date.now() → test/synthetic clock. */
const SYNTHETIC_CLOCK_SLACK_MS = 60_000;
/**
 * Client fill hint may only sync this far ahead of the DB ledger.
 * Larger deltas are pause/tutorial dumps and must be ignored.
 */
export const METELKA_CLIENT_ELAPSED_LAG_SLACK_MS = 3000;

/**
 * Survive F5 and a closed browser. sessionStorage died when the player left
 * and the server was off — grey flask then rejected the settle catch-up
 * (>1.5s) as a dump and stayed on the leftover 12:00.
 */
export const METELKA_FINANCIAL_LIVE_STORAGE_KEY =
  "rostok.v3.metelkaFinancialLive";

const MAX_STORED_AGE_MS = 24 * 3600 * 1000;

let memoryLive: MetelkaFinancialLiveState | null = null;
/** First minting sample after load/reload may adopt server offline catch-up. */
let pendingBootServerAdopt = true;

function readKey(store: Storage | undefined): string | null {
  if (!store) return null;
  try {
    return store.getItem(METELKA_FINANCIAL_LIVE_STORAGE_KEY);
  } catch {
    return null;
  }
}

function writeKey(store: Storage | undefined, raw: string): void {
  if (!store) return;
  try {
    store.setItem(METELKA_FINANCIAL_LIVE_STORAGE_KEY, raw);
  } catch {
    /* private mode / quota */
  }
}

function removeKey(store: Storage | undefined): void {
  if (!store) return;
  try {
    store.removeItem(METELKA_FINANCIAL_LIVE_STORAGE_KEY);
  } catch {
    /* ignore */
  }
}

function localStore(): Storage | undefined {
  return typeof localStorage === "undefined" ? undefined : localStorage;
}

function sessionStore(): Storage | undefined {
  return typeof sessionStorage === "undefined" ? undefined : sessionStorage;
}

function readLiveStorage(): string | null {
  return readKey(localStore()) ?? readKey(sessionStore());
}

function writeLiveStorage(raw: string): void {
  writeKey(localStore(), raw);
  writeKey(sessionStore(), raw);
}

function removeLiveStorage(): void {
  removeKey(localStore());
  removeKey(sessionStore());
}

function persistLiveState(next: MetelkaFinancialLiveState): void {
  memoryLive = {
    baseElapsedMs: Math.max(0, Math.trunc(next.baseElapsedMs)),
    baseAtMs: Math.max(0, Math.trunc(next.baseAtMs)),
    minting: next.minting === true,
  };
  writeLiveStorage(JSON.stringify(memoryLive));
}

function parseStoredLive(
  raw: unknown,
  nowMs: number,
): MetelkaFinancialLiveState | null {
  if (!raw || typeof raw !== "object") return null;
  const o = raw as Partial<MetelkaFinancialLiveState>;
  const baseElapsedMs = Number(o.baseElapsedMs);
  const baseAtMs = Number(o.baseAtMs);
  if (!Number.isFinite(baseElapsedMs) || baseElapsedMs < 0) return null;
  if (!Number.isFinite(baseAtMs) || baseAtMs < 0) return null;
  if (baseAtMs > nowMs + 5_000) return null;
  if (baseAtMs > 0 && nowMs - baseAtMs > MAX_STORED_AGE_MS) return null;
  const minting = o.minting === true;
  let elapsed = Math.max(0, Math.trunc(baseElapsedMs));
  if (minting && baseAtMs > 0) {
    elapsed += Math.min(MAX_STORED_AGE_MS, Math.max(0, nowMs - baseAtMs));
  }
  return {
    baseElapsedMs: elapsed,
    baseAtMs: Math.trunc(nowMs),
    minting,
  };
}

function hydrateLiveFromStorage(nowMs: number): MetelkaFinancialLiveState {
  let parsed: unknown = memoryLive;
  const raw = readLiveStorage();
  if (raw) {
    try {
      parsed = JSON.parse(raw);
    } catch {
      parsed = memoryLive;
    }
  }
  return parseStoredLive(parsed, nowMs) ?? { ...INITIAL };
}

function commitLiveState(next: MetelkaFinancialLiveState): void {
  state = next;
  persistLiveState(next);
}

function clearLiveStorage(): void {
  memoryLive = null;
  removeLiveStorage();
}

let state: MetelkaFinancialLiveState = hydrateLiveFromStorage(Date.now());

function resolveWallMs(nowMs: number): number {
  const wall = Date.now();
  if (
    Number.isFinite(nowMs) &&
    nowMs >= 0 &&
    Math.abs(nowMs - wall) > SYNTHETIC_CLOCK_SLACK_MS
  ) {
    return Math.trunc(nowMs);
  }
  return wall;
}

function projectFromBase(now: number): number {
  if (state.baseAtMs <= 0) return Math.max(0, state.baseElapsedMs);
  if (!state.minting) return Math.max(0, state.baseElapsedMs);
  return state.baseElapsedMs + Math.max(0, now - state.baseAtMs);
}

/** Test / remount / debug wipe helper. */
export function resetMetelkaFinancialLive(nowMs: number = Date.now()): void {
  clearLiveStorage();
  state = INITIAL;
  coldStartFromZero = true;
  pendingBootServerAdopt = true;
  const base =
    Number.isFinite(nowMs) && nowMs >= 0 ? Math.trunc(nowMs) : Date.now();
  pinFromZeroUntilMs = base + PIN_AFTER_WIPE_MS;
}

/**
 * Simulate a full page reload: drop in-memory pin, restore sessionStorage clock.
 * @internal tests
 */
export function reloadMetelkaFinancialLive(nowMs: number = Date.now()): void {
  coldStartFromZero = false;
  pinFromZeroUntilMs = 0;
  pendingBootServerAdopt = true;
  const now =
    Number.isFinite(nowMs) && nowMs >= 0 ? Math.trunc(nowMs) : Date.now();
  commitLiveState(hydrateLiveFromStorage(now));
}

/**
 * Stop minting. Finalizes at most a short in-flight tick if module minting was
 * left true — never multi-minute idle (fill after Care / gold wait).
 * Call whenever UI minting flags drop.
 */
export function freezeMetelkaFinancialLive(
  nowMs: number = Date.now(),
): number {
  // Virgin module (F5 before GET): do not pin 0. GamePage freezes while
  // financialMintingLive is still false; that must not discard server elapsed.
  if (state.baseAtMs <= 0 && !state.minting && !(state.baseElapsedMs > 0)) {
    return 0;
  }
  const now = resolveWallMs(
    Number.isFinite(nowMs) && nowMs > 0 ? Math.trunc(nowMs) : Date.now(),
  );
  let frozen = Math.max(0, state.baseElapsedMs);
  if (state.minting && state.baseAtMs > 0) {
    const catchUp = Math.min(
      Math.max(0, now - state.baseAtMs),
      STALE_MINTING_MAX_CATCHUP_MS,
    );
    frozen = Math.max(frozen, state.baseElapsedMs + catchUp);
  }
  coldStartFromZero = false;
  commitLiveState({
    baseElapsedMs: frozen,
    baseAtMs: now,
    minting: false,
  });
  return frozen;
}

/**
 * Snap the live financial clock to a known elapsed.
 * By default never decreases; pass `force: true` to pin exactly (fill/sync).
 */
export function adoptMetelkaFinancialLiveMs(
  elapsedMs: number,
  nowMs: number = Date.now(),
  minting: boolean = false,
  opts?: { force?: boolean },
): number {
  const now = resolveWallMs(
    Number.isFinite(nowMs) && nowMs > 0 ? Math.trunc(nowMs) : Date.now(),
  );
  coldStartFromZero = false;
  pinFromZeroUntilMs = 0;
  const incoming = Math.max(0, Math.trunc(Number(elapsedMs) || 0));
  const current = Math.max(
    projectFromBase(now),
    Math.max(0, state.baseElapsedMs),
  );
  const next = opts?.force === true ? incoming : Math.max(incoming, current);
  commitLiveState({
    baseElapsedMs: next,
    baseAtMs: now,
    minting: minting === true,
  });
  return next;
}

/**
 * Live financial elapsed ms while excess is minting.
 * - Starts from 0 after wipe (not generation wait-clock / settle dump).
 * - Never decreases when minting continues across transfers.
 * - Freezes (does not reset) when Care briefly clears minting flags.
 * - Adopts higher serverElapsed when polls catch up (outside pin).
 */
export function readMetelkaFinancialLiveMs(input: {
  serverElapsedMs: number;
  minting: boolean;
  nowMs: number;
}): number {
  const server = Math.max(0, Number(input.serverElapsedMs) || 0);
  const now = resolveWallMs(
    Number.isFinite(input.nowMs) && input.nowMs > 0
      ? Math.trunc(input.nowMs)
      : Date.now(),
  );
  const pinned = now < pinFromZeroUntilMs;

  if (!input.minting) {
    // Stop minting. Cap catch-up so a stale module minting flag cannot dump
    // minutes of idle into the ledger (fill after Care / gold).
    let frozen = pinned ? 0 : Math.max(0, state.baseElapsedMs);
    if (!pinned && state.minting && state.baseAtMs > 0) {
      const catchUp = Math.min(
        Math.max(0, now - state.baseAtMs),
        STALE_MINTING_MAX_CATCHUP_MS,
      );
      frozen = Math.max(frozen, state.baseElapsedMs + catchUp);
    }
    if (!pinned && server > frozen) {
      if (server <= frozen + PIN_SERVER_JUMP_MS) {
        frozen = server;
      }
    }
    commitLiveState({
      baseElapsedMs: frozen,
      baseAtMs: now,
      minting: false,
    });
    if (!pinned) coldStartFromZero = false;
    return frozen;
  }

  // Explicit wipe only — do NOT treat minting resume after Care as cold start.
  if (coldStartFromZero || state.baseAtMs <= 0) {
    coldStartFromZero = false;
    pendingBootServerAdopt = false;
    const base = pinned ? 0 : server;
    commitLiveState({
      baseElapsedMs: base,
      baseAtMs: now,
      minting: true,
    });
    return base;
  }

  // Resume after Care pause: keep frozen base, never restart from server=0.
  // Also never absorb a multi-minute dump from fill/settle into the live clock
  // — except the first sample after load, which is offline catch-up (server
  // was off; leftover frozen clock must not hide hours of Excess).
  if (!state.minting) {
    let base = pinned ? 0 : Math.max(state.baseElapsedMs, server);
    const bootAdopt = pendingBootServerAdopt && !pinned;
    pendingBootServerAdopt = false;
    if (
      !pinned &&
      !bootAdopt &&
      server > state.baseElapsedMs + PIN_SERVER_JUMP_MS
    ) {
      base = state.baseElapsedMs;
    }
    commitLiveState({
      baseElapsedMs: base,
      baseAtMs: now,
      minting: true,
    });
    return base;
  }

  pendingBootServerAdopt = false;
  const projected = projectFromBase(now);

  if (pinned) {
    // During pin: climb from 0 only — never adopt settle dumps (even +1–3s).
    // Still advance base so a later freeze keeps the live projection.
    commitLiveState({
      baseElapsedMs: projected,
      baseAtMs: now,
      minting: true,
    });
    return projected;
  }

  // Server caught up or jumped ahead — adopt without going backwards vs live.
  // Ignore large settle dumps (e.g. leftover wait-clock) so live cannot jump
  // from ~0–1s straight to 3s / 9s / hours.
  if (server >= projected) {
    if (server > projected + PIN_SERVER_JUMP_MS) {
      commitLiveState({
        baseElapsedMs: projected,
        baseAtMs: now,
        minting: true,
      });
      return projected;
    }
    commitLiveState({
      baseElapsedMs: server,
      baseAtMs: now,
      minting: true,
    });
    return server;
  }

  // Transfer / poll reset generation anchor but left stale serverElapsed —
  // keep projecting so the readout never rolls back. Advance base each tick
  // so freeze/fill cannot lose live time or dump idle gaps.
  commitLiveState({
    baseElapsedMs: projected,
    baseAtMs: now,
    minting: true,
  });
  return projected;
}

/** @internal test peek */
export function peekMetelkaFinancialLiveState(): MetelkaFinancialLiveState {
  return state;
}

/** @internal */
export function peekMetelkaFinancialPinUntilMs(): number {
  return pinFromZeroUntilMs;
}
