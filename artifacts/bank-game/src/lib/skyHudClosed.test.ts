import { afterEach, describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  clearSkyHudClosed,
  loadSkyHudClosed,
  persistSkyHudClosed,
  SKY_HUD_CLOSED_STORAGE_KEY,
} from "./skyHudClosed";

const here = dirname(fileURLToPath(import.meta.url));
const pageSrc = readFileSync(join(here, "../pages/GamePage.tsx"), "utf8");

afterEach(() => {
  clearSkyHudClosed();
});

describe("sky HUD close survives F5", () => {
  it("persists closed across load", () => {
    persistSkyHudClosed(true);
    expect(loadSkyHudClosed()).toBe(true);
    persistSkyHudClosed(false);
    expect(loadSkyHudClosed()).toBe(false);
  });

  it("writes through localStorage when the browser has it", () => {
    const src = readFileSync(join(here, "skyHudClosed.ts"), "utf8");
    expect(src).toContain("localStorage.getItem");
    expect(src).toContain("localStorage.setItem");
    expect(SKY_HUD_CLOSED_STORAGE_KEY).toBe("rostok.v3.skyHudClosed");
  });

  it("GamePage starts with the object cloud closed and still persists the X", () => {
    expect(pageSrc).toContain("persistSkyHudClosed");
    expect(pageSrc).toContain(
      "const [skyHudClosed, setSkyHudClosed] = useState(true);",
    );
    expect(pageSrc).not.toContain("useState(() => loadSkyHudClosed())");
    expect(pageSrc).toContain("persistSkyHudClosed(skyHudClosed)");
    expect(pageSrc).toContain("setShowStreakWidget");
  });

  it("warehouse page arrow sits left of the flask; stock stays hidden until click", () => {
    const cssSrc = readFileSync(join(here, "../bank.css"), "utf8");
    const pageBtnIdx = pageSrc.indexOf('data-v3-sky-warehouse-page-btn="true"');
    const stockIdx = pageSrc.indexOf('data-v3-sky-warehouse-stock="true"');
    const flaskIdx = pageSrc.indexOf('data-v3-capital-flask-host="true"');
    const closeIdx = pageSrc.indexOf('data-v3-sky-hud-close="true"');
    expect(pageBtnIdx).toBeGreaterThan(-1);
    expect(stockIdx).toBeGreaterThan(pageBtnIdx);
    expect(flaskIdx).toBeGreaterThan(stockIdx);
    expect(closeIdx).toBeGreaterThan(flaskIdx);
    expect(pageSrc).toContain(
      'viewMode === "warehouse" && warehouseStockOpen',
    );
    expect(cssSrc).toMatch(
      /\.v3-sky-warehouse-stock\s*\{[\s\S]*?position:\s*absolute/,
    );
    expect(cssSrc).toMatch(
      /\.v3-sky-hud-close-btn\s*\{[\s\S]*?align-items:\s*center/,
    );
    expect(pageSrc).toContain("v3-sky-warehouse-page-btn");
    expect(cssSrc).toMatch(
      /\.v3-sky-warehouse-page-btn\s*\{[\s\S]*?position:\s*absolute/,
    );
    expect(cssSrc).toMatch(
      /data-v3-sky-warehouse-page="stock"[\s\S]*?opacity:\s*0/,
    );
    expect(cssSrc).toMatch(
      /data-v3-sky-warehouse-page="stock"[\s\S]*?\.v3-root-wait-timer[\s\S]*?visibility:\s*hidden/,
    );
  });

  it("closed sky HUD does not keep the flask help hit clickable", () => {
    const cssSrc = readFileSync(join(here, "../bank.css"), "utf8");
    expect(pageSrc).toContain('data-v3-sky-hud-closed={skyHudClosed ? "true" : "false"}');
    expect(cssSrc).toMatch(
      /\.v3-sky-row\[data-v3-sky-hud-closed="true"\] \.v3-sky-hud-panel \*[\s\S]*?pointer-events:\s*none/,
    );
  });
});
