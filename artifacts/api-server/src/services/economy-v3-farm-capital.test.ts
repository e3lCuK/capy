import { beforeEach, describe, expect, it, vi } from "vitest";

const { query, connect } = vi.hoisted(() => ({
  query: vi.fn(),
  connect: vi.fn(),
}));

vi.mock("@workspace/db", () => ({
  pool: { query, connect },
}));

vi.mock("./economy-v3-feature", () => ({
  isEconomyV3RootsEnabled: () => true,
}));

import {
  applyFarmCapitalAssign,
  applyFarmCapitalTransfer,
  creditFarmIncome,
  farmCapitalForRootKind,
  farmCapitalObjectForActivityKind,
  farmCapitalTotal,
  resolveClaimedActivityIncomeObject,
  farmEnergyCapitalChanged,
  farmRootCapitals,
  parseFarmCapitalRow,
  toFarmCapitalPublic,
  transferFarmCapital,
  EconomyV3FarmCapitalError,
} from "./economy-v3-farm-capital";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

describe("economy-v3-farm-capital", () => {
  beforeEach(() => {
    query.mockReset();
    connect.mockReset();
  });

  it("K_total is the sum of every object bucket", () => {
    const capital = parseFarmCapitalRow({
      vault_balance: "10000",
      active_balance: "50000",
      storage_capital: "20000",
      juice_capital: "20000",
      cleaner_capital: "0",
    });
    expect(farmCapitalTotal(capital)).toBe(100_000);
    expect(toFarmCapitalPublic(capital).total).toBe(100_000);
    expect(farmCapitalForRootKind(capital, "sun")).toBe(50_000);
    expect(farmCapitalForRootKind(capital, "fertilizer")).toBe(20_000);
    expect(farmCapitalForRootKind(capital, "water")).toBe(20_000);
    expect(farmRootCapitals(capital)).toEqual({
      water: 20_000,
      sun: 50_000,
      fertilizer: 20_000,
    });
  });

  it("energy-driving capital change includes juice and storage, not only tree", () => {
    const start = {
      safe: 0,
      tree: 100_000,
      storage: 0,
      juice: 0,
      cleaner: 0,
    };
    expect(
      farmEnergyCapitalChanged(start, { ...start, juice: 40_000, tree: 60_000 }),
    ).toBe(true);
    expect(
      farmEnergyCapitalChanged(start, { ...start, storage: 10_000, tree: 90_000 }),
    ).toBe(true);
    expect(farmEnergyCapitalChanged(start, { ...start, safe: 10_000, tree: 90_000 })).toBe(
      true,
    );
    expect(farmEnergyCapitalChanged(start, { ...start, safe: 0 })).toBe(false);
  });

  it("safe ↔ tree keeps K_total and allows a full drain to 0", () => {
    const start = {
      safe: 100_000,
      tree: 0,
      storage: 0,
      juice: 0,
      cleaner: 0,
    };
    const half = applyFarmCapitalTransfer(start, "safe", "tree", 50_000);
    expect(half).toEqual({
      safe: 50_000,
      tree: 50_000,
      storage: 0,
      juice: 0,
      cleaner: 0,
    });
    const drained = applyFarmCapitalTransfer(half, "tree", "safe", 50_000);
    expect(drained.tree).toBe(0);
    expect(drained.safe).toBe(100_000);
    expect(farmCapitalTotal(drained)).toBe(100_000);
  });

  it("assign pulls from other objects so one slider can set any amount", () => {
    const start = {
      safe: 0,
      tree: 60_000,
      storage: 20_000,
      juice: 20_000,
      cleaner: 0,
    };
    const next = applyFarmCapitalAssign(start, "storage", 80_000);
    expect(next.storage).toBe(80_000);
    expect(next.tree).toBe(0);
    expect(next.juice).toBe(20_000);
    expect(farmCapitalTotal(next)).toBe(100_000);
    const intoSafe = applyFarmCapitalAssign(start, "safe", 80_000);
    expect(intoSafe.safe).toBe(80_000);
    expect(intoSafe.tree).toBe(0);
    expect(intoSafe.storage).toBe(0);
    expect(intoSafe.juice).toBe(20_000);
    expect(farmCapitalTotal(intoSafe)).toBe(100_000);
  });

  it("rejects cleaner transfers and overdrafts", () => {
    const start = {
      safe: 10_000,
      tree: 0,
      storage: 0,
      juice: 0,
      cleaner: 0,
    };
    expect(() => applyFarmCapitalTransfer(start, "safe", "cleaner", 1_000)).toThrow(
      EconomyV3FarmCapitalError,
    );
    expect(() => applyFarmCapitalTransfer(start, "safe", "tree", 40_000)).toThrow(
      /not enough capital/i,
    );
  });

  it("transferFarmCapital persists a safe → storage move after tutorial", async () => {
    const clientQuery = vi.fn();
    connect.mockResolvedValue({
      query: clientQuery,
      release: vi.fn(),
    });
    query.mockResolvedValueOnce({ rows: [{ tutorial_done: true }] });
    clientQuery
      .mockResolvedValueOnce(undefined) // BEGIN
      .mockResolvedValueOnce({
        rows: [
          {
            active_balance: "0",
            vault_balance: "100000",
            storage_capital: "0",
            juice_capital: "0",
            cleaner_capital: "0",
            active_earned: "0",
          },
        ],
      })
      .mockResolvedValueOnce(undefined) // UPDATE
      .mockResolvedValueOnce(undefined); // COMMIT

    const result = await transferFarmCapital("1", {
      from: "safe",
      to: "storage",
      amount: 20_000,
    });
    expect(result.farmCapital).toEqual({
      safe: 80_000,
      tree: 0,
      storage: 20_000,
      juice: 0,
      cleaner: 0,
      total: 100_000,
    });
    expect(result.balances.vaultBalance).toBe(80_000);
    expect(result.balances.balance).toBe(0);
    expect(String(clientQuery.mock.calls[2][0])).toContain("storage_capital");
  });

  it("creditFarmIncome writes the vault by default, or the named object", async () => {
    query.mockResolvedValue({ rows: [] });
    await creditFarmIncome({ query }, "7", 12.34);
    expect(query).toHaveBeenCalledTimes(1);
    const [sql, params] = query.mock.calls[0];
    expect(String(sql)).toContain("vault_balance = vault_balance + $2");
    expect(String(sql)).toContain("active_earned = active_earned + $2");
    expect(String(sql)).not.toContain("active_balance");
    expect(params).toEqual(["7", 12.34]);
    await creditFarmIncome({ query }, "7", 4, "storage");
    const [storageSql, storageParams] = query.mock.calls[1];
    expect(String(storageSql)).toContain("storage_capital = storage_capital + $2");
    expect(String(storageSql)).not.toContain("vault_balance");
    expect(storageParams).toEqual(["7", 4]);
  });

  it("activity kind maps to the object that was played", () => {
    expect(farmCapitalObjectForActivityKind("sun")).toBe("tree");
    expect(farmCapitalObjectForActivityKind("fertilizer")).toBe("storage");
    expect(farmCapitalObjectForActivityKind("water")).toBe("juice");
    expect(farmCapitalObjectForActivityKind(null)).toBe(null);
    expect(
      resolveClaimedActivityIncomeObject({
        pendingObject: "storage",
        activityKind: "sun",
        clientHint: "juice",
      }),
    ).toBe("storage");
    expect(
      resolveClaimedActivityIncomeObject({
        activityKind: "water",
        clientHint: "tree",
      }),
    ).toBe("tree");
    expect(
      resolveClaimedActivityIncomeObject({
        activityKind: "fertilizer",
      }),
    ).toBe("storage");
    expect(resolveClaimedActivityIncomeObject({ clientHint: "storage" })).toBe(
      "storage",
    );
    expect(resolveClaimedActivityIncomeObject({})).toBe("tree");
  });

  it("Care claimAll / claim credit activity income into the played object", () => {
    const gameSrc = readFileSync(resolve(__dirname, "../routes/game.ts"), "utf8");
    expect(gameSrc).toContain("creditClaimedActivityIncome");
    expect(gameSrc).toContain("creditFarmIncome");
    expect(gameSrc).toContain("resolveClaimedActivityIncomeObject");
    const claimAll =
      gameSrc.match(
        /router\.post\("\/game\/session\/claimAll"[\s\S]*?router\.post\("\/game\/session\/claim"/,
      )?.[0] ?? "";
    expect(claimAll).toContain("creditClaimedActivityIncome(");
    expect(claimAll).toContain("incomeObject");
    expect(claimAll).not.toMatch(
      /UPDATE accounts SET active_balance = active_balance \+ \$1/,
    );
    const finishSrc = readFileSync(
      resolve(__dirname, "./economy-v3-care-finish.ts"),
      "utf8",
    );
    expect(finishSrc).toContain("pending_income_object");
    expect(finishSrc).toContain("farmCapitalObjectForActivityKind");
    const ackSrc = readFileSync(
      resolve(__dirname, "./economy-v3-care-acknowledge.ts"),
      "utf8",
    );
    expect(ackSrc).toContain("pending_income_object = COALESCE");
  });
});
