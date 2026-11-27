/**
 * Manual-check automation: Metelka fill steps via live excessSeconds.
 * Chrome CDP — profile outside the Vite project tree.
 */
import { spawn } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const BASE = process.env.METELKA_UI_URL ?? "http://127.0.0.1:22399";
const here = dirname(fileURLToPath(import.meta.url));
const outDir = join(here, "metelka-fill-evidence");
const CDP_PORT = Number(process.env.METELKA_CDP_PORT ?? 9371);
const CHROME =
  process.env.CHROME_PATH ??
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const profileDir = join(
  process.env.TEMP || "C:\\Temp",
  `metelka-live-fill-${Date.now()}`,
);

mkdirSync(outDir, { recursive: true });
mkdirSync(profileDir, { recursive: true });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function waitJson(url, attempts = 50) {
  for (let i = 0; i < attempts; i++) {
    try {
      const res = await fetch(url);
      if (res.ok) return await res.json();
    } catch {
      /* retry */
    }
    await sleep(200);
  }
  throw new Error(`CDP not ready: ${url}`);
}

class Cdp {
  constructor(ws) {
    this.ws = ws;
    this.nextId = 1;
    this.pending = new Map();
    this.ws.addEventListener("message", (ev) => {
      const msg = JSON.parse(String(ev.data));
      if (msg.id != null && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) reject(new Error(JSON.stringify(msg.error)));
        else resolve(msg.result);
      }
    });
  }
  send(method, params = {}, sessionId) {
    const id = this.nextId++;
    const payload = { id, method, params };
    if (sessionId) payload.sessionId = sessionId;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify(payload));
    });
  }
  async evaluate(sessionId, expression) {
    const r = await this.send(
      "Runtime.evaluate",
      { expression, returnByValue: true, awaitPromise: true },
      sessionId,
    );
    if (r.exceptionDetails) {
      throw new Error(
        r.exceptionDetails.text ||
          r.exceptionDetails.exception?.description ||
          "evaluate failed",
      );
    }
    return r.result?.value;
  }
}

const STEPS = [5, 6, 11, 20, 25];

async function main() {
  const chrome = spawn(
    CHROME,
    [
      `--remote-debugging-port=${CDP_PORT}`,
      `--user-data-dir=${profileDir}`,
      "--no-first-run",
      "--no-default-browser-check",
      "--window-size=1280,900",
      "about:blank",
    ],
    { stdio: "ignore" },
  );

  const report = { base: BASE, steps: [], error: null };

  try {
    const ver = await waitJson(`http://127.0.0.1:${CDP_PORT}/json/version`);
    const ws = new WebSocket(ver.webSocketDebuggerUrl);
    await new Promise((resolve, reject) => {
      ws.addEventListener("open", resolve);
      ws.addEventListener("error", reject);
    });
    const cdp = new Cdp(ws);
    await cdp.send("Target.setDiscoverTargets", { discover: true });
    const { targetId } = await cdp.send("Target.createTarget", {
      url: "about:blank",
    });
    const { sessionId } = await cdp.send("Target.attachToTarget", {
      targetId,
      flatten: true,
    });
    if (!sessionId) throw new Error("no sessionId from attachToTarget");
    report.steps.push({ targetId, sessionId });
    await cdp.send("Page.enable", {}, sessionId);
    await cdp.send("Runtime.enable", {}, sessionId);
    await cdp.send("Page.navigate", { url: BASE }, sessionId);
    await sleep(3000);

    const user = `metelka_live_${Date.now()}`;
    const boot = await cdp.evaluate(
      sessionId,
      `(async () => {
      const u = ${JSON.stringify(user)};
      const p = "Test1234!";
      const out = [];
      const reg = await fetch("/api/auth/register", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: u, nickname: u, password: p }),
      });
      out.push({ register: reg.status });
      const login = await fetch("/api/auth/login", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: u, password: p }),
      });
      out.push({ login: login.status });
      const init = await fetch("/api/game/init", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ capital: 100000 }),
      });
      out.push({ init: init.status });
      await fetch("/api/game/tutorial/v3/complete", {
        method: "POST",
        credentials: "include",
      });
      const prep = await fetch("/api/game/debug/economy-v2/excess", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "addPresetSeconds", seconds: 5 }),
      });
      out.push({ prep: prep.status, body: await prep.json().catch(() => ({})) });
      return out;
    })()`,
    );
    report.steps.push({ boot });

    for (const seconds of STEPS) {
      const set = await cdp.evaluate(
        sessionId,
        `(async () => {
        const res = await fetch("/api/game/debug/economy-v2/excess", {
          method: "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "set", seconds: ${seconds} }),
        });
        const body = await res.json().catch(() => ({}));
        return {
          status: res.status,
          excessSeconds: body?.excess?.excessSeconds ?? body?.excessSeconds,
          excessPresetSeconds: body?.excess?.excessPresetSeconds,
        };
      })()`,
      );

      await cdp.send("Page.reload", { ignoreCache: true }, sessionId);
      await sleep(2200);
      await cdp.evaluate(
        sessionId,
        `(() => {
        for (const sel of ["button.tutorial-welcome-btn", "button.tutorial-complete-close"]) {
          document.querySelector(sel)?.click();
        }
      })()`,
      );
      await sleep(500);

      const probe = await cdp.evaluate(
        sessionId,
        `(() => {
        const btn = document.querySelector('[data-game-metelka="true"]');
        if (!btn) {
          return {
            missing: true,
            mode: document.querySelector("[data-care-actions-mode]")?.getAttribute("data-care-actions-mode"),
          };
        }
        const fill = btn.querySelector("[data-metelka-btn-fill]");
        const cs = fill ? getComputedStyle(fill) : null;
        return {
          missing: false,
          dataMetelkaFill: btn.getAttribute("data-metelka-fill"),
          dataMetelkaFillPercent: btn.getAttribute("data-metelka-fill-percent"),
          visualPreset: btn.getAttribute("data-metelka-visual-preset"),
          inlineHeight: fill?.style?.height ?? null,
          computedHeight: cs?.height ?? null,
          bg: cs?.backgroundColor ?? null,
        };
      })()`,
      );

      report.steps.push({ targetSeconds: seconds, set, probe });
    }

    const out = join(outDir, "live-fill-steps.json");
    writeFileSync(out, JSON.stringify(report, null, 2), "utf8");
    console.log(JSON.stringify(report, null, 2));
    console.log("Wrote", out);
    ws.close();
  } catch (e) {
    report.error = String(e && e.stack ? e.stack : e);
    writeFileSync(
      join(outDir, "live-fill-steps.json"),
      JSON.stringify(report, null, 2),
      "utf8",
    );
    console.error(report.error);
    process.exitCode = 1;
  } finally {
    try {
      chrome.kill();
    } catch {
      /* ignore */
    }
  }
}

main()
  .then(() => {
    console.log("main-done");
  })
  .catch((e) => {
    console.error("main-fail", e);
    process.exitCode = 1;
  });
