import { useEffect, useRef, useState } from "react";
import {
  activityPointerToLogical,
  applyActivityCanvasQuality,
  syncActivityCanvasBacking,
  watchActivityCanvasRatio,
} from "@/lib/activityCanvasBacking";
import { minigameSkillPercent, targetSunsForDuration } from "@/lib/minigameSkill";
import sunCatchArtUrl from "@/assets/activity-sun-icon.webp";
import sunHourglassArtUrl from "@/assets/activity-sun-hourglass.webp";

interface Props {
  onComplete: (skillScore: number, count: number) => void;
  bonusSeconds?: number;
  /** Economy v2: absolute duration in whole seconds (overrides 15 + bonus). */
  durationSec?: number;
}

const GAME_MS = 15_000;
const SUN_R = 26;
const SUN_VISIBLE_MS = 800;
const SPAWN_MIN = 400;
const SPAWN_MAX = 900;
const W = 320;
const H = 320;

const SUN_DRAW = 78;
const SUN_TIMER = "#f2ad07";
const SUN_TIMER_TRACK = "#f6e4b0";
const SUN_SHEET = "#f7f1e4";
const SUN_FIELD = "#efe6d4";

function drawSun(
  ctx: CanvasRenderingContext2D,
  image: HTMLImageElement,
  x: number,
  y: number,
  alpha: number,
  scale: number,
) {
  if (!image.complete || image.naturalWidth === 0) return;
  const size = SUN_DRAW * scale;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.drawImage(image, x - size / 2, y - size / 2, size, size);
  ctx.restore();
}

