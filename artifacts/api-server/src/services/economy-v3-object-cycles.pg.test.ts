/**
 * Independent energy cycles on an isolated PostgreSQL.
 * Runs only when both CYCLE_CHECK_PG_URL and DATABASE_URL name
 * 127.0.0.1:54332/kapitsa_cycles. Port 5432 is refused.
 */
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

type QueryResult = { rows: Array<Record<string, unknown>>; rowCount?: number | null };
type PgPool = {
  query: (text: string, params?: unknown[]) => Promise<QueryResult>;
  end: () => Promise<void>;
};

const require = createRequire(import.meta.url);
const { Pool } = require(
  require.resolve("pg", {
    paths: [join(dirname(fileURLToPath(import.meta.url)), "../../../../lib/db")],
  }),
) as { Pool: new (config: { connectionString: string }) => PgPool };

const databaseUrl = process.env.CYCLE_CHECK_PG_URL ?? "";
const HOUR = 3_600_000;
const NOW = Date.parse("2026-12-10T12:00:00.000Z");

function isolatedUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return (
      parsed.hostname === "127.0.0.1" &&
      parsed.port === "54332" &&
      parsed.pathname === "/kapitsa_cycles"
    );
  } catch {
    return false;
  }
}

const isolated =
  isolatedUrl(databaseUrl) && process.env.DATABASE_URL === databaseUrl;

function num(value: unknown): number {
  const n = typeof value === "number" ? value : parseFloat(String(value ?? "0"));
  return Number.isFinite(n) ? n : 0;
}

type Capitals = { water: number; sun: number; fertilizer: number };

