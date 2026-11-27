/**
 * Farm capital v0.4 — client snapshot + slider math.
 * Server SoT: api-server economy-v3-farm-capital.
 */

import type { FieldMode } from "@/lib/fieldMode";
import { secondsPerGameSecondForCapital } from "@/lib/metelkaDebugRewardPreview";

export const FARM_CAPITAL_OBJECTS = [
  "safe",
  "tree",
  "storage",
  "juice",
  "cleaner",
] as const;

export type FarmCapitalObject = (typeof FARM_CAPITAL_OBJECTS)[number];

/** Objects the player can aim the allocation slider at (дворище is locked). */
export type FarmAllocatableObject = Exclude<FarmCapitalObject, "cleaner">;

export type FarmCapital = {
  safe: number;
  tree: number;
  storage: number;
  juice: number;
  cleaner: number;
};

export type FarmCapitalPublic = FarmCapital & { total: number };

export const FARM_CAPITAL_LABELS: Record<FarmCapitalObject, string> = {
  safe: "Сейф",
  tree: "Дерево",
  storage: "Склад",
  juice: "Завод",
  cleaner: "Дворище",
};

/** When raising an object, take from vault first, then other live objects. */
const FARM_CAPITAL_PULL_ORDER: readonly FarmCapitalObject[] = [
  "safe",
  "tree",
  "storage",
  "juice",
];

export function parseFarmMoney(raw: unknown): number {
  const n = typeof raw === "number" ? raw : parseFloat(String(raw ?? "0"));
  if (!Number.isFinite(n) || n < 0) return 0;
  return Math.round(n);
}

export function farmCapitalTotal(capital: FarmCapital): number {
  return (
    parseFarmMoney(capital.safe) +
    parseFarmMoney(capital.tree) +
    parseFarmMoney(capital.storage) +
    parseFarmMoney(capital.juice) +
    parseFarmMoney(capital.cleaner)
  );
}

export function emptyFarmCapital(): FarmCapitalPublic {
  return {
    safe: 0,
    tree: 0,
    storage: 0,
    juice: 0,
    cleaner: 0,
    total: 0,
  };
}

export function normalizeFarmCapital(
  raw: Partial<FarmCapital> | null | undefined,
): FarmCapitalPublic {
  const next: FarmCapital = {
    safe: parseFarmMoney(raw?.safe),
    tree: parseFarmMoney(raw?.tree),
    storage: parseFarmMoney(raw?.storage),
    juice: parseFarmMoney(raw?.juice),
    cleaner: parseFarmMoney(raw?.cleaner),
  };
  return { ...next, total: farmCapitalTotal(next) };
}

/** Legacy balances: tree = active, safe = vault, others 0. */
export function farmCapitalFromBalances(input: {
  balance?: number;
  vaultBalance?: number;
  farmCapital?: Partial<FarmCapital> | null;
}): FarmCapitalPublic {
  if (input.farmCapital) {
    return normalizeFarmCapital(input.farmCapital);
  }
  return normalizeFarmCapital({
    safe: input.vaultBalance,
    tree: input.balance,
    storage: 0,
    juice: 0,
    cleaner: 0,
  });
}

/**
 * Tree-bucket write (legacy / tests). New Care / warehouse / factory income
 * uses applyObjectIncomeToFarmCapital; Metelka uses applyVaultIncomeToFarmCapital.
 */
export function applyTreeBalanceToFarmCapital(
  current: Partial<FarmCapital> | null | undefined,
  treeBalance: number,
): FarmCapitalPublic {
  return normalizeFarmCapital({
    ...normalizeFarmCapital(current),
    tree: treeBalance,
  });
}

/** Credit new ₽ into one farm object (optimistic client write). */
export function applyObjectIncomeToFarmCapital(
  current: Partial<FarmCapital> | null | undefined,
  object: FarmCapitalObject,
  amount: number,
): FarmCapitalPublic {
  const base = normalizeFarmCapital(current);
  const add = Math.max(0, Number(amount) || 0);
  if (!(add > 0)) return base;
  return normalizeFarmCapital({
    ...base,
    [object]: base[object] + add,
  });
}

