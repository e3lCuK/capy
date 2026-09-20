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

import { EconomyV3WarehouseError } from "./economy-v3-warehouse";
import { useWarehouseGears } from "./economy-v3-warehouse-spend";

describe("useWarehouseGears", () => {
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

  it("spends 1 gear atomically: capacity +1 and gear_count -1", async () => {
    const state = {
      warehouse_capacity: 20,
      warehouse_gear_count: 4,
      warehouse_gear_progress: 65,
      total_apples: 3,
      warehouse_juice: 1,
    };
    clientQueryMock.mockImplementation(async (text: string, params?: unknown[]) => {
      if (text === "BEGIN" || text === "COMMIT" || text === "ROLLBACK") {
        return { rows: [] };
      }
      if (String(text).includes("FOR UPDATE")) {
        return { rows: [{ ...state }] };
      }
      if (String(text).includes("UPDATE game_state")) {
        expect(params?.[1]).toBe(1);
        state.warehouse_capacity += 1;
        state.warehouse_gear_count -= 1;
        return { rows: [{ ...state }] };
      }
      return { rows: [] };
    });

    const result = await useWarehouseGears("42", 1);
    expect(result.spent).toBe(1);
    expect(result.warehouse.capacity).toBe(21);
    expect(result.warehouse.gearCount).toBe(3);
    expect(result.warehouse.gearProgress).toBe(65);
    expect(result.warehouse.stage).toBe(1);
  });

  it("15. gear_count = 0 cannot be spent", async () => {
    clientQueryMock.mockImplementation(async (text: string) => {
      if (text === "BEGIN" || text === "COMMIT" || text === "ROLLBACK") {
        return { rows: [] };
      }
      if (String(text).includes("FOR UPDATE")) {
        return {
          rows: [
            {
              warehouse_capacity: 10,
              warehouse_gear_count: 0,
              warehouse_gear_progress: 40,
              total_apples: 0,
              warehouse_juice: 0,
            },
          ],
        };
      }
      return { rows: [] };
    });

    await expect(useWarehouseGears("42", 1)).rejects.toMatchObject({
      code: "insufficient_gear",
      status: 409,
    });
    expect(
      clientQueryMock.mock.calls.some((call) =>
        String(call[0]).includes("UPDATE game_state"),
      ),
    ).toBe(false);
  });

  it("29. concurrent spend of one gear cannot credit capacity twice", async () => {
    let gearCount = 1;
    let capacity = 24;
    let inFlight = 0;
    let maxInFlight = 0;
    const waiters: Array<() => void> = [];

    clientQueryMock.mockImplementation(async (text: string) => {
      if (text === "BEGIN" || text === "COMMIT" || text === "ROLLBACK") {
        return { rows: [] };
      }
      if (String(text).includes("FOR UPDATE")) {
        inFlight += 1;
        maxInFlight = Math.max(maxInFlight, inFlight);
        if (inFlight > 1) {
          await new Promise<void>((resolve) => waiters.push(resolve));
        }
        const snapshot = {
          warehouse_capacity: capacity,
          warehouse_gear_count: gearCount,
          warehouse_gear_progress: 0,
          total_apples: 0,
          warehouse_juice: 0,
        };
        return { rows: [{ ...snapshot }] };
      }
      if (String(text).includes("UPDATE game_state")) {
        if (gearCount < 1) {
          inFlight -= 1;
          waiters.shift()?.();
          return { rows: [] };
        }
        gearCount -= 1;
        capacity += 1;
        const snapshot = {
          warehouse_capacity: capacity,
          warehouse_gear_count: gearCount,
          warehouse_gear_progress: 0,
          total_apples: 0,
          warehouse_juice: 0,
        };
        inFlight -= 1;
        waiters.shift()?.();
        return { rows: [{ ...snapshot }] };
      }
      return { rows: [] };
    });

    const first = useWarehouseGears("42", 1);
    const second = useWarehouseGears("42", 1);
    const results = await Promise.allSettled([first, second]);
    const ok = results.filter((r) => r.status === "fulfilled");
    const rejected = results.filter((r) => r.status === "rejected");
    expect(ok).toHaveLength(1);
    expect(rejected).toHaveLength(1);
    expect((rejected[0] as PromiseRejectedResult).reason).toBeInstanceOf(
      EconomyV3WarehouseError,
    );
    expect(
      (rejected[0] as PromiseRejectedResult).reason,
    ).toMatchObject({ code: "insufficient_gear" });
    expect(capacity).toBe(25);
    expect(gearCount).toBe(0);
  });

  it("30. gear_progress is unchanged by a capacity spend", async () => {
    const state = {
      warehouse_capacity: 10,
      warehouse_gear_count: 2,
      warehouse_gear_progress: 47.5,
      total_apples: 4,
      warehouse_juice: 0,
    };
    clientQueryMock.mockImplementation(async (text: string) => {
      if (text === "BEGIN" || text === "COMMIT" || text === "ROLLBACK") {
        return { rows: [] };
      }
      if (String(text).includes("FOR UPDATE")) {
        return { rows: [{ ...state }] };
      }
      if (String(text).includes("UPDATE game_state")) {
        state.warehouse_capacity += 1;
        state.warehouse_gear_count -= 1;
        return { rows: [{ ...state }] };
      }
      return { rows: [] };
    });

    const result = await useWarehouseGears("42", 1);
    expect(result.warehouse.gearProgress).toBe(47.5);
    expect(result.warehouse.gearCount).toBe(1);
  });
});
