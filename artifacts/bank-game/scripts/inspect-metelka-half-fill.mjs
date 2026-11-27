import { spawn } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const BASE = "http://127.0.0.1:22399";
const PORT = 9363;
const outDir = "scripts/metelka-fill-evidence";
const profile = join(process.env.TEMP || "C:\\Temp", `metelka-half-${Date.now()}`);
mkdirSync(outDir, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function waitJson(url) {
  for (let i = 0; i < 40; i++) {
    try {
      const r = await fetch(url);
      if (r.ok) return r.json();
    } catch {
      /* retry */
    }
    await sleep(200);
  }
  throw new Error("cdp not ready");
}

class Cdp {
  constructor(ws) {
    this.ws = ws;
    this.id = 1;
    this.p = new Map();
    ws.addEventListener("message", (ev) => {
      const m = JSON.parse(ev.data);
      if (m.id != null && this.p.has(m.id)) {
        const { resolve, reject } = this.p.get(m.id);
        this.p.delete(m.id);
        if (m.error) reject(new Error(JSON.stringify(m.error)));
        else resolve(m.result);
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
    if (r.exceptionDetails) {
      throw new Error(r.exceptionDetails.text || "eval failed");
    }
    return r.result?.value;
  }
}

const chrome = spawn(
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  [
    `--remote-debugging-port=${PORT}`,
    `--user-data-dir=${profile}`,
    "--no-first-run",
    "--window-size=1280,900",
    "about:blank",
  ],
  { stdio: "ignore" },
);

try {
  const ver = await waitJson(`http://127.0.0.1:${PORT}/json/version`);
  const ws = new WebSocket(ver.webSocketDebuggerUrl);
  await new Promise((res, rej) => {
    ws.addEventListener("open", res);
    ws.addEventListener("error", rej);
  });
  const cdp = new Cdp(ws);
  await cdp.send("Target.setAutoAttach", {
    autoAttach: true,
    waitForDebuggerOnStart: false,
    flatten: true,
  });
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

  const user = `metelka_half_${Date.now()}`;
  await cdp.ev(
    sessionId,
    `(async () => {
      const u = ${JSON.stringify(user)};
      const p = "Test1234!";
      await fetch("/api/auth/register", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: u, nickname: u, password: p }),
      });
      await fetch("/api/auth/login", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: u, password: p }),
      });
      await fetch("/api/game/init", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ capital: 100000 }),
      });
      await fetch("/api/game/tutorial/v3/complete", {
        method: "POST",
        credentials: "include",
      });
      await fetch("/api/game/debug/economy-v2/excess", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "addPresetSeconds", seconds: 5 }),
      });
      await fetch("/api/game/debug/economy-v2/excess", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "set", seconds: 2.5 }),
      });
    })()`,
  );

  await cdp.send("Page.reload", { ignoreCache: true }, sessionId);
  await sleep(2800);
  await cdp.ev(
    sessionId,
    `(() => {
      for (const sel of ["button.tutorial-welcome-btn", "button.tutorial-complete-close"]) {
        document.querySelector(sel)?.click();
      }
    })()`,
  );
  await sleep(700);

  const probe = await cdp.ev(
    sessionId,
    `(() => {
      const btn = document.querySelector('[data-game-metelka="true"]');
      if (!btn) return { missing: true };
      const fill = btn.querySelector("[data-metelka-btn-fill]");
      const cs = getComputedStyle(fill);
      return {
        fill: btn.getAttribute("data-metelka-fill"),
        pct: btn.getAttribute("data-metelka-fill-percent"),
        height: fill?.style.height,
        computedHeight: cs.height,
        bg: cs.backgroundColor,
        fillRect: JSON.parse(JSON.stringify(fill.getBoundingClientRect())),
        btnRect: JSON.parse(JSON.stringify(btn.getBoundingClientRect())),
      };
    })()`,
  );
  writeFileSync(join(outDir, "half-fill-probe.json"), JSON.stringify(probe, null, 2));
  const box = probe.btnRect;
  const shot = await cdp.send(
    "Page.captureScreenshot",
    {
      format: "png",
      fromSurface: true,
      clip: {
        x: box.x,
        y: box.y,
        width: box.width,
        height: box.height,
        scale: 1,
      },
    },
    sessionId,
  );
  writeFileSync(join(outDir, "metelka-button-50.png"), Buffer.from(shot.data, "base64"));
  console.log(JSON.stringify(probe, null, 2));
  ws.close();
} finally {
  try {
    chrome.kill();
  } catch {
    /* ignore */
  }
}
