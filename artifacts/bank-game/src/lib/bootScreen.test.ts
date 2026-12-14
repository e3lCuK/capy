import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { BOOT_MIN_MS, bootArtProgress, bootCreep, bootFillEdge, bootProgress } from "./bootScreen";

const app = readFileSync(resolve(__dirname, "../App.tsx"), "utf8");
const css = readFileSync(resolve(__dirname, "../bank.css"), "utf8");

describe("boot screen timing", () => {
  it("stays under 90% until the load is ready and 1500ms have passed", () => {
    expect(BOOT_MIN_MS).toBe(1500);
    expect(bootCreep(200)).toBeGreaterThan(0);
    expect(bootCreep(200)).toBeLessThan(0.9);
    expect(bootProgress(200, true)).toBeLessThan(0.9);
    expect(bootProgress(4000, false)).toBeLessThanOrEqual(0.9);
    expect(bootProgress(1499, true)).toBeLessThanOrEqual(0.9);
    expect(bootProgress(1500, true)).toBe(1);
    expect(bootProgress(2200, true)).toBe(1);
    expect(bootArtProgress(0, 23)).toBe(0);
    expect(bootArtProgress(10, 23)).toBeCloseTo(10 / 23);
    expect(bootArtProgress(23, 23)).toBe(1);
  });

  it("moves the green edge from the left of the track toward the right cap", () => {
    const empty = bootFillEdge(0);
    const mid = bootFillEdge(0.5);
    const full = bootFillEdge(1);
    expect(empty).toBeLessThan(mid);
    expect(mid).toBeLessThan(full);
    expect(full).toBeGreaterThan(0.95);
    expect(empty).toBeLessThan(0.05);
  });
});

describe("boot composition scale", () => {
  it("sizes the logo, bar, and gap from one stage scale", () => {
    expect(app).toContain('className="boot-composition"');
    expect(app).toContain("landing-farm-mark.webp");
    expect(app).not.toContain("vault-field.webp");
    const html = readFileSync(resolve(__dirname, "../../index.html"), "utf8");
    expect(html).toContain('<title>Капица</title>');
    expect(html).toContain('href="/favicon.png?v=1010"');
    const start = css.indexOf(".bank-app--boot .boot-composition {");
    const rule = css.slice(start, start + 500);
    expect(rule).toContain("--boot-scale:");
    expect(rule).toContain("100cqi");
    expect(rule).toContain("100cqb");
    expect(rule).toContain("clamp(");
    expect(rule).toContain("var(--boot-gap) * var(--boot-scale)");
    expect(css).toContain("container-type: size");
    expect(css).toContain("calc(var(--boot-logo) * var(--boot-scale))");
    expect(css).toContain("calc(var(--boot-bar) * var(--boot-scale))");
    expect(css).toContain("aspect-ratio: 970 / 1032");
    expect(css).toContain("140 / 1000");
    expect(css).not.toContain("40svh");
    expect(css).not.toContain("48vw");
  });
});
