import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import V3WaitTimerHourglass, {
  V3_HOURGLASS_LAID_GLASS_LEFT,
  V3_HOURGLASS_OUTER_PATH,
} from "./V3WaitTimerHourglass";

const here = dirname(fileURLToPath(import.meta.url));

describe("V3WaitTimerHourglass", () => {
  it("renders energy in the right bulb and time in the left bulb", () => {
    const html = renderToStaticMarkup(
      <V3WaitTimerHourglass
        barProgress={0.35}
        timeLabel="08:24"
        ariaLabel="До следующего накопления"
      />,
    );
    expect(html).toContain('data-timer-shape="hourglass"');
    expect(html).toContain('data-v3-hourglass-part="upper"');
    expect(html).toContain('data-timer-fill-dir="ltr"');
    expect(html).toContain(`x="${V3_HOURGLASS_LAID_GLASS_LEFT}"`);
    expect(html).toContain('width="49"');
    expect(html).toContain('data-v3-hourglass-fill="upper"');
    expect(html).toContain('data-timer-energy-icon="true"');
    expect(html).toContain("v3-root-wait-timer-icon");
    expect(html).toContain('data-timer-upper="true"');
    expect(html).toContain('data-timer-lower="true"');
    expect(html).toContain("translate(168 0) rotate(90)");
    expect(html).toContain('preserveAspectRatio="none"');
    expect(html).toContain(V3_HOURGLASS_OUTER_PATH);
    // Upper silhouette path (shell + rim + clip) — mid/button live elsewhere.
    expect(html.split(V3_HOURGLASS_OUTER_PATH).length - 1).toBeGreaterThanOrEqual(2);
    expect(html).toContain("08:24");
    expect(html).toContain('aria-valuenow="35"');
    expect(html).toContain('data-v3-hourglass-wood="true"');
    expect(html).toContain('data-hourglass-wood="pillar-left"');
    // Constant-width rails: inner and outer edges both pinch at the waist.
    expect(html).toContain("27.5 84");
    expect(html).toContain("19.5 84");
    expect(html).toContain("72.5 84");
    expect(html).toContain("80.5 84");
    expect(html).toContain("C 18.38");
    expect(html).toContain("C 10.38");
    expect(html).toContain("C 81.62");
    expect(html).toContain("C 89.62");
    expect(html).toContain('data-hourglass-wood="plate-top"');
    expect(html).toContain('data-hourglass-wood="plate-bottom"');
    expect(html).toContain('data-hourglass-wood="plate-stripe"');
    expect(html).toContain("#8b623e");
    expect(html).toContain("#5c3a1a");
    expect(html).not.toContain("#a67845");
    expect(html).not.toContain("<ellipse");
  });

  it("CSS: three-part flask — upper slot, mid behind chest, button fill", () => {
    const css = readFileSync(join(here, "../../bank.css"), "utf8");
    expect(css).toContain("v3-capital-hourglass-slot");
    expect(css).toContain("v3-hourglass-mid");
    expect(css).toContain("--v3-hourglass-upper-height");
    expect(css).toContain("--v3-hourglass-mid-height");
    expect(css).toContain("v3-capital-badge");
    expect(css).toContain("v3-capital-badge__fill");
    expect(css).toContain("--v3-hourglass-paint-width");
    expect(css).toMatch(
      /\.v3-capital-badge\s*\{[\s\S]*?solid\s+var\(--v3-flask-rim/,
    );
    expect(css).not.toMatch(
      /\.v3-capital-badge\s*\{[\s\S]*?border-radius:\s*40%\s*\/\s*48%/,
    );
    expect(css).toMatch(
      /\.v3-capital-badge__fill\s*\{[\s\S]*?--v3-hg-fill-button/,
    );
    expect(css).toMatch(
      /\.v3-hourglass-mid__fill\s*\{[\s\S]*?--v3-hg-fill-mid/,
    );
    expect(css).toMatch(
      /\.v3-capital-hourglass-slot\s*\{[\s\S]*?z-index:\s*3/,
    );
    expect(css).toMatch(
      /\.v3-capital-hourglass-slot\s*\{[\s\S]*?--v3-hourglass-upper-height/,
    );
    expect(css).toContain("--v3-hourglass-lid-foot");
    expect(css).toContain("v3-root-wait-timer-hourglass__lid-foot");
    expect(css).toContain(
      "font-size: var(--v3-flask-font-size, 9px)",
    );
    expect(css).toContain("--v3-timer-energy-icon: var(--v3-flask-font-size)");
    expect(css).toContain("clamp(7.5px, 2.2cqi, 9px)");
    expect(css).toMatch(
      /\.v3-root-wait-timer-capsule__fill\s*\{[\s\S]*?transition:\s*x 1s linear, width 1s linear/,
    );
    expect(css).toContain("--v3-hourglass-frame-width");
    expect(css).toMatch(
      /--v3-hourglass-frame-width:\s*calc\(var\(--v3-hourglass-height\) \* 168 \/ 100 \* 1\.1\)/,
    );
    expect(css).toMatch(
      /\.v3-capital-flask-host\s*\{[\s\S]*?margin-right:\s*calc\(var\(--v3-hourglass-frame-width\) \* -16 \/ 168\)/,
    );
    expect(css).toMatch(
      /\.v3-root-wait-timer-upper\s*\{[\s\S]*?left:\s*70%/,
    );
    expect(css).toMatch(
      /\.v3-root-wait-timer-lower\s*\{[\s\S]*?left:\s*33%/,
    );
    expect(css).toMatch(
      /\.v3-root-wait-timer-icon svg\s*\{[\s\S]*?width:\s*1em/,
    );
    const hgSrc = readFileSync(join(here, "V3WaitTimerHourglass.tsx"), "utf8");
    expect(hgSrc).toContain('WOOD = "#8b623e"');
    expect(hgSrc).toContain('WOOD_EDGE = "#5c3a1a"');
    expect(hgSrc).toContain('data-hourglass-wood="plate-stripe"');
    expect(hgSrc).not.toContain('WOOD_FACE');
    expect(hgSrc).not.toContain("Zap size={13}");
    expect(hgSrc).not.toContain("hourglass__sheen");
    expect(hgSrc).not.toContain("rgba(255,255,255,0.55)");
    expect(hgSrc).toContain("<Zap strokeWidth={2.25}");
  });
});