export default function ClickGameSun({ onComplete, bonusSeconds = 0, durationSec }: Props) {
  const resolvedSec = durationSec != null ? Math.max(1, Math.floor(durationSec)) : 15 + bonusSeconds;
  const totalMs = resolvedSec * 1000;

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const doneRef = useRef(false);
  const cursorRef = useRef<{ x: number; y: number } | null>(null);
  const forceFinishRef = useRef<() => void>(() => {});

  const [timerMs, setTimerMs] = useState(totalMs);
  const [catchCount, setCatchCount] = useState(0);
  const [result, setResult] = useState<{
    catches: number;
    skillScore: number;
    spawned: number;
  } | null>(null);

  useEffect(() => {
    const id = setInterval(() => {
      setTimerMs((t) => Math.max(0, t - 100));
    }, 100);

    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    const canvasEl = canvasRef.current;
    if (!canvasEl) return;

    const ctx = canvasEl.getContext("2d");
    if (!ctx) return;

    const canvas: HTMLCanvasElement = canvasEl;
    const context: CanvasRenderingContext2D = ctx;
    const sunImg = new Image();
    sunImg.src = sunCatchArtUrl;
    const view = { scaleX: 1, scaleY: 1, pending: true };
    const requestResize = () => {
      view.pending = true;
    };
    const resizeObserver = new ResizeObserver(requestResize);
    resizeObserver.observe(canvas);
    const stopRatioWatch = watchActivityCanvasRatio(requestResize);
    window.addEventListener("resize", requestResize);
    window.visualViewport?.addEventListener("resize", requestResize);

    canvas.style.cursor = "none";

    let catches = 0;
    let spawned = 0;
    let rafId = 0;
    let lastTs = -1;
    const start = performance.now();

    let sun: { x: number; y: number; spawnedAt: number } | null = null;
    let timeSinceLastSpawn = SPAWN_MAX;
    let nextSpawnDelay = SPAWN_MIN + Math.random() * (SPAWN_MAX - SPAWN_MIN);

    function finish(forced = false) {
      if (doneRef.current) return;

      doneRef.current = true;
      cancelAnimationFrame(rafId);
      canvas.style.cursor = "default";

      const skillTarget = targetSunsForDuration(resolvedSec);
      const skillScore = minigameSkillPercent(catches, skillTarget);

      console.log(
        `[ClickGameSun] catches: ${catches}/${skillTarget} (appeared ${spawned}) skillScore: ${skillScore}/100${forced ? " (forced)" : ""}`,
      );

      setResult({ catches, skillScore, spawned });
    }

    forceFinishRef.current = () => finish(true);

    function toCanvasPoint(clientX: number, clientY: number) {
      const rect = canvas.getBoundingClientRect();
      return {
        x: activityPointerToLogical(clientX, rect.left, rect.width, W),
        y: activityPointerToLogical(clientY, rect.top, rect.height, H),
      };
    }

    function handlePointer(e: PointerEvent) {
      if (doneRef.current || !sun) return;
      if (e.pointerType === "mouse" && e.button !== 0) return;
      e.preventDefault();

      const point = toCanvasPoint(e.clientX, e.clientY);
      const cx = point.x;
      const cy = point.y;

      const dx = cx - sun.x;
      const dy = cy - sun.y;

      if (dx * dx + dy * dy <= (SUN_R + 6) * (SUN_R + 6)) {
        catches++;
        setCatchCount(catches);

        sun = null;
        timeSinceLastSpawn = 0;
        nextSpawnDelay = SPAWN_MIN + Math.random() * (SPAWN_MAX - SPAWN_MIN);
      }
    }

    function handleMouseMove(e: MouseEvent) {
      cursorRef.current = toCanvasPoint(e.clientX, e.clientY);
    }

    function handleMouseLeave() {
      cursorRef.current = null;
    }

    canvas.addEventListener("pointerdown", handlePointer);
    canvas.addEventListener("mousemove", handleMouseMove);
    canvas.addEventListener("mouseleave", handleMouseLeave);

    function frame(ts: number) {
      if (doneRef.current) return;

      if (lastTs < 0) lastTs = ts;

      const dt = Math.min(ts - lastTs, 50);
      lastTs = ts;

      const elapsed = ts - start;

      timeSinceLastSpawn += dt;

      if (!sun && timeSinceLastSpawn >= nextSpawnDelay && elapsed < totalMs - 300) {
        const margin = SUN_R + 18;

        sun = {
          x: margin + Math.random() * (W - margin * 2),
          y: margin + Math.random() * (H - margin * 2),
          spawnedAt: ts,
        };
        spawned += 1;

        timeSinceLastSpawn = 0;
        nextSpawnDelay = SPAWN_MIN + Math.random() * (SPAWN_MAX - SPAWN_MIN);
      }

      if (sun && ts - sun.spawnedAt >= SUN_VISIBLE_MS) {
        sun = null;
        timeSinceLastSpawn = 0;
        nextSpawnDelay = SPAWN_MIN + Math.random() * (SPAWN_MAX - SPAWN_MIN);
      }

      if (elapsed >= totalMs && !sun) {
        finish();
        return;
      }

      if (view.pending) {
        const next = syncActivityCanvasBacking(
          canvas,
          context,
          W,
          H,
          window.devicePixelRatio || 1,
        );
        view.scaleX = next.scaleX;
        view.scaleY = next.scaleY;
        view.pending = !next.ready;
      }
      applyActivityCanvasQuality(context, view.scaleX, view.scaleY);

      context.clearRect(0, 0, W, H);
      context.fillStyle = SUN_FIELD;
      context.fillRect(0, 0, W, H);

      if (sun) {
        const age = ts - sun.spawnedAt;
        const scale = Math.min(1, age / 140);
        const fadeMs = 180;

        const alpha =
          age > SUN_VISIBLE_MS - fadeMs
            ? Math.max(0, 1 - (age - (SUN_VISIBLE_MS - fadeMs)) / fadeMs)
            : 1;

        drawSun(context, sunImg, sun.x, sun.y, alpha, scale);
      }

      const cur = cursorRef.current;

      if (cur) {
        const cr = 10;
        const cg = 4;

        context.save();
        context.strokeStyle = "rgba(180,80,0,0.85)";
        context.lineWidth = 2;
        context.lineCap = "round";

        context.beginPath();
        context.moveTo(cur.x - cr, cur.y);
        context.lineTo(cur.x - cg, cur.y);
        context.stroke();

        context.beginPath();
        context.moveTo(cur.x + cg, cur.y);
        context.lineTo(cur.x + cr, cur.y);
        context.stroke();

        context.beginPath();
        context.moveTo(cur.x, cur.y - cr);
        context.lineTo(cur.x, cur.y - cg);
        context.stroke();

        context.beginPath();
        context.moveTo(cur.x, cur.y + cg);
        context.lineTo(cur.x, cur.y + cr);
        context.stroke();

        context.beginPath();
        context.arc(cur.x, cur.y, 2, 0, Math.PI * 2);
        context.fillStyle = "rgba(180,80,0,0.85)";
        context.fill();

        context.restore();
      }

      rafId = requestAnimationFrame(frame);
    }

    rafId = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      stopRatioWatch();
      window.removeEventListener("resize", requestResize);
      window.visualViewport?.removeEventListener("resize", requestResize);

      canvas.removeEventListener("pointerdown", handlePointer);
      canvas.removeEventListener("mousemove", handleMouseMove);
      canvas.removeEventListener("mouseleave", handleMouseLeave);

      canvas.style.cursor = "default";
    };
  }, [totalMs]);

  const secs = Math.ceil(timerMs / 1000);
  const pct = Math.max(0, (timerMs / totalMs) * 100);

  return (
    <div className="mini-game-card mini-game-card--sun" data-sun-activity="true">
      <div className="sun-activity-banner">
        <h2 className="sun-activity-banner-title">Ловля солнышек</h2>
        <button
          type="button"
          className="sun-activity-close"
          aria-label="Закрыть"
          onClick={() =>
            result
              ? onComplete(result.skillScore, result.catches)
              : forceFinishRef.current()
          }
        />
      </div>
      <div className="sun-activity-sheet">
        <div className="sun-activity-hud">
          <img className="sun-activity-hourglass" src={sunHourglassArtUrl} alt="" draggable={false} />
          <span className="sun-activity-time">{secs}с</span>
          <div className="sun-activity-track" style={{ background: SUN_TIMER_TRACK }}>
            <div className="sun-activity-fill" style={{ width: `${pct}%`, background: SUN_TIMER }} />
          </div>
          <div className="sun-activity-score">
            <img src={sunCatchArtUrl} alt="" draggable={false} />
            <span>{catchCount}</span>
          </div>
        </div>
        <canvas
          ref={canvasRef}
          width={W}
          height={H}
          className="sun-activity-field"
        />
      </div>
      <img className="sun-activity-banner-art" src={sunCatchArtUrl} alt="" draggable={false} />

      {result && (
        <div
          className="mini-game-result"
          style={{ background: SUN_SHEET }}
          onClick={() => onComplete(result.skillScore, result.catches)}
        >
          <span className="mini-game-result-emoji" aria-hidden="true">
            <img src={sunCatchArtUrl} alt="" width={56} height={56} draggable={false} />
          </span>

          <p className="mini-game-result-count" style={{ color: SUN_TIMER }}>
            Поймано: {result.catches}
          </p>
        </div>
      )}
    </div>
  );
}