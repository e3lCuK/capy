import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { FactoryStageArt } from "@/components/Factory";
import {
  describeCurrentFactoryStage,
  displayJuiceProgressPercent,
  formatFactoryError,
  factoryMaxLoad,
  factoryStageRangeLabel,
  parseFactoryPublic,
  resolveFactoryProductionApples,
  resolveFactoryStageFromLifetime,
} from "./juiceProduction";

const root = resolve(__dirname, "..");

describe("factory client mirror", () => {
  it("derives stage and max load from lifetime juice", () => {
    expect(resolveFactoryStageFromLifetime(0)).toBe(1);
    expect(resolveFactoryStageFromLifetime(25)).toBe(2);
    expect(resolveFactoryStageFromLifetime(75)).toBe(3);
    expect(resolveFactoryStageFromLifetime(150)).toBe(4);
    expect(resolveFactoryStageFromLifetime(300)).toBe(5);
    expect(factoryMaxLoad(1)).toBe(3);
    expect(factoryMaxLoad(5)).toBe(15);
  });

  it("help copy names the lifetime-juice band", () => {
    expect(describeCurrentFactoryStage(0).headline).toContain("стадия I");
    expect(describeCurrentFactoryStage(80).headline).toContain("произведено 80");
    expect(describeCurrentFactoryStage(80).stage).toBe(3);
    expect(factoryStageRangeLabel(1)).toBe("0 — 24");
    expect(factoryStageRangeLabel(3)).toBe("75 — 149");
    expect(factoryStageRangeLabel(5)).toBe("от 300");
  });

  it("maps factory load errors for the HUD", () => {
    expect(formatFactoryError({ code: "insufficient_apples", status: 409 })).toContain(
      "3 яблок",
    );
    expect(formatFactoryError({ status: 404 })).toContain("api-server");
  });

  it("displays leftover Juice Progress 0–99", () => {
    expect(displayJuiceProgressPercent(0)).toBe(0);
    expect(displayJuiceProgressPercent(20)).toBe(20);
    expect(displayJuiceProgressPercent(99.4)).toBe(99);
  });

  it("spends the largest multiple of 3 that fits warehouse stock and the stage cap", () => {
    expect(
      resolveFactoryProductionApples({ warehouseApples: 8, stage: 1 }),
    ).toBe(3);
    expect(
      resolveFactoryProductionApples({ warehouseApples: 8, stage: 2 }),
    ).toBe(6);
    expect(
      resolveFactoryProductionApples({ warehouseApples: 2, lifetimeJuice: 0 }),
    ).toBe(0);
    const factory = parseFactoryPublic({
      loadedApples: 0,
      maxLoad: 6,
      juiceProgress: 20,
      lifetimeJuice: 25,
      stage: 2,
    });
    expect(
      resolveFactoryProductionApples({
        warehouseApples: 8,
        lifetimeJuice: factory.lifetimeJuice,
      }),
    ).toBe(6);
  });
});

describe("factory stage art", () => {
  it("renders a distinct SVG for each stage in the same 56×48 slot", () => {
    for (const stage of [1, 2, 3, 4, 5] as const) {
      const html = renderToStaticMarkup(createElement(FactoryStageArt, { stage }));
      expect(html).toContain(`data-factory-stage="${stage}"`);
      expect(html).toContain('viewBox="0 0 56 48"');
      expect(html).toContain('width="56"');
      expect(html).toContain('height="48"');
    }
    const artSrc = readFileSync(resolve(root, "components/Factory.tsx"), "utf8");
    expect(artSrc).toContain("function FactoryStageI");
    expect(artSrc).toContain("function FactoryStageII");
    expect(artSrc).toContain("function FactoryStageIII");
    expect(artSrc).toContain("function FactoryStageIV");
    expect(artSrc).toContain("function FactoryStageV");
    expect(artSrc).toContain("Sawtooth roof");
    expect(artSrc).toContain("2×3");
  });
});