/** Metelka income credits K_safe (vault). */
export function applyVaultIncomeToFarmCapital(
  current: Partial<FarmCapital> | null | undefined,
  amount: number,
): FarmCapitalPublic {
  return applyObjectIncomeToFarmCapital(current, "safe", amount);
}

export function formatFarmCapitalAmount(n: number): string {
  const v = parseFarmMoney(n);
  return `${v.toLocaleString("ru-RU")} ₽`;
}

/** Amount painted on the capital map cell — the object's own bucket. */
export function farmCapitalDisplayedAmount(
  capital: FarmCapitalPublic,
  object: FarmCapitalObject,
): number {
  return parseFarmMoney(capital[object]);
}

/** Object whose K the open field view should show and feed into T(K). */
export function farmCapitalObjectForFieldMode(
  mode: FieldMode,
): FarmCapitalObject | null {
  if (mode === "care") return "tree";
  if (mode === "warehouse") return "storage";
  if (mode === "factory") return "juice";
  if (mode === "dvorishche") return "cleaner";
  return null;
}

/** Live object that can receive activity ₽ (not сейф / дворище). */
export function farmActivityIncomeObjectForFieldMode(
  mode: FieldMode,
): "tree" | "storage" | "juice" {
  const object = farmCapitalObjectForFieldMode(mode);
  if (object === "tree" || object === "storage" || object === "juice") {
    return object;
  }
  return "tree";
}

/** Capital inside the open object (flask / chest / gold T(K)). Vault is 0. */
export function farmCapitalForFieldMode(
  mode: FieldMode,
  capital: FarmCapitalPublic,
): number {
  if (mode === "dvorishche") return parseFarmMoney(capital.total);
  const object = farmCapitalObjectForFieldMode(mode);
  if (object == null) return 0;
  return farmCapitalDisplayedAmount(capital, object);
}

/** T(K) of the open object — 60:00 at 0 ₽, formula when the object has capital. */
export function farmCapitalEnergyWaitSeconds(
  mode: FieldMode,
  capital: FarmCapitalPublic,
): number {
  return secondsPerGameSecondForCapital(farmCapitalForFieldMode(mode, capital));
}

/** Root kind ← farm object: water ← juice, sun ← tree, fertilizer ← storage. */
export function farmRootCapitals(capital: FarmCapital): {
  water: number;
  sun: number;
  fertilizer: number;
} {
  return {
    water: parseFarmMoney(capital.juice),
    sun: parseFarmMoney(capital.tree),
    fertilizer: parseFarmMoney(capital.storage),
  };
}

/** Stable identity of committed amounts — ignore object-reference churn. */
export function farmCapitalSnapshotKey(capital: FarmCapital): string {
  const n = normalizeFarmCapital(capital);
  return `${n.safe}:${n.tree}:${n.storage}:${n.juice}:${n.cleaner}`;
}

export function isFarmCapitalObjectInteractive(
  object: FarmCapitalObject,
): boolean {
  return object !== "cleaner";
}

/** Slider ticks — whole thousands of rubles. */
export const FARM_CAPITAL_SLIDER_STEP = 1000;

export function snapFarmCapitalSliderAmount(
  amount: number,
  max: number,
): number {
  const cap = Math.max(0, parseFarmMoney(max));
  const raw = parseFarmMoney(amount);
  if (raw <= 0) return 0;
  if (raw >= cap) return cap;
  // Last thousand tick = whole pool, so a remainder like 66 ₽ is not stuck.
  const lastStep =
    Math.floor(cap / FARM_CAPITAL_SLIDER_STEP) * FARM_CAPITAL_SLIDER_STEP;
  if (lastStep > 0 && raw >= lastStep) return cap;
  const snapped =
    Math.round(raw / FARM_CAPITAL_SLIDER_STEP) * FARM_CAPITAL_SLIDER_STEP;
  return Math.min(cap, Math.max(0, snapped));
}

