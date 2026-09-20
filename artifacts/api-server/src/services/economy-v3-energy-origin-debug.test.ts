import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { queryMock, connectMock, releaseMock } = vi.hoisted(() => {
  const queryMock = vi.fn();
  const releaseMock = vi.fn();
  const connectMock = vi.fn(async () => ({
    query: queryMock,
    release: releaseMock,
  }));
  return { queryMock, connectMock, releaseMock };
});

vi.mock("@workspace/db", () => ({
  pool: {
    connect: connectMock,
    query: vi.fn(),
  },
}));

import {
  DEBUG_ENERGY_ORIGIN_STEP_SECONDS,
  debugMutateEconomyV3EnergyOrigin,
  parseDebugV3EnergyOriginBody,
} from "./economy-v3-energy-origin-debug";
import { sumEnergyOriginEntries } from "./economy-v3-energy-origin";

const NOW = 1_700_000_000_000;
const K_JUICE = 10_000;
const K_TREE = 50_000;
const K_STORAGE = 25_000;

function baseLockedRow(overrides: Record<string, unknown> = {}) {
  return {
    tutorial_done: true,
    streak_days: 5,
    v3_root_water_seconds: 0,
    v3_root_sun_seconds: 0,
    v3_root_fertilizer_seconds: 0,
    v3_reserve_water_seconds: 0,
    v3_reserve_sun_seconds: 0,
    v3_reserve_fertilizer_seconds: 0,
    v3_daily_cap_seconds: 20,
    v3_day_key: "2026-09-02",
    v3_generation_anchor_at: new Date(NOW - 60_000).toISOString(),
    v3_generation_frozen_at: null,
    v3_insurance_deadline_at: null,
    v3_generation_progress: 0,
    v3_generation_rr_cursor: 0,
    v3_first_transferred_root: null,
    v3_transferred_roots: [],
    v3_energy_ledger: {},
    v2_excess_seconds: 0,
    v2_excess_elapsed_ms: 0,
    v2_excess_base_income: 0,
    v3_care_activity_kind: null,
    v3_care_activity_preset_seconds: null,
    v3_care_activity_started_at: null,
    v3_care_activity_status: null,
    v3_care_activity_skill: null,
    v3_care_activity_finished_at: null,
    v3_care_cycle_water_completed: false,
    v3_care_cycle_sun_completed: false,
    v3_care_cycle_fertilizer_completed: false,
    ...overrides,
  };
}

function farmRow(overrides: Record<string, unknown> = {}) {
  return {
    active_balance: String(K_TREE),
    vault_balance: "0",
    storage_capital: String(K_STORAGE),
    juice_capital: String(K_JUICE),
    cleaner_capital: "0",
    active_earned: "85000",
    ...overrides,
  };
}

function mockTxn(
  row: Record<string, unknown>,
  farm: Record<string, unknown> = farmRow(),
  extraUpdates = 0,
) {
  queryMock
    .mockResolvedValueOnce(undefined) // BEGIN
    .mockResolvedValueOnce({ rows: [row] }) // SELECT FOR UPDATE
    .mockResolvedValueOnce({ rows: [farm] }); // farm capital
  for (let i = 0; i < 1 + extraUpdates; i++) {
    queryMock.mockResolvedValueOnce(undefined); // UPDATE
  }
  queryMock.mockResolvedValueOnce(undefined); // COMMIT
}

function mockFailAfterFarm(
  row: Record<string, unknown>,
  farm: Record<string, unknown> = farmRow(),
) {
  queryMock
    .mockResolvedValueOnce(undefined) // BEGIN
    .mockResolvedValueOnce({ rows: [row] })
    .mockResolvedValueOnce({ rows: [farm] })
    .mockResolvedValueOnce(undefined); // ROLLBACK
}

describe("parseDebugV3EnergyOriginBody", () => {
  it("defaults seconds to +1 game-second", () => {
    expect(
      parseDebugV3EnergyOriginBody({
        action: "addFreeEnergy",
        kind: "water",
      }),
    ).toEqual({
      action: "addFreeEnergy",
      kind: "water",
      seconds: DEBUG_ENERGY_ORIGIN_STEP_SECONDS,
    });
    expect(DEBUG_ENERGY_ORIGIN_STEP_SECONDS).toBe(1);
  });

  it("rejects unknown action/kind and fractional seconds", () => {
    expect(parseDebugV3EnergyOriginBody({})).toEqual({
      error: 'action must be "addFreeEnergy" or "addBackedEnergy"',
    });
    expect(
      parseDebugV3EnergyOriginBody({
        action: "addFreeEnergy",
        kind: "tree",
      }),
    ).toEqual({ error: 'kind must be "water", "sun", or "fertilizer"' });
    expect(
      parseDebugV3EnergyOriginBody({
        action: "addBackedEnergy",
        kind: "sun",
        seconds: 1.5,
      }),
    ).toEqual({ error: "seconds must be a whole integer >= 1" });
  });
});

