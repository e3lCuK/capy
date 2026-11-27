/**
 * Browser investigation: Metelka fill DOM vs computed styles.
 * Run: node scripts/inspect-metelka-fill.mjs
 */
import { chromium } from "playwright";
import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const BASE = process.env.METELKA_UI_URL ?? "http://127.0.0.1:22399";
const API = process.env.METELKA_API_URL ?? "http://127.0.0.1:8080";
const here = dirname(fileURLToPath(import.meta.url));
const outPath = join(here, "metelka-fill-inspect.json");

async function api(context, path, opts = {}) {
  const res = await context.request.fetch(`${API}${path}`, {
    ...opts,
    headers: {
      "Content-Type": "application/json",
      ...(opts.headers ?? {}),
    },
  });
  const text = await res.text();
  let body = null;
  try {
    body = JSON.parse(text);
  } catch {
    body = text;
  }
  return { status: res.status(), body, headers: res.headers() };
}

async function main() {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext();
  const page = await context.newPage();
  const report = {
    base: BASE,
    steps: [],
    metelka: null,
    cssProbe: null,
    error: null,
  };

  try {
    // --- CSS probe without auth: prove clip CSS works in isolation ---
    await page.goto(`${BASE}/`, { waitUntil: "domcontentloaded", timeout: 30000 });
    report.cssProbe = await page.evaluate(() => {
      const style = document.createElement("style");
      style.textContent = `
        .metelka-icon { position: relative; width: 22px; height: 22px; }
        .metelka-icon__base { position: absolute; left: 0; top: 0; width: 22px; height: 22px; color: #a8a29e; opacity: 0.72; }
        .metelka-icon__fill-clip { position: absolute; left: 0; bottom: 0; width: 100%; overflow: hidden; }
        .metelka-icon__filled { position: absolute; left: 0; bottom: 0; width: 22px; height: 22px; color: #44403c; background: lime; }
      `;
      document.head.appendChild(style);
      const host = document.createElement("div");
      host.innerHTML = `
        <div class="metelka-icon" id="probe">
          <div class="metelka-icon__base">B</div>
          <div class="metelka-icon__fill-clip" id="probe-clip" style="height:97%">
            <div class="metelka-icon__filled">F</div>
          </div>
        </div>`;
      document.body.appendChild(host);
      const clip = document.getElementById("probe-clip");
      const filled = clip?.querySelector(".metelka-icon__filled");
      const cs = clip ? getComputedStyle(clip) : null;
      const fs = filled ? getComputedStyle(filled) : null;
      return {
        inlineHeight: clip?.style.height ?? null,
        computedHeight: cs?.height ?? null,
        computedOverflow: cs?.overflow ?? null,
        filledComputedHeight: fs?.height ?? null,
        filledBottom: fs?.bottom ?? null,
        clipRect: clip ? clip.getBoundingClientRect() : null,
        filledRect: filled ? filled.getBoundingClientRect() : null,
      };
    });
    report.steps.push("cssProbe");

    const user = `metelka_fill_${Date.now()}`;
    const password = "Test1234!";
    const reg = await api(context, "/api/auth/register", {
      method: "POST",
      data: JSON.stringify({
        username: user,
        nickname: user,
        password,
      }),
    });
    report.steps.push({ register: reg.status, body: reg.body });
    if (reg.status >= 400) {
      throw new Error(`register failed: ${reg.status} ${JSON.stringify(reg.body)}`);
    }

    // Copy cookies from API domain to UI domain if needed — use UI origin for auth via proxy
    await page.goto(`${BASE}/`, { waitUntil: "networkidle", timeout: 60000 });

    // Login via UI proxy so cookies bind to Vite origin
    const login = await page.evaluate(async ({ user, password }) => {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: user, password }),
      });
      return { status: res.status, body: await res.json().catch(() => ({})) };
    }, { user, password });
    report.steps.push({ login });

    // Create account if needed
    const created = await page.evaluate(async () => {
      const state = await fetch("/api/game/state", { credentials: "include" }).then((r) =>
        r.json(),
      );
      if (state.exists) return { existed: true, excess: state.game?.v2Excess };
      const res = await fetch("/api/game/init", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ capital: 100000 }),
      });
      return { existed: false, status: res.status, body: await res.json().catch(() => ({})) };
    });
    report.steps.push({ create: created });

    // Skip tutorial if present
    await page.evaluate(async () => {
      try {
        await fetch("/api/game/tutorial/v3/complete", {
          method: "POST",
          credentials: "include",
        });
      } catch {
        /* ignore */
      }
    });

    // Unified debug: fill roots + add 5s excess (addPresetSeconds)
    const prep = await page.evaluate(async () => {
      const res = await fetch("/api/game/debug/economy-v2/excess", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "addPresetSeconds", seconds: 5 }),
      });
      const body = await res.json().catch(() => ({}));
      return { status: res.status, body };
    });
    report.steps.push({
      addPresetSeconds: {
        status: prep.status,
        excessSeconds: prep.body?.excess?.excessSeconds ?? prep.body?.excessSeconds,
        excessPresetSeconds:
          prep.body?.excess?.excessPresetSeconds ?? prep.body?.excessPresetSeconds,
        excessAvailable: prep.body?.excess?.excessAvailable,
      },
    });

    // Also add more excess for clearer fill
    const add = await page.evaluate(async () => {
      const res = await fetch("/api/game/debug/economy-v2/excess", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "add", seconds: 20 }),
      });
      const body = await res.json().catch(() => ({}));
      return {
        status: res.status,
        excessSeconds: body?.excess?.excessSeconds,
        excessPresetSeconds: body?.excess?.excessPresetSeconds,
        excessAvailable: body?.excess?.excessAvailable,
      };
    });
    report.steps.push({ addExcess: add });

    await page.reload({ waitUntil: "networkidle" });
    await page.waitForTimeout(1500);

    // Dismiss tutorial overlays if any
    for (const sel of [
      "button.tutorial-welcome-btn",
      "button.tutorial-complete-close",
      '[data-tutorial-skip]',
    ]) {
      const el = page.locator(sel).first();
      if (await el.count()) {
        try {
          await el.click({ timeout: 1000 });
        } catch {
          /* ignore */
        }
      }
    }

    await page.waitForTimeout(500);

    const stateAfter = await page.evaluate(async () => {
      const res = await fetch("/api/game/state", { credentials: "include" });
      const body = await res.json();
      return {
        excessSeconds: body?.game?.v2Excess?.excessSeconds,
        excessPresetSeconds: body?.game?.v2Excess?.excessPresetSeconds,
        excessAvailable: body?.game?.v2Excess?.excessAvailable,
        sessionActive: body?.game?.v2Excess?.session?.active,
        tutorialDone: body?.game?.tutorialDone,
      };
    });
    report.steps.push({ stateAfter });

    // Wait for Metelka button
    const metelkaBtn = page.locator('[data-game-metelka="true"]');
    const count = await metelkaBtn.count();
    report.steps.push({ metelkaButtonCount: count });

    if (count > 0) {
      report.metelka = await metelkaBtn.first().evaluate((btn) => {
        const clip = btn.querySelector("[data-metelka-btn-fill='true']");
        const filled = btn.querySelector('[data-metelka-icon-layer="filled"]');
        const base = btn.querySelector('[data-metelka-icon-layer="empty"]');
        const oldFill = btn.querySelector(".action-btn-fill");
        const cs = clip ? getComputedStyle(clip) : null;
        const fs = filled ? getComputedStyle(filled) : null;
        const bs = base ? getComputedStyle(base) : null;
        return {
          dataMetelkaFill: btn.getAttribute("data-metelka-fill"),
          dataMetelkaFillPercent: btn.getAttribute("data-metelka-fill-percent"),
          ariaLabel: btn.getAttribute("aria-label"),
          hasClip: !!clip,
          clipTag: clip?.tagName ?? null,
          clipClass: clip?.className ?? null,
          inlineHeight: clip?.getAttribute("style") ?? null,
          computedHeight: cs?.height ?? null,
          computedOverflow: cs?.overflow ?? null,
          computedOpacity: cs?.opacity ?? null,
          computedDisplay: cs?.display ?? null,
          computedVisibility: cs?.visibility ?? null,
          clipRect: clip ? clip.getBoundingClientRect() : null,
          hasFilledIcon: !!filled,
          filledTag: filled?.tagName ?? null,
          filledColor: fs?.color ?? null,
          filledOpacity: fs?.opacity ?? null,
          filledRect: filled ? filled.getBoundingClientRect() : null,
          baseColor: bs?.color ?? null,
          baseOpacity: bs?.opacity ?? null,
          baseRect: base ? base.getBoundingClientRect() : null,
          hasLegacyActionBtnFill: !!oldFill,
          buttonHtmlSnippet: btn.innerHTML.slice(0, 800),
        };
      });
      await page.screenshot({
        path: join(here, "metelka-fill-screenshot.png"),
        fullPage: false,
      });
    } else {
      // Capture what IS in the actions row
      report.metelka = await page.evaluate(() => {
        const row = document.querySelector("[data-care-actions-mode]");
        return {
          missing: true,
          careActionsMode: row?.getAttribute("data-care-actions-mode") ?? null,
          rowHtml: row?.innerHTML?.slice(0, 500) ?? null,
          bodyHasMetelka: !!document.querySelector("[data-game-metelka]"),
        };
      });
      await page.screenshot({
        path: join(here, "metelka-fill-screenshot-no-btn.png"),
        fullPage: false,
      });
    }
  } catch (e) {
    report.error = String(e && e.stack ? e.stack : e);
  } finally {
    writeFileSync(outPath, JSON.stringify(report, null, 2), "utf8");
    await browser.close();
    console.log(JSON.stringify(report, null, 2));
    console.log("Wrote", outPath);
  }
}

main();
