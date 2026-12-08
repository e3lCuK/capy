import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import {
  BOOT_RELOAD_ATTEMPTS,
  BOOT_RELOAD_GRACE_MS,
  BOOT_STATE_ATTEMPTS,
  bootArtStallExpired,
  bootRetryDelayMs,
  shouldReloadUnbootedDocument,
  shouldRetryBootFetch,
} from "./bootNetwork";

const app = readFileSync(resolve(__dirname, "../App.tsx"), "utf8");
const auth = readFileSync(resolve(__dirname, "../lib/auth.tsx"), "utf8");
const html = readFileSync(resolve(__dirname, "../../index.html"), "utf8");
const main = readFileSync(resolve(__dirname, "../main.tsx"), "utf8");

describe("boot fetch retries", () => {
  it("retries a network failure a limited number of times and stops on auth or client errors", () => {
    expect(BOOT_STATE_ATTEMPTS).toBe(3);
    expect(shouldRetryBootFetch(undefined, 0)).toBe(true);
    expect(shouldRetryBootFetch(undefined, 1)).toBe(true);
    expect(shouldRetryBootFetch(undefined, 2)).toBe(false);
    expect(shouldRetryBootFetch(503, 0)).toBe(true);
    expect(shouldRetryBootFetch(408, 0)).toBe(true);
    expect(shouldRetryBootFetch(429, 0)).toBe(true);
    expect(shouldRetryBootFetch(401, 0)).toBe(false);
    expect(shouldRetryBootFetch(403, 0)).toBe(false);
    expect(shouldRetryBootFetch(404, 0)).toBe(false);
    expect(bootRetryDelayMs(0)).toBe(400);
    expect(bootRetryDelayMs(1)).toBe(800);
  });

  it("uses the same limit for the session check and the game state request", () => {
    expect(auth).toContain("shouldRetryBootFetch");
    expect(auth).toContain("BOOT_STATE_ATTEMPTS");
    expect(auth).toContain("navigator.onLine === false");
    expect(app).toContain("shouldRetryBootFetch");
    expect(app).toContain("loadInFlight");
    expect(app).not.toContain("silent retry");
  });
});

describe("boot art stall", () => {
  it("expires only after a stretch with no newly decoded image", () => {
    expect(bootArtStallExpired(44_999, 0, 45_000)).toBe(false);
    expect(bootArtStallExpired(45_000, 0, 45_000)).toBe(true);
    expect(bootArtStallExpired(80_000, 40_000, 45_000)).toBe(false);
    expect(bootArtStallExpired(85_000, 40_000, 45_000)).toBe(true);
  });

  it("restarts the stall clock from the last decoded image and does not time the download out with the camera", () => {
    expect(app).toContain("lastProgressAt = Date.now()");
    expect(app).toContain("bootArtStallExpired");
    expect(app).toContain("clearTimeout(stallTimer)");
    expect(app).toContain("confirmFieldBootImages(area, {");
    const confirmAt = app.indexOf("const arts = await confirmFieldBootImages");
    const cameraAt = app.indexOf("const camera = await waitForFieldCamera");
    expect(confirmAt).toBeGreaterThan(0);
    expect(cameraAt).toBeGreaterThan(confirmAt);
  });
});

describe("reconnect", () => {
  it("reloads an unbooted document only after a real offline gap, and only a few times", () => {
    expect(BOOT_RELOAD_ATTEMPTS).toBe(3);
    expect(BOOT_RELOAD_GRACE_MS).toBe(2_000);
    expect(
      shouldReloadUnbootedDocument({ started: false, sawOffline: true, reloads: 0 }),
    ).toBe(true);
    expect(
      shouldReloadUnbootedDocument({ started: true, sawOffline: true, reloads: 0 }),
    ).toBe(false);
    expect(
      shouldReloadUnbootedDocument({ started: false, sawOffline: false, reloads: 0 }),
    ).toBe(false);
    expect(
      shouldReloadUnbootedDocument({ started: false, sawOffline: true, reloads: 3 }),
    ).toBe(false);
  });

  it("keeps that policy in the document and clears it once the module starts", () => {
    expect(html).toContain("kapitsa-boot-reloads");
    expect(html).toContain("__kapitsaStarted");
    expect(html).toContain('addEventListener("offline"');
    expect(html).toContain('addEventListener("online"');
    expect(html).toContain("2000");
    expect(html).toContain("n < 3");
    expect(main).toContain("__kapitsaStarted = true");
    expect(main).toContain('removeItem("kapitsa-boot-reloads")');
    expect(app).toContain('addEventListener("online"');
  });
});
