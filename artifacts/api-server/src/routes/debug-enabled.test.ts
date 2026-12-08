import { readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { areDebugRoutesEnabled } from "./debug-enabled";

const routesDir = dirname(fileURLToPath(import.meta.url));

describe("areDebugRoutesEnabled", () => {
  it("stays off in production for every flag value, including explicit true", () => {
    for (const flag of [undefined, "", "false", "true", "TRUE", "1"]) {
      expect(
        areDebugRoutesEnabled({
          NODE_ENV: "production",
          ENABLE_DEBUG_ROUTES: flag,
        }),
      ).toBe(false);
    }
  });

  it("keeps the local default when the flag is unset outside production", () => {
    expect(areDebugRoutesEnabled({ NODE_ENV: "development" })).toBe(true);
    expect(areDebugRoutesEnabled({ NODE_ENV: "test" })).toBe(true);
    expect(areDebugRoutesEnabled({ NODE_ENV: "development", ENABLE_DEBUG_ROUTES: "true" })).toBe(
      true,
    );
    expect(areDebugRoutesEnabled({ NODE_ENV: "test", ENABLE_DEBUG_ROUTES: "true" })).toBe(true);
    expect(areDebugRoutesEnabled({ NODE_ENV: "development", ENABLE_DEBUG_ROUTES: "false" })).toBe(
      false,
    );
  });

  it("registers debug routes only behind the same gate", () => {
    const indexSrc = readFileSync(join(routesDir, "index.ts"), "utf8");
    const gateAt = indexSrc.indexOf("if (areDebugRoutesEnabled())");
    expect(gateAt).toBeGreaterThan(-1);
    const registrations = [...indexSrc.matchAll(/registerDebug\w+\(router\)/g)].map(
      (match) => match.index ?? -1,
    );
    expect(registrations.length).toBeGreaterThan(0);
    expect(registrations.every((index) => index > gateAt)).toBe(true);
  });

  it("keeps every debug route behind authentication and the enable check", () => {
    const files = readdirSync(routesDir).filter(
      (name) => name.startsWith("debug-") && name.endsWith(".ts") && !name.endsWith(".test.ts"),
    );
    expect(files.length).toBeGreaterThan(0);
    const routeFiles = files.filter((name) => name !== "debug-enabled.ts");
    expect(routeFiles.length).toBeGreaterThan(0);
    for (const name of routeFiles) {
      const src = readFileSync(join(routesDir, name), "utf8");
      expect(src, name).toContain("areDebugRoutesEnabled");
      expect(src, name).toContain("requireAuth");
      expect(src, name).toContain("req.session?.userId");
    }
  });
});
