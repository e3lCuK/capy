import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import FieldBuildProgress from "@/components/FieldBuildProgress";
import { stubLotFieldArtImageStyle } from "@/lib/stubLotFieldArt";
import {
  BUILD_BAR_CANVAS,
  BUILD_BAR_INNER,
  BUILD_BAR_SOURCE_EDGE,
  BUILD_LOT_ASSET,
  TUTORIAL_BUILD_FILL_MS,
  TUTORIAL_BUILD_OBJECTS,
  TUTORIAL_BUILD_REVEAL_MS,
  buildBarFillWindow,
  buildBarHammerShift,
  buildLotArtStyle,
  tutorialBuildFill,
  tutorialBuildHostStyle,
  tutorialBuildHoldsAdvance,
  tutorialBuildPhase,
  tutorialBuildRevealStyle,
  tutorialBuildStubVisible,
} from "./tutorialBuildProgress";

const pageSrc = readFileSync(
  join(import.meta.dirname, "../pages/GamePage.tsx"),
  "utf8",
);

describe("tutorial build progress", () => {
  it("fills linearly across 3000ms and then reveals with the existing fade", () => {
    expect(TUTORIAL_BUILD_FILL_MS).toBe(3000);
    expect(TUTORIAL_BUILD_REVEAL_MS).toBe(2600);
    const started = 1_000;
    expect(tutorialBuildFill(started, started)).toBe(0);
    expect(tutorialBuildFill(started, started + 1500)).toBeCloseTo(0.5);
    expect(tutorialBuildFill(started, started + 3000)).toBe(1);
    expect(
      tutorialBuildPhase({
        placed: true,
        placedOnLoad: false,
        startedAt: started,
        now: started + 1500,
      }),
    ).toBe("constructing");
    expect(
      tutorialBuildPhase({
        placed: true,
        placedOnLoad: false,
        startedAt: started,
        now: started + 3000,
      }),
    ).toBe("revealing");
    expect(
      tutorialBuildPhase({
        placed: true,
        placedOnLoad: false,
        startedAt: started,
        now: started + 3000 + 2600,
      }),
    ).toBe("built");
  });

  it("shows a finished building after reload and does not replay the bar", () => {
    expect(
      tutorialBuildPhase({
        placed: true,
        placedOnLoad: true,
        startedAt: null,
        now: 10_000,
      }),
    ).toBe("built");
    expect(
      tutorialBuildPhase({
        placed: true,
        placedOnLoad: false,
        startedAt: null,
        now: 10_000,
      }),
    ).toBe("built");
    expect(
      tutorialBuildPhase({
        placed: false,
        placedOnLoad: false,
        startedAt: null,
        now: 0,
      }),
    ).toBe("locked");
  });

  it("holds the next tutorial action until the building has faded in", () => {
    expect(tutorialBuildHoldsAdvance("constructing")).toBe(true);
    expect(tutorialBuildHoldsAdvance("revealing")).toBe(true);
    expect(tutorialBuildHoldsAdvance("built")).toBe(false);
    expect(tutorialBuildHoldsAdvance("locked")).toBe(false);
  });

  it("grows the gold window and walks the hammer from left to right", () => {
    const empty = buildBarFillWindow(0);
    const full = buildBarFillWindow(1);
    expect(empty.width).toBe(0);
    expect(full.width).toBeCloseTo(BUILD_BAR_INNER.w / BUILD_BAR_CANVAS.w);
    expect(buildBarHammerShift(0)).toBeLessThan(buildBarHammerShift(0.5));
    expect(buildBarHammerShift(0.5)).toBeLessThan(buildBarHammerShift(1));
    expect(buildBarHammerShift(BUILD_BAR_SOURCE_EDGE)).toBeCloseTo(0);
  });

  it("renders one shared bar for a lot, with a clipped fill and a separate hammer", () => {
    const html = renderToStaticMarkup(
      createElement(FieldBuildProgress, { id: "vault", progress: 0.5 }),
    );
    expect(html).toContain('data-field-build-progress="vault"');
    expect(html).toContain('src="/src/assets/stub-lot-field.webp"');
    expect(html).toContain('src="/src/assets/build-lot-frame.webp"');
    expect(html).toContain('src="/src/assets/build-lot-fill.webp"');
    expect(html).toContain('src="/src/assets/build-lot-hammer.webp"');
    expect(html).not.toContain("build-lot-base.webp");
    expect(html).toContain('data-build-progress-fill="true"');
    expect(html).not.toContain("build-progress-track.png");
    expect(html).not.toContain("build-progress-fill.png");
    expect(html).not.toContain("build-progress-hammer.png");
    expect(html).not.toContain("tutorial-vault-line");
    const zero = renderToStaticMarkup(
      createElement(FieldBuildProgress, { id: "tree", progress: 0 }),
    );
    expect(zero).toMatch(/width:\s*0%/);
    expect(zero).not.toContain('src="/src/assets/build-lot-fill.webp"');
  });

  it("plants the construction pad with the locked stub's angle and seat", () => {
    expect(buildLotArtStyle()).toEqual(stubLotFieldArtImageStyle());
    expect(BUILD_LOT_ASSET.faceWidth).toBe(858);
    expect(BUILD_LOT_ASSET.faceCenterX).toBe(512);
    expect(BUILD_LOT_ASSET.faceCenterY).toBe(346);
  });

  it("plants the same construction art on every lot, at the stub's cell", () => {
    const art = buildLotArtStyle();
    expect(BUILD_LOT_ASSET.nativeWidth / BUILD_LOT_ASSET.nativeHeight).toBeCloseTo(
      BUILD_BAR_CANVAS.w / BUILD_BAR_CANVAS.h,
    );
    expect(art.width).toBeGreaterThan(0);
    expect(Number(art.height) / Number(art.width)).toBeCloseTo(
      BUILD_LOT_ASSET.nativeHeight / BUILD_LOT_ASSET.nativeWidth,
    );
    const ids = ["vault", "warehouse", "tree", "factory", "dvorishche"] as const;
    for (const id of ids) {
      const html = renderToStaticMarkup(
        createElement(FieldBuildProgress, { id, progress: 1 }),
      );
      expect(html).toContain(`var(--field-world-${id}-x)`);
      expect(html).toContain(`var(--field-iso-${id}-bottom)`);
      expect(html).toContain(`width:${art.width}`);
      expect(html).toContain(`height:${art.height}`);
      expect(html).toContain('src="/src/assets/stub-lot-field.webp"');
      expect(html).toContain('src="/src/assets/build-lot-frame.webp"');
      expect(html).not.toContain("build-lot-base.webp");
      expect(html).not.toContain("build-progress-track.png");
    }
  });

  it("hides the locked stub during construction, then fades the building and tile together", () => {
    expect(tutorialBuildStubVisible("locked")).toBe(true);
    expect(tutorialBuildStubVisible("constructing")).toBe(false);
    expect(tutorialBuildStubVisible("revealing")).toBe(false);
    expect(tutorialBuildStubVisible("built")).toBe(false);
    const reveal = tutorialBuildRevealStyle();
    expect(reveal.animation).toBe(
      `field-object-appear ${TUTORIAL_BUILD_REVEAL_MS}ms ease-in-out both`,
    );
    expect(reveal.transition).toBe("none");
    for (const id of TUTORIAL_BUILD_OBJECTS) {
      const started = 5_000;
      expect(
        tutorialBuildPhase({
          placed: false,
          placedOnLoad: false,
          startedAt: null,
          now: started,
        }),
      ).toBe("locked");
      expect(
        tutorialBuildStubVisible(
          tutorialBuildPhase({
            placed: true,
            placedOnLoad: false,
            startedAt: started,
            now: started + 1500,
          }),
        ),
      ).toBe(false);
      expect(
        tutorialBuildPhase({
          placed: true,
          placedOnLoad: false,
          startedAt: started,
          now: started + 3000,
        }),
      ).toBe("revealing");
      const hidden = tutorialBuildHostStyle("constructing", reveal);
      expect(hidden).toMatchObject({ visibility: "hidden", opacity: 0 });
      const shown = tutorialBuildHostStyle("revealing", reveal);
      expect(shown?.animation).toBe(reveal.animation);
      expect(shown?.animation).toContain("ease-in-out");
      expect(id).toBeTruthy();
    }
    const cssSrc = readFileSync(join(import.meta.dirname, "../bank.css"), "utf8");
    expect(cssSrc).toContain("@keyframes field-object-appear");
    expect(cssSrc).toContain("@keyframes field-build-progress-in");
    expect(cssSrc).toMatch(/\.field-build-progress\s*\{[^}]*overflow:\s*visible/);
    expect(cssSrc).toMatch(/\.field-build-progress\s*\{[^}]*transform:\s*translateX\(-50%\)/);
  });
});

