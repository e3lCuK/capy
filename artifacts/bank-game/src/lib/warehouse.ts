/**
 * Client mirror of api-server economy-v3-warehouse.
 * Display only — server is SoT for capacity, gears, and stage.
 */

export const V3_WAREHOUSE_CAPACITY_INITIAL = 10;
export const V3_WAREHOUSE_STAGE_MIN = 1;
export const V3_WAREHOUSE_STAGE_MAX = 5;
export const V3_WAREHOUSE_PROGRESS_UNIT = 100;
export const V3_WAREHOUSE_STAGE_CAPACITY = [10, 25, 45, 70, 100] as const;
export const V3_WAREHOUSE_STAGE_MULTIPLIER = [
  1, 1.25, 1.5, 1.75, 2,
] as const;
export const V3_WAREHOUSE_STAGE_NAMES = ["I", "II", "III", "IV", "V"] as const;

export type V3WarehouseStage = 1 | 2 | 3 | 4 | 5;

export type WarehousePublicState = {
  capacity: number;
  apples: number;
  juice: number;
  used: number;
  stage: V3WarehouseStage;
  gearCount: number;
  gearProgress: number;
};

export type WarehouseStageInfo = {
  stage: V3WarehouseStage;
  minCapacity: number;
  multiplier: number;
  name: (typeof V3_WAREHOUSE_STAGE_NAMES)[number];
};

/** Catalog for the stages help modal (tree-stages button). */
export const V3_WAREHOUSE_STAGE_TABLE: readonly WarehouseStageInfo[] =
  V3_WAREHOUSE_STAGE_CAPACITY.map((minCapacity, i) => ({
    stage: (i + 1) as V3WarehouseStage,
    minCapacity,
    multiplier: V3_WAREHOUSE_STAGE_MULTIPLIER[i],
    name: V3_WAREHOUSE_STAGE_NAMES[i],
  }));

export function warehouseStageRangeLabel(stage: V3WarehouseStage): string {
  const info =
    V3_WAREHOUSE_STAGE_TABLE[stage - 1] ?? V3_WAREHOUSE_STAGE_TABLE[0];
  const next = V3_WAREHOUSE_STAGE_TABLE[stage];
  if (next == null) return `от ${info.minCapacity}`;
  return `${info.minCapacity} — ${next.minCapacity - 1}`;
}

export function warehouseStageBandProgressPercent(capacity: number): number {
  const n = parseWarehouseCapacity(capacity);
  const stage = resolveWarehouseStageFromCapacity(n);
  const start = V3_WAREHOUSE_STAGE_TABLE[stage - 1]?.minCapacity ?? V3_WAREHOUSE_CAPACITY_INITIAL;
  const next = V3_WAREHOUSE_STAGE_TABLE[stage];
  if (next == null) return 100;
  const span = next.minCapacity - start;
  if (!(span > 0)) return 0;
  return Math.min(100, Math.max(0, ((n - start) / span) * 100));
}

export function describeCurrentWarehouseStage(capacity: number): {
  stage: V3WarehouseStage;
  stageName: string;
  headline: string;
  progressPct: number;
} {
  const n = parseWarehouseCapacity(capacity);
  const stage = resolveWarehouseStageFromCapacity(n);
  const stageName = warehouseStageName(stage);
  return {
    stage,
    stageName,
    headline: `Сейчас стадия ${stageName} · ёмкость ${n}`,
    progressPct: warehouseStageBandProgressPercent(n),
  };
}

export function clampWarehouseStage(raw: unknown): V3WarehouseStage {
  const n =
    typeof raw === "number" ? raw : Number.parseInt(String(raw ?? ""), 10);
  if (!Number.isFinite(n)) return V3_WAREHOUSE_STAGE_MIN;
  const t = Math.trunc(n);
  if (t < V3_WAREHOUSE_STAGE_MIN) return V3_WAREHOUSE_STAGE_MIN;
  if (t > V3_WAREHOUSE_STAGE_MAX) return V3_WAREHOUSE_STAGE_MAX;
  return t as V3WarehouseStage;
}

