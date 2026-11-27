import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import {
  APP_GIT_SHA,
  APP_PUSH_COUNT,
  APP_VERSION,
  APP_VERSION_LABEL,
} from "./engine";

const marksSrc = readFileSync(resolve(__dirname, "../components/AppBuildMarks.tsx"), "utf8");
const appSrc = readFileSync(resolve(__dirname, "../App.tsx"), "utf8");
const pageSrc = readFileSync(resolve(__dirname, "../pages/GamePage.tsx"), "utf8");
const cssSrc = readFileSync(resolve(__dirname, "../bank.css"), "utf8");

describe("app version badge", () => {
  it("left badge is BETA V0.4.{git commit count}; hash stays on the right", () => {
    expect(APP_VERSION_LABEL).toBe("BETA V0.4");
    expect(APP_VERSION).toBe(`${APP_VERSION_LABEL}.${APP_PUSH_COUNT}`);
    expect(marksSrc).toContain("{APP_VERSION}");
    expect(marksSrc).toContain("{APP_GIT_SHA}");
    expect(marksSrc).toContain("game-beta-floating--left");
    expect(marksSrc).toContain("game-beta-floating--right");
    expect(marksSrc).toContain("Коммит ${APP_GIT_SHA}");
    expect(appSrc).toContain("<AppBuildMarks />");
    expect(pageSrc).not.toContain("game-beta-floating");
    expect(cssSrc).toMatch(
      /\.game-area:has\(\.tutorial-farmer-frame:not\(\.tutorial-farmer-frame--held\)\) > \.app-build-marks--field\s*\{[^}]*z-index:\s*285/s,
    );
  });

  it("hash is a non-empty string", () => {
    expect(typeof APP_GIT_SHA).toBe("string");
    expect(APP_GIT_SHA.length).toBeGreaterThan(0);
  });
});
