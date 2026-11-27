import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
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
  plantTutorialSprout,
  rewindAbandonedTutorial,
} from "./economy-v3-capital-vault";

const here = dirname(fileURLToPath(import.meta.url));

describe("economy-v3-capital-vault", () => {
  beforeEach(() => {
    query.mockReset();
    connect.mockReset();
  });

  it("rewindAbandonedTutorial returns stranded capital to the safe", async () => {
    const clientQuery = vi.fn();
    connect.mockResolvedValue({
      query: clientQuery,
      release: vi.fn(),
    });
    query.mockResolvedValueOnce({
      rows: [{ tutorial_done: false, sprout_planted: true }],
    });
    clientQuery
      .mockResolvedValueOnce(undefined)
      .mockResolvedValueOnce({
        rows: [
          {
            active_balance: "40000",
            vault_balance: "0",
            storage_capital: "20000",
            juice_capital: "30000",
            cleaner_capital: "10000",
            active_earned: "0",
          },
        ],
      })
      .mockResolvedValueOnce({
        rows: [{ sprout_planted: true }],
      })
      .mockResolvedValueOnce(undefined)
      .mockResolvedValueOnce(undefined)
      .mockResolvedValueOnce(undefined);

    const result = await rewindAbandonedTutorial("1");
    expect(result.alreadyReset).toBe(false);
    expect(result.sproutPlanted).toBe(false);
    expect(result.farmCapital).toEqual({
      safe: 100_000,
      tree: 0,
      storage: 0,
      juice: 0,
      cleaner: 0,
      total: 100_000,
    });
    expect(result.balances.vaultBalance).toBe(100_000);
    expect(result.balances.balance).toBe(0);
    expect(String(clientQuery.mock.calls[3][0])).toContain("vault_balance = $2");
    expect(String(clientQuery.mock.calls[4][0])).toContain("sprout_planted = FALSE");
  });

  it("plantTutorialSprout is idempotent", async () => {
    query
      .mockResolvedValueOnce({
        rows: [{ tutorial_done: false, sprout_planted: false }],
      })
      .mockResolvedValueOnce({
        rows: [
          {
            active_balance: "0",
            vault_balance: "100000",
            active_earned: "0",
          },
        ],
      })
      .mockResolvedValueOnce({ rowCount: 1 });

    const first = await plantTutorialSprout("1");
    expect(first.alreadyPlanted).toBe(false);
    expect(first.sproutPlanted).toBe(true);

    query
      .mockResolvedValueOnce({
        rows: [{ tutorial_done: false, sprout_planted: true }],
      })
      .mockResolvedValueOnce({
        rows: [
          {
            active_balance: "0",
            vault_balance: "100000",
            active_earned: "0",
          },
        ],
      });

    const second = await plantTutorialSprout("1");
    expect(second.alreadyPlanted).toBe(true);
  });

  it("old vault drag is gone; farm capital assign remains", () => {
    const vaultSrc = readFileSync(join(here, "economy-v3-capital-vault.ts"), "utf8");
    const routeSrc = readFileSync(
      join(here, "../routes/game-v3-farm-capital.ts"),
      "utf8",
    );
    const tutorialRouteSrc = readFileSync(
      join(here, "../routes/game-v3-tutorial.ts"),
      "utf8",
    );
    expect(vaultSrc).not.toContain("transferVaultToChest");
    expect(tutorialRouteSrc).not.toContain("capital-vault/transfer");
    expect(routeSrc).toContain("assignFarmCapital");
    expect(routeSrc).toContain("/game/farm-capital/assign");
    expect(vaultSrc).toContain("plantTutorialSprout");
    expect(vaultSrc).toContain("rewindAbandonedTutorial");
  });
});
