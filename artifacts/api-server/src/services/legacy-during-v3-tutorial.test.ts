import type { Router } from "express";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Router as createRouter } from "express";

type Row = Record<string, unknown>;

const { connectMock, state } = vi.hoisted(() => {
  const state = {
    game: null as Row | null,
    account: null as Row | null,
    updates: [] as string[],
  };

  const query = vi.fn(async (sql: string, params: unknown[] = []) => {
    const text = String(sql).replace(/\s+/g, " ").trim();
    if (text === "BEGIN" || text === "COMMIT" || text === "ROLLBACK") {
      return { rows: [] };
    }
    if (text.includes("FROM game_state")) {
      return { rows: state.game ? [{ ...state.game }] : [] };
    }
    if (text.includes("FROM accounts")) {
      return { rows: state.account ? [{ ...state.account }] : [] };
    }
    if (text.startsWith("UPDATE")) {
      state.updates.push(text);
      if (!state.game) return { rows: [] };
      if (text.includes("session_in_progress = TRUE")) {
        state.game.session_in_progress = true;
        state.game.missed_sessions = params[1];
      }
      if (text.includes("v2_energy_anchor_at = $2")) {
        state.game.v2_energy_anchor_at = params[1];
      }
      if (text.includes("v2_care_in_progress = TRUE")) {
        state.game.v2_care_in_progress = true;
        state.game.v2_care_cycle_id = params[1];
      }
      return { rows: [] };
    }
    throw new Error(`Unexpected SQL: ${text}`);
  });

  const connectMock = vi.fn(async () => ({
    query,
    release: vi.fn(),
  }));

  return { connectMock, state, query };
});

vi.mock("@workspace/db", () => ({
  pool: {
    connect: connectMock,
    query: (...args: unknown[]) => connectMock().then((client: { query: Function }) => client.query(...args)),
  },
}));

import gameRouter from "../routes/game";
import { registerDebugSessionsRoute } from "../routes/debug-sessions";
import {
  completeEconomyV2CareActivity,
  EconomyV2CareError,
  finishEconomyV2Care,
  startEconomyV2Care,
} from "./economy-v2-care";
import { applyStartupAccountMigrations } from "./startup-account-migrations";

const NOW = 1_700_000_000_000;
const originalV3 = process.env.ENABLE_ECONOMY_V3_ROOTS;
const originalDebug = process.env.ENABLE_DEBUG_ROUTES;

type JsonBody = Record<string, unknown>;
type RouteMiddleware = (
  req: {
    session?: { userId?: unknown };
    userId?: string | number;
    body?: unknown;
    log: { error: ReturnType<typeof vi.fn>; info: ReturnType<typeof vi.fn> };
  },
  res: {
    statusCode: number;
    body: JsonBody | undefined;
    status: ReturnType<typeof vi.fn>;
    json: ReturnType<typeof vi.fn>;
  },
  next: (err?: unknown) => void,
) => unknown;

function freshAccount(tutorialDone: boolean): void {
  state.updates = [];
  state.account = {
    user_id: 1,
    active_balance: "0.00",
    vault_balance: "10000.00",
    standard_balance: "0.00",
    start_date: String(NOW),
  };
  state.game = {
    user_id: "1",
    tutorial_done: tutorialDone,
    last_session_time: null,
    sprout_planted: false,
    session_in_progress: false,
    current_session_water: false,
    current_session_sun: false,
    current_session_fertilizer: false,
    missed_sessions: 0,
    player_xp: 0,
    player_level: 1,
    pending_base_reward: 0,
    pending_bonus_reward: 0,
    v2_energy_seconds: 15,
    v2_energy_anchor_at: NOW,
    v2_root_ready_mask: "0",
    v2_root_generation_progress: "0",
    v2_excess_seconds: 0,
    v2_excess_elapsed_ms: 0,
    v2_excess_base_income: 0,
    v2_ordinary_income_elapsed_ms: 0,
    v2_care_in_progress: false,
    v2_care_cycle_id: null,
    v2_care_water_seconds: 0,
    v2_care_sun_seconds: 0,
    v2_care_fertilizer_seconds: 0,
    v2_care_water_completed: false,
    v2_care_sun_completed: false,
    v2_care_fertilizer_completed: false,
    v2_care_started_at: null,
    v2_care_water_score: null,
    v2_care_sun_score: null,
    v2_care_fertilizer_score: null,
  };
}

