import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  resolveSessionCookie,
  SESSION_COOKIE_MAX_AGE_MS,
  SESSION_COOKIE_NAME,
  SESSION_TRUST_PROXY_HOPS,
} from "./session-cookie";

describe("resolveSessionCookie", () => {
  it("forces Secure in production even when the development flag is off", () => {
    const cookie = resolveSessionCookie({
      NODE_ENV: "production",
      SESSION_COOKIE_SECURE: "false",
    });
    expect(cookie.secure).toBe(true);
    expect(cookie.httpOnly).toBe(true);
    expect(cookie.sameSite).toBe("lax");
    expect(cookie.maxAge).toBe(SESSION_COOKIE_MAX_AGE_MS);
    expect(cookie.maxAge).toBe(30 * 24 * 60 * 60 * 1000);
  });

  it("forces Secure in production when the flag is absent", () => {
    expect(resolveSessionCookie({ NODE_ENV: "production" }).secure).toBe(true);
  });

  it("keeps local HTTP login working unless the flag is set", () => {
    expect(resolveSessionCookie({ NODE_ENV: "development" }).secure).toBe(false);
    expect(resolveSessionCookie({ NODE_ENV: "test" }).secure).toBe(false);
    expect(
      resolveSessionCookie({ NODE_ENV: "development", SESSION_COOKIE_SECURE: "false" }).secure,
    ).toBe(false);
    expect(
      resolveSessionCookie({ NODE_ENV: "development", SESSION_COOKIE_SECURE: "true" }).secure,
    ).toBe(true);
  });

  it("trusts one proxy hop and wires those settings into startup", () => {
    expect(SESSION_TRUST_PROXY_HOPS).toBe(1);
    const appSrc = readFileSync(new URL("../app.ts", import.meta.url), "utf8");
    expect(appSrc).toContain('app.set("trust proxy", SESSION_TRUST_PROXY_HOPS)');
    expect(appSrc).not.toContain('app.set("trust proxy", true)');
    expect(appSrc).toContain("cookie: sessionCookie");
    expect(appSrc).toContain(`name: "${SESSION_COOKIE_NAME}"`);
    expect(appSrc).not.toContain('SESSION_COOKIE_SECURE === "true"');
  });
});
