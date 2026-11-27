/**
 * Economy v3 energy origin ledger — one source of truth for mixed energy.
 *
 * Integer root/reserve counters stay the gameplay totals. This ledger stores
 * FIFO portions so free vs capital-backed (with formation K) cannot drift
 * independently of those totals when mutations go through these helpers.
 *
 * sourceK = 0 → free energy
 * sourceK > 0 → capital-backed at that formation K
 */

export const ENERGY_ORIGIN_KINDS = ["water", "sun", "fertilizer"] as const;
export type EnergyOriginKind = (typeof ENERGY_ORIGIN_KINDS)[number];
export type EnergyOriginLocation = "root" | "reserve";

export type EnergyOriginEntry = {
  seconds: number;
  /** 0 = free; >0 = backed at this formation K (kopecks precision). */
  sourceK: number;
};

export type EnergyOriginBank = {
  root: EnergyOriginEntry[];
  reserve: EnergyOriginEntry[];
};

export type EnergyOriginLedger = {
  water: EnergyOriginBank;
  sun: EnergyOriginBank;
  fertilizer: EnergyOriginBank;
};

export type EnergyOriginCounts = {
  root: Record<EnergyOriginKind, number>;
  reserve: Record<EnergyOriginKind, number>;
};

export type EnergySpendSnapshot = {
  totalSeconds: number;
  freeSeconds: number;
  backedSeconds: number;
  portions: EnergyOriginEntry[];
};

export type EnergyOriginPublic = {
  freeSeconds: number;
  backedSeconds: number;
  portions: EnergyOriginEntry[];
};

export function normalizeEnergySourceK(raw: unknown): number {
  const n = typeof raw === "number" ? raw : parseFloat(String(raw ?? "0"));
  if (!Number.isFinite(n) || n <= 0) return 0;
  return Math.round(n * 100) / 100;
}

export function isBackedEnergySourceK(sourceK: number): boolean {
  return normalizeEnergySourceK(sourceK) > 0;
}

export function emptyEnergyOriginBank(): EnergyOriginBank {
  return { root: [], reserve: [] };
}

export function emptyEnergyOriginLedger(): EnergyOriginLedger {
  return {
    water: emptyEnergyOriginBank(),
    sun: emptyEnergyOriginBank(),
    fertilizer: emptyEnergyOriginBank(),
  };
}

export function cloneEnergyOriginLedger(
  ledger: EnergyOriginLedger,
): EnergyOriginLedger {
  return {
    water: cloneBank(ledger.water),
    sun: cloneBank(ledger.sun),
    fertilizer: cloneBank(ledger.fertilizer),
  };
}

function cloneBank(bank: EnergyOriginBank): EnergyOriginBank {
  return {
    root: bank.root.map(cloneEntry),
    reserve: bank.reserve.map(cloneEntry),
  };
}

function cloneEntry(entry: EnergyOriginEntry): EnergyOriginEntry {
  return { seconds: entry.seconds, sourceK: entry.sourceK };
}

export function sumEnergyOriginEntries(
  entries: readonly EnergyOriginEntry[],
): number {
  let total = 0;
  for (const entry of entries) {
    const seconds = Math.max(0, Math.floor(Number(entry.seconds) || 0));
    total += seconds;
  }
  return total;
}

export function summarizeEnergyOriginEntries(
  entries: readonly EnergyOriginEntry[],
): EnergyOriginPublic {
  const portions = coalesceEnergyOriginEntries(entries);
  let freeSeconds = 0;
  let backedSeconds = 0;
  for (const entry of portions) {
    if (isBackedEnergySourceK(entry.sourceK)) backedSeconds += entry.seconds;
    else freeSeconds += entry.seconds;
  }
  return { freeSeconds, backedSeconds, portions };
}

export function buildEnergySpendSnapshot(
  portions: readonly EnergyOriginEntry[],
): EnergySpendSnapshot {
  const summary = summarizeEnergyOriginEntries(portions);
  return {
    totalSeconds: summary.freeSeconds + summary.backedSeconds,
    freeSeconds: summary.freeSeconds,
    backedSeconds: summary.backedSeconds,
    portions: summary.portions,
  };
}