function parseInt0(raw: unknown, fallback = 0): number {
  const n =
    typeof raw === "number" ? raw : Number.parseInt(String(raw ?? ""), 10);
  if (!Number.isFinite(n) || n < 0) return fallback;
  return Math.trunc(n);
}

export function parseWarehouseCapacity(raw: unknown): number {
  const n = parseInt0(raw, Number.NaN);
  if (!Number.isFinite(n) || n < V3_WAREHOUSE_CAPACITY_INITIAL) {
    return V3_WAREHOUSE_CAPACITY_INITIAL;
  }
  return n;
}

export function resolveWarehouseStageFromCapacity(
  capacityRaw: unknown,
): V3WarehouseStage {
  const capacity = parseInt0(capacityRaw, V3_WAREHOUSE_CAPACITY_INITIAL);
  if (capacity < V3_WAREHOUSE_STAGE_CAPACITY[1]) return 1;
  if (capacity < V3_WAREHOUSE_STAGE_CAPACITY[2]) return 2;
  if (capacity < V3_WAREHOUSE_STAGE_CAPACITY[3]) return 3;
  if (capacity < V3_WAREHOUSE_STAGE_CAPACITY[4]) return 4;
  return 5;
}

export function warehouseStageName(stage: V3WarehouseStage): string {
  return V3_WAREHOUSE_STAGE_NAMES[stage - 1];
}

export function clampGearProgressRemainder(raw: unknown): number {
  const n = typeof raw === "number" ? raw : Number(raw);
  if (!Number.isFinite(n) || n <= 0) return 0;
  if (n >= V3_WAREHOUSE_PROGRESS_UNIT) return n % V3_WAREHOUSE_PROGRESS_UNIT;
  return n;
}

export function displayGearProgressPercent(remainder: unknown): number {
  const n = clampGearProgressRemainder(remainder);
  if (n <= 0) return 0;
  return Math.min(99, Math.floor(n + 1e-9));
}

export function emptyWarehousePublicState(): WarehousePublicState {
  return {
    capacity: V3_WAREHOUSE_CAPACITY_INITIAL,
    apples: 0,
    juice: 0,
    used: 0,
    stage: 1,
    gearCount: 0,
    gearProgress: 0,
  };
}

export function parseWarehousePublic(
  raw: Partial<WarehousePublicState> | null | undefined,
): WarehousePublicState {
  if (raw == null) return emptyWarehousePublicState();
  const apples = parseInt0(raw.apples);
  const juice = parseInt0(raw.juice);
  const gearCount = parseInt0(raw.gearCount);
  const capacity = parseWarehouseCapacity(raw.capacity);
  return {
    capacity,
    apples,
    juice,
    used: apples + juice + gearCount,
    stage:
      raw.stage != null
        ? clampWarehouseStage(raw.stage)
        : resolveWarehouseStageFromCapacity(capacity),
    gearCount,
    gearProgress: clampGearProgressRemainder(raw.gearProgress),
  };
}

export const WAREHOUSE_CAPACITY_GAIN_MS = 1500;
export const WAREHOUSE_GEAR_GAIN_MS = 1500;

/** Session gear award as a fraction of one gear (33% → 0.33). */
export function parseWarehouseGearAward(raw: unknown): number {
  const n = typeof raw === "number" ? raw : Number(raw);
  if (!Number.isFinite(n) || n <= 0) return 0;
  return Math.round(n * 100) / 100;
}

/**
 * Field collect chip.
 * A whole resource is `+1`. A leftover is the awarded progress, `+22%`.
 * `fractionOfOne` is the awarded share of one resource (0.22 → 22%).
 */
export function formatFieldCollectCredit(fractionOfOne: number): string {
  const n = Number(fractionOfOne);
  if (!Number.isFinite(n) || n <= 0) return "";
  const whole = Math.floor(n + 1e-9);
  if (whole >= 1) return `+${whole}`;
  const pct = Math.round(n * 100);
  if (pct >= 1) return `+${pct}%`;
  return "+1%";
}