describe.skipIf(!isolated)("independent cycles on isolated postgres", () => {
  let pool: PgPool;
  let settleAndPersist: (userId: string, nowMs?: number) => Promise<unknown>;
  let transferRoot: (
    userId: string,
    root: string,
    nowMs: number,
    options?: { segment?: boolean; seconds?: number },
  ) => Promise<unknown>;
  let settlePure: (input: Record<string, unknown>) => {
    rootWaterSeconds: number;
    rootSunSeconds: number;
    rootFertilizerSeconds: number;
    generationProgress: number;
    freeGenerationProgress: number;
    effectivePresetSeconds: number;
  };
  let migrate: (input: {
    generationProgress: number;
    freeGenerationProgress: number;
    capitals: Capitals;
    full: Record<keyof Capitals, boolean>;
  }) => Capitals;
  const userIds: string[] = [];

  beforeAll(async () => {
    process.env.ENABLE_ECONOMY_V3_ROOTS = "true";
    pool = new Pool({ connectionString: databaseUrl });
    const settleMod = await import("./economy-v3-roots-settle");
    const rootsMod = await import("./economy-v3-roots");
    const transferMod = await import("./economy-v3-roots-transfer");
    const cycleMod = await import("./economy-v3-object-cycles");
    settleAndPersist = settleMod.settleAndPersistEconomyV3Roots;
    transferRoot = transferMod.transferEconomyV3Root;
    settlePure = rootsMod.settleEconomyV3Roots as typeof settlePure;
    migrate = cycleMod.migrateSharedProgressToObjects;
  }, 60_000);

  afterAll(async () => {
    if (!pool) return;
    if (userIds.length > 0) {
      await pool.query(
        `DELETE FROM game_state WHERE user_id = ANY($1::text[])`,
        [userIds],
      );
      await pool.query(`DELETE FROM accounts WHERE user_id = ANY($1::int[])`, [
        userIds.map((id) => Number(id)),
      ]);
      await pool.query(`DELETE FROM users WHERE id = ANY($1::int[])`, [
        userIds.map((id) => Number(id)),
      ]);
    }
    await pool.end();
  });

  async function createProfile(input: {
    name: string;
    capitals?: Capitals;
    safe?: number;
    roots?: Capitals;
    reserves?: Capitals;
    gold?: number;
    free?: number;
    anchorAt?: Date | null;
    cycles?: Capitals | null;
    tutorialDone?: boolean;
    streakDays?: number;
    excessSeconds?: number;
    excessElapsedMs?: number;
    ledger?: unknown;
    pendingBase?: number;
    pendingBonus?: number;
    metelkaXp?: number;
    xp?: number;
    level?: number;
    apples?: number;
    achievements?: string[];
    care?: boolean;
  }): Promise<string> {
    const username = `c${input.name}${Date.now().toString(36)}`.slice(0, 30);
    const user = await pool.query(
      `INSERT INTO users (username, nickname, password_hash)
       VALUES ($1, $2, $3) RETURNING id`,
      [username, input.name, "not-a-login"],
    );
    const id = String(user.rows[0].id);
    userIds.push(id);
    const capitals = input.capitals ?? { water: 0, sun: 0, fertilizer: 0 };
    const roots = input.roots ?? { water: 0, sun: 0, fertilizer: 0 };
    const reserves = input.reserves ?? { water: 0, sun: 0, fertilizer: 0 };
    await pool.query(
      `INSERT INTO accounts (
         user_id, active_balance, vault_balance, storage_capital, juice_capital, cleaner_capital
       ) VALUES ($1, $2, $3, $4, $5, 0)`,
      [Number(id), capitals.sun, input.safe ?? 0, capitals.fertilizer, capitals.water],
    );
    const cycles = input.cycles;
    await pool.query(
      `INSERT INTO game_state (
         user_id, tutorial_done, sprout_planted, streak_days, last_streak_date,
         player_xp, player_level, total_apples, claimed_achievements,
         pending_base_reward, pending_bonus_reward,
         metelka_pending_active, metelka_pending_base, metelka_pending_xp,
         metelka_pending_claim_token,
         v3_root_water_seconds, v3_root_sun_seconds, v3_root_fertilizer_seconds,
         v3_reserve_water_seconds, v3_reserve_sun_seconds, v3_reserve_fertilizer_seconds,
         v3_generation_progress, v3_free_generation_progress, v3_generation_rr_cursor,
         v3_generation_anchor_at,
         v3_water_cycle_progress, v3_sun_cycle_progress, v3_fertilizer_cycle_progress,
         v2_excess_seconds, v2_excess_elapsed_ms, v2_excess_base_income,
         v3_energy_ledger,
         v3_care_activity_kind, v3_care_activity_status, v3_care_activity_preset_seconds,
         v3_care_activity_started_at,
         total_sessions
       ) VALUES (
         $1, $2, TRUE, $3, '2026-12-01',
         $4, $5, $6, $7::jsonb,
         $8, $9,
         $10, 4, $11,
         'keep-token',
         $12, $13, $14,
         $15, $16, $17,
         $18, $19, 0,
         $20,
         $21, $22, $23,
         $24, $25, 1.25,
         $26::jsonb,
         $27, $28, $29,
         $30,
         4
       )`,
      [
        id,
        input.tutorialDone !== false,
        input.streakDays ?? 5,
        input.xp ?? 120,
        input.level ?? 3,
        input.apples ?? 7,
        JSON.stringify(input.achievements ?? ["first-apple"]),
        input.pendingBase ?? 15,
        input.pendingBonus ?? 3,
        (input.metelkaXp ?? 9) > 0,
        input.metelkaXp ?? 9,
        roots.water,
        roots.sun,
        roots.fertilizer,
        reserves.water,
        reserves.sun,
        reserves.fertilizer,
        input.gold ?? 0,
        input.free ?? 0,
        input.anchorAt === undefined ? new Date(NOW - HOUR) : input.anchorAt,
        cycles ? cycles.water : null,
        cycles ? cycles.sun : null,
        cycles ? cycles.fertilizer : null,
        input.excessSeconds ?? 3.5,
        input.excessElapsedMs ?? 90_000,
        JSON.stringify(
          input.ledger ?? {
            water: { root: [], reserve: [] },
            sun: { root: [{ seconds: 2, sourceK: 0 }], reserve: [] },
            fertilizer: { root: [], reserve: [] },
          },
        ),
        input.care ? "sun" : null,
        input.care ? "in_progress" : null,
        input.care ? 5 : null,
        input.care ? new Date(NOW - 60_000) : null,
      ],
    );
    if ((input.roots?.sun ?? 0) < 2 && input.ledger == null) {
      await pool.query(
        `UPDATE game_state SET v3_energy_ledger = $2::jsonb WHERE user_id = $1`,
        [
          id,
          JSON.stringify({
            water: { root: [], reserve: [] },
            sun: { root: [], reserve: [] },
            fertilizer: { root: [], reserve: [] },
          }),
        ],
      );
    }
    return id;
  }

  async function read(id: string): Promise<Record<string, unknown>> {
    const result = await pool.query(`SELECT * FROM game_state WHERE user_id = $1`, [id]);
    return result.rows[0];
  }

  function cyclesOf(row: Record<string, unknown>): Capitals {
    return {
      water: num(row.v3_water_cycle_progress),
      sun: num(row.v3_sun_cycle_progress),
      fertilizer: num(row.v3_fertilizer_cycle_progress),
    };
  }

  function rootsOf(row: Record<string, unknown>): Capitals {
    return {
      water: num(row.v3_root_water_seconds),
      sun: num(row.v3_root_sun_seconds),
      fertilizer: num(row.v3_root_fertilizer_seconds),
    };
  }

  function expectCycles(actual: Capitals, expected: Capitals) {
    expect(actual.water).toBeCloseTo(expected.water, 6);
    expect(actual.sun).toBeCloseTo(expected.sun, 6);
    expect(actual.fertilizer).toBeCloseTo(expected.fertilizer, 6);
  }

  function legacy(input: Record<string, unknown>) {
    return settlePure({
      rootWaterSeconds: 0,
      rootSunSeconds: 0,
      rootFertilizerSeconds: 0,
      reserveWaterSeconds: 0,
      reserveSunSeconds: 0,
      reserveFertilizerSeconds: 0,
      generationProgress: 0,
      freeGenerationProgress: 0,
      generationRrCursor: 0,
      generationAnchorAt: NOW - HOUR,
      generationFrozenAt: null,
      dayKey: null,
      capital: 0,
      excessCapital: 0,
      rootCapitals: { water: 0, sun: 0, fertilizer: 0 },
      nowMs: NOW,
      tutorialActive: false,
      dailyCapSeconds: 20,
      streakDays: 5,
      excessSeconds: 3.5,
      excessElapsedMs: 90_000,
      ...input,
    });
  }

  async function expectPreserved(id: string) {
    const row = await read(id);
    expect(num(row.player_xp)).toBe(120);
    expect(num(row.player_level)).toBe(3);
    expect(num(row.total_apples)).toBe(7);
    expect(row.claimed_achievements).toEqual(["first-apple"]);
    expect(num(row.streak_days)).toBe(5);
    expect(row.last_streak_date).toBe("2026-12-01");
    expect(row.tutorial_done).toBe(true);
    expect(num(row.pending_base_reward)).toBe(15);
    expect(num(row.pending_bonus_reward)).toBe(3);
    expect(row.metelka_pending_active).toBe(true);
    expect(num(row.metelka_pending_xp)).toBe(9);
    expect(row.metelka_pending_claim_token).toBe("keep-token");
    expect(num(row.total_sessions)).toBe(4);
    expect(num(row.v2_excess_base_income)).toBeCloseTo(1.25, 6);
    const account = await pool.query(
      `SELECT active_balance, storage_capital, juice_capital, vault_balance
       FROM accounts WHERE user_id = $1`,
      [Number(id)],
    );
    return { row, account: account.rows[0] };
  }

  it("all-zero capital: old hour once, then each object gains its own second", async () => {
    const id = await createProfile({ name: "zero" });
    const expected = legacy({});
    await settleAndPersist(id, NOW);
    const row = await read(id);
    const roots = rootsOf(row);
    expect(roots.water + roots.sun + roots.fertilizer).toBe(1);
    expect(roots).toEqual({
      water: expected.rootWaterSeconds,
      sun: expected.rootSunSeconds,
      fertilizer: expected.rootFertilizerSeconds,
    });
    expectCycles(
      cyclesOf(row),
      migrate({
        generationProgress: expected.generationProgress,
        freeGenerationProgress: expected.freeGenerationProgress,
        capitals: { water: 0, sun: 0, fertilizer: 0 },
        full: { water: false, sun: false, fertilizer: false },
      }),
    );
    expect(new Date(String(row.v3_generation_anchor_at)).getTime()).toBe(NOW);
    const revisionAfterFirst = num(row.v3_state_revision);
    const again = await settleAndPersist(id, NOW);
    expect(rootsOf(await read(id))).toEqual(roots);
    expect(num((await read(id)).v3_state_revision)).toBeGreaterThan(revisionAfterFirst);
    expect(again).not.toBeNull();
    await settleAndPersist(id, NOW + HOUR);
    const after = rootsOf(await read(id));
    expect(after.water).toBe(roots.water + 1);
    expect(after.sun).toBe(roots.sun + 1);
    expect(after.fertilizer).toBe(roots.fertilizer + 1);
    await expectPreserved(id);
  });

  it("one capital object keeps its fraction and the free objects keep theirs", async () => {
    const capitals = { water: 0, sun: 10_000, fertilizer: 0 };
    const id = await createProfile({
      name: "one",
      capitals,
      gold: 0.5,
      free: 0.2,
      roots: { water: 1, sun: 2, fertilizer: 0 },
    });
    const expected = legacy({
      capital: 10_000,
      excessCapital: 10_000,
      rootCapitals: capitals,
      generationProgress: 0.5,
      freeGenerationProgress: 0.2,
      rootWaterSeconds: 1,
      rootSunSeconds: 2,
    });
    await settleAndPersist(id, NOW);
    const row = await read(id);
    expect(rootsOf(row)).toEqual({
      water: expected.rootWaterSeconds,
      sun: expected.rootSunSeconds,
      fertilizer: expected.rootFertilizerSeconds,
    });
    const full = {
      water: expected.rootWaterSeconds >= expected.effectivePresetSeconds,
      sun: expected.rootSunSeconds >= expected.effectivePresetSeconds,
      fertilizer: expected.rootFertilizerSeconds >= expected.effectivePresetSeconds,
    };
    expectCycles(
      cyclesOf(row),
      migrate({
        generationProgress: expected.generationProgress,
        freeGenerationProgress: expected.freeGenerationProgress,
        capitals,
        full,
      }),
    );
    const ledger = row.v3_energy_ledger as {
      sun: { root: Array<{ seconds: number; sourceK: number }> };
    };
    expect(ledger.sun.root.some((entry) => entry.seconds === 2 && entry.sourceK === 0)).toBe(true);
    const frozen = cyclesOf(row);
    await pool.query(
      `UPDATE game_state
       SET v3_generation_progress = 0.99, v3_free_generation_progress = 0.01
       WHERE user_id = $1`,
      [id],
    );
    await settleAndPersist(id, NOW);
    expectCycles(cyclesOf(await read(id)), frozen);
    const { account } = await expectPreserved(id);
    expect(num(account.active_balance)).toBe(10_000);
    expect(num(account.storage_capital)).toBe(0);
    expect(num(account.juice_capital)).toBe(0);
  });

  it("different capitals, equal capitals, a full object and a partial pool", async () => {
    const mixed = { water: 0, sun: 10_000, fertilizer: 50_000 };
    const mixedId = await createProfile({
      name: "mix",
      capitals: mixed,
      gold: 0.25,
      free: 0.8,
      roots: { water: 4, sun: 6, fertilizer: 3 },
    });
    const mixedExpected = legacy({
      capital: 60_000,
      excessCapital: 60_000,
      rootCapitals: mixed,
      generationProgress: 0.25,
      freeGenerationProgress: 0.8,
      rootWaterSeconds: 4,
      rootSunSeconds: 6,
      rootFertilizerSeconds: 3,
    });
    await settleAndPersist(mixedId, NOW);
    const mixedRow = await read(mixedId);
    expect(rootsOf(mixedRow).sun).toBe(mixedExpected.rootSunSeconds);
    expect(rootsOf(mixedRow).fertilizer).toBe(mixedExpected.rootFertilizerSeconds);
    expect(rootsOf(mixedRow).water).toBe(mixedExpected.rootWaterSeconds);

    const same = { water: 10_000, sun: 10_000, fertilizer: 10_000 };
    const sameId = await createProfile({ name: "same", capitals: same, gold: 0.1 });
    const sameExpected = legacy({
      capital: 30_000,
      excessCapital: 30_000,
      rootCapitals: same,
      generationProgress: 0.1,
    });
    await settleAndPersist(sameId, NOW);
    const sameRow = await read(sameId);
    expect(rootsOf(sameRow)).toEqual({
      water: sameExpected.rootWaterSeconds,
      sun: sameExpected.rootSunSeconds,
      fertilizer: sameExpected.rootFertilizerSeconds,
    });
    await settleAndPersist(sameId, NOW + HOUR);
    const later = rootsOf(await read(sameId));
    expect(later.water).toBe(sameExpected.rootWaterSeconds + 5);
    expect(later.sun).toBe(sameExpected.rootSunSeconds + 5);
    expect(later.fertilizer).toBe(sameExpected.rootFertilizerSeconds + 5);

    const fullId = await createProfile({
      name: "full",
      capitals: { water: 0, sun: 10_000, fertilizer: 0 },
      roots: { water: 3, sun: 25, fertilizer: 2 },
      gold: 0.6,
      free: 0.3,
    });
    await settleAndPersist(fullId, NOW);
    const fullRow = await read(fullId);
    expect(num(fullRow.v3_root_sun_seconds)).toBe(25);
    expect(num(fullRow.v3_sun_cycle_progress)).toBe(0);
    expect(num(fullRow.v3_water_cycle_progress)).toBeGreaterThan(0);
    expect(num(fullRow.v3_fertilizer_cycle_progress)).toBeGreaterThan(0);
  });

  it("keeps excess, an open activity and a pending reward through migration", async () => {
    const id = await createProfile({
      name: "keep",
      capitals: { water: 0, sun: 10_000, fertilizer: 0 },
      roots: { water: 1, sun: 4, fertilizer: 1 },
      care: true,
      excessSeconds: 8.25,
      excessElapsedMs: 50_000,
    });
    await settleAndPersist(id, NOW);
    const row = await read(id);
    expect(num(row.v2_excess_seconds)).toBeCloseTo(8.25, 6);
    expect(num(row.v2_excess_elapsed_ms)).toBe(50_000);
    expect(row.v3_care_activity_kind).toBe("sun");
    expect(row.v3_care_activity_status).toBe("in_progress");
    expect(num(row.v3_care_activity_preset_seconds)).toBe(5);
    await expectPreserved(id);
  });

  it("does not accrue during tutorial, then the first allowed hour is independent", async () => {
    const id = await createProfile({
      name: "tutor",
      tutorialDone: false,
      anchorAt: new Date(NOW - 2 * HOUR),
    });
    await settleAndPersist(id, NOW);
    const during = await read(id);
    expect(during.v3_water_cycle_progress).toBeNull();
    expect(during.v3_sun_cycle_progress).toBeNull();
    expect(during.v3_fertilizer_cycle_progress).toBeNull();
    expect(rootsOf(during)).toEqual({ water: 0, sun: 0, fertilizer: 0 });
    expect(new Date(String(during.v3_generation_anchor_at)).getTime()).toBe(NOW - 2 * HOUR);
    const tutorial = await import("./economy-v3-tutorial");
    await pool.query(
      `UPDATE game_state
       SET ${tutorial.V3_FARM_TUTORIAL_FINISH_CLEAR_SQL},
           updated_at = NOW()
       WHERE user_id = $1`,
      [
        id,
        new Date(NOW),
        JSON.stringify({
          water: { root: [], reserve: [] },
          sun: { root: [], reserve: [] },
          fertilizer: { root: [], reserve: [] },
        }),
        NOW,
      ],
    );
    await settleAndPersist(id, NOW);
    const finished = await read(id);
    expect(rootsOf(finished)).toEqual({ water: 0, sun: 0, fertilizer: 0 });
    expect(num(finished.v3_water_cycle_progress)).toBe(0);
    expect(num(finished.v3_sun_cycle_progress)).toBe(0);
    expect(num(finished.v3_fertilizer_cycle_progress)).toBe(0);
    await settleAndPersist(id, NOW + HOUR);
    expect(rootsOf(await read(id))).toEqual({ water: 1, sun: 1, fertilizer: 1 });
  });

  it("a new profile accrues its first hour on three independent cycles", async () => {
    const id = await createProfile({ name: "new", anchorAt: null, cycles: null });
    await settleAndPersist(id, NOW);
    const first = await read(id);
    expect(num(first.v3_water_cycle_progress)).toBe(0);
    expect(num(first.v3_sun_cycle_progress)).toBe(0);
    expect(num(first.v3_fertilizer_cycle_progress)).toBe(0);
    expect(rootsOf(first)).toEqual({ water: 0, sun: 0, fertilizer: 0 });
    expect(new Date(String(first.v3_generation_anchor_at)).getTime()).toBe(NOW);
    await settleAndPersist(id, NOW + HOUR);
    expect(rootsOf(await read(id))).toEqual({ water: 1, sun: 1, fertilizer: 1 });
    await settleAndPersist(id, NOW + HOUR);
    expect(rootsOf(await read(id))).toEqual({ water: 1, sun: 1, fertilizer: 1 });
    await settleAndPersist(id, NOW + 2 * HOUR);
    expect(rootsOf(await read(id))).toEqual({ water: 2, sun: 2, fertilizer: 2 });
  });

  it("restarts an object's own cycle after its full pool is spent", async () => {
    const id = await createProfile({
      name: "room",
      capitals: { water: 0, sun: 10_000, fertilizer: 0 },
      roots: { water: 0, sun: 10, fertilizer: 0 },
      reserves: { water: 0, sun: 15, fertilizer: 0 },
      cycles: { water: 0.2, sun: 0, fertilizer: 0.4 },
      anchorAt: new Date(NOW),
      ledger: {
        water: { root: [], reserve: [] },
        sun: { root: [], reserve: [] },
        fertilizer: { root: [], reserve: [] },
      },
    });
    await pool.query(
      `UPDATE game_state SET v3_reserve_sun_seconds = 0 WHERE user_id = $1`,
      [id],
    );
    await settleAndPersist(id, NOW + HOUR);
    const row = await read(id);
    expect(num(row.v3_root_sun_seconds)).toBe(15);
    expect(num(row.v3_root_water_seconds)).toBe(1);
    expect(num(row.v3_root_fertilizer_seconds)).toBe(1);
    expect(num(row.v3_water_cycle_progress)).toBeCloseTo(0.2, 4);
    expect(num(row.v3_fertilizer_cycle_progress)).toBeCloseTo(0.4, 4);
    expect(num(row.v3_reserve_sun_seconds)).toBe(0);
  });

  it("ten offline hours are awarded once by the old clock and are not awarded again", async () => {
    const id = await createProfile({
      name: "long",
      anchorAt: new Date(NOW - 10 * HOUR),
      gold: 0.4,
    });
    const expected = legacy({
      generationAnchorAt: NOW - 10 * HOUR,
      generationProgress: 0.4,
    });
    await settleAndPersist(id, NOW);
    const row = await read(id);
    expect(rootsOf(row)).toEqual({
      water: expected.rootWaterSeconds,
      sun: expected.rootSunSeconds,
      fertilizer: expected.rootFertilizerSeconds,
    });
    expect(rootsOf(row).water + rootsOf(row).sun + rootsOf(row).fertilizer).toBe(10);
    expectCycles(cyclesOf(row), {
      water: expected.generationProgress,
      sun: expected.generationProgress,
      fertilizer: expected.generationProgress,
    });
    await settleAndPersist(id, NOW);
    expect(rootsOf(await read(id)).water + rootsOf(await read(id)).sun + rootsOf(await read(id)).fertilizer).toBe(10);
  });

  it("excess starts after the last capital object fills and stops when room or capital returns", async () => {
    const id = await createProfile({
      name: "ex",
      capitals: { water: 0, sun: 10_000, fertilizer: 10_000 },
      roots: { water: 0, sun: 24, fertilizer: 20 },
      cycles: { water: 0, sun: 0, fertilizer: 0 },
      excessSeconds: 0,
      excessElapsedMs: 0,
      anchorAt: new Date(NOW - 3 * HOUR),
      ledger: {
        water: { root: [], reserve: [] },
        sun: { root: [], reserve: [] },
        fertilizer: { root: [], reserve: [] },
      },
    });
    await settleAndPersist(id, NOW);
    const filled = await read(id);
    expect(num(filled.v3_root_sun_seconds)).toBe(25);
    expect(num(filled.v3_root_fertilizer_seconds)).toBe(25);
    expect(num(filled.v3_root_water_seconds)).toBe(3);
    expect(num(filled.v3_sun_cycle_progress)).toBe(0);
    expect(num(filled.v3_fertilizer_cycle_progress)).toBe(0);
    const excess = num(filled.v2_excess_seconds);
    expect(excess).toBeCloseTo((2 * 3600) / 720, 4);
    await pool.query(
      `UPDATE game_state SET v3_root_sun_seconds = 20 WHERE user_id = $1`,
      [id],
    );
    await settleAndPersist(id, NOW + HOUR);
    const opened = await read(id);
    expect(num(opened.v2_excess_seconds)).toBeCloseTo(excess, 4);
    expect(num(opened.v3_root_sun_seconds)).toBeGreaterThan(20);
    expect(num(opened.v3_root_water_seconds)).toBe(4);

    const closed = await createProfile({
      name: "ex0",
      capitals: { water: 0, sun: 10_000, fertilizer: 0 },
      roots: { water: 25, sun: 25, fertilizer: 25 },
      cycles: { water: 0, sun: 0, fertilizer: 0 },
      excessSeconds: 2,
      excessElapsedMs: 0,
      anchorAt: new Date(NOW),
    });
    await pool.query(
      `UPDATE accounts SET active_balance = 0 WHERE user_id = $1`,
      [Number(closed)],
    );
    await settleAndPersist(closed, NOW + HOUR);
    const withdrawn = await read(closed);
    expect(num(withdrawn.v2_excess_seconds)).toBeCloseTo(2, 4);
    expect(num(withdrawn.v3_root_water_seconds)).toBe(25);
  });

  it("a dropped visit streak spills overflow and does not keep the old fraction", async () => {
    const id = await createProfile({
      name: "cap",
      roots: { water: 25, sun: 25, fertilizer: 25 },
      cycles: { water: 0.4, sun: 0.4, fertilizer: 0.4 },
      excessSeconds: 0,
      excessElapsedMs: 0,
      anchorAt: new Date(NOW),
      ledger: {
        water: { root: [], reserve: [] },
        sun: { root: [], reserve: [] },
        fertilizer: { root: [], reserve: [] },
      },
    });
    await pool.query(`UPDATE game_state SET streak_days = 0 WHERE user_id = $1`, [id]);
    await settleAndPersist(id, NOW);
    const row = await read(id);
    expect(num(row.v3_root_water_seconds)).toBe(21);
    expect(num(row.v3_root_sun_seconds)).toBe(21);
    expect(num(row.v3_root_fertilizer_seconds)).toBe(21);
    expect(num(row.v2_excess_seconds)).toBeCloseTo(12, 4);
    expect(num(row.v3_water_cycle_progress)).toBe(0);
    expect(num(row.v3_sun_cycle_progress)).toBe(0);
    expect(num(row.v3_fertilizer_cycle_progress)).toBe(0);
  });

  it("two connections do not award the same hour twice", async () => {
    const id = await createProfile({
      name: "race",
      cycles: { water: 0, sun: 0, fertilizer: 0 },
      anchorAt: new Date(NOW - HOUR),
      ledger: {
        water: { root: [], reserve: [] },
        sun: { root: [], reserve: [] },
        fertilizer: { root: [], reserve: [] },
      },
      excessSeconds: 0,
      excessElapsedMs: 0,
    });
    const [a, b] = await Promise.all([
      settleAndPersist(id, NOW),
      settleAndPersist(id, NOW),
    ]);
    const row = await read(id);
    const roots = rootsOf(row);
    expect(roots).toEqual({ water: 1, sun: 1, fertilizer: 1 });
    expect(num(row.v3_state_revision)).toBe(2);
    expect(a).not.toBeNull();
    expect(b).not.toBeNull();
    const ledger = row.v3_energy_ledger as {
      water: { root: Array<{ seconds: number }> };
      sun: { root: Array<{ seconds: number }> };
      fertilizer: { root: Array<{ seconds: number }> };
    };
    const ledgerSeconds =
      ledger.water.root.reduce((sum, entry) => sum + entry.seconds, 0) +
      ledger.sun.root.reduce((sum, entry) => sum + entry.seconds, 0) +
      ledger.fertilizer.root.reduce((sum, entry) => sum + entry.seconds, 0);
    expect(ledgerSeconds).toBe(3);
  });

  it("a collect keeps each object's fraction and does not double-award beside a settle", async () => {
    async function seeded(name: string) {
      return createProfile({
        name,
        roots: { water: 3, sun: 8, fertilizer: 3 },
        cycles: { water: 0.15, sun: 0.42, fertilizer: 0.77 },
        gold: 0.05,
        free: 0.05,
        anchorAt: new Date(NOW),
        excessSeconds: 1,
        excessElapsedMs: 10_000,
        ledger: {
          water: { root: [{ seconds: 3, sourceK: 0 }], reserve: [] },
          sun: { root: [{ seconds: 8, sourceK: 0 }], reserve: [] },
          fertilizer: { root: [{ seconds: 3, sourceK: 0 }], reserve: [] },
        },
      });
    }
    const control = await seeded("ctl");
    await settleAndPersist(control, NOW);
    await transferRoot(control, "sun", NOW, { segment: true, seconds: 1 });
    const controlRow = await read(control);

    const race = await seeded("par");
    await Promise.all([
      settleAndPersist(race, NOW),
      transferRoot(race, "sun", NOW, { segment: true, seconds: 1 }),
    ]);
    const raceRow = await read(race);
    expect(num(raceRow.v3_root_sun_seconds)).toBe(num(controlRow.v3_root_sun_seconds));
    expect(num(raceRow.v3_reserve_sun_seconds)).toBe(num(controlRow.v3_reserve_sun_seconds));
    expect(num(raceRow.v3_root_water_seconds)).toBe(3);
    expect(num(raceRow.v3_root_fertilizer_seconds)).toBe(3);
    expect(num(raceRow.v3_sun_cycle_progress)).toBeCloseTo(0.42, 6);
    expect(num(raceRow.v3_water_cycle_progress)).toBeCloseTo(0.15, 6);
    expect(num(raceRow.v3_fertilizer_cycle_progress)).toBeCloseTo(0.77, 6);
    expect(num(raceRow.v3_state_revision)).toBe(num(controlRow.v3_state_revision));
    const sunLedger = (
      raceRow.v3_energy_ledger as { sun: { root: Array<{ seconds: number }> ; reserve: Array<{ seconds: number }> } }
    ).sun;
    const sunLedgerSeconds =
      sunLedger.root.reduce((sum, entry) => sum + entry.seconds, 0) +
      sunLedger.reserve.reduce((sum, entry) => sum + entry.seconds, 0);
    expect(sunLedgerSeconds).toBe(
      num(raceRow.v3_root_sun_seconds) + num(raceRow.v3_reserve_sun_seconds),
    );
  });

  it("parallel capital move does not copy the third object's fraction", async () => {
    const id = await createProfile({
      name: "move",
      capitals: { water: 0, sun: 10_000, fertilizer: 0 },
      safe: 0,
      roots: { water: 2, sun: 2, fertilizer: 2 },
      cycles: { water: 0.75, sun: 0.5, fertilizer: 0.2 },
      anchorAt: new Date(NOW),
      ledger: {
        water: { root: [{ seconds: 2, sourceK: 0 }], reserve: [] },
        sun: { root: [{ seconds: 2, sourceK: 10000 }], reserve: [] },
        fertilizer: { root: [{ seconds: 2, sourceK: 0 }], reserve: [] },
      },
    });
    const { transferFarmCapital } = await import("./economy-v3-farm-capital");
    await Promise.all([
      settleAndPersist(id, NOW),
      transferFarmCapital(id, { from: "tree", to: "storage", amount: 10_000 }),
    ]);
    const row = await read(id);
    expect(num(row.v3_water_cycle_progress)).toBeCloseTo(0.75, 6);
    expect(num(row.v3_sun_cycle_progress)).toBeCloseTo(0.5, 6);
    expect(num(row.v3_fertilizer_cycle_progress)).toBeCloseTo(0.2, 6);
    expect(rootsOf(row)).toEqual({ water: 2, sun: 2, fertilizer: 2 });
    const account = await pool.query(
      `SELECT active_balance, storage_capital, juice_capital FROM accounts WHERE user_id = $1`,
      [Number(id)],
    );
    expect(num(account.rows[0].active_balance)).toBe(0);
    expect(num(account.rows[0].storage_capital)).toBe(10_000);
    expect(num(account.rows[0].juice_capital)).toBe(0);
    const ledger = row.v3_energy_ledger as {
      sun: { root: Array<{ seconds: number; sourceK: number }> };
    };
    expect(ledger.sun.root).toEqual([{ seconds: 2, sourceK: 10000 }]);
  });
});
