import { is, SQL } from "drizzle-orm";
import { getTableConfig, PgDialect } from "drizzle-orm/pg-core";
import { gameState } from "@workspace/db/schema";
import { describe, expect, it } from "vitest";
import { parseRootReadyMask } from "./economy-v2-roots";

describe("v2_root_ready_mask schema default", () => {
  const column = getTableConfig(gameState).columns.find(
    (item) => item.name === "v2_root_ready_mask",
  );

  it("stays BIGINT in bigint mode with a SQL 0 default drizzle-kit can serialize", () => {
    expect(column).toBeDefined();
    expect(column?.columnType).toBe("PgBigInt64");
    expect(column?.getSQLType()).toBe("bigint");
    expect(column?.notNull).toBe(true);
    expect(is(column?.default, SQL)).toBe(true);

    const snapshotDefault = new PgDialect().sqlToQuery(
      column!.default as SQL,
    ).sql;
    expect(snapshotDefault).toBe("0");
    expect(typeof snapshotDefault).toBe("string");
    expect(() => JSON.stringify({ default: snapshotDefault })).not.toThrow();
    expect(() => JSON.stringify({ default: 0n })).toThrow(TypeError);
  });

  it("reads a full 60-bit mask from text and loses it through Number", () => {
    const mask = (1n << 60n) - 1n;
    expect(mask > BigInt(Number.MAX_SAFE_INTEGER)).toBe(true);
    expect(parseRootReadyMask(mask.toString())).toBe(mask);
    expect(parseRootReadyMask(mask)).toBe(mask);
    expect(parseRootReadyMask(Number(mask))).not.toBe(mask);
  });
});
