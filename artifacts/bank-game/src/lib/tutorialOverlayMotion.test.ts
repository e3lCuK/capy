import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  TUTORIAL_CARD_ANIMATE,
  TUTORIAL_CARD_INITIAL,
  TUTORIAL_OVERLAY_FADE_S,
  TUTORIAL_OVERLAY_INITIAL,
} from "./tutorialOverlayMotion";

const pageSrc = readFileSync(
  join(__dirname, "../pages/GamePage.tsx"),
  "utf8",
);
const cssSrc = readFileSync(join(__dirname, "../bank.css"), "utf8");

describe("tutorialOverlayMotion", () => {
  it("fades in over a visible beat (not a snap)", () => {
    expect(TUTORIAL_OVERLAY_FADE_S).toBeGreaterThanOrEqual(0.3);
    expect(TUTORIAL_OVERLAY_INITIAL).toEqual({ opacity: 0 });
    expect(TUTORIAL_CARD_INITIAL.opacity).toBe(0);
    expect(TUTORIAL_CARD_INITIAL.y).toBeGreaterThan(0);
    expect(TUTORIAL_CARD_ANIMATE).toEqual({ opacity: 1, y: 0, scale: 1 });
  });

  it("GamePage uses the shared motion on welcome and step cards", () => {
    expect(pageSrc).toContain("TUTORIAL_CARD_INITIAL");
    expect(pageSrc).toContain("TUTORIAL_CARD_ANIMATE");
    expect(pageSrc).toContain("TUTORIAL_OVERLAY_INITIAL");
    expect(pageSrc).toContain("tutorial-intro-overlay");
    expect(pageSrc).toContain("tutorial-intro-overlay--beside-farmer");
    expect(cssSrc).toMatch(
      /\.tutorial-intro-overlay--beside-farmer \.tutorial-intro-speech\s*\{[\s\S]*?translateY\(12%\)/,
    );
    expect(pageSrc).toContain("AnimatePresence mode=\"wait\"");
  });

  it("pins step hint cards in the sky above the tree", () => {
    expect(cssSrc).toMatch(
      /\.tutorial-intro-overlay\s*\{[\s\S]*?z-index:\s*320/,
    );
    expect(cssSrc).toMatch(
      /\.tutorial-intro-overlay\s*\{[\s\S]*?align-items:\s*flex-start/,
    );
    expect(cssSrc).toMatch(
      /\.tutorial-intro-overlay\s*\{[\s\S]*?padding-top:\s*8px/,
    );
    expect(cssSrc).toMatch(
      /\.tutorial-intro-overlay\s*\{[\s\S]*?justify-content:\s*center/,
    );
    expect(cssSrc).not.toMatch(
      /\.tutorial-intro-overlay\s*\{[\s\S]*?padding-left:\s*72px/,
    );
    expect(cssSrc).not.toMatch(
      /\.tutorial-intro-overlay\s*\{[\s\S]*?padding-top:\s*clamp\(118px/,
    );
    expect(cssSrc).toMatch(
      /\.tutorial-intro-card\s*\{[\s\S]*?width:\s*fit-content/,
    );
    expect(cssSrc).toMatch(
      /\.tutorial-intro-card\s*\{[\s\S]*?max-width:\s*min\(188px/,
    );
  });

  it("shrinks Max and the speech cloud on phones without clipping the copy", () => {
    const mobile = cssSrc.slice(cssSrc.lastIndexOf("@media (max-width: 760px)"));
    expect(mobile).toMatch(
      /--tutorial-farmer-h:\s*calc\(clamp\(84px,\s*20svh,\s*168px\)\s*\/\s*0\.78\)/,
    );
    expect(mobile).not.toMatch(/--tutorial-farmer-drop:\s*0px/);
    expect(mobile).toMatch(/aspect-ratio:\s*auto/);
    expect(mobile).toMatch(/min-height:\s*0/);
    expect(mobile).toMatch(/border-image-slice:\s*175 85 125 125 fill/);
    expect(mobile).toMatch(/background-color:\s*#fbf2e3/);
    expect(mobile).toMatch(/background-clip:\s*padding-box/);
    expect(mobile).toMatch(/isolation:\s*isolate/);
    expect(mobile).toMatch(
      /\.tutorial-intro-card::before\s*\{[^}]*inset:\s*-3px/,
    );
    expect(mobile).toMatch(/padding:\s*12px 4px calc\(12px \+ 44px\);/);
    expect(mobile).toMatch(/max-aspect-ratio:\s*1\s*\/\s*1/);
    expect(mobile).toMatch(
      /bottom:\s*calc\(var\(--tutorial-farmer-h\) \* 0\.72 - var\(--tutorial-farmer-drop\) \+ 7px\)/,
    );
    expect(mobile).toMatch(/100cqi \* 125 \/ 1040 \* 0\.8/);
    expect(mobile).not.toMatch(/border-bottom-width:\s*6px/);
    expect(mobile).not.toMatch(/tutorial-intro-card::after/);
    expect(mobile).toMatch(/padding:\s*2px 4px calc\(6px \+ 44px\)/);
    expect(mobile).toMatch(/border-width:\s*calc\(100cqi \* 175 \/ 1040\)/);
    expect(mobile).toMatch(/\.tutorial-farmer-nav\s*\{[^}]*bottom:\s*0;/);
    expect(mobile).toMatch(/\.tutorial-farmer-nav\s*\{[^}]*gap:\s*0;/);
    expect(cssSrc).toMatch(/\.tutorial-farmer-nav\s*\{[^}]*gap:\s*16px;/);
    expect(mobile).toMatch(/font-size:\s*14px/);
    expect(mobile).toMatch(/width:\s*44px/);
    expect(mobile).toMatch(/\.tutorial-farmer-cloud-sizer\s*\{\s*display:\s*none/);
    expect(mobile).toMatch(
      /\.tutorial-farmer-cloud-face\s*\{[^}]*position:\s*static/,
    );
    expect(cssSrc).toMatch(/aspect-ratio:\s*1040\s*\/\s*632/);
    expect(cssSrc).toMatch(
      /\.tutorial-farmer-cloud-sizer\s*\{[^}]*position:\s*absolute/,
    );
    expect(cssSrc).toMatch(
      /\.tutorial-intro-overlay--beside-farmer \.tutorial-farmer-cloud-face\s*\{[^}]*grid-area:\s*auto/,
    );
    expect(cssSrc).toMatch(
      /\.tutorial-intro-overlay--beside-farmer \.tutorial-farmer-cloud-face\s*\{[^}]*top:\s*28%/,
    );
    expect(cssSrc).toMatch(
      /\.tutorial-intro-overlay--beside-farmer \.tutorial-farmer-cloud-face\s*\{[^}]*bottom:\s*calc\(15% \+ 32px\)/,
    );
    expect(cssSrc).toMatch(/--tutorial-farmer-h:\s*min\(52vh,\s*420px\)/);
    expect(cssSrc).toMatch(
      /--tutorial-farmer-drop:\s*calc\(var\(--tutorial-farmer-h\) \* 0\.22\)/,
    );
    expect(cssSrc).toMatch(
      /\.tutorial-intro-overlay--beside-farmer \.tutorial-intro-speech\s*\{[\s\S]*?translateY\(12%\)/,
    );
  });
});
