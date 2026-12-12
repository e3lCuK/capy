/**
 * Persist object flask clocks (tree T(K), factory/storage T(0)) across F5
 * and a closed browser. sessionStorage died when the player left and the
 * server was off — T(0) then recaptured a full 60:00 from stale progress.
 * In-memory refs alone recapture a full cycle when the GET snapshot has
 * progress 0 (Excess zeros gold; missing freeProgress falls back to 0).
 */

import type { V3RootWaitTimerSnapshot } from "@/lib/v3RootWaitTimer";

export const V3_ROOT_WAIT_CLOCKS_STORAGE_KEY = "rostok.v3.rootWaitClocks";

type StoredClocks = Record<string, V3RootWaitTimerSnapshot>;

/** Fallback when Web Storage is unavailable (SSR / private mode / node tests). */
let memoryClocks: StoredClocks | null = null;

function readKey(store: Storage | undefined): string | null {
  if (!store) return null;
  try {
    return store.getItem(V3_ROOT_WAIT_CLOCKS_STORAGE_KEY);
  } catch {
    return null;
  }
}

function writeKey(store: Storage | undefined, raw: string): void {
  if (!store) return;
  try {
    store.setItem(V3_ROOT_WAIT_CLOCKS_STORAGE_KEY, raw);
  } catch {
    /* private mode / quota */
  }
}

function removeKey(store: Storage | undefined): void {
  if (!store) return;
  try {
    store.removeItem(V3_ROOT_WAIT_CLOCKS_STORAGE_KEY);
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

function readStorage(): string | null {
  return readKey(localStore()) ?? readKey(sessionStore());
}

function writeStorage(raw: string): void {
  writeKey(localStore(), raw);
  // Keep a session copy so an older tab that only reads sessionStorage
  // still sees the same clocks until it reloads this build.
  writeKey(sessionStore(), raw);
}

function removeStorage(): void {
  removeKey(localStore());
  removeKey(sessionStore());
}

function parseSnapshot(
  raw: unknown,
  nowMs: number,
): V3RootWaitTimerSnapshot | null {
  if (!raw || typeof raw !== "object") return null;
  const o = raw as Partial<V3RootWaitTimerSnapshot>;
  if (o.source !== "cycle") return null;
  const deadlineAtMs = Number(o.deadlineAtMs);
  const totalSeconds = Number(o.totalSeconds);
  const capturedAtMs = Number(o.capturedAtMs);
  if (
    !Number.isFinite(deadlineAtMs) ||
    !Number.isFinite(totalSeconds) ||
    totalSeconds < 2 ||
    !Number.isFinite(capturedAtMs)
  ) {
    return null;
  }
  // Ignore clocks that already expired (with a small grace) or are in the future.
  if (deadlineAtMs < nowMs - 60_000) return null;
  if (capturedAtMs > nowMs + 5_000) return null;
  const remaining = (deadlineAtMs - nowMs) / 1000;
  if (remaining > totalSeconds + 5) return null;
  const revision = Number(o.stateRevision);
  return {
    source: "cycle",
    deadlineAtMs: Math.trunc(deadlineAtMs),
    totalSeconds,
    capturedAtMs: Math.trunc(capturedAtMs),
    ...(Number.isFinite(revision) ? { stateRevision: Math.trunc(revision) } : {}),
  };
}

export function persistV3RootWaitClocks(
  clocks: Map<string, V3RootWaitTimerSnapshot | null>,
): void {
  const next: StoredClocks = {};
  for (const [key, snap] of clocks) {
    if (!key || key === "financial") continue;
    if (snap?.source !== "cycle") continue;
    const revision = Number(snap.stateRevision);
    next[key] = {
      source: "cycle",
      deadlineAtMs: Math.trunc(snap.deadlineAtMs),
      totalSeconds: snap.totalSeconds,
      capturedAtMs: Math.trunc(snap.capturedAtMs),
      ...(Number.isFinite(revision) ? { stateRevision: Math.trunc(revision) } : {}),
    };
  }
  memoryClocks = next;
  writeStorage(JSON.stringify(next));
}

export function loadV3RootWaitClocks(
  nowMs: number = Date.now(),
): Map<string, V3RootWaitTimerSnapshot | null> {
  let parsed: StoredClocks | null = memoryClocks;
  const raw = readStorage();
  if (raw) {
    try {
      parsed = JSON.parse(raw) as StoredClocks;
    } catch {
      parsed = memoryClocks;
    }
  }
  const map = new Map<string, V3RootWaitTimerSnapshot | null>();
  if (!parsed || typeof parsed !== "object") return map;
  for (const [key, value] of Object.entries(parsed)) {
    if (!key || key === "financial") continue;
    const snap = parseSnapshot(value, nowMs);
    if (snap) map.set(key, snap);
  }
  return map;
}

export function clearV3RootWaitClocks(): void {
  memoryClocks = null;
  removeStorage();
}
