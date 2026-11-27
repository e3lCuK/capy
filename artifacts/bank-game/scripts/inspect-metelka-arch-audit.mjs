/**
 * Browser check: ledger +25 → T=5 (not 25); setFinancial T≈25 → preset 25.
 */
import { spawn } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const BASE = "http://127.0.0.1:22399";
const CDP_PORT = Number(process.env.METELKA_CDP_PORT ?? 9401);
const CHROME =
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const here = dirname(fileURLToPath(import.meta.url));
const outDir = join(here, "metelka-fill-evidence");
const profileDir = join(
  process.env.TEMP || "C:\\Temp",
  `metelka-arch-${Date.now()}`,
);
mkdirSync(outDir, { recursive: true });
mkdirSync(profileDir, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function waitJson(url) {
  for (let i = 0; i < 40; i++) {
    try {
      const res = await fetch(url);
      if (res.ok) return res.json();
    } catch {}
    await sleep(200);
  }
  throw new Error("cdp");
}
class Cdp {
  constructor(ws) {
    this.ws = ws;
    this.id = 1;
    this.p = new Map();
    ws.addEventListener("message", (ev) => {
      const m = JSON.parse(String(ev.data));
      if (m.id != null && this.p.has(m.id)) {
        const { resolve, reject } = this.p.get(m.id);
        this.p.delete(m.id);
        m.error ? reject(new Error(JSON.stringify(m.error))) : resolve(m.result);
      }
    });
  }
  send(method, params = {}, sessionId) {
    const id = this.id++;
    const payload = { id, method, params };
    if (sessionId) payload.sessionId = sessionId;
    return new Promise((resolve, reject) => {
      this.p.set(id, { resolve, reject });
      this.ws.send(JSON.stringify(payload));
    });
  }
  async ev(sessionId, expression) {
    const r = await this.send(
      "Runtime.evaluate",
      { expression, returnByValue: true, awaitPromise: true },
      sessionId,
    );
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.text || "eval");
    return r.result?.value;
  }
}

async function main() {
  const chrome = spawn(
    CHROME,
    [
      `--remote-debugging-port=${CDP_PORT}`,
      `--user-data-dir=${profileDir}`,
      "--no-first-run",
      "--window-size=1280,900",
      "about:blank",
    ],
    { stdio: "ignore" },
  );
  const report = { steps: [], error: null };
  try {
    const ver = await waitJson(`http://127.0.0.1:${CDP_PORT}/json/version`);
    const ws = new WebSocket(ver.webSocketDebuggerUrl);
    await new Promise((res, rej) => {
      ws.addEventListener("open", res);
      ws.addEventListener("error", rej);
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
    await cdp.send("Page.enable", {}, sessionId);
    await cdp.send("Runtime.enable", {}, sessionId);
    await cdp.send("Page.navigate", { url: BASE }, sessionId);
    await sleep(2500);

    const user = `arch_${Date.now()}`;
    await cdp.ev(
      sessionId,
      `(async () => {
      const u=${JSON.stringify(user)}; const p="Test1234!";
      await fetch("/api/auth/register",{method:"POST",credentials:"include",headers:{"Content-Type":"application/json"},body:JSON.stringify({username:u,nickname:u,password:p})});
      await fetch("/api/auth/login",{method:"POST",credentials:"include",headers:{"Content-Type":"application/json"},body:JSON.stringify({username:u,password:p})});
      await fetch("/api/game/init",{method:"POST",credentials:"include",headers:{"Content-Type":"application/json"},body:JSON.stringify({capital:100000})});
      await fetch("/api/game/tutorial/v3/complete",{method:"POST",credentials:"include"});
      await fetch("/api/game/debug/economy-v2/excess",{method:"POST",credentials:"include",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"addPresetSeconds",seconds:5})});
    })()`,
    );

    const cases = [
      { name: "ledger25", body: { action: "set", seconds: 25 } },
      {
        name: "finT25",
        body: {
          action: "setFinancial",
          seconds: 3690,
          elapsedMs: 30 * 24 * 60 * 60 * 1000,
        },
      },
    ];

    for (const c of cases) {
      const set = await cdp.ev(
        sessionId,
        `(async () => {
        const res = await fetch("/api/game/debug/economy-v2/excess", {
          method: "POST", credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(${JSON.stringify(c.body)}),
        });
        return { status: res.status, body: await res.json().catch(()=>({})) };
      })()`,
      );
      await cdp.send("Page.reload", { ignoreCache: true }, sessionId);
      await sleep(2000);
      await cdp.ev(
        sessionId,
        `(()=>{document.querySelector("button.tutorial-welcome-btn")?.click();})()`,
      );
      await sleep(400);
      const probe = await cdp.ev(
        sessionId,
        `(() => {
        const btn = document.querySelector('[data-game-metelka="true"]');
        return {
          excessSeconds: ${JSON.stringify(c.name)},
          fill: btn?.getAttribute("data-metelka-fill"),
          fillPct: btn?.getAttribute("data-metelka-fill-percent"),
          visualPreset: btn?.getAttribute("data-metelka-visual-preset"),
          aria: btn?.getAttribute("aria-label"),
          height: btn?.querySelector("[data-metelka-btn-fill]")?.style?.height,
        };
      })()`,
      );
      const state = await cdp.ev(
        sessionId,
        `(async () => {
        const b = await fetch("/api/game/state",{credentials:"include"}).then(r=>r.json());
        const x = b.game?.v2Excess;
        return {
          excessSeconds: x?.excessSeconds,
          excessPresetSeconds: x?.excessPresetSeconds,
          excessCycle: x?.excessCycle,
          excessElapsedMs: x?.excessElapsedMs,
          excessRate: x?.excessRate,
          excessBaseIncome: x?.excessBaseIncome,
        };
      })()`,
      );
      report.steps.push({ name: c.name, set, state, probe });
    }

    writeFileSync(
      join(outDir, "arch-audit-browser.json"),
      JSON.stringify(report, null, 2),
    );
    console.log(JSON.stringify(report, null, 2));
    ws.close();
  } catch (e) {
    report.error = String(e?.stack || e);
    writeFileSync(
      join(outDir, "arch-audit-browser.json"),
      JSON.stringify(report, null, 2),
    );
    console.error(report.error);
    process.exitCode = 1;
  } finally {
    try {
      chrome.kill();
    } catch {}
  }
}
main();