function snapshot(): string {
  return JSON.stringify({ game: state.game, account: state.account });
}

function routeHandlers(router: Router, path: string): RouteMiddleware[] {
  const layer = router.stack.find(
    (entry: { route?: { path?: string; methods?: Record<string, boolean> } }) =>
      entry.route?.path === path && entry.route?.methods?.post,
  ) as { route: { stack: Array<{ handle: RouteMiddleware }> } } | undefined;
  if (!layer) throw new Error(`POST ${path} not found`);
  return layer.route.stack.map((entry) => entry.handle);
}

async function post(router: Router, path: string, body?: unknown): Promise<{
  statusCode: number;
  body: JsonBody | undefined;
}> {
  const handlers = routeHandlers(router, path);
  const req = {
    session: { userId: 1 },
    body,
    log: { error: vi.fn(), info: vi.fn() },
  };
  const res = {
    statusCode: 200,
    body: undefined as JsonBody | undefined,
    status: vi.fn(),
    json: vi.fn(),
  };
  res.status.mockImplementation((code: number) => {
    res.statusCode = code;
    return res;
  });

  await new Promise<void>((resolve, reject) => {
    res.json.mockImplementation((payload: JsonBody) => {
      res.body = payload;
      resolve();
      return res;
    });
    let idx = 0;
    const next = (err?: unknown) => {
      if (err) {
        reject(err);
        return;
      }
      const handler = handlers[idx++];
      if (!handler) {
        resolve();
        return;
      }
      Promise.resolve(handler(req, res, next)).catch(reject);
    };
    next();
  });

  return { statusCode: res.statusCode, body: res.body };
}

type Migrated = {
  tutorialDone: boolean | null;
  lastSessionTime: number | null;
  sproutPlanted: boolean;
  active: number;
  vault: number;
};

function migrationClient(row: Migrated) {
  return {
    async query(sql: string) {
      const text = sql.replace(/\s+/g, " ").trim();
      if (
        text.includes("SET tutorial_done = TRUE") &&
        text.includes("last_session_time IS NOT NULL")
      ) {
        if (row.tutorialDone === false && row.lastSessionTime != null) {
          row.tutorialDone = true;
        }
        return;
      }
      if (text.includes("SET sprout_planted = TRUE")) {
        if (
          row.sproutPlanted === false &&
          (row.tutorialDone === true || row.tutorialDone == null)
        ) {
          row.sproutPlanted = true;
        }
        return;
      }
      if (text.includes("SET vault_balance = a.active_balance")) {
        if (
          row.tutorialDone === false &&
          row.sproutPlanted === false &&
          row.vault === 0 &&
          row.active > 0
        ) {
          row.vault = row.active;
          row.active = 0;
        }
        return;
      }
      throw new Error(`unexpected migration sql: ${text}`);
    },
  };
}

