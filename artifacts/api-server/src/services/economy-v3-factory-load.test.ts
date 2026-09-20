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

import { EconomyV3FactoryError } from "./economy-v3-juice-production";
import {
  loadFactoryApples,
  unloadFactoryApples,
} from "./economy-v3-factory-load";

describe("factory apple load / unload", () => {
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
    vi.clearAllMocks();
  });

  it("moves 3 apples from warehouse into the factory buffer", async () => {
    const state = {
      factory_loaded_apples: 0,
      factory_juice_progress: 20,
      factory_lifetime_juice: 0,
      total_apples: 8,
      warehouse_juice: 1,
      warehouse_capacity: 10,
      warehouse_gear_count: 0,
      warehouse_gear_progress: 0,
      v3_care_activity_kind: null,
      v3_care_activity_status: null,
    };
    clientQueryMock.mockImplementation(async (text: string, params?: unknown[]) => {
      if (text === "BEGIN" || text === "COMMIT" || text === "ROLLBACK") {
        return { rows: [] };
      }
      if (String(text).includes("FOR UPDATE")) {
        return { rows: [{ ...state }] };
      }
      if (String(text).includes("UPDATE game_state")) {
        state.factory_loaded_apples = Number(params?.[1]);
        state.total_apples = Number(params?.[2]);
        return { rows: [{ ...state }] };
      }
      return { rows: [] };
    });

    const result = await loadFactoryApples("42", 3);
    expect(result.moved).toBe(true);
    expect(result.direction).toBe("load");
    expect(result.count).toBe(3);
    expect(result.factory.loadedApples).toBe(3);
    expect(result.warehouse.apples).toBe(5);
    expect(result.warehouse.used).toBe(6);
  });

  it("returns loaded apples to the warehouse", async () => {
    const state = {
      factory_loaded_apples: 3,
      factory_juice_progress: 0,
      factory_lifetime_juice: 0,
      total_apples: 5,
      warehouse_juice: 1,
      warehouse_capacity: 10,
      warehouse_gear_count: 0,
      warehouse_gear_progress: 0,
      v3_care_activity_kind: null,
      v3_care_activity_status: null,
    };
    clientQueryMock.mockImplementation(async (text: string, params?: unknown[]) => {
      if (text === "BEGIN" || text === "COMMIT" || text === "ROLLBACK") {
        return { rows: [] };
      }
      if (String(text).includes("FOR UPDATE")) {
        return { rows: [{ ...state }] };
      }
      if (String(text).includes("UPDATE game_state")) {
        state.factory_loaded_apples = Number(params?.[1]);
        state.total_apples = Number(params?.[2]);
        return { rows: [{ ...state }] };
      }
      return { rows: [] };
    });

    const result = await unloadFactoryApples("42", 3);
    expect(result.direction).toBe("unload");
    expect(result.factory.loadedApples).toBe(0);
    expect(result.warehouse.apples).toBe(8);
  });

  it("does not spend loaded apples while a water session is active", async () => {
    clientQueryMock.mockImplementation(async (text: string) => {
      if (text === "BEGIN" || text === "COMMIT" || text === "ROLLBACK") {
        return { rows: [] };
      }
      if (String(text).includes("FOR UPDATE")) {
        return {
          rows: [
            {
              factory_loaded_apples: 3,
              factory_juice_progress: 0,
              factory_lifetime_juice: 0,
              total_apples: 5,
              warehouse_juice: 0,
              warehouse_capacity: 10,
              warehouse_gear_count: 0,
              warehouse_gear_progress: 0,
              v3_care_activity_kind: "water",
              v3_care_activity_status: "active",
            },
          ],
        };
      }
      return { rows: [] };
    });

    await expect(unloadFactoryApples("42", 3)).rejects.toBeInstanceOf(
      EconomyV3FactoryError,
    );
    await expect(unloadFactoryApples("42", 3)).rejects.toMatchObject({
      code: "activity_in_progress",
      status: 409,
    });
  });
});
