import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  DEV_SESSION_SECRET,
  resolveSessionSecret,
  SessionSecretConfigError,
} from "./session-secret";

const VALID_SECRET = "0123456789abcdef0123456789abcdef";

function production(secret?: string): Record<string, string | undefined> {
  return { NODE_ENV: "production", SESSION_SECRET: secret };
}

describe("resolveSessionSecret", () => {
  it("refuses production when the secret is missing", () => {
    expect(() => resolveSessionSecret({ NODE_ENV: "production" })).toThrow(
      SessionSecretConfigError,
    );
    expect(() => resolveSessionSecret({ NODE_ENV: "production" })).toThrow(
      /required in production/,
    );
  });

  it("refuses production when the secret is empty or whitespace", () => {
    for (const secret of ["", "   ", "\t\n"]) {
      expect(() => resolveSessionSecret(production(secret))).toThrow(
        /must not be empty/,
      );
    }
  });

  it("refuses production when the secret is the development fallback", () => {
    expect(() =>
      resolveSessionSecret(production(`  ${DEV_SESSION_SECRET.toUpperCase()}  `)),
    ).toThrow(/development fallback/);
  });

  it("refuses production when the secret is shorter than 32 bytes", () => {
    const secret = "short-but-not-the-fallback";
    expect(Buffer.byteLength(secret, "utf8")).toBeLessThan(32);
    expect(() => resolveSessionSecret(production(secret))).toThrow(/too short/);
  });

  it("refuses production when the secret is a known placeholder or a repeated character", () => {
    expect(() =>
      resolveSessionSecret(production("replace-with-a-long-random-string")),
    ).toThrow(/not safe for production/);
    expect(() => resolveSessionSecret(production("a".repeat(32)))).toThrow(
      /not safe for production/,
    );
    expect(() =>
      resolveSessionSecret(production(`${DEV_SESSION_SECRET}-padded-to-32-bytes`)),
    ).toThrow(/not safe for production/);
  });

  it("allows production when the secret is long enough and not a known value", () => {
    expect(resolveSessionSecret(production(VALID_SECRET))).toBe(VALID_SECRET);
    expect(resolveSessionSecret(production(`  ${VALID_SECRET}  `))).toBe(VALID_SECRET);
  });

  it("allows development and test to start without a secret", () => {
    expect(resolveSessionSecret({ NODE_ENV: "development" })).toBe(DEV_SESSION_SECRET);
    expect(resolveSessionSecret({ NODE_ENV: "test" })).toBe(DEV_SESSION_SECRET);
    expect(resolveSessionSecret({})).toBe(DEV_SESSION_SECRET);
    expect(resolveSessionSecret({ NODE_ENV: "development", SESSION_SECRET: "   " })).toBe(
      DEV_SESSION_SECRET,
    );
    expect(resolveSessionSecret({ NODE_ENV: "development", SESSION_SECRET: "local-only" })).toBe(
      "local-only",
    );
  });

  it("does not put the configured value into the diagnostic message", () => {
    const samples = [
      "unique-empty-marker",
      DEV_SESSION_SECRET,
      "short-but-not-the-fallback",
      "replace-with-a-long-random-string",
      "a".repeat(32),
      `${DEV_SESSION_SECRET}-padded-to-32-bytes`,
    ];
    for (const secret of samples) {
      let message = "";
      try {
        resolveSessionSecret(production(secret));
      } catch (error) {
        message = error instanceof Error ? error.message : String(error);
      }
      expect(message.length).toBeGreaterThan(0);
      expect(message).not.toContain(secret.trim());
      expect(message).not.toContain(DEV_SESSION_SECRET);
    }
  });

  it("wires the check into application startup before requests are served", () => {
    const appSrc = readFileSync(new URL("../app.ts", import.meta.url), "utf8");
    const indexSrc = readFileSync(new URL("../index.ts", import.meta.url), "utf8");
    expect(appSrc).toContain("resolveSessionSecret()");
    expect(appSrc).not.toContain(DEV_SESSION_SECRET);
    expect(appSrc.indexOf("const sessionSecret = resolveSessionSecret()")).toBeLessThan(
      appSrc.indexOf("session({"),
    );
    expect(indexSrc.indexOf('import app from "./app"')).toBeLessThan(indexSrc.indexOf(".listen("));
  });
});