export function coalesceEnergyOriginEntries(
  entries: readonly EnergyOriginEntry[],
): EnergyOriginEntry[] {
  const out: EnergyOriginEntry[] = [];
  for (const raw of entries) {
    const seconds = Math.max(0, Math.floor(Number(raw.seconds) || 0));
    if (seconds <= 0) continue;
    const sourceK = normalizeEnergySourceK(raw.sourceK);
    const last = out[out.length - 1];
    if (last && last.sourceK === sourceK) {
      last.seconds += seconds;
    } else {
      out.push({ seconds, sourceK });
    }
  }
  return out;
}

function setBankLocation(
  ledger: EnergyOriginLedger,
  kind: EnergyOriginKind,
  location: EnergyOriginLocation,
  entries: EnergyOriginEntry[],
): EnergyOriginLedger {
  const next = cloneEnergyOriginLedger(ledger);
  next[kind][location] = coalesceEnergyOriginEntries(entries);
  return next;
}

export function mintEnergyOrigin(
  ledger: EnergyOriginLedger,
  kind: EnergyOriginKind,
  location: EnergyOriginLocation,
  seconds: number,
  sourceK: number,
): EnergyOriginLedger {
  const add = Math.max(0, Math.floor(Number(seconds) || 0));
  if (add <= 0) return cloneEnergyOriginLedger(ledger);
  return setBankLocation(ledger, kind, location, [
    ...ledger[kind][location],
    { seconds: add, sourceK: normalizeEnergySourceK(sourceK) },
  ]);
}

/**
 * Consume oldest entries first. Partial consume of the head entry is allowed.
 */
export function consumeEnergyOriginFifo(
  entries: readonly EnergyOriginEntry[],
  seconds: number,
): { consumed: EnergyOriginEntry[]; remaining: EnergyOriginEntry[] } {
  const want = Math.max(0, Math.floor(Number(seconds) || 0));
  const coalesced = coalesceEnergyOriginEntries(entries);
  if (want <= 0) {
    return { consumed: [], remaining: coalesced };
  }
  const consumed: EnergyOriginEntry[] = [];
  const remaining = [...coalesced];
  let left = want;
  while (left > 0 && remaining.length > 0) {
    const head = remaining[0]!;
    if (head.seconds <= left) {
      consumed.push({ ...head });
      remaining.shift();
      left -= head.seconds;
    } else {
      consumed.push({ seconds: left, sourceK: head.sourceK });
      remaining[0] = { seconds: head.seconds - left, sourceK: head.sourceK };
      left = 0;
    }
  }
  return {
    consumed: coalesceEnergyOriginEntries(consumed),
    remaining: coalesceEnergyOriginEntries(remaining),
  };
}

/** Drop newest seconds (capacity clamp / overflow) — oldest origin stays. */
export function trimNewestEnergyOriginEntries(
  entries: readonly EnergyOriginEntry[],
  seconds: number,
): EnergyOriginEntry[] {
  const drop = Math.max(0, Math.floor(Number(seconds) || 0));
  if (drop <= 0) return coalesceEnergyOriginEntries(entries);
  const coalesced = coalesceEnergyOriginEntries(entries);
  let left = drop;
  const next = [...coalesced];
  while (left > 0 && next.length > 0) {
    const tail = next[next.length - 1]!;
    if (tail.seconds <= left) {
      next.pop();
      left -= tail.seconds;
    } else {
      next[next.length - 1] = {
        seconds: tail.seconds - left,
        sourceK: tail.sourceK,
      };
      left = 0;
    }
  }
  return coalesceEnergyOriginEntries(next);
}

export function alignEnergyOriginLocation(
  ledger: EnergyOriginLedger,
  kind: EnergyOriginKind,
  location: EnergyOriginLocation,
  targetSeconds: number,
  padSourceK: number,
): EnergyOriginLedger {
  const target = Math.max(0, Math.floor(Number(targetSeconds) || 0));
  const current = sumEnergyOriginEntries(ledger[kind][location]);
  if (target === current) return cloneEnergyOriginLedger(ledger);
  if (target > current) {
    return mintEnergyOrigin(
      ledger,
      kind,
      location,
      target - current,
      padSourceK,
    );
  }
  return setBankLocation(
    ledger,
    kind,
    location,
    trimNewestEnergyOriginEntries(ledger[kind][location], current - target),
  );
}