describe("legacy session and Care during v3 tutorial", () => {
  beforeEach(() => {
    connectMock.mockClear();
    state.updates = [];
  });

  afterEach(() => {
    if (originalV3 === undefined) delete process.env.ENABLE_ECONOMY_V3_ROOTS;
    else process.env.ENABLE_ECONOMY_V3_ROOTS = originalV3;
    if (originalDebug === undefined) delete process.env.ENABLE_DEBUG_ROUTES;
    else process.env.ENABLE_DEBUG_ROUTES = originalDebug;
  });

  it("keeps a new v3 account unfinished after legacy session, v2 Care, and startup migrations", async () => {
    process.env.ENABLE_ECONOMY_V3_ROOTS = "true";
    process.env.ENABLE_DEBUG_ROUTES = "true";
    freshAccount(false);
    const before = snapshot();

    const started = await post(gameRouter, "/game/session/start");
    const acted = await post(gameRouter, "/game/session/action", {
      action: "water",
      skillScore: 80,
      count: 3,
    });
    await expect(startEconomyV2Care(1, NOW)).rejects.toBeInstanceOf(EconomyV2CareError);
    await expect(
      completeEconomyV2CareActivity(1, "cycle-1", "water", { skillScore: 80, collected: 1 }, NOW),
    ).rejects.toMatchObject({ status: 403, code: "v3_tutorial_active" });
    await expect(finishEconomyV2Care(1, "cycle-1", NOW)).rejects.toMatchObject({
      status: 403,
      code: "v3_tutorial_active",
    });

    const debugRouter = createRouter();
    registerDebugSessionsRoute(debugRouter);
    const debug = await post(debugRouter, "/game/debug/add-sessions");

    expect(started).toMatchObject({ statusCode: 403, body: { code: "v3_tutorial_active" } });
    expect(acted).toMatchObject({ statusCode: 403, body: { code: "v3_tutorial_active" } });
    expect(debug).toMatchObject({ statusCode: 403, body: { code: "v3_tutorial_active" } });
    expect(state.updates).toEqual([]);
    expect(snapshot()).toBe(before);
    expect(state.game).toMatchObject({
      tutorial_done: false,
      last_session_time: null,
      session_in_progress: false,
      player_xp: 0,
    });
    expect(state.account).toMatchObject({
      active_balance: "0.00",
      vault_balance: "10000.00",
    });

    const migrated: Migrated = {
      tutorialDone: false,
      lastSessionTime: null,
      sproutPlanted: false,
      active: 0,
      vault: 10000,
    };
    await applyStartupAccountMigrations(migrationClient(migrated));
    const afterFirst = { ...migrated };
    await applyStartupAccountMigrations(migrationClient(migrated));
    expect(migrated).toEqual(afterFirst);
    expect(migrated).toEqual({
      tutorialDone: false,
      lastSessionTime: null,
      sproutPlanted: false,
      active: 0,
      vault: 10000,
    });
  });

  it("still lets a finished v3 player use the legacy session and Care", async () => {
    process.env.ENABLE_ECONOMY_V3_ROOTS = "true";
    freshAccount(true);

    const started = await post(gameRouter, "/game/session/start");
    expect(started.statusCode).toBe(200);
    expect(state.game).toMatchObject({
      tutorial_done: true,
      last_session_time: null,
      session_in_progress: true,
    });

    const care = await startEconomyV2Care(1, NOW);
    expect(care.cycleId).toEqual(expect.any(String));
    expect(state.game).toMatchObject({
      tutorial_done: true,
      last_session_time: null,
      v2_care_in_progress: true,
    });
    expect(state.account).toMatchObject({
      active_balance: "0.00",
      vault_balance: "10000.00",
    });
  });

  it("still lets an in-tutorial account use legacy routes when v3 is off", async () => {
    delete process.env.ENABLE_ECONOMY_V3_ROOTS;
    freshAccount(false);

    const started = await post(gameRouter, "/game/session/start");
    expect(started.statusCode).toBe(200);
    expect(state.game).toMatchObject({
      tutorial_done: false,
      last_session_time: null,
      session_in_progress: true,
    });

    const care = await startEconomyV2Care(1, NOW);
    expect(care.cycleId).toEqual(expect.any(String));
    expect(state.game).toMatchObject({
      tutorial_done: false,
      last_session_time: null,
      v2_care_in_progress: true,
    });

    const migrated: Migrated = {
      tutorialDone: false,
      lastSessionTime: null,
      sproutPlanted: false,
      active: 0,
      vault: 10000,
    };
    await applyStartupAccountMigrations(migrationClient(migrated));
    expect(migrated.tutorialDone).toBe(false);
    expect(migrated.lastSessionTime).toBeNull();
    expect(migrated.vault).toBe(10000);
    expect(migrated.active).toBe(0);
  });

  it("keeps the historical played-tutorial rule and does not treat that pair as a v3 repair key", async () => {
    const playedDuringTutorial: Migrated = {
      tutorialDone: false,
      lastSessionTime: 1_700_000_000_001,
      sproutPlanted: false,
      active: 80,
      vault: 0,
    };
    await applyStartupAccountMigrations(migrationClient(playedDuringTutorial));
    const once = { ...playedDuringTutorial };
    await applyStartupAccountMigrations(migrationClient(playedDuringTutorial));
    expect(playedDuringTutorial).toEqual(once);
    expect(playedDuringTutorial).toEqual({
      tutorialDone: true,
      lastSessionTime: 1_700_000_000_001,
      sproutPlanted: true,
      active: 80,
      vault: 0,
    });
  });
});
