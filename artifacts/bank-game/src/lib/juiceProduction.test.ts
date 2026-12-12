import { describe, expect, it } from "vitest";
import {
  describeCurrentFactoryStage,
  displayJuiceProgressPercent,
  formatFactoryError,
  factoryMaxLoad,
  factoryStageRangeLabel,
  factoryCoveredSeconds,
  parseFactoryCharge,
  parseFactoryPublic,
  resolveFactoryStageFromLifetime,
} from "./juiceProduction";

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
      "нет яблок",
    );
    expect(formatFactoryError({ status: 404 })).toContain("api-server");
  });

  it("displays leftover Juice Progress 0–99", () => {
    expect(displayJuiceProgressPercent(0)).toBe(0);
    expect(displayJuiceProgressPercent(20)).toBe(20);
    expect(displayJuiceProgressPercent(99.4)).toBe(99);
  });

  it("keeps a fractional charge and derives three cells from it", () => {
    const factory = parseFactoryPublic({
      loadedApples: 2.4,
      maxLoad: 6,
      juiceProgress: 20,
      lifetimeJuice: 25,
      stage: 2,
    });
    expect(parseFactoryCharge("2.40")).toBe(2.4);
    expect(factory.loadedApples).toBe(2.4);
    expect(factory.cells).toEqual([2, 0.4, 0]);
    expect(factoryCoveredSeconds(factory.loadedApples, factory.stage)).toBe(10);
  });
});