export function energyOriginCountsFromSeconds(input: {
  rootWaterSeconds: number;
  rootSunSeconds: number;
  rootFertilizerSeconds: number;
  reserveWaterSeconds: number;
  reserveSunSeconds: number;
  reserveFertilizerSeconds: number;
}): EnergyOriginCounts {
  const whole = (raw: unknown): number =>
    Math.max(0, Math.floor(Number(raw) || 0));
  return {
    root: {
      water: whole(input.rootWaterSeconds),
      sun: whole(input.rootSunSeconds),
      fertilizer: whole(input.rootFertilizerSeconds),
    },
    reserve: {
      water: whole(input.reserveWaterSeconds),
      sun: whole(input.reserveSunSeconds),
      fertilizer: whole(input.reserveFertilizerSeconds),
    },
  };
}

function parseBank(raw: unknown): EnergyOriginBank {
  if (raw == null || typeof raw !== "object") return emptyEnergyOriginBank();
  const row = raw as { root?: unknown; reserve?: unknown };
  return {
    root: parseEntries(row.root),
    reserve: parseEntries(row.reserve),
  };
}

function parseEntries(raw: unknown): EnergyOriginEntry[] {
  if (!Array.isArray(raw)) return [];
  return coalesceEnergyOriginEntries(
    raw.map((item) => {
      const row = item as { seconds?: unknown; sourceK?: unknown };
      return {
        seconds: Math.max(0, Math.floor(Number(row?.seconds) || 0)),
        sourceK: normalizeEnergySourceK(row?.sourceK),
      };
    }),
  );
}

export function parseEnergyOriginLedger(raw: unknown): EnergyOriginLedger {
  if (raw == null || raw === "") return emptyEnergyOriginLedger();
  let value: unknown = raw;
  if (typeof raw === "string") {
    try {
      value = JSON.parse(raw) as unknown;
    } catch {
      return emptyEnergyOriginLedger();
    }
  }
  if (value == null || typeof value !== "object") {
    return emptyEnergyOriginLedger();
  }
  const row = value as Partial<Record<EnergyOriginKind, unknown>>;
  return {
    water: parseBank(row.water),
    sun: parseBank(row.sun),
    fertilizer: parseBank(row.fertilizer),
  };
}

export function parseEnergySpendSnapshot(
  raw: unknown,
): EnergySpendSnapshot | null {
  if (raw == null || raw === "") return null;
  let value: unknown = raw;
  if (typeof raw === "string") {
    try {
      value = JSON.parse(raw) as unknown;
    } catch {
      return null;
    }
  }
  if (value == null || typeof value !== "object") return null;
  const row = value as { portions?: unknown; totalSeconds?: unknown };
  const portions = parseEntries(row.portions);
  if (portions.length === 0) {
    const total = Math.max(0, Math.floor(Number(row.totalSeconds) || 0));
    if (total <= 0) return null;
    return buildEnergySpendSnapshot([{ seconds: total, sourceK: 0 }]);
  }
  return buildEnergySpendSnapshot(portions);
}

export function parseCycleEnergySnapshots(raw: unknown): Partial<
  Record<EnergyOriginKind, EnergySpendSnapshot>
> {
  if (raw == null || raw === "") return {};
  let value: unknown = raw;
  if (typeof raw === "string") {
    try {
      value = JSON.parse(raw) as unknown;
    } catch {
      return {};
    }
  }
  if (value == null || typeof value !== "object") return {};
  const row = value as Partial<Record<EnergyOriginKind, unknown>>;
  const out: Partial<Record<EnergyOriginKind, EnergySpendSnapshot>> = {};
  for (const kind of ENERGY_ORIGIN_KINDS) {
    const parsed = parseEnergySpendSnapshot(row[kind]);
    if (parsed) out[kind] = parsed;
  }
  return out;
}