describe("debugMutateEconomyV3EnergyOrigin", () => {
  const prevFlag = process.env.ENABLE_ECONOMY_V3_ROOTS;

  beforeEach(() => {
    queryMock.mockReset();
    releaseMock.mockReset();
    connectMock.mockClear();
    process.env.ENABLE_ECONOMY_V3_ROOTS = "true";
  });

  afterEach(() => {
    if (prevFlag === undefined) delete process.env.ENABLE_ECONOMY_V3_ROOTS;
    else process.env.ENABLE_ECONOMY_V3_ROOTS = prevFlag;
  });

  it("1. free water is minted at sourceK=0", async () => {
    mockTxn(baseLockedRow());
    const result = await debugMutateEconomyV3EnergyOrigin(
      1,
      { action: "addFreeEnergy", kind: "water", seconds: 1 },
      NOW,
    );
    expect(result.sourceK).toBe(0);
    expect(result.origin).toEqual({
      freeSeconds: 1,
      backedSeconds: 0,
      portions: [{ seconds: 1, sourceK: 0 }],
    });
    expect(result.v3Roots.roots.water.origin).toEqual(result.origin);
    expect(result.v3Roots.roots.water.seconds).toBe(1);
  });

  it("2. free sun is minted at sourceK=0", async () => {
    mockTxn(baseLockedRow());
    const result = await debugMutateEconomyV3EnergyOrigin(
      1,
      { action: "addFreeEnergy", kind: "sun" },
      NOW,
    );
    expect(result.sourceK).toBe(0);
    expect(result.origin.portions).toEqual([{ seconds: 1, sourceK: 0 }]);
    expect(result.v3Roots.roots.sun.origin?.freeSeconds).toBe(1);
    expect(result.v3Roots.roots.sun.origin?.backedSeconds).toBe(0);
  });

  it("3. free fertilizer is minted at sourceK=0", async () => {
    mockTxn(baseLockedRow());
    const result = await debugMutateEconomyV3EnergyOrigin(
      1,
      { action: "addFreeEnergy", kind: "fertilizer" },
      NOW,
    );
    expect(result.sourceK).toBe(0);
    expect(result.origin.portions).toEqual([{ seconds: 1, sourceK: 0 }]);
    expect(result.v3Roots.roots.fertilizer.origin?.freeSeconds).toBe(1);
  });

  it("4. backed water takes sourceK from juice capital", async () => {
    mockTxn(baseLockedRow());
    const result = await debugMutateEconomyV3EnergyOrigin(
      1,
      { action: "addBackedEnergy", kind: "water" },
      NOW,
    );
    expect(result.sourceK).toBe(K_JUICE);
    expect(result.farmK.water).toBe(K_JUICE);
    expect(result.origin).toEqual({
      freeSeconds: 0,
      backedSeconds: 1,
      portions: [{ seconds: 1, sourceK: K_JUICE }],
    });
    expect(result.v3Roots.roots.water.origin).toEqual(result.origin);
  });

  it("5. backed sun takes sourceK from tree capital", async () => {
    mockTxn(baseLockedRow());
    const result = await debugMutateEconomyV3EnergyOrigin(
      1,
      { action: "addBackedEnergy", kind: "sun" },
      NOW,
    );
    expect(result.sourceK).toBe(K_TREE);
    expect(result.origin.portions).toEqual([{ seconds: 1, sourceK: K_TREE }]);
    expect(result.v3Roots.roots.sun.origin?.backedSeconds).toBe(1);
    expect(result.v3Roots.roots.sun.origin?.freeSeconds).toBe(0);
  });

  it("6. backed fertilizer takes sourceK from storage capital", async () => {
    mockTxn(baseLockedRow());
    const result = await debugMutateEconomyV3EnergyOrigin(
      1,
      { action: "addBackedEnergy", kind: "fertilizer" },
      NOW,
    );
    expect(result.sourceK).toBe(K_STORAGE);
    expect(result.origin.portions).toEqual([
      { seconds: 1, sourceK: K_STORAGE },
    ]);
  });

  it("7. backed energy cannot be created when K=0", async () => {
    mockFailAfterFarm(
      baseLockedRow(),
      farmRow({ juice_capital: "0", active_balance: "0", storage_capital: "0" }),
    );
    await expect(
      debugMutateEconomyV3EnergyOrigin(
        1,
        { action: "addBackedEnergy", kind: "sun" },
        NOW,
      ),
    ).rejects.toMatchObject({
      status: 409,
      code: "zero_capital",
    });
    const sql = queryMock.mock.calls.map((c) => String(c[0]));
    expect(sql.some((s) => s.includes("UPDATE game_state"))).toBe(false);
    expect(sql.at(-1)).toBe("ROLLBACK");
  });

  it("8. free + backed can coexist in one energy bank", async () => {
    mockTxn(
      baseLockedRow({
        v3_root_sun_seconds: 1,
        v3_energy_ledger: {
          sun: { root: [{ seconds: 1, sourceK: 0 }], reserve: [] },
        },
      }),
    );
    const result = await debugMutateEconomyV3EnergyOrigin(
      1,
      { action: "addBackedEnergy", kind: "sun" },
      NOW,
    );
    expect(result.v3Roots.roots.sun.seconds).toBe(2);
    expect(result.origin).toEqual({
      freeSeconds: 1,
      backedSeconds: 1,
      portions: [
        { seconds: 1, sourceK: 0 },
        { seconds: 1, sourceK: K_TREE },
      ],
    });
  });

  it("9. total energy matches origin ledger sum", async () => {
    mockTxn(
      baseLockedRow({
        v3_root_fertilizer_seconds: 2,
        v3_energy_ledger: {
          fertilizer: {
            root: [
              { seconds: 1, sourceK: 0 },
              { seconds: 1, sourceK: K_STORAGE },
            ],
            reserve: [],
          },
        },
      }),
    );
    const result = await debugMutateEconomyV3EnergyOrigin(
      1,
      { action: "addFreeEnergy", kind: "fertilizer" },
      NOW,
    );
    const origin = result.v3Roots.roots.fertilizer.origin!;
    const ledgerSum = sumEnergyOriginEntries(origin.portions);
    expect(result.v3Roots.roots.fertilizer.seconds).toBe(3);
    expect(ledgerSum).toBe(3);
    expect(origin.freeSeconds + origin.backedSeconds).toBe(3);
    expect(origin.freeSeconds).toBe(2);
    expect(origin.backedSeconds).toBe(1);
  });

  it("10. debug-add cannot exceed capacity; leftover is clamped", async () => {
    mockTxn(
      baseLockedRow({
        v3_root_water_seconds: 24,
        v3_daily_cap_seconds: 20,
        streak_days: 5,
      }),
    );
    const result = await debugMutateEconomyV3EnergyOrigin(
      1,
      { action: "addFreeEnergy", kind: "water", seconds: 5 },
      NOW,
    );
    expect(result.v3Roots.effectivePresetSeconds).toBe(25);
    expect(result.appliedSeconds).toBe(1);
    expect(result.requestedSeconds).toBe(5);
    expect(result.v3Roots.roots.water.seconds).toBe(25);
    expect(result.clamp.discardedDebugAddition).toBe(4);
  });

  it("10c. filling the last capital-backed object resets generation progress", async () => {
    mockTxn(
      baseLockedRow({
        v3_root_water_seconds: 24,
        v3_root_sun_seconds: 25,
        v3_root_fertilizer_seconds: 25,
        v3_generation_progress: 0.1667,
        v3_daily_cap_seconds: 20,
        streak_days: 5,
      }),
    );
    const result = await debugMutateEconomyV3EnergyOrigin(
      1,
      { action: "addBackedEnergy", kind: "water" },
      NOW,
    );
    const updateSql = String(queryMock.mock.calls[3][0]);
    expect(updateSql).toMatch(/v3_generation_progress\s*=\s*0/);
    expect(result.v3Roots.roots.water.seconds).toBe(25);
    expect(result.v3Roots.generation.progress).toBe(0);
  });

  it("10b. debug-add errors when remaining capacity is 0", async () => {
    mockFailAfterFarm(
      baseLockedRow({
        v3_root_water_seconds: 25,
        v3_daily_cap_seconds: 20,
        streak_days: 5,
      }),
    );
    await expect(
      debugMutateEconomyV3EnergyOrigin(
        1,
        { action: "addFreeEnergy", kind: "water" },
        NOW,
      ),
    ).rejects.toMatchObject({
      status: 409,
      code: "capacity_full",
    });
  });

  it("11. snapshot origin ledger matches persisted mix (F5)", async () => {
    mockTxn(
      baseLockedRow({
        v3_root_sun_seconds: 1,
        v3_energy_ledger: {
          sun: { root: [{ seconds: 1, sourceK: 0 }], reserve: [] },
        },
      }),
    );
    const result = await debugMutateEconomyV3EnergyOrigin(
      1,
      { action: "addBackedEnergy", kind: "sun" },
      NOW,
    );
    const updateSql = String(queryMock.mock.calls[3][0]);
    const updateParams = queryMock.mock.calls[3][1] as unknown[];
    expect(updateSql).toContain("v3_energy_ledger");
    const persisted = updateParams[4] as {
      sun: { root: { seconds: number; sourceK: number }[] };
    };
    expect(persisted.sun.root).toEqual([
      { seconds: 1, sourceK: 0 },
      { seconds: 1, sourceK: K_TREE },
    ]);
    expect(result.v3Roots.roots.sun.origin?.portions).toEqual(
      persisted.sun.root,
    );
    expect(result.v3Roots.roots.sun.seconds).toBe(2);
  });

  it("does not write Excess / farm capital / T(K) columns", async () => {
    mockTxn(baseLockedRow());
    await debugMutateEconomyV3EnergyOrigin(
      1,
      { action: "addFreeEnergy", kind: "water" },
      NOW,
    );
    const updateSql = String(queryMock.mock.calls[3][0]);
    expect(updateSql).toContain("v3_root_water_seconds");
    expect(updateSql).toContain("v3_energy_ledger");
    expect(updateSql).not.toContain("v2_excess_seconds");
    expect(updateSql).not.toContain("active_balance");
    expect(updateSql).not.toContain("juice_capital");
    expect(updateSql).not.toContain("v3_daily_cap_seconds");
  });
});
