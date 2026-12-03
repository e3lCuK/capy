/**
 * Client mirror of api-server economy-v3-juice-production.
 * Display / gates only — server is SoT for juice spend and stage.
 */

export const V3_FACTORY_STAGE_MIN = 1;
export const V3_FACTORY_STAGE_MAX = 5;
export const V3_FACTORY_PROGRESS_UNIT = 100;
export const V3_FACTORY_APPLES_PER_CYCLE = 3;
export const V3_FACTORY_LOAD_BATCH = 3;
/** Shortest factory water session, in seconds. Same gate as the server. */
export const V3_FACTORY_T_MIN = 5;
export const V3_FACTORY_STAGE_LIFETIME = [0, 25, 75, 150, 300] as const;
export const V3_FACTORY_STAGE_MULTIPLIER = [
  1, 1.25, 1.5, 1.75, 2,
] as const;
export const V3_FACTORY_STAGE_NAMES = ["I", "II", "III", "IV", "V"] as const;

export type V3FactoryStage = 1 | 2 | 3 | 4 | 5;

export type FactoryPublicState = {
  loadedApples: number;
  maxLoad: number;
  cellCapacity: number;
  cells: [number, number, number];
  juiceProgress: number;
  lifetimeJuice: number;
  stage: V3FactoryStage;
  stageName: (typeof V3_FACTORY_STAGE_NAMES)[number];
};

export type FactoryStageInfo = {
  stage: V3FactoryStage;
  minLifetime: number;
  maxLoad: number;
  multiplier: number;
  name: (typeof V3_FACTORY_STAGE_NAMES)[number];
};

export const V3_FACTORY_STAGE_TABLE: readonly FactoryStageInfo[] =
  V3_FACTORY_STAGE_LIFETIME.map((minLifetime, i) => ({
    stage: (i + 1) as V3FactoryStage,
    minLifetime,
    maxLoad: (i + 1) * V3_FACTORY_APPLES_PER_CYCLE,
    multiplier: V3_FACTORY_STAGE_MULTIPLIER[i],
    name: V3_FACTORY_STAGE_NAMES[i],
  }));

export function clampFactoryStage(raw: unknown): V3FactoryStage {
  const n =
    typeof raw === "number" ? raw : Number.parseInt(String(raw ?? ""), 10);
  if (!Number.isFinite(n)) return V3_FACTORY_STAGE_MIN;
  const t = Math.trunc(n);
  if (t < V3_FACTORY_STAGE_MIN) return V3_FACTORY_STAGE_MIN;
  if (t > V3_FACTORY_STAGE_MAX) return V3_FACTORY_STAGE_MAX;
  return t as V3FactoryStage;
}

function parseInt0(raw: unknown, fallback = 0): number {
  const n =
    typeof raw === "number" ? raw : Number.parseInt(String(raw ?? ""), 10);
  if (!Number.isFinite(n) || n < 0) return fallback;
  return Math.trunc(n);
}

export function resolveFactoryStageFromLifetime(
  lifetimeRaw: unknown,
): V3FactoryStage {
  const n = parseInt0(lifetimeRaw);
  if (n < V3_FACTORY_STAGE_LIFETIME[1]) return 1;
  if (n < V3_FACTORY_STAGE_LIFETIME[2]) return 2;
  if (n < V3_FACTORY_STAGE_LIFETIME[3]) return 3;
  if (n < V3_FACTORY_STAGE_LIFETIME[4]) return 4;
  return 5;
}

export function factoryStageName(
  stage: V3FactoryStage,
): (typeof V3_FACTORY_STAGE_NAMES)[number] {
  return V3_FACTORY_STAGE_NAMES[stage - 1];
}

export function factoryMaxLoad(stage: V3FactoryStage): number {
  return stage * V3_FACTORY_APPLES_PER_CYCLE;
}

export function parseFactoryCharge(raw: unknown): number {
  const n = typeof raw === "number" ? raw : Number(raw);
  if (!Number.isFinite(n) || n <= 0) return 0;
  return Math.round(n * 10000) / 10000;
}

export function factoryCellFills(
  chargeRaw: unknown,
  stageRaw: unknown,
): [number, number, number] {
  const stage = clampFactoryStage(stageRaw);
  const cap = stage;
  let rest = parseFactoryCharge(chargeRaw);
  const cells: [number, number, number] = [0, 0, 0];
  for (let i = 0; i < 3; i += 1) {
    const filled = Math.min(cap, Math.max(0, rest));
    cells[i] = Math.round(filled * 10000) / 10000;
    rest = Math.max(0, rest - cap);
  }
  return cells;
}

/** Whole seconds a charge can feed. A full factory covers exactly 25. */
export function factoryCoveredSeconds(
  chargeRaw: unknown,
  stageRaw: unknown,
): number {
  const capacity = factoryMaxLoad(clampFactoryStage(stageRaw));
  const charge = parseFactoryCharge(chargeRaw);
  if (!(charge > 0) || !(capacity > 0)) return 0;
  return Math.floor((charge * 25) / capacity + 1e-9);
}

export function formatFactoryCharge(raw: unknown): string {
  const n = parseFactoryCharge(raw);
  if (Number.isInteger(n)) return String(n);
  return n.toFixed(4).replace(/0+$/, "").replace(/\.$/, "");
}

export function factoryStageRangeLabel(stage: V3FactoryStage): string {
  const info = V3_FACTORY_STAGE_TABLE[stage - 1] ?? V3_FACTORY_STAGE_TABLE[0];
  const next = V3_FACTORY_STAGE_TABLE[stage];
  if (next == null) return `от ${info.minLifetime}`;
  return `${info.minLifetime} — ${next.minLifetime - 1}`;
}