describe("tutorial build wiring", () => {
  it("starts the same bar for all five tutorial lots after the build is confirmed", () => {
    for (const id of TUTORIAL_BUILD_OBJECTS) {
      expect(pageSrc).toContain(`startTutorialBuild("${id}")`);
    }
    expect(pageSrc).toContain("<FieldBuildProgress");
    expect(pageSrc).toContain("tutorialBuild?.id === \"vault\"");
    expect(pageSrc).toContain("tutorialBuild?.id === \"warehouse\"");
    expect(pageSrc).toContain("tutorialBuild?.id === \"tree\"");
    expect(pageSrc).toContain("tutorialBuild?.id === \"factory\"");
    expect(pageSrc).toContain("tutorialBuild?.id === \"dvorishche\"");
    const plant = pageSrc.slice(
      pageSrc.indexOf("if (appleTreeStep) {"),
      pageSrc.indexOf("// Optimistic UI"),
    );
    const plantCall = plant.indexOf("await api.plantTutorialSprout()");
    const plantCatch = plant.indexOf("} catch", plantCall);
    const plantFinally = plant.indexOf("} finally", plantCatch);
    expect(plantCall).toBeGreaterThan(-1);
    expect(plantCall).toBeLessThan(plant.indexOf('startTutorialBuild("tree")'));
    expect(plantCatch).toBeGreaterThan(plantCall);
    expect(plant.slice(plantCatch, plantFinally)).not.toContain(
      'startTutorialBuild("tree")',
    );
    expect(pageSrc).toContain("window.clearTimeout(timer)");
    expect(pageSrc).toContain("<FieldBuildProgress id={tutorialBuild.id} animate");
    expect(pageSrc).toContain("tutorialBuildRevealStyle()");
    expect(pageSrc).not.toContain("constructingId");
    expect(pageSrc).toContain('event.animationName !== "field-build-progress-fill"');
    expect(pageSrc).toContain("revealStyles={{");
    const cssSrc = readFileSync(join(import.meta.dirname, "../bank.css"), "utf8");
    expect(cssSrc).toContain("animation-timing-function: linear");
    expect(cssSrc).toContain("@keyframes field-build-progress-fill");
    expect(cssSrc).toContain("@keyframes field-build-progress-hammer");
  });
});
