/**
 * CDP Metelka fill probe via browser WebSocket + flattened target session.
 */
import { spawn } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const BASE = process.env.METELKA_UI_URL ?? "http://127.0.0.1:22399";
const here = dirname(fileURLToPath(import.meta.url));
const outDir = join(here, "metelka-fill-evidence");
const outJson = join(outDir, "report.json");
const outPng = join(outDir, "screenshot.png");
const profileDir = join(
  process.env.TEMP || process.env.TMP || "C:\\Temp",
  `metelka-fill-chrome-${Date.now()}`,
);
const CDP_PORT = Number(process.env.METELKA_CDP_PORT ?? 9347);
const CHROME =
  process.env.CHROME_PATH ??
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";

mkdirSync(profileDir, { recursive: true });
mkdirSync(outDir, { recursive: true });

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function waitForJson(url, attempts = 50) {
  let lastErr = null;
  for (let i = 0; i < attempts; i++) {
    try {
      const res = await fetch(url);
      if (res.ok) return await res.json();
      lastErr = `HTTP ${res.status}`;
    } catch (e) {
      lastErr = String(e);
    }
    await sleep(200);
  }
  throw new Error(`CDP not ready: ${url} (${lastErr})`);
}

class Cdp {
  constructor(ws) {
    this.ws = ws;
    this.nextId = 1;
    this.pending = new Map();
    this.ws.addEventListener("message", (ev) => {
      const msg = JSON.parse(typeof ev.data === "string" ? ev.data : ev.data.toString());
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

async function main() {
  const report = {
    base: BASE,
    cdpPort: CDP_PORT,
    chrome: CHROME,
    steps: [],
    metelka: null,
    error: null,
  };

  const chrome = spawn(
    CHROME,
    [
      `--remote-debugging-port=${CDP_PORT}`,
      `--user-data-dir=${profileDir}`,
      "--no-first-run",
      "--no-default-browser-check",
      "--disable-extensions",
      "--disable-background-networking",
      "--window-size=1280,900",
      "about:blank",
    ],
    { stdio: ["ignore", "pipe", "pipe"] },
  );

  let chromeErr = "";
  chrome.stderr?.on("data", (d) => {
    chromeErr += d.toString();
  });

  try {
    const ver = await waitForJson(`http://127.0.0.1:${CDP_PORT}/json/version`);
    report.steps.push({ browser: ver.Browser, ws: !!ver.webSocketDebuggerUrl });

    const ws = new WebSocket(ver.webSocketDebuggerUrl);
    await new Promise((resolve, reject) => {
      ws.addEventListener("open", resolve);
      ws.addEventListener("error", (e) => reject(e));
    });
    const cdp = new Cdp(ws);

    await cdp.send("Target.setDiscoverTargets", { discover: true });
    await cdp.send("Target.setAutoAttach", {
      autoAttach: true,
      waitForDebuggerOnStart: false,
      flatten: true,
    });

    const created = await cdp.send("Target.createTarget", { url: "about:blank" });
    const targetId = created.targetId;
    report.steps.push({ createdTargetId: targetId });

    const attached = await cdp.send("Target.attachToTarget", {
      targetId,
      flatten: true,
    });
    const sessionId = attached.sessionId;
    report.steps.push({ sessionId });

    await cdp.send("Page.enable", {}, sessionId);
    await cdp.send("Runtime.enable", {}, sessionId);

    const nav = await cdp.send("Page.navigate", { url: BASE }, sessionId);
    report.steps.push({ navigate: nav });
    // Wait for load
    await sleep(1500);
    for (let i = 0; i < 20; i++) {
      const ready = await cdp.evaluate(
        sessionId,
        `({ href: location.href, ready: document.readyState, title: document.title })`,
      );
      report.steps.push({ pageReady: ready });
      if (ready?.ready === "complete" && String(ready.href || "").includes("22399")) break;
      await sleep(300);
    }

    const ping = await cdp.evaluate(
      sessionId,
      `(async () => {
        try {
          const r = await fetch("/api/auth/me", { credentials: "include" });
          return { status: r.status, ok: r.ok, text: (await r.text()).slice(0, 200) };
        } catch (e) {
          return { error: String(e) };
        }
      })()`,
    );
    report.steps.push({ apiPing: ping });

    const user = `metelka_fill_${Date.now()}`;
    const password = "Test1234!";

    const boot = await cdp.evaluate(
      sessionId,
      `(async () => {
      const user = ${JSON.stringify(user)};
      const password = ${JSON.stringify(password)};
      const steps = [];
      steps.push({ href: location.href });

      const reg = await fetch("/api/auth/register", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: user, nickname: user, password }),
      });
      steps.push({ register: reg.status, body: await reg.json().catch(() => ({})) });

      const login = await fetch("/api/auth/login", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: user, password }),
      });
      steps.push({ login: login.status, body: await login.json().catch(() => ({})) });

      const state0 = await fetch("/api/game/state", { credentials: "include" }).then((r) => r.json());
      if (!state0.exists) {
        const init = await fetch("/api/game/init", {
          method: "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ capital: 100000 }),
        });
        steps.push({ init: init.status, body: await init.json().catch(() => ({})) });
      } else {
        steps.push({ init: "already-exists", excess: state0.game?.v2Excess?.excessSeconds });
      }

      try {
        await fetch("/api/game/tutorial/v3/complete", { method: "POST", credentials: "include" });
        steps.push({ tutorialComplete: true });
      } catch (e) {
        steps.push({ tutorialComplete: String(e) });
      }

      const prep = await fetch("/api/game/debug/economy-v2/excess", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "addPresetSeconds", seconds: 5 }),
      });
      const prepBody = await prep.json().catch(() => ({}));
      steps.push({
        addPresetSeconds: {
          status: prep.status,
          excessSeconds: prepBody?.excess?.excessSeconds ?? prepBody?.excessSeconds,
          excessPresetSeconds: prepBody?.excess?.excessPresetSeconds ?? prepBody?.excessPresetSeconds,
          excessAvailable: prepBody?.excess?.excessAvailable,
          error: prepBody?.error ?? prepBody?.message,
        },
      });

      const add = await fetch("/api/game/debug/economy-v2/excess", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "add", seconds: 20 }),
      });
      const addBody = await add.json().catch(() => ({}));
      steps.push({
        addExcess: {
          status: add.status,
          excessSeconds: addBody?.excess?.excessSeconds ?? addBody?.excessSeconds,
          excessPresetSeconds: addBody?.excess?.excessPresetSeconds,
          excessAvailable: addBody?.excess?.excessAvailable,
          error: addBody?.error ?? addBody?.message,
        },
      });

      return steps;
    })()`,
    );

    report.steps.push(...(boot ?? []));

    await cdp.send("Page.reload", { ignoreCache: true }, sessionId);
    await sleep(2800);

    await cdp.evaluate(
      sessionId,
      `(() => {
      for (const sel of [
        "button.tutorial-welcome-btn",
        "button.tutorial-complete-close",
        "[data-tutorial-skip]",
      ]) {
        const el = document.querySelector(sel);
        if (el) el.click();
      }
    })()`,
    );
    await sleep(900);

    const stateAfter = await cdp.evaluate(
      sessionId,
      `(async () => {
      const body = await fetch("/api/game/state", { credentials: "include" }).then((r) => r.json());
      return {
        excessSeconds: body?.game?.v2Excess?.excessSeconds,
        excessPresetSeconds: body?.game?.v2Excess?.excessPresetSeconds,
        excessAvailable: body?.game?.v2Excess?.excessAvailable,
        sessionActive: body?.game?.v2Excess?.session?.active,
        tutorialDone: body?.game?.tutorialDone,
        careBlocks: body?.game?.v3Roots?.care?.status ?? null,
      };
    })()`,
    );
    report.steps.push({ stateAfter });

    const probe = await cdp.evaluate(
      sessionId,
      `(() => {
      const btn = document.querySelector('[data-game-metelka="true"]');
      if (!btn) {
        const row = document.querySelector("[data-care-actions-mode]");
        return {
          missing: true,
          careActionsMode: row?.getAttribute("data-care-actions-mode") ?? null,
          rowHtml: row?.innerHTML?.slice(0, 800) ?? null,
          bodyTextSample: document.body?.innerText?.slice(0, 400) ?? null,
        };
      }

      const fill = btn.querySelector("[data-metelka-btn-fill='true']");
      const icon = btn.querySelector("[data-metelka-icon='brush'], .metelka-icon");
      const cs = fill ? getComputedStyle(fill) : null;
      const iconCs = icon ? getComputedStyle(icon) : null;

      const fr = fill?.getBoundingClientRect();
      let topAtFilledCenter = null;
      if (fr && fr.width > 0 && fr.height > 0) {
        const el = document.elementFromPoint(
          fr.left + fr.width / 2,
          fr.top + Math.max(1, fr.height / 2),
        );
        topAtFilledCenter = el
          ? { tag: el.tagName, className: String(el.className).slice(0, 120) }
          : null;
      }

      // React fiber walk for MetelkaActionCard props
      let reactFiberProps = { found: false };
      const fiberKey = Object.keys(btn).find(
        (k) => k.startsWith("__reactFiber") || k.startsWith("__reactInternalInstance"),
      );
      if (fiberKey) {
        let fiber = btn[fiberKey];
        for (let i = 0; i < 40 && fiber; i++) {
          const typeName =
            fiber.type?.displayName ||
            fiber.type?.name ||
            (typeof fiber.type === "string" ? fiber.type : null);
          const props = fiber.memoizedProps || fiber.pendingProps;
          if (
            typeName === "MetelkaActionCard" ||
            (props &&
              props.excess != null &&
              typeof fiber.type === "function" &&
              String(fiber.type).includes("Metelka"))
          ) {
            reactFiberProps = {
              found: true,
              typeName,
              excessSeconds: props.excess?.excessSeconds ?? null,
              excessPresetSeconds: props.excess?.excessPresetSeconds ?? null,
              excessAvailable: props.excess?.excessAvailable ?? null,
            };
            break;
          }
          // Also capture first function component with excess prop
          if (
            !reactFiberProps.candidate &&
            props &&
            Object.prototype.hasOwnProperty.call(props, "excess") &&
            typeof fiber.type === "function"
          ) {
            reactFiberProps.candidate = {
              typeName,
              excessSeconds: props.excess?.excessSeconds ?? null,
              excessPresetSeconds: props.excess?.excessPresetSeconds ?? null,
            };
          }
          fiber = fiber.return;
        }
        if (!reactFiberProps.found && reactFiberProps.candidate) {
          reactFiberProps = { found: true, via: "candidate", ...reactFiberProps.candidate };
        }
      }

      return {
        missing: false,
        dataMetelkaFill: btn.getAttribute("data-metelka-fill"),
        dataMetelkaFillPercent: btn.getAttribute("data-metelka-fill-percent"),
        ariaLabel: btn.getAttribute("aria-label"),
        hasFill: !!fill,
        fillClass: fill?.className ?? null,
        inlineStyleAttr: fill?.getAttribute("style") ?? null,
        inlineStyleHeight: fill?.style?.height ?? null,
        computedHeight: cs?.height ?? null,
        computedBackground: cs?.backgroundColor ?? null,
        computedOpacity: cs?.opacity ?? null,
        computedDisplay: cs?.display ?? null,
        computedVisibility: cs?.visibility ?? null,
        fillRect: fill ? JSON.parse(JSON.stringify(fill.getBoundingClientRect())) : null,
        hasIcon: !!icon,
        iconColor: iconCs?.color ?? null,
        iconRect: icon ? JSON.parse(JSON.stringify(icon.getBoundingClientRect())) : null,
        topAtFilledCenter,
        reactFiberProps,
        buttonHtmlSnippet: btn.innerHTML.slice(0, 1400),
      };
    })()`,
    );

    report.metelka = probe;

    const shot = await cdp.send(
      "Page.captureScreenshot",
      { format: "png", fromSurface: true },
      sessionId,
    );
    writeFileSync(outPng, Buffer.from(shot.data, "base64"));
    report.screenshot = outPng;

    if (!probe?.missing) {
      const box = await cdp.evaluate(
        sessionId,
        `(() => {
        const btn = document.querySelector('[data-game-metelka="true"]');
        if (!btn) return null;
        const r = btn.getBoundingClientRect();
        return { x: r.x, y: r.y, width: r.width, height: r.height };
      })()`,
      );
      if (box && box.width > 0) {
        const elShot = await cdp.send(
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
        const btnPng = join(outDir, "metelka-button.png");
        writeFileSync(btnPng, Buffer.from(elShot.data, "base64"));
        report.buttonScreenshot = btnPng;
        report.buttonBox = box;
      }
    }

    ws.close();
  } catch (e) {
    report.error = String(e && e.stack ? e.stack : e);
    if (chromeErr) report.chromeStderr = chromeErr.slice(0, 2000);
  } finally {
    writeFileSync(outJson, JSON.stringify(report, null, 2), "utf8");
    try {
      chrome.kill();
    } catch {
      /* ignore */
    }
    // Ensure stdout flush
    process.stdout.write(JSON.stringify(report, null, 2) + "\n");
    process.stdout.write("Wrote " + outJson + "\n");
  }
}

main();