export function factoryStageBandProgressPercent(lifetimeJuice: number): number {
  const n = parseInt0(lifetimeJuice);
  const stage = resolveFactoryStageFromLifetime(n);
  const start = V3_FACTORY_STAGE_TABLE[stage - 1]?.minLifetime ?? 0;
  const next = V3_FACTORY_STAGE_TABLE[stage];
  if (next == null) return 100;
  const span = next.minLifetime - start;
  if (!(span > 0)) return 0;
  return Math.min(100, Math.max(0, ((n - start) / span) * 100));
}

export function describeCurrentFactoryStage(lifetimeJuice: number): {
  stage: V3FactoryStage;
  stageName: string;
  headline: string;
  progressPct: number;
} {
  const n = parseInt0(lifetimeJuice);
  const stage = resolveFactoryStageFromLifetime(n);
  const stageName = factoryStageName(stage);
  return {
    stage,
    stageName,
    headline: `Сейчас стадия ${stageName} · произведено ${n}`,
    progressPct: factoryStageBandProgressPercent(n),
  };
}

export function clampJuiceProgressRemainder(raw: unknown): number {
  const n = typeof raw === "number" ? raw : Number(raw);
  if (!Number.isFinite(n) || n <= 0) return 0;
  if (n >= V3_FACTORY_PROGRESS_UNIT) return n % V3_FACTORY_PROGRESS_UNIT;
  return n;
}

export function displayJuiceProgressPercent(remainder: unknown): number {
  const n = clampJuiceProgressRemainder(remainder);
  if (n <= 0) return 0;
  return Math.min(99, Math.floor(n + 1e-9));
}

export function emptyFactoryPublicState(): FactoryPublicState {
  return {
    loadedApples: 0,
    maxLoad: 3,
    cellCapacity: 1,
    cells: [0, 0, 0],
    juiceProgress: 0,
    lifetimeJuice: 0,
    stage: 1,
    stageName: "I",
  };
}

export function parseFactoryPublic(
  raw: Partial<FactoryPublicState> | null | undefined,
): FactoryPublicState {
  if (raw == null) return emptyFactoryPublicState();
  const lifetimeJuice = parseInt0(raw.lifetimeJuice);
  const stage =
    raw.stage != null
      ? clampFactoryStage(raw.stage)
      : resolveFactoryStageFromLifetime(lifetimeJuice);
  const loadedApples = parseFactoryCharge(raw.loadedApples);
  const cellCapacity = Math.max(1, parseInt0(raw.cellCapacity, stage));
  const cells = factoryCellFills(loadedApples, stage);
  return {
    loadedApples,
    maxLoad: parseInt0(raw.maxLoad, factoryMaxLoad(stage)),
    cellCapacity,
    cells,
    juiceProgress: clampJuiceProgressRemainder(raw.juiceProgress),
    lifetimeJuice,
    stage,
    stageName: factoryStageName(stage),
  };
}

export function applyFactoryToState<
  T extends { game: { factory?: FactoryPublicState; warehouse?: { apples?: number } } },
>(state: T, factory: Partial<FactoryPublicState> | null | undefined): T {
  if (factory == null) return state;
  return {
    ...state,
    game: {
      ...state.game,
      factory: parseFactoryPublic(factory),
    },
  };
}

export function canFillFactory(input: {
  factory: FactoryPublicState;
  warehouseApples: number;
  locked?: boolean;
  busy?: boolean;
}): boolean {
  if (input.busy === true || input.locked === true) return false;
  if (Math.floor(input.warehouseApples) < 1) return false;
  const room = Math.floor(input.factory.maxLoad - input.factory.loadedApples + 1e-9);
  return room >= 1;
}

export function canLoadFactoryApples(input: {
  factory: FactoryPublicState;
  warehouseApples: number;
  locked?: boolean;
  busy?: boolean;
}): boolean {
  return canFillFactory(input);
}

export function canUnloadFactoryApples(input: {
  factory: FactoryPublicState;
  warehouseFree: number;
  locked?: boolean;
  busy?: boolean;
}): boolean {
  if (input.busy === true || input.locked === true) return false;
  if (input.factory.loadedApples < V3_FACTORY_LOAD_BATCH) return false;
  return input.warehouseFree >= V3_FACTORY_LOAD_BATCH;
}

export function formatFactoryError(err: unknown): string {
  const anyErr = err as { status?: number; message?: string; code?: string };
  const status = Number(anyErr?.status) || 0;
  const code = String(anyErr?.code ?? "");
  if (code === "insufficient_apples") {
    return "На складе нет яблок.";
  }
  if (code === "factory_full" || code === "stage_load_limit") {
    return "Завод уже заполнен.";
  }
  if (code === "warehouse_full") {
    return "На складе нет места, чтобы вернуть яблоки.";
  }
  if (code === "nothing_loaded") {
    return "В заводе нет загруженных яблок.";
  }
  if (code === "activity_in_progress") {
    return "Сначала завершите полив.";
  }
  if (code === "factory_apples_required" || code === "factory_charge_short") {
    return "Сырья не хватает на 5 секунд.";
  }
  if (status === 404) {
    return "Сервер завода не обновился. Перезапустите api-server.";
  }
  if (status === 401 || status === 403) {
    return "Сессия устарела. Войдите снова.";
  }
  return "Не удалось загрузить яблоки. Попробуйте ещё раз.";
}

export function formatFactoryJuiceAwardLabel(whole: number): string {
  const n = Math.max(0, Math.floor(Number(whole) || 0));
  if (!(n > 0)) return "";
  return `+${n} сок`;
}
