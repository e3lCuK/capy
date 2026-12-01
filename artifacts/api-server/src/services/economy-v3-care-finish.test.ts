import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";

const { poolConnectMock, clientQueryMock } = vi.hoisted(() => ({
  poolConnectMock: vi.fn(),
  clientQueryMock: vi.fn(),
}));

vi.mock("@workspace/db", () => ({
  pool: {
    connect: poolConnectMock,
    query: vi.fn(),
  },
}));

import { finishEconomyV3CareActivity } from "./economy-v3-care-finish";

const NOW = 1_700_000_000_000;

describe("finishEconomyV3CareActivity", () => {
  const prevFlag = process.env.ENABLE_ECONOMY_V3_ROOTS;

  beforeEach(() => {
    poolConnectMock.mockReset();
    clientQueryMock.mockReset();
    clientQueryMock.mockResolvedValue({ rows: [] });
    poolConnectMock.mockResolvedValue({
      query: clientQueryMock,
      release: vi.fn(),
    });
  });

  afterEach(() => {
    if (prevFlag === undefined) {
      delete process.env.ENABLE_ECONOMY_V3_ROOTS;
    } else {
      process.env.ENABLE_ECONOMY_V3_ROOTS = prevFlag;
    }
  });

  it("15. feature flag off → 403 without DB", async () => {
    delete process.env.ENABLE_ECONOMY_V3_ROOTS;
    await expect(
      finishEconomyV3CareActivity("42", "water", 0.5, NOW),
    ).rejects.toMatchObject({
      code: "feature_disabled",
      status: 403,
    });
    expect(poolConnectMock).not.toHaveBeenCalled();
  });

  it("12–14. finish stores skill; repeat is idempotent; reserves unchanged", async () => {
    process.env.ENABLE_ECONOMY_V3_ROOTS = "true";

    const state = {
      tutorial_done: true,
      tree_growth_mm: 0,
      tree_growth_remainder: 0,
      pending_base_reward: 5,
      pending_bonus_reward: 0,
      player_xp: 0,
      player_level: 1,
      v2_freshness: 1,
      v3_root_water_seconds: 0,
      v3_root_sun_seconds: 0,
      v3_root_fertilizer_seconds: 0,
      v3_reserve_water_seconds: 5,
      v3_reserve_sun_seconds: 10,
      v3_reserve_fertilizer_seconds: 8,
      v3_daily_cap_seconds: 20,
      v3_day_key: "2026-07-23",
      v3_generation_anchor_at: new Date(NOW),
      v3_generation_frozen_at: null as Date | null,
      v3_insurance_deadline_at: null as Date | null,
      v3_generation_progress: 0,
      v3_first_transferred_root: null as string | null,
      v3_transferred_roots: [] as string[],
      v3_care_activity_kind: "water" as string | null,
      v3_care_activity_preset_seconds: 7 as number | null,
      v3_care_activity_started_at: new Date(NOW) as Date | null,
      v3_care_activity_status: "active" as string | null,
      v3_care_activity_skill: null as number | null,
      v3_care_activity_finished_at: null as Date | null,
      v3_care_activity_result: null as unknown,
      v3_care_activity_energy_snapshot: {
        totalSeconds: 7,
        freeSeconds: 0,
        backedSeconds: 7,
        portions: [{ seconds: 7, sourceK: 100000 }],
      },
      v3_care_cycle_water_completed: false,
      v3_care_cycle_water_preset_seconds: null as number | null,
      v3_care_cycle_water_skill: null as number | null,
      v3_care_cycle_sun_completed: false,
      v3_care_cycle_sun_preset_seconds: null as number | null,
      v3_care_cycle_sun_skill: null as number | null,
      v3_care_cycle_fertilizer_completed: false,
      v3_care_cycle_fertilizer_preset_seconds: null as number | null,
      v3_care_cycle_fertilizer_skill: null as number | null,
      v3_care_cycle_started_at: new Date(NOW) as Date | null,
      v3_care_cycle_completed_at: null as Date | null,
      v3_care_cycle_status: null as string | null,
    };

    let finishUpdates = 0;
    let pendingUpdates = 0;
    let catchUpdates = 0;
    let catchDelta = 0;
    let accountCredits = 0;
    let incomeHistoryInserts = 0;
    clientQueryMock.mockImplementation(async (text: string, params?: unknown[]) => {
      if (text === "BEGIN" || text === "COMMIT" || text === "ROLLBACK") {
        return { rows: [] };
      }
      if (String(text).includes("FROM accounts") && String(text).includes("FOR UPDATE")) {
        return { rows: [{ balance: 100000, earned: 0, active_balance: "100000", active_earned: "0" }] };
      }
      if (String(text).includes("SELECT active_balance")) {
        return { rows: [{ active_balance: "100000" }] };
      }
      if (String(text).includes("FOR UPDATE")) {
        return { rows: [{ ...state }] };
      }
      if (String(text).includes("UPDATE accounts")) {
        accountCredits += 1;
        return { rows: [] };
      }
      if (String(text).includes("INSERT INTO income_history")) {
        incomeHistoryInserts += 1;
        return { rows: [] };
      }
      if (String(text).includes("UPDATE game_state")) {
        if (String(text).includes("v3_care_activity_result")) {
          state.v3_care_activity_result = JSON.parse(String(params?.[1]));
          return { rows: [] };
        }
        if (String(text).includes("total_water_drops")) {
          catchUpdates += 1;
          catchDelta = Number(params?.[1]);
          return { rows: [] };
        }
        if (String(text).includes("pending_base_reward")) {
          pendingUpdates += 1;
          state.pending_base_reward = Number(params?.[1]);
          state.pending_bonus_reward = Number(params?.[2]);
          return { rows: [] };
        }
        if (String(text).includes("player_xp")) {
          state.player_xp = Number(params?.[1]);
          state.player_level = Number(params?.[2]);
          return { rows: [] };
        }
        if (String(text).includes("v3_care_activity_skill")) {
          finishUpdates += 1;
          state.v3_care_activity_skill = Number(params?.[1]);
          state.v3_care_activity_finished_at = params?.[2] as Date;
          state.v3_care_activity_status = String(params?.[3]);
          if (String(text).includes("v3_care_cycle_sun_completed")) {
            state.v3_care_cycle_water_completed = Boolean(params?.[4]);
            state.v3_care_cycle_water_preset_seconds = params?.[5] as number | null;
            state.v3_care_cycle_water_skill = params?.[6] as number | null;
            state.v3_care_cycle_sun_completed = Boolean(params?.[7]);
            state.v3_care_cycle_sun_preset_seconds = params?.[8] as number | null;
            state.v3_care_cycle_sun_skill = params?.[9] as number | null;
            state.v3_care_cycle_fertilizer_completed = Boolean(params?.[10]);
            state.v3_care_cycle_fertilizer_preset_seconds =
              params?.[11] as number | null;
            state.v3_care_cycle_fertilizer_skill = params?.[12] as number | null;
            state.v3_care_cycle_completed_at = (params?.[13] as Date | null) ?? null;
            state.v3_care_cycle_status = String(params?.[14]);
          }
        }
        return { rows: [] };
      }
      return { rows: [] };
    });

    const first = await finishEconomyV3CareActivity(
      "42",
      "water",
      0.55,
      NOW + 1,
      12,
    );
    expect(first.finished).toBe(true);
    expect(first.alreadyCompleted).toBe(false);
    expect(first.skill).toBe(0.55);
    expect(first.income.total).toBeGreaterThan(0);
    expect(first.income.presetSeconds).toBe(7);
    // Money stays pending — balance unchanged until coin / claimAll.
    expect(first.balances.balance).toBe(100000);
    expect(first.pendingBaseReward + first.pendingBonusReward).toBeCloseTo(
      5 + first.income.total,
      8,
    );
    expect(first.v3Roots.careSession.result?.income.total).toBeCloseTo(
      first.income.total,
      8,
    );
    expect(first.v3Roots.careSession.result?.income.total).toBeLessThan(
      first.pendingBaseReward,
    );
    expect(pendingUpdates).toBe(1);
    expect(accountCredits).toBe(0);
    expect(incomeHistoryInserts).toBe(0);
    expect(first.v3Roots.careSession.status).toBe("completed");
    expect(first.v3Roots.careSession.skill).toBe(0.55);
    expect(first.v3Roots.careCycle.activities.water).toEqual({
      completed: false,
      presetSeconds: null,
      skill: null,
    });
    expect(first.xp).toBe(17);
    expect(first.playerXp).toBe(first.xp);
    expect(first.v3Roots.careSession.active).toBe(false);
    expect(first.v3Roots.reserves.water.seconds).toBe(5);
    expect(first.v3Roots.reserves.sun.seconds).toBe(10);
    expect(finishUpdates).toBe(1);
    expect(catchUpdates).toBe(1);
    expect(catchDelta).toBe(12);

    const second = await finishEconomyV3CareActivity(
      "42",
      "water",
      0.9,
      NOW + 2,
      99,
    );
    expect(second.alreadyCompleted).toBe(true);
    expect(second.skill).toBe(0.55);
    expect(second.income.total).toBeCloseTo(first.income.total, 8);
    expect(second.pendingBaseReward).toBe(first.pendingBaseReward);
    expect(second.pendingBonusReward).toBe(first.pendingBonusReward);
    expect(second.balances.balance).toBe(100000);
    expect(second.v3Roots.careSession.result).toEqual(first.v3Roots.careSession.result);
    expect(second.v3Roots.careSession.skill).toBe(0.55);
    expect(second.v3Roots.careCycle.activities.water.completed).toBe(false);
    expect(second.xp).toBe(first.xp);
    expect(state.player_xp).toBe(first.playerXp);
    expect(finishUpdates).toBe(1);
    expect(pendingUpdates).toBe(1);
    expect(catchUpdates).toBe(1);
    expect(accountCredits).toBe(0);
    expect(state.v3_reserve_water_seconds).toBe(5);
  });

  it("increments catch counters during tutorial (achievements)", async () => {
    process.env.ENABLE_ECONOMY_V3_ROOTS = "true";

    const state = {
      tutorial_done: false,
      tree_growth_mm: 0,
      tree_growth_remainder: 0,
      pending_base_reward: 0,
      pending_bonus_reward: 0,
      v2_freshness: 1,
      v3_root_water_seconds: 0,
      v3_root_sun_seconds: 0,
      v3_root_fertilizer_seconds: 0,
      v3_reserve_water_seconds: 5,
      v3_reserve_sun_seconds: 10,
      v3_reserve_fertilizer_seconds: 8,
      v3_daily_cap_seconds: 20,
      v3_day_key: "2026-07-23",
      v3_generation_anchor_at: new Date(NOW),
      v3_generation_frozen_at: null as Date | null,
      v3_insurance_deadline_at: null as Date | null,
      v3_generation_progress: 0,
      v3_first_transferred_root: null as string | null,
      v3_transferred_roots: [] as string[],
      v3_care_activity_kind: "sun" as string | null,
      v3_care_activity_preset_seconds: 7 as number | null,
      v3_care_activity_started_at: new Date(NOW) as Date | null,
      v3_care_activity_status: "active" as string | null,
      v3_care_activity_skill: null as number | null,
      v3_care_activity_finished_at: null as Date | null,
      v3_care_cycle_water_completed: false,
      v3_care_cycle_water_preset_seconds: null as number | null,
      v3_care_cycle_water_skill: null as number | null,
      v3_care_cycle_sun_completed: false,
      v3_care_cycle_sun_preset_seconds: null as number | null,
      v3_care_cycle_sun_skill: null as number | null,
      v3_care_cycle_fertilizer_completed: false,
      v3_care_cycle_fertilizer_preset_seconds: null as number | null,
      v3_care_cycle_fertilizer_skill: null as number | null,
      v3_care_cycle_started_at: new Date(NOW) as Date | null,
      v3_care_cycle_completed_at: null as Date | null,
      v3_care_cycle_status: null as string | null,
    };

    let sunCatchUpdates = 0;
    let sunCatchDelta = 0;
    let pendingUpdates = 0;
    clientQueryMock.mockImplementation(async (text: string, params?: unknown[]) => {
      if (text === "BEGIN" || text === "COMMIT" || text === "ROLLBACK") {
        return { rows: [] };
      }
      if (String(text).includes("FROM accounts") && String(text).includes("FOR UPDATE")) {
        return { rows: [{ balance: 100000, earned: 0, active_balance: "100000", active_earned: "0" }] };
      }
      if (String(text).includes("SELECT active_balance")) {
        return { rows: [{ active_balance: "100000" }] };
      }
      if (String(text).includes("FOR UPDATE")) {
        return { rows: [{ ...state }] };
      }
      if (String(text).includes("UPDATE game_state")) {
        if (String(text).includes("total_sun_catches")) {
          sunCatchUpdates += 1;
          sunCatchDelta = Number(params?.[1]);
          return { rows: [] };
        }
        if (String(text).includes("pending_base_reward")) {
          pendingUpdates += 1;
          return { rows: [] };
        }
        if (String(text).includes("v3_care_activity_skill")) {
          state.v3_care_activity_status = "completed";
          state.v3_care_activity_skill = 0.4;
          return { rows: [] };
        }
      }
      return { rows: [] };
    });

    const result = await finishEconomyV3CareActivity(
      "42",
      "sun",
      0.4,
      NOW + 1,
      7,
    );
    expect(result.finished).toBe(true);
    expect(result.alreadyCompleted).toBe(false);
    expect(sunCatchUpdates).toBe(1);
    expect(sunCatchDelta).toBe(7);
    // Tutorial must not persist pending income.
    expect(pendingUpdates).toBe(0);
    expect(result.pendingBaseReward).toBe(0);
  });

  it("tutorial sun with fixed reward stores three apples and one ruble", async () => {
    process.env.ENABLE_ECONOMY_V3_ROOTS = "true";

    const state = {
      tutorial_done: false,
      tree_growth_mm: 0,
      tree_growth_remainder: 0,
      pending_base_reward: 0,
      pending_bonus_reward: 0,
      total_apples: 0,
      player_xp: 0,
      player_level: 1,
      v2_freshness: 1,
      v3_root_water_seconds: 0,
      v3_root_sun_seconds: 0,
      v3_root_fertilizer_seconds: 0,
      v3_reserve_water_seconds: 0,
      v3_reserve_sun_seconds: 5,
      v3_reserve_fertilizer_seconds: 0,
      v3_daily_cap_seconds: 20,
      v3_day_key: "2026-07-23",
      v3_generation_anchor_at: new Date(NOW),
      v3_generation_frozen_at: null as Date | null,
      v3_insurance_deadline_at: null as Date | null,
      v3_generation_progress: 0,
      v3_first_transferred_root: null as string | null,
      v3_transferred_roots: [] as string[],
      tutorial_sun_catch_ready_at: new Date(NOW),
      tutorial_sun_reward_at: null as Date | null,
      v3_care_activity_kind: "sun" as string | null,
      v3_care_activity_preset_seconds: 5 as number | null,
      v3_care_activity_started_at: new Date(NOW) as Date | null,
      v3_care_activity_status: "active" as string | null,
      v3_care_activity_skill: null as number | null,
      v3_care_activity_finished_at: null as Date | null,
      v3_care_cycle_water_completed: false,
      v3_care_cycle_water_preset_seconds: null as number | null,
      v3_care_cycle_water_skill: null as number | null,
      v3_care_cycle_sun_completed: false,
      v3_care_cycle_sun_preset_seconds: null as number | null,
      v3_care_cycle_sun_skill: null as number | null,
      v3_care_cycle_fertilizer_completed: false,
      v3_care_cycle_fertilizer_preset_seconds: null as number | null,
      v3_care_cycle_fertilizer_skill: null as number | null,
      v3_care_cycle_started_at: new Date(NOW) as Date | null,
      v3_care_cycle_completed_at: null as Date | null,
      v3_care_cycle_status: null as string | null,
    };

    let awardApples: unknown = null;
    let awardObject: unknown = null;
    let awardPending: unknown = null;
    let settledClaim = false;
    clientQueryMock.mockImplementation(async (text: string, params?: unknown[]) => {
      if (text === "BEGIN" || text === "COMMIT" || text === "ROLLBACK") {
        return { rows: [] };
      }
      if (String(text).includes("FROM accounts") && String(text).includes("FOR UPDATE")) {
        return { rows: [{ balance: 100000, earned: 0, active_balance: "100000", active_earned: "0" }] };
      }
      if (String(text).includes("SELECT active_balance")) {
        return { rows: [{ active_balance: "100000" }] };
      }
      if (String(text).includes("FOR UPDATE")) {
        return { rows: [{ ...state }] };
      }
      if (String(text).includes("UPDATE game_state")) {
        if (String(text).includes("v3_care_cycle_claimed_at")) {
          settledClaim = true;
          expect(String(text)).toMatch(/v3_care_cycle_claimed_tree_growth\s*=\s*0/);
          expect(String(text)).not.toMatch(/tree_growth_mm|apple_progress/);
        }
        if (String(text).includes("tutorial_sun_reward_at")) {
          const xp = Number(params?.[2]);
          awardPending = 1;
          awardObject = "tree";
          awardApples = 3;
          state.pending_base_reward = 1;
          state.total_apples = 3;
          state.player_xp = xp;
          state.player_level = Number(params?.[3]);
          state.tutorial_sun_reward_at = params?.[1] as Date;
          state.v3_root_sun_seconds = 0;
          state.v3_reserve_sun_seconds = 0;
          return {
            rows: [{
              pending_base_reward: 1,
              pending_bonus_reward: 0,
              total_apples: 3,
              player_xp: xp,
              player_level: Number(params?.[3]),
              tutorial_sun_reward_at: params?.[1],
              v3_root_sun_seconds: 0,
              v3_reserve_sun_seconds: 0,
            }],
          };
        }
        if (String(text).includes("v3_care_activity_skill")) {
          state.v3_care_activity_status = "completed";
          state.v3_care_activity_skill = 0;
          return { rows: [] };
        }
      }
      return { rows: [] };
    });

    const result = await finishEconomyV3CareActivity(
      "42",
      "sun",
      1,
      NOW + 1,
      3,
    );
    expect(result.applesAwarded).toBe(3);
    expect(result.income.base).toBe(1);
    expect(result.income.bonus).toBe(0);
    expect(result.income.total).toBe(1);
    expect(result.pendingBaseReward).toBe(1);
    // Skill 100, T = 5 → round(5 + 95 × 5 / 25) = 24.
    expect(result.xp).toBe(24);
    expect(result.playerXp).toBe(24);
    expect(settledClaim).toBe(true);
    expect(awardPending).toBe(1);
    expect(awardObject).toBe("tree");
    expect(awardApples).toBe(3);
  });

  it("tutorial water pays one juice, one ruble, and XP only after the factory boost", async () => {
    process.env.ENABLE_ECONOMY_V3_ROOTS = "true";

    const state = {
      tutorial_done: false,
      tree_growth_mm: 0,
      tree_growth_remainder: 0,
      pending_base_reward: 0,
      pending_bonus_reward: 0,
      total_apples: 3,
      warehouse_capacity: 10,
      warehouse_juice: 0,
      warehouse_gear_count: 1,
      factory_lifetime_juice: 0,
      player_xp: 0,
      player_level: 1,
      v2_freshness: 1,
      v3_root_water_seconds: 20,
      v3_root_sun_seconds: 0,
      v3_root_fertilizer_seconds: 0,
      v3_reserve_water_seconds: 5,
      v3_reserve_sun_seconds: 0,
      v3_reserve_fertilizer_seconds: 0,
      v3_daily_cap_seconds: 20,
      v3_day_key: "2026-07-23",
      v3_generation_anchor_at: new Date(NOW),
      v3_generation_frozen_at: null as Date | null,
      v3_insurance_deadline_at: null as Date | null,
      v3_generation_progress: 0,
      v3_first_transferred_root: null as string | null,
      v3_transferred_roots: [] as string[],
      tutorial_sun_reward_at: new Date(NOW),
      tutorial_water_reward_ready_at: new Date(NOW),
      tutorial_water_reward_at: null as Date | null,
      v3_care_activity_result: null as unknown,
      v3_care_activity_kind: "water" as string | null,
      v3_care_activity_preset_seconds: 25 as number | null,
      v3_care_activity_started_at: new Date(NOW) as Date | null,
      v3_care_activity_status: "active" as string | null,
      v3_care_activity_skill: null as number | null,
      v3_care_activity_finished_at: null as Date | null,
      v3_care_cycle_water_completed: false,
      v3_care_cycle_water_preset_seconds: null as number | null,
      v3_care_cycle_water_skill: null as number | null,
      v3_care_cycle_sun_completed: false,
      v3_care_cycle_sun_preset_seconds: null as number | null,
      v3_care_cycle_sun_skill: null as number | null,
      v3_care_cycle_fertilizer_completed: false,
      v3_care_cycle_fertilizer_preset_seconds: null as number | null,
      v3_care_cycle_fertilizer_skill: null as number | null,
      v3_care_cycle_started_at: new Date(NOW) as Date | null,
      v3_care_cycle_completed_at: null as Date | null,
      v3_care_cycle_status: null as string | null,
    };

    let awardSql = "";
    clientQueryMock.mockImplementation(async (text: string, params?: unknown[]) => {
      if (text === "BEGIN" || text === "COMMIT" || text === "ROLLBACK") {
        return { rows: [] };
      }
      if (String(text).includes("FROM accounts") && String(text).includes("FOR UPDATE")) {
        return { rows: [{ balance: 100000, earned: 0, active_balance: "100000", active_earned: "0" }] };
      }
      if (String(text).includes("SELECT active_balance")) {
        return { rows: [{ active_balance: "100000" }] };
      }
      if (String(text).includes("FOR UPDATE")) {
        return { rows: [{ ...state }] };
      }
      if (String(text).includes("tutorial_water_reward_at =")) {
        awardSql = String(text);
        const xp = Number(params?.[2]);
        state.pending_base_reward = 1;
        state.total_apples = Number(params?.[4]);
        state.warehouse_juice = Number(params?.[5]);
        state.factory_lifetime_juice = Number(params?.[6]);
        state.player_xp = xp;
        state.player_level = Number(params?.[3]);
        state.tutorial_water_reward_at = params?.[1] as Date;
        state.v3_root_water_seconds = 0;
        state.v3_reserve_water_seconds = 0;
        state.v3_care_activity_result = JSON.parse(String(params?.[7]));
        return {
          rows: [{
            pending_base_reward: 1,
            pending_bonus_reward: 0,
            total_apples: state.total_apples,
            warehouse_juice: state.warehouse_juice,
            factory_lifetime_juice: state.factory_lifetime_juice,
            player_xp: xp,
            player_level: state.player_level,
            tutorial_water_reward_at: params?.[1],
            v3_root_water_seconds: 0,
            v3_reserve_water_seconds: 0,
            v3_care_activity_result: state.v3_care_activity_result,
          }],
        };
      }
      if (String(text).includes("v3_care_activity_result")) {
        state.v3_care_activity_result = JSON.parse(String(params?.[1]));
        return { rows: [] };
      }
      if (String(text).includes("v3_care_activity_skill")) {
        state.v3_care_activity_status = "completed";
        state.v3_care_activity_skill = 0.15;
        return { rows: [] };
      }
      return { rows: [] };
    });

    const result = await finishEconomyV3CareActivity(
      "42",
      "water",
      0.15,
      NOW + 1,
      4,
    );
    expect(result.juiceAwarded).toBe(1);
    expect(result.income.base).toBe(1);
    expect(result.income.bonus).toBe(0);
    expect(result.income.total).toBe(1);
    expect(result.pendingBaseReward).toBe(1);
    expect(result.xp).toBe(15);
    expect(result.playerXp).toBe(15);
    expect(result.warehouse.juice).toBe(1);
    expect(result.warehouse.apples).toBe(0);
    expect(awardSql).toContain("pending_base_reward + 1");
    expect(awardSql).toContain("pending_income_object = 'juice'");
    expect(awardSql).toContain("tutorial_water_reward_ready_at IS NOT NULL");
    expect(awardSql).toContain("v3_care_activity_result");
    expect(state.player_xp).toBe(15);
    expect(state.v3_care_activity_result).toMatchObject({
      xp: 15,
      stored: { juice: 1 },
    });
  });

  it("tutorial water without the factory mark pays nothing, even if a client flag is sent", async () => {
    process.env.ENABLE_ECONOMY_V3_ROOTS = "true";
    const state = {
      tutorial_done: false,
      pending_base_reward: 0,
      pending_bonus_reward: 0,
      total_apples: 3,
      warehouse_capacity: 10,
      warehouse_juice: 0,
      warehouse_gear_count: 1,
      factory_lifetime_juice: 0,
      player_xp: 0,
      player_level: 1,
      tutorial_water_reward_ready_at: null as Date | null,
      tutorial_water_reward_at: null as Date | null,
      v3_root_water_seconds: 20,
      v3_reserve_water_seconds: 5,
      v3_daily_cap_seconds: 20,
      v3_care_activity_kind: "water" as string | null,
      v3_care_activity_preset_seconds: 25 as number | null,
      v3_care_activity_started_at: new Date(NOW) as Date | null,
      v3_care_activity_status: "active" as string | null,
      v3_care_activity_result: null as unknown,
    };
    let paid = false;
    clientQueryMock.mockImplementation(async (text: string) => {
      if (text === "BEGIN" || text === "COMMIT" || text === "ROLLBACK") {
        return { rows: [] };
      }
      if (String(text).includes("FROM accounts") && String(text).includes("FOR UPDATE")) {
        return { rows: [{ balance: 0, earned: 0, active_balance: "0", active_earned: "0" }] };
      }
      if (String(text).includes("SELECT active_balance")) {
        return { rows: [{ active_balance: "0" }] };
      }
      if (String(text).includes("FOR UPDATE")) {
        return { rows: [{ ...state }] };
      }
      if (String(text).includes("tutorial_water_reward_at =")) {
        paid = true;
      }
      if (String(text).includes("player_xp")) {
        throw new Error("tutorial water must not add XP without the factory mark");
      }
      return { rows: [] };
    });

    const result = await finishEconomyV3CareActivity("42", "water", 0.15, NOW + 1, 4);
    expect(paid).toBe(false);
    expect(result.juiceAwarded).toBe(0);
    expect(result.income.total).toBe(0);
    expect(result.pendingBaseReward).toBe(0);
    expect(result.xp).toBe(0);
    expect(result.playerXp).toBe(0);
    expect(result.warehouse.apples).toBe(3);
  });

  it("tutorial warehouse still pays 1 ruble and 1 gear, with XP from the real duration", async () => {
    process.env.ENABLE_ECONOMY_V3_ROOTS = "true";
    const state = {
      tutorial_done: false,
      tree_growth_mm: 0,
      pending_base_reward: 0,
      pending_bonus_reward: 0,
      total_apples: 0,
      warehouse_capacity: 10,
      warehouse_juice: 0,
      warehouse_gear_count: 0,
      warehouse_gear_progress: 0,
      factory_lifetime_juice: 0,
      player_xp: 0,
      player_level: 1,
      v3_reserve_fertilizer_seconds: 0,
      v3_daily_cap_seconds: 20,
      v3_care_activity_kind: "fertilizer" as string | null,
      v3_care_activity_preset_seconds: 25 as number | null,
      v3_care_activity_started_at: new Date(NOW) as Date | null,
      v3_care_activity_status: "active" as string | null,
      v3_care_activity_skill: null as number | null,
      v3_care_cycle_fertilizer_completed: false,
      v3_care_cycle_status: null as string | null,
    };
    clientQueryMock.mockImplementation(async (text: string, params?: unknown[]) => {
      if (text === "BEGIN" || text === "COMMIT" || text === "ROLLBACK") {
        return { rows: [] };
      }
      if (String(text).includes("FROM accounts") && String(text).includes("FOR UPDATE")) {
        return { rows: [{ balance: 10000, earned: 0, active_balance: "0", active_earned: "0" }] };
      }
      if (String(text).includes("SELECT active_balance")) {
        return { rows: [{ active_balance: "0" }] };
      }
      if (String(text).includes("FOR UPDATE")) {
        return { rows: [{ ...state }] };
      }
      if (String(text).includes("tutorial_warehouse_lesson_at")) {
        const xp = Number(params?.[2]);
        state.pending_base_reward = 1;
        state.warehouse_gear_count = 1;
        state.player_xp = xp;
        state.player_level = Number(params?.[3]);
        return {
          rows: [{
            pending_base_reward: 1,
            pending_bonus_reward: 0,
            warehouse_gear_count: 1,
            player_xp: xp,
            player_level: Number(params?.[3]),
            tutorial_warehouse_lesson_at: params?.[1],
          }],
        };
      }
      if (String(text).includes("pending_income_object")) {
        state.pending_base_reward = Number(params?.[1]);
        state.pending_bonus_reward = Number(params?.[2]);
        return { rows: [] };
      }
      if (String(text).includes("warehouse_gear_count")) {
        state.warehouse_gear_count = Number(params?.[1]);
        state.warehouse_gear_progress = Number(params?.[2]);
        return { rows: [] };
      }
      if (String(text).includes("player_xp")) {
        state.player_xp = Number(params?.[1]);
        state.player_level = Number(params?.[2]);
        return { rows: [] };
      }
      if (String(text).includes("v3_care_activity_skill")) {
        state.v3_care_activity_status = "completed";
        state.v3_care_activity_skill = 1;
        return { rows: [] };
      }
      return { rows: [] };
    });

    const result = await finishEconomyV3CareActivity(
      "42",
      "fertilizer",
      1,
      NOW + 1,
      20,
    );
    expect(result.income.total).toBe(1);
    expect(result.gearsAwarded).toBe(1);
    expect(result.xp).toBe(100);
    expect(result.playerXp).toBe(100);
    expect(state.warehouse_gear_count).toBe(1);
    expect(state.pending_base_reward).toBe(1);
  });

  it("mixed origin: XP uses all 20s, money only 1 backed second at formation K", async () => {
    process.env.ENABLE_ECONOMY_V3_ROOTS = "true";
    const { computeIncomeForOneGame } = await import("./economy-v2-care-income");
    const paid = computeIncomeForOneGame({
      capital: 100000,
      presetSeconds: 1,
      skill: 1,
    });
    const all20 = computeIncomeForOneGame({
      capital: 100000,
      presetSeconds: 20,
      skill: 1,
    });

    const state = {
      tutorial_done: true,
      tree_growth_mm: 0,
      tree_growth_remainder: 0,
      pending_base_reward: 0,
      pending_bonus_reward: 0,
      player_xp: 0,
      player_level: 1,
      v2_freshness: 1,
      v3_root_water_seconds: 0,
      v3_root_sun_seconds: 0,
      v3_root_fertilizer_seconds: 0,
      v3_reserve_water_seconds: 0,
      v3_reserve_sun_seconds: 0,
      v3_reserve_fertilizer_seconds: 0,
      v3_daily_cap_seconds: 20,
      v3_day_key: "2026-07-23",
      v3_generation_anchor_at: new Date(NOW),
      v3_generation_frozen_at: null as Date | null,
      v3_insurance_deadline_at: null as Date | null,
      v3_generation_progress: 0,
      v3_first_transferred_root: null as string | null,
      v3_transferred_roots: [] as string[],
      v3_care_activity_kind: "sun" as string | null,
      v3_care_activity_preset_seconds: 20 as number | null,
      v3_care_activity_started_at: new Date(NOW) as Date | null,
      v3_care_activity_status: "active" as string | null,
      v3_care_activity_skill: null as number | null,
      v3_care_activity_finished_at: null as Date | null,
      v3_care_activity_energy_snapshot: {
        totalSeconds: 20,
        freeSeconds: 19,
        backedSeconds: 1,
        portions: [
          { seconds: 19, sourceK: 0 },
          { seconds: 1, sourceK: 100000 },
        ],
      },
      v3_care_cycle_water_completed: false,
      v3_care_cycle_water_preset_seconds: null as number | null,
      v3_care_cycle_water_skill: null as number | null,
      v3_care_cycle_sun_completed: false,
      v3_care_cycle_sun_preset_seconds: null as number | null,
      v3_care_cycle_sun_skill: null as number | null,
      v3_care_cycle_fertilizer_completed: false,
      v3_care_cycle_fertilizer_preset_seconds: null as number | null,
      v3_care_cycle_fertilizer_skill: null as number | null,
      v3_care_cycle_started_at: new Date(NOW) as Date | null,
      v3_care_cycle_completed_at: null as Date | null,
      v3_care_cycle_status: "in_progress" as string | null,
    };

    clientQueryMock.mockImplementation(async (text: string) => {
      if (text === "BEGIN" || text === "COMMIT" || text === "ROLLBACK") {
        return { rows: [] };
      }
      if (String(text).includes("FROM accounts") && String(text).includes("FOR UPDATE")) {
        return { rows: [{ balance: 0, earned: 0, active_balance: "0", active_earned: "0" }] };
      }
      if (String(text).includes("FOR UPDATE")) {
        return { rows: [{ ...state }] };
      }
      if (String(text).includes("UPDATE game_state")) {
        return { rows: [] };
      }
      return { rows: [] };
    });

    const result = await finishEconomyV3CareActivity("42", "sun", 1, NOW + 1);
    expect(result.income.total).toBeCloseTo(paid.total, 8);
    expect(result.income.total).toBeLessThan(all20.total);
    expect(result.income.presetSeconds).toBe(20);
  });

  it("missing origin snapshot pays 0 even if tree capital is 100k", async () => {
    process.env.ENABLE_ECONOMY_V3_ROOTS = "true";
    const state = {
      tutorial_done: true,
      tree_growth_mm: 0,
      tree_growth_remainder: 0,
      pending_base_reward: 0,
      pending_bonus_reward: 0,
      player_xp: 0,
      player_level: 1,
      v2_freshness: 1,
      v3_root_water_seconds: 0,
      v3_root_sun_seconds: 0,
      v3_root_fertilizer_seconds: 0,
      v3_reserve_water_seconds: 5,
      v3_reserve_sun_seconds: 10,
      v3_reserve_fertilizer_seconds: 8,
      v3_daily_cap_seconds: 20,
      v3_day_key: "2026-07-23",
      v3_generation_anchor_at: new Date(NOW),
      v3_generation_frozen_at: null as Date | null,
      v3_insurance_deadline_at: null as Date | null,
      v3_generation_progress: 0,
      v3_first_transferred_root: null as string | null,
      v3_transferred_roots: [] as string[],
      v3_care_activity_kind: "water" as string | null,
      v3_care_activity_preset_seconds: 7 as number | null,
      v3_care_activity_started_at: new Date(NOW) as Date | null,
      v3_care_activity_status: "active" as string | null,
      v3_care_activity_skill: null as number | null,
      v3_care_activity_finished_at: null as Date | null,
      v3_care_cycle_water_completed: false,
      v3_care_cycle_water_preset_seconds: null as number | null,
      v3_care_cycle_water_skill: null as number | null,
      v3_care_cycle_sun_completed: false,
      v3_care_cycle_sun_preset_seconds: null as number | null,
      v3_care_cycle_sun_skill: null as number | null,
      v3_care_cycle_fertilizer_completed: false,
      v3_care_cycle_fertilizer_preset_seconds: null as number | null,
      v3_care_cycle_fertilizer_skill: null as number | null,
      v3_care_cycle_started_at: new Date(NOW) as Date | null,
      v3_care_cycle_completed_at: null as Date | null,
      v3_care_cycle_status: null as string | null,
    };

    clientQueryMock.mockImplementation(async (text: string) => {
      if (text === "BEGIN" || text === "COMMIT" || text === "ROLLBACK") {
        return { rows: [] };
      }
      if (String(text).includes("FROM accounts") && String(text).includes("FOR UPDATE")) {
        return { rows: [{ balance: 100000, earned: 0, active_balance: "100000", active_earned: "0" }] };
      }
      if (String(text).includes("FOR UPDATE")) {
        return { rows: [{ ...state }] };
      }
      if (String(text).includes("UPDATE game_state")) {
        return { rows: [] };
      }
      return { rows: [] };
    });

    const result = await finishEconomyV3CareActivity("42", "water", 1, NOW + 1);
    expect(result.income.total).toBe(0);
    expect(result.xp).toBeGreaterThan(0);
  });

  it("fertilizer awards Gear Progress without replacing XP or money", async () => {
    process.env.ENABLE_ECONOMY_V3_ROOTS = "true";

    const state = {
      tutorial_done: true,
      tree_growth_mm: 0,
      tree_growth_remainder: 0,
      pending_base_reward: 0,
      pending_bonus_reward: 0,
      player_xp: 0,
      player_level: 1,
      v2_freshness: 1,
      total_apples: 0,
      warehouse_capacity: 10,
      warehouse_gear_count: 0,
      warehouse_gear_progress: 0,
      warehouse_juice: 0,
      v3_root_water_seconds: 0,
      v3_root_sun_seconds: 0,
      v3_root_fertilizer_seconds: 0,
      v3_reserve_water_seconds: 5,
      v3_reserve_sun_seconds: 10,
      v3_reserve_fertilizer_seconds: 8,
      v3_daily_cap_seconds: 20,
      v3_day_key: "2026-07-23",
      v3_generation_anchor_at: new Date(NOW),
      v3_generation_frozen_at: null as Date | null,
      v3_insurance_deadline_at: null as Date | null,
      v3_generation_progress: 0,
      v3_first_transferred_root: null as string | null,
      v3_transferred_roots: [] as string[],
      v3_care_activity_kind: "fertilizer" as string | null,
      v3_care_activity_preset_seconds: 25 as number | null,
      v3_care_activity_started_at: new Date(NOW) as Date | null,
      v3_care_activity_status: "active" as string | null,
      v3_care_activity_skill: null as number | null,
      v3_care_activity_finished_at: null as Date | null,
      v3_care_activity_energy_snapshot: {
        totalSeconds: 25,
        freeSeconds: 0,
        backedSeconds: 25,
        portions: [{ seconds: 25, sourceK: 100000 }],
      },
      v3_care_cycle_water_completed: false,
      v3_care_cycle_water_preset_seconds: null as number | null,
      v3_care_cycle_sun_completed: false,
      v3_care_cycle_sun_preset_seconds: null as number | null,
      v3_care_cycle_fertilizer_completed: false,
      v3_care_cycle_fertilizer_preset_seconds: null as number | null,
      v3_care_cycle_fertilizer_skill: null as number | null,
      v3_care_cycle_started_at: null as Date | null,
      v3_care_cycle_completed_at: null as Date | null,
      v3_care_cycle_status: null as string | null,
      v3_care_activity_result: null as unknown,
    };

    clientQueryMock.mockImplementation(async (text: string, params?: unknown[]) => {
      if (text === "BEGIN" || text === "COMMIT" || text === "ROLLBACK") {
        return { rows: [] };
      }
      if (String(text).includes("FROM accounts") && String(text).includes("FOR UPDATE")) {
        return { rows: [{ balance: 100000, earned: 0, active_balance: "100000", active_earned: "0" }] };
      }
      if (String(text).includes("FOR UPDATE")) {
        return { rows: [{ ...state }] };
      }
      if (String(text).includes("v3_care_activity_result")) {
        state.v3_care_activity_result = JSON.parse(String(params?.[1]));
        return { rows: [] };
      }
      if (String(text).includes("warehouse_gear_count")) {
        state.warehouse_gear_count = Number(params?.[1]);
        state.warehouse_gear_progress = Number(params?.[2]);
        return { rows: [] };
      }
      if (String(text).includes("player_xp")) {
        state.player_xp = Number(params?.[1]);
        return { rows: [] };
      }
      if (String(text).includes("pending_base_reward")) {
        state.pending_base_reward = Number(params?.[1]);
        state.pending_bonus_reward = Number(params?.[2]);
        return { rows: [] };
      }
      if (String(text).includes("v3_care_activity_skill")) {
        state.v3_care_activity_skill = Number(params?.[1]);
        state.v3_care_activity_status = String(params?.[3]);
        return { rows: [] };
      }
      return { rows: [] };
    });

    const first = await finishEconomyV3CareActivity("42", "fertilizer", 0.9, NOW + 1);
    expect(first.xp).toBeGreaterThan(0);
    expect(first.income.total).toBeGreaterThan(0);
    expect(first.gearsAwarded).toBe(1);
    expect(first.gearProgressAwarded).toBe(1);
    expect(first.warehouse.gearCount).toBe(1);
    expect(first.warehouse.gearProgress).toBe(0);
    expect(first.warehouse.capacity).toBe(10);
    expect(first.warehouse.stage).toBe(1);
    expect(state.warehouse_gear_count).toBe(1);

    const replay = await finishEconomyV3CareActivity("42", "fertilizer", 0.9, NOW + 2);
    expect(replay.alreadyCompleted).toBe(true);
    expect(replay.gearsAwarded).toBe(first.gearsAwarded);
    expect(replay.gearProgressAwarded).toBe(first.gearProgressAwarded);
    expect(replay.xp).toBe(first.xp);
    expect(replay.income.total).toBeCloseTo(first.income.total, 8);
    expect(replay.warehouse.gearCount).toBe(1);
    expect(state.player_xp).toBe(first.playerXp);
  });

  it("factory water awards juice without replacing XP or money", async () => {
    process.env.ENABLE_ECONOMY_V3_ROOTS = "true";

    const state = {
      tutorial_done: true,
      tree_growth_mm: 0,
      tree_growth_remainder: 0,
      pending_base_reward: 0,
      pending_bonus_reward: 0,
      player_xp: 0,
      player_level: 1,
      v2_freshness: 1,
      total_apples: 6,
      warehouse_capacity: 10,
      warehouse_gear_count: 0,
      warehouse_gear_progress: 0,
      warehouse_juice: 0,
      factory_loaded_apples: 0,
      factory_juice_progress: 0,
      factory_lifetime_juice: 75,
      factory_water_consumed_charge: 9,
      factory_water_session_stage: 3 as number | null,
      v3_care_activity_result: null as unknown,
      v3_root_water_seconds: 0,
      v3_root_sun_seconds: 0,
      v3_root_fertilizer_seconds: 0,
      v3_reserve_water_seconds: 5,
      v3_reserve_sun_seconds: 10,
      v3_reserve_fertilizer_seconds: 8,
      v3_daily_cap_seconds: 20,
      v3_day_key: "2026-07-23",
      v3_generation_anchor_at: new Date(NOW),
      v3_generation_frozen_at: null as Date | null,
      v3_insurance_deadline_at: null as Date | null,
      v3_generation_progress: 0,
      v3_first_transferred_root: null as string | null,
      v3_transferred_roots: [] as string[],
      v3_care_activity_kind: "water" as string | null,
      v3_care_activity_preset_seconds: 25 as number | null,
      v3_care_activity_started_at: new Date(NOW) as Date | null,
      v3_care_activity_status: "active" as string | null,
      v3_care_activity_skill: null as number | null,
      v3_care_activity_finished_at: null as Date | null,
      v3_care_activity_energy_snapshot: {
        totalSeconds: 25,
        freeSeconds: 0,
        backedSeconds: 25,
        portions: [{ seconds: 25, sourceK: 100000 }],
      },
      v3_care_cycle_water_completed: false,
      v3_care_cycle_water_preset_seconds: null as number | null,
      v3_care_cycle_sun_completed: false,
      v3_care_cycle_sun_preset_seconds: null as number | null,
      v3_care_cycle_fertilizer_completed: false,
      v3_care_cycle_fertilizer_preset_seconds: null as number | null,
      v3_care_cycle_fertilizer_skill: null as number | null,
      v3_care_cycle_started_at: null as Date | null,
      v3_care_cycle_completed_at: null as Date | null,
      v3_care_cycle_status: null as string | null,
    };

    clientQueryMock.mockImplementation(async (text: string, params?: unknown[]) => {
      if (text === "BEGIN" || text === "COMMIT" || text === "ROLLBACK") {
        return { rows: [] };
      }
      if (String(text).includes("FROM accounts") && String(text).includes("FOR UPDATE")) {
        return { rows: [{ balance: 100000, earned: 0, active_balance: "100000", active_earned: "0" }] };
      }
      if (String(text).includes("FOR UPDATE")) {
        return { rows: [{ ...state }] };
      }
      if (String(text).includes("v3_care_activity_result")) {
        state.v3_care_activity_result = JSON.parse(String(params?.[1]));
        return { rows: [] };
      }
      if (String(text).includes("factory_juice_progress")) {
        state.factory_juice_progress = Number(params?.[1]);
        state.factory_lifetime_juice = Number(params?.[2]);
        state.warehouse_juice = Number(params?.[3]);
        state.factory_water_consumed_charge = 0;
        state.factory_water_session_stage = null;
        return { rows: [] };
      }
      if (String(text).includes("player_xp")) {
        state.player_xp = Number(params?.[1]);
        return { rows: [] };
      }
      if (String(text).includes("pending_base_reward")) {
        state.pending_base_reward = Number(params?.[1]);
        state.pending_bonus_reward = Number(params?.[2]);
        return { rows: [] };
      }
      if (String(text).includes("v3_care_activity_skill")) {
        state.v3_care_activity_skill = Number(params?.[1]);
        state.v3_care_activity_status = String(params?.[3]);
        return { rows: [] };
      }
      return { rows: [] };
    });

    const first = await finishEconomyV3CareActivity("42", "water", 0.9, NOW + 1);
    expect(first.xp).toBeGreaterThan(0);
    expect(first.income.total).toBeGreaterThan(0);
    expect(first.juiceAwarded).toBe(4);
    expect(first.juiceDiscarded).toBe(0);
    expect(first.juiceProgressAwarded).toBeCloseTo(11250 / 23 / 100, 6);
    expect(first.warehouse.juice).toBe(4);
    expect(first.warehouse.apples).toBe(6);
    expect(first.factory.loadedApples).toBe(0);
    expect(first.factory.lifetimeJuice).toBe(79);
    expect(first.factory.stage).toBe(3);
    expect(state.factory_loaded_apples).toBe(0);
    expect(state.total_apples).toBe(6);
    expect(state.warehouse_juice).toBe(4);
    expect(state.factory_water_consumed_charge).toBe(0);

    const replay = await finishEconomyV3CareActivity("42", "water", 0.9, NOW + 2);
    expect(replay.alreadyCompleted).toBe(true);
    expect(replay.juiceAwarded).toBe(first.juiceAwarded);
    expect(replay.juiceDiscarded).toBe(first.juiceDiscarded);
    expect(replay.xp).toBe(first.xp);
    expect(replay.income.total).toBeCloseTo(first.income.total, 8);
    expect(replay.warehouse.juice).toBe(4);
  });

  it("live sun pays XP, apples, and mm on finish and clears the care cycle", async () => {
    process.env.ENABLE_ECONOMY_V3_ROOTS = "true";
    const state = {
      tutorial_done: true,
      tree_growth_mm: 0,
      tree_growth_remainder: 0,
      pending_base_reward: 0,
      pending_bonus_reward: 0,
      player_xp: 0,
      player_level: 1,
      v2_freshness: 1,
      total_apples: 0,
      apple_progress: 0,
      tree_stage: 1,
      warehouse_capacity: 10,
      warehouse_juice: 0,
      v3_long_care_cycles: 0,
      v3_care_sun_session_stage: 1,
      v3_root_water_seconds: 0,
      v3_root_sun_seconds: 0,
      v3_root_fertilizer_seconds: 0,
      v3_reserve_water_seconds: 0,
      v3_reserve_sun_seconds: 0,
      v3_reserve_fertilizer_seconds: 0,
      v3_daily_cap_seconds: 20,
      v3_day_key: "2026-07-23",
      v3_generation_anchor_at: new Date(NOW),
      v3_generation_frozen_at: null as Date | null,
      v3_insurance_deadline_at: null as Date | null,
      v3_generation_progress: 0,
      v3_first_transferred_root: null as string | null,
      v3_transferred_roots: [] as string[],
      v3_care_activity_kind: "sun" as string | null,
      v3_care_activity_preset_seconds: 7 as number | null,
      v3_care_activity_started_at: new Date(NOW) as Date | null,
      v3_care_activity_status: "active" as string | null,
      v3_care_activity_skill: null as number | null,
      v3_care_activity_finished_at: null as Date | null,
      v3_care_cycle_water_completed: false,
      v3_care_cycle_sun_completed: false,
      v3_care_cycle_fertilizer_completed: false,
      v3_care_cycle_status: null as string | null,
    };
    let sunAward = false;
    clientQueryMock.mockImplementation(async (text: string) => {
      if (text === "BEGIN" || text === "COMMIT" || text === "ROLLBACK") {
        return { rows: [] };
      }
      if (String(text).includes("FROM accounts") && String(text).includes("FOR UPDATE")) {
        return { rows: [{ balance: 100000, earned: 0, active_balance: "100000", active_earned: "0" }] };
      }
      if (String(text).includes("SELECT active_balance")) {
        return { rows: [{ active_balance: "100000" }] };
      }
      if (String(text).includes("FOR UPDATE")) {
        return { rows: [{ ...state }] };
      }
      if (
        String(text).includes("UPDATE game_state") &&
        String(text).includes("v3_long_care_cycles")
      ) {
        sunAward = true;
      }
      return { rows: [] };
    });

    const result = await finishEconomyV3CareActivity("42", "sun", 0.4, NOW + 1, 3);
    expect(sunAward).toBe(true);
    expect(result.xp).toBe(13);
    expect(result.playerXp).toBe(result.xp);
    expect(result.applesDiscarded).toBe(0);
    expect(result.applesAwarded).toBeGreaterThanOrEqual(0);
    expect(result.treeGrowthAwarded).toBeGreaterThan(0);
    expect(result.v3Roots.careCycle.readyToFinish).toBe(false);
    expect(result.v3Roots.careCycle.activities.sun.completed).toBe(false);
    expect(result.v3Roots.careSession.status).toBe("completed");
  });

  it("reports stored and discarded apples without spending the leftover progress", async () => {
    process.env.ENABLE_ECONOMY_V3_ROOTS = "true";
    const state = {
      tutorial_done: true,
      tree_growth_mm: 900,
      tree_growth_remainder: 0,
      pending_base_reward: 0,
      pending_bonus_reward: 0,
      player_xp: 40,
      player_level: 1,
      v2_freshness: 1,
      total_apples: 10,
      apple_progress: 0,
      tree_stage: 5,
      warehouse_capacity: 10,
      warehouse_juice: 0,
      warehouse_gear_count: 0,
      v3_long_care_cycles: 0,
      v3_care_sun_session_stage: 5,
      v3_root_sun_seconds: 0,
      v3_reserve_sun_seconds: 0,
      v3_daily_cap_seconds: 25,
      v3_day_key: "2026-07-23",
      v3_generation_anchor_at: new Date(NOW),
      v3_care_activity_kind: "sun" as string | null,
      v3_care_activity_preset_seconds: 25 as number | null,
      v3_care_activity_started_at: new Date(NOW) as Date | null,
      v3_care_activity_status: "active" as string | null,
      v3_care_activity_skill: null as number | null,
      v3_care_cycle_status: null as string | null,
      v3_care_activity_result: null as unknown,
    };
    clientQueryMock.mockImplementation(async (text: string, params?: unknown[]) => {
      if (text === "BEGIN" || text === "COMMIT" || text === "ROLLBACK") {
        return { rows: [] };
      }
      if (String(text).includes("FROM accounts") && String(text).includes("FOR UPDATE")) {
        return { rows: [{ balance: 0, earned: 0, active_balance: "0", active_earned: "0" }] };
      }
      if (String(text).includes("SELECT active_balance")) {
        return { rows: [{ active_balance: "0" }] };
      }
      if (String(text).includes("FOR UPDATE")) {
        return { rows: [{ ...state }] };
      }
      if (String(text).includes("v3_care_activity_result")) {
        state.v3_care_activity_result = JSON.parse(String(params?.[1]));
        return { rows: [] };
      }
      if (
        String(text).includes("UPDATE game_state") &&
        String(text).includes("v3_care_activity_skill")
      ) {
        state.v3_care_activity_status = "completed";
      }
      return { rows: [] };
    });

    const full = await finishEconomyV3CareActivity(
      "42",
      "sun",
      1,
      NOW + 1,
      1,
    );
    expect(full.alreadyCompleted).toBe(false);
    expect(full.applesAwarded).toBe(0);
    expect(full.applesDiscarded).toBe(2);
    expect(full.appleProgress).toBeGreaterThan(0);
    expect(full.appleProgress).toBeLessThan(100);
    expect(full.xp).toBe(100);
    expect(full.playerXp).toBe(140);

    const replay = await finishEconomyV3CareActivity(
      "42",
      "sun",
      1,
      NOW + 2,
      1,
    );
    expect(replay.alreadyCompleted).toBe(true);
    expect(replay.applesAwarded).toBe(0);
    expect(replay.applesDiscarded).toBe(2);
    expect(replay.xp).toBe(100);
    expect(replay.v3Roots.careSession.result?.discarded.apples).toBe(2);
    expect(replay.v3Roots.careSession.result?.stored.apples).toBe(0);

    state.total_apples = 9;
    state.apple_progress = 0;
    state.v3_care_activity_status = "active";
    const partial = await finishEconomyV3CareActivity("42", "sun", 1, NOW + 3, 1);
    expect(partial.applesAwarded).toBe(1);
    expect(partial.applesDiscarded).toBe(1);
    expect(partial.xp).toBe(100);

    state.total_apples = 8;
    state.warehouse_juice = 1;
    state.warehouse_gear_count = 1;
    state.apple_progress = 0;
    state.tree_stage = 1;
    state.v3_care_sun_session_stage = 1;
    state.v3_care_activity_preset_seconds = 5;
    state.v3_care_activity_status = "active";
    const progressOnly = await finishEconomyV3CareActivity(
      "42",
      "sun",
      0.1,
      NOW + 4,
      1,
    );
    expect(progressOnly.applesAwarded).toBe(0);
    expect(progressOnly.applesDiscarded).toBe(0);
    expect(progressOnly.appleProgress).toBeGreaterThan(0);
    expect(progressOnly.xp).toBeGreaterThan(0);
  });
});