/** Live pool the slider can move — K_total minus locked objects (дворище). */
export function farmCapitalAssignablePool(capital: FarmCapital): number {
  const n = normalizeFarmCapital(capital);
  return Math.max(0, n.total - n.cleaner);
}

/**
 * Slider range for one object: 0 … assignable pool (whole farm except дворище).
 */
export function farmCapitalSliderPool(
  capital: FarmCapital,
  object: FarmAllocatableObject,
): { min: number; max: number; value: number } {
  return {
    min: 0,
    max: farmCapitalAssignablePool(capital),
    value: parseFarmMoney(capital[object]),
  };
}

/**
 * Tutorial exchange between the safe and a built warehouse.
 * Tree, juice and the yard stay untouched, so a plus cannot receive capital.
 */
/**
 * Tutorial exchange between the safe and a built apple tree.
 * Storage, juice and the yard stay untouched.
 */
export function applyTutorialSafeTreeAssign(
  capital: FarmCapital,
  object: "safe" | "tree",
  amount: number,
): FarmCapitalPublic {
  const current = normalizeFarmCapital(capital);
  const pool = current.safe + current.tree;
  const desired = snapFarmCapitalSliderAmount(amount, pool);
  const tree = object === "tree" ? desired : pool - desired;
  const safe = pool - tree;
  return normalizeFarmCapital({ ...current, safe, tree });
}

/**
 * Tutorial exchange between the safe and a built factory.
 * Tree, storage and the yard stay untouched.
 */
export function applyTutorialSafeJuiceAssign(
  capital: FarmCapital,
  object: "safe" | "juice",
  amount: number,
): FarmCapitalPublic {
  const current = normalizeFarmCapital(capital);
  const pool = current.safe + current.juice;
  const desired = snapFarmCapitalSliderAmount(amount, pool);
  const juice = object === "juice" ? desired : pool - desired;
  const safe = pool - juice;
  return normalizeFarmCapital({ ...current, safe, juice });
}

export function applyTutorialSafeWarehouseAssign(
  capital: FarmCapital,
  object: "safe" | "storage",
  amount: number,
): FarmCapitalPublic {
  const current = normalizeFarmCapital(capital);
  const pool = current.safe + current.storage;
  const desired = snapFarmCapitalSliderAmount(amount, pool);
  const storage = object === "storage" ? desired : pool - desired;
  const safe = pool - storage;
  return normalizeFarmCapital({ ...current, safe, storage });
}

/**
 * Set one object's capital. Extra comes from the vault, then other objects.
 * Surplus from a live object returns to the vault; surplus from the vault
 * goes to the tree. K_total is unchanged. Дворище stays put.
 */
export function applyFarmCapitalAssign(
  capital: FarmCapital,
  object: FarmAllocatableObject,
  nextObjectAmount: number,
): FarmCapitalPublic {
  const current = normalizeFarmCapital(capital);
  if (!isFarmCapitalObjectInteractive(object)) return current;
  const pool = farmCapitalAssignablePool(current);
  const desired = snapFarmCapitalSliderAmount(nextObjectAmount, pool);
  const next: FarmCapital = { ...current, [object]: desired };
  let need = desired - current[object];
  if (need > 0) {
    for (const id of FARM_CAPITAL_PULL_ORDER) {
      if (id === object) continue;
      if (need <= 0) break;
      const take = Math.min(parseFarmMoney(next[id]), need);
      next[id] = parseFarmMoney(next[id] - take);
      need -= take;
    }
  } else if (need < 0) {
    if (object === "safe") {
      next.tree = parseFarmMoney(next.tree - need);
    } else {
      next.safe = parseFarmMoney(next.safe - need);
    }
  }
  return normalizeFarmCapital(next);
}