/**
 * Legacy / missing ledger: existing seconds become free energy.
 * Never retroactively assign current K.
 */
export function hydrateEnergyOriginLedger(
  raw: unknown,
  counts: EnergyOriginCounts,
): EnergyOriginLedger {
  const parsed = parseEnergyOriginLedger(raw);
  let next = parsed;
  for (const kind of ENERGY_ORIGIN_KINDS) {
    next = alignEnergyOriginLocation(
      next,
      kind,
      "root",
      counts.root[kind],
      0,
    );
    next = alignEnergyOriginLocation(
      next,
      kind,
      "reserve",
      counts.reserve[kind],
      0,
    );
  }
  return next;
}

export function applyEnergyOriginSettle(input: {
  ledger: unknown;
  before: EnergyOriginCounts;
  after: EnergyOriginCounts;
  sourceKByKind: Record<EnergyOriginKind, number>;
}): EnergyOriginLedger {
  let next = hydrateEnergyOriginLedger(input.ledger, input.before);
  for (const kind of ENERGY_ORIGIN_KINDS) {
    next = alignEnergyOriginLocation(
      next,
      kind,
      "root",
      input.after.root[kind],
      input.sourceKByKind[kind],
    );
    next = alignEnergyOriginLocation(
      next,
      kind,
      "reserve",
      input.after.reserve[kind],
      0,
    );
  }
  return next;
}

/**
 * Move the oldest `acceptedSeconds` from root → reserve; remaining root
 * seconds are discarded (excess overflow). Root bank is cleared.
 */
/** Move a slice of root energy into the reserve and keep the rest on the root. */
export function moveEnergyOriginRootSecondsToReserve(
  ledger: EnergyOriginLedger,
  kind: EnergyOriginKind,
  seconds: number,
): EnergyOriginLedger {
  const { consumed, remaining } = consumeEnergyOriginFifo(
    ledger[kind].root,
    seconds,
  );
  const next = cloneEnergyOriginLedger(ledger);
  next[kind].root = remaining;
  next[kind].reserve = coalesceEnergyOriginEntries([
    ...next[kind].reserve,
    ...consumed,
  ]);
  return next;
}

export function transferEnergyOriginRootToReserve(
  ledger: EnergyOriginLedger,
  kind: EnergyOriginKind,
  acceptedSeconds: number,
): EnergyOriginLedger {
  const accepted = Math.max(0, Math.floor(Number(acceptedSeconds) || 0));
  const { consumed, remaining: _discarded } = consumeEnergyOriginFifo(
    ledger[kind].root,
    accepted,
  );
  const next = cloneEnergyOriginLedger(ledger);
  next[kind].root = [];
  next[kind].reserve = coalesceEnergyOriginEntries([
    ...next[kind].reserve,
    ...consumed,
  ]);
  return next;
}

export function consumeEnergyOriginReserveFifo(
  ledger: EnergyOriginLedger,
  kind: EnergyOriginKind,
  seconds: number,
): { ledger: EnergyOriginLedger; snapshot: EnergySpendSnapshot } {
  const { consumed, remaining } = consumeEnergyOriginFifo(
    ledger[kind].reserve,
    seconds,
  );
  const next = cloneEnergyOriginLedger(ledger);
  next[kind].reserve = remaining;
  return {
    ledger: next,
    snapshot: buildEnergySpendSnapshot(consumed),
  };
}

export function mergeCycleEnergySnapshot(
  raw: unknown,
  kind: EnergyOriginKind,
  snapshot: EnergySpendSnapshot,
): Record<string, EnergySpendSnapshot> {
  const current = parseCycleEnergySnapshots(raw);
  return {
    ...current,
    [kind]: snapshot,
  };
}

export function toEnergyOriginPublicBank(
  bank: EnergyOriginBank,
): { root: EnergyOriginPublic; reserve: EnergyOriginPublic } {
  return {
    root: summarizeEnergyOriginEntries(bank.root),
    reserve: summarizeEnergyOriginEntries(bank.reserve),
  };
}