/**
 * Gear collect chip. Whole gears already stored are `+N`.
 * A session that only moved the bar keeps the leftover, `+22%`.
 */
export function formatGearCollectCredit(
  stored: number,
  fractionOfOne: number,
): string {
  const whole = Math.max(0, Math.floor(Number(stored) || 0));
  if (whole >= 1) return formatFieldCollectCredit(whole);
  return formatFieldCollectCredit(fractionOfOne);
}

/** Coin and gear credit floats: `+ n` only, no unit. */
export function formatPlainCredit(amount: number): string {
  const n = parseWarehouseGearAward(amount);
  if (!(n > 0)) return "";
  const text = Number.isInteger(n) ? String(n) : n.toFixed(2);
  return `+${text}`;
}

/** Shared rise-and-fly for the coin and gear credit pills. */
export const REWARD_CREDIT_FLOAT = {
  initial: { opacity: 0, y: 8 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, y: -36 },
  transition: {
    duration: 0.45,
    ease: [0.22, 0.8, 0.36, 1] as [number, number, number, number],
  },
};

/** Recover the session award from before/after leftover + whole gears. */
export function inferWarehouseGearAward(input: {
  prevProgress: unknown;
  nextProgress: unknown;
  wholeGears?: unknown;
}): number {
  const prev = clampGearProgressRemainder(input.prevProgress);
  const next = clampGearProgressRemainder(input.nextProgress);
  const whole = Math.max(0, Math.floor(Number(input.wholeGears) || 0));
  const percent = whole * V3_WAREHOUSE_PROGRESS_UNIT + next - prev;
  return parseWarehouseGearAward(percent / 100);
}

/** Roof-peak / canopy slot is 10×10; tokens must sit in pixels, not % of that box. */
export const WAREHOUSE_REWARD_SLOT_CENTER = 5;
/**
 * Gear and coin start above the roof and ease down onto the tower floor.
 * Pulse begins after the fall.
 */
export const WAREHOUSE_REWARD_DROP_Y = -78;
export const WAREHOUSE_REWARD_DROP_S = 1.1;
export const WAREHOUSE_REWARD_PAIR_GAP = 20;

export function warehouseRewardTokenOffset(input: {
  kind: "gear" | "apple" | "coin";
  paired: boolean;
  radius: number;
  coinIndex?: number;
  appleIndex?: number;
}): { left: number; top: number; marginLeft: number; topMargin: number } {
  const r = Math.max(1, Math.round(Number(input.radius) || 0));
  const extraUnits =
    input.kind === "coin"
      ? Math.max(0, Math.floor(input.coinIndex ?? 0))
      : Math.max(0, Math.floor(input.appleIndex ?? 0));
  const extra = extraUnits * 16;
  const leftSide = input.kind !== "coin";
  const pairShift = input.paired
    ? leftSide
      ? -WAREHOUSE_REWARD_PAIR_GAP
      : WAREHOUSE_REWARD_PAIR_GAP
    : 0;
  const stackShift = leftSide ? -extra : extra;
  return {
    left: WAREHOUSE_REWARD_SLOT_CENTER + pairShift + stackShift,
    top: WAREHOUSE_REWARD_SLOT_CENTER,
    marginLeft: -r,
    topMargin: -r,
  };
}

/** How many capacity slots a gear spend actually added. */
export function warehouseCapacityAwarded(
  before: unknown,
  after: unknown,
): number {
  const from = parseWarehouseCapacity(before);
  const to = parseWarehouseCapacity(after);
  return Math.max(0, to - from);
}

export function applyWarehouseToState<
  T extends { game: { warehouse?: WarehousePublicState; totalApples?: number } },
>(state: T, warehouse: Partial<WarehousePublicState> | null | undefined): T {
  if (warehouse == null) return state;
  const parsed = parseWarehousePublic(warehouse);
  return {
    ...state,
    game: {
      ...state.game,
      warehouse: parsed,
      totalApples: parsed.apples,
    },
  };
}
