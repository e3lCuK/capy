import { useEffect, useRef, useCallback, useState } from "react";
import {
  buildWaterV1LegacyPreset,
  type WaterPreset,
} from "@/lib/gamePresets/waterPresets";
import { V3_ACTIVITY_ACCENT_COLORS } from "@/lib/v3ActivityColors";
import {
  minigameSkillPercent,
  WATER_BAR_H,
  WATER_BAR_Y,
  WATER_DROP_R,
  WATER_DROP_SPEED_PX_S,
  WATER_GAME_H,
  waterCanSpawnAt,
} from "@/lib/minigameSkill";
import {
  activityPointerToLogical,
  applyActivityCanvasQuality,
  syncActivityCanvasBacking,
  watchActivityCanvasRatio,
} from "@/lib/activityCanvasBacking";
import juiceDropArtUrl from "@/assets/activity-juice-drop.webp";
import juiceHourglassArtUrl from "@/assets/warehouse-hourglass-red.webp";
import juiceBarArtUrl from "@/assets/activity-juice-bar.webp";

export type GameType = "water" | "sun" | "fertilizer";

interface Props {
  type?: GameType;
  onComplete: (skillScore: number, count: number) => void;
  /** @deprecated Prefer `preset.durationSec` (includes streak bonus in v1 legacy preset). */
  bonusSeconds?: number;
  preset?: WaterPreset;
}

const CONFIGS = {
  water: {
    bg:          "rgba(239,246,255,0.97)",
    timerBg:     "#dbeafe",
    timerColor:  V3_ACTIVITY_ACCENT_COLORS.water,
    scoreFg:     "#1e40af",
    dropColor:   "#ef4444",
    dropShadow:  "rgba(239,68,68,0.28)",
    barColor:    "#1565e0",
    resultColor: "#1d4ed8",
    border:      "2px solid #93c5fd",
  },
  sun: {
    bg:          "rgba(255,251,235,0.97)",
    timerBg:     "#fef3c7",
    timerColor:  V3_ACTIVITY_ACCENT_COLORS.sun,
    scoreFg:     "#92400e",
    dropColor:   V3_ACTIVITY_ACCENT_COLORS.sun,
    dropShadow:  "rgba(255,193,7,0.22)",
    barColor:    "#e8900c",
    resultColor: "#92400e",
    border:      "2px solid #fcd34d",
  },
  fertilizer: {
    bg:          "rgba(240,253,244,0.97)",
    timerBg:     "#dcfce7",
    timerColor:  "#22c55e",
    scoreFg:     "#166534",
    dropColor:   "#22c55e",
    dropShadow:  "rgba(34,197,94,0.15)",
    barColor:    "#16a34a",
    resultColor: "#166534",
    border:      "2px solid #bbf7d0",
  },
} as const;

const JUICE_RED = "#e4232b";
const JUICE_FIELD = "#efe6d4";
const JUICE_TRACK = "#f0d4d2";
const DROP_DRAW = 36;
const JUICE_HIT_R = 16;

const DROP_R      = WATER_DROP_R;
const BAR_W       = 88;
const BAR_H       = WATER_BAR_H;
const W           = 296;
const H           = WATER_GAME_H;
const BAR_Y       = WATER_BAR_Y;
const DROP_SPEED  = WATER_DROP_SPEED_PX_S;

interface Drop {
  id: number;
  x: number;
  y: number;
  spawnAt: number;
  active: boolean;
  caught: boolean;
}

export default function FallingGameWater({
  type = "water",
  onComplete,
  bonusSeconds = 0,
  preset,
}: Props) {
  const activePreset = preset ?? buildWaterV1LegacyPreset(bonusSeconds);
  const totalMs = activePreset.durationSec * 1000;
  const totalDrops = activePreset.totalDrops;
  const spawnIntervalMs = activePreset.spawnIntervalMs;
  const uncappedSpawns = activePreset.id === "water-v1-legacy";

  const canvasRef  = useRef<HTMLCanvasElement>(null);
  const barX            = useRef(W / 2);
  const doneRef         = useRef(false);
  const forceFinishRef  = useRef<() => void>(() => {});
  const [timerMs, setTimerMs]     = useState(totalMs);
  const [catchCount, setCatchCount] = useState(0);
  const [result, setResult]       = useState<{
    catches: number;
    skillScore: number;
    spawned: number;
  } | null>(null);

  useEffect(() => {
    setTimerMs(totalMs);
  }, [totalMs]);

  useEffect(() => {
    const id = setInterval(() => setTimerMs(t => Math.max(0, t - 100)), 100);
    return () => clearInterval(id);
  }, [totalMs]);

  const clampBar = (x: number) =>
    Math.max(BAR_W / 2, Math.min(W - BAR_W / 2, x));

  const onMouseMove = useCallback((e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    const rect = canvas?.getBoundingClientRect();
    if (!rect || !canvas || rect.width <= 0) return;
    barX.current = clampBar(
      activityPointerToLogical(e.clientX, rect.left, rect.width, W),
    );
  }, []);

  const onTouchMove = useCallback((e: TouchEvent) => {
    e.preventDefault();
    const canvas = canvasRef.current;
    const rect = canvas?.getBoundingClientRect();
    if (!rect || !canvas || rect.width <= 0) return;
    barX.current = clampBar(
      activityPointerToLogical(e.touches[0].clientX, rect.left, rect.width, W),
    );
  }, []);

  useEffect(() => {
    const canvasEl = canvasRef.current;
    if (!canvasEl) return;

    const ctxEl = canvasEl.getContext("2d");
    if (!ctxEl) return;

    const canvas: HTMLCanvasElement = canvasEl;
    const ctx: CanvasRenderingContext2D = ctxEl;
    const view = { scaleX: 1, scaleY: W / H, pending: true };
    const requestResize = () => {
      view.pending = true;
    };
    const resizeObserver = new ResizeObserver(requestResize);
    resizeObserver.observe(canvas);
    const stopRatioWatch = watchActivityCanvasRatio(requestResize);
    window.addEventListener("resize", requestResize);
    window.visualViewport?.addEventListener("resize", requestResize);

    const cfg = CONFIGS[type];
    const dropImg = new Image();
    dropImg.src = juiceDropArtUrl;
    const barImg = new Image();
    barImg.src = juiceBarArtUrl;
    canvas.addEventListener("touchstart", onTouchMove, { passive: false });
    canvas.addEventListener("touchmove", onTouchMove, { passive: false });
    canvas.style.cursor = "none";

    doneRef.current = false;
    const activeDrops: Drop[] = [];
    let dropIdCounter = 0;
    let catches = 0;
    let lastSpawnAt = -spawnIntervalMs;
    let rafId   = 0;
    let lastTs  = -1;
    const start = performance.now();

    function drawRoundedRect(x: number, y: number, w: number, h: number, r: number) {
      ctx.beginPath();
      ctx.moveTo(x + r, y);
      ctx.lineTo(x + w - r, y);
      ctx.arcTo(x + w, y, x + w, y + r, r);
      ctx.lineTo(x + w, y + h - r);
      ctx.arcTo(x + w, y + h, x + w - r, y + h, r);
      ctx.lineTo(x + r, y + h);
      ctx.arcTo(x, y + h, x, y + h - r, r);
      ctx.lineTo(x, y + r);
      ctx.arcTo(x, y, x + r, y, r);
      ctx.closePath();
    }

    function finish(forced = false) {
      if (doneRef.current) return;
      doneRef.current = true;
      cancelAnimationFrame(rafId);
      canvas.style.cursor = "default";
      const spawned = dropIdCounter;
      const skillScore = minigameSkillPercent(catches, spawned);
      console.log(
        `[FallingGame:${type}] catches: ${catches}/${spawned} (planned ${totalDrops})  skillScore: ${skillScore}/100  preset: ${activePreset.id}${forced ? " (forced)" : ""}`,
      );
      setResult({ catches, skillScore, spawned });
    }
    forceFinishRef.current = () => finish(true);

    function frame(ts: number) {
      if (doneRef.current) return;
      if (lastTs < 0) lastTs = ts;
      const dt      = Math.min(ts - lastTs, 50) / 1000;
      lastTs        = ts;
      const elapsed = ts - start;

      if (elapsed >= totalMs) { finish(); return; }

      while (elapsed - lastSpawnAt >= spawnIntervalMs) {
        const nextSpawnAt = lastSpawnAt + spawnIntervalMs;
        if (!waterCanSpawnAt(nextSpawnAt, totalMs)) break;
        if (!uncappedSpawns && dropIdCounter >= totalDrops) break;
        lastSpawnAt = nextSpawnAt;
        activeDrops.push({
          id: dropIdCounter++,
          x: DROP_R + Math.random() * (W - DROP_R * 2),
          y: -DROP_R,
          spawnAt: lastSpawnAt,
          active: true,
          caught: false,
        });
      }

      for (const d of activeDrops) {
        if (!d.active) continue;
        d.y += DROP_SPEED * dt;
        const hitR = type === "water" ? JUICE_HIT_R : DROP_R;
        const barHitH = type === "water" ? 16 : BAR_H;
        if (!d.caught && d.y + hitR >= BAR_Y - barHitH && d.y - hitR <= BAR_Y + barHitH) {
          const bx = barX.current;
          if (d.x >= bx - BAR_W / 2 - hitR && d.x <= bx + BAR_W / 2 + hitR) {
            d.caught = true;
            d.active = false;
            catches++;
            setCatchCount(catches);
            continue;
          }
        }
        if (d.y - DROP_R > H) { d.active = false; }
      }

      if (view.pending) {
        const next = syncActivityCanvasBacking(
          canvas,
          ctx,
          W,
          H,
          window.devicePixelRatio || 1,
        );
        view.scaleX = next.scaleX;
        view.scaleY = next.scaleY;
        view.pending = !next.ready;
      }
      applyActivityCanvasQuality(ctx, view.scaleX, view.scaleY);
      ctx.clearRect(0, 0, W, H);
      ctx.fillStyle = type === "water" ? JUICE_FIELD : cfg.bg;
      ctx.fillRect(0, 0, W, H);

      for (const d of activeDrops) {
        if (!d.active) continue;
        if (type === "water" && dropImg.complete && dropImg.naturalWidth > 0) {
          ctx.drawImage(
            dropImg,
            d.x - DROP_DRAW / 2,
            d.y - DROP_DRAW / 2,
            DROP_DRAW,
            DROP_DRAW,
          );
          continue;
        }
        ctx.beginPath();
        ctx.arc(d.x + 2, d.y + 2, DROP_R, 0, Math.PI * 2);
        ctx.fillStyle = cfg.dropShadow;
        ctx.fill();
        ctx.beginPath();
        ctx.arc(d.x, d.y, DROP_R, 0, Math.PI * 2);
        ctx.fillStyle = cfg.dropColor;
        ctx.fill();
        ctx.beginPath();
        ctx.arc(d.x - 3, d.y - 3, 4, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(255,255,255,0.45)";
        ctx.fill();
      }

      const bx = barX.current;
      if (type === "water" && barImg.complete && barImg.naturalWidth > 0) {
        const drawW = BAR_W;
        const drawH = drawW * (barImg.naturalHeight / barImg.naturalWidth);
        ctx.drawImage(barImg, bx - drawW / 2, BAR_Y - drawH / 2, drawW, drawH);
      } else {
        const barDrawH = type === "water" ? 16 : BAR_H;
        drawRoundedRect(bx - BAR_W / 2, BAR_Y - barDrawH / 2, BAR_W, barDrawH, barDrawH / 2);
        ctx.fillStyle = type === "water" ? JUICE_RED : cfg.barColor;
        ctx.fill();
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
      canvas.removeEventListener("touchstart", onTouchMove);
      canvas.removeEventListener("touchmove", onTouchMove);
      canvas.style.cursor = "default";
    };
  }, [type, totalMs, totalDrops, spawnIntervalMs, uncappedSpawns, activePreset.id]);

  const secs = Math.ceil(timerMs / 1000);
  const pct = Math.max(0, (timerMs / totalMs) * 100);

  return (
    <div className="mini-game-card mini-game-card--juice" data-juice-activity="true">
      <div className="juice-activity-banner">
        <h2 className="juice-activity-banner-title">Приготовление сока</h2>
        <button
          type="button"
          className="juice-activity-close"
          aria-label="Закрыть"
          onClick={() =>
            result
              ? onComplete(result.skillScore, result.catches)
              : forceFinishRef.current()
          }
        />
      </div>
      <div className="juice-activity-sheet">
        <div className="juice-activity-hud">
          <img className="juice-activity-hourglass" src={juiceHourglassArtUrl} alt="" draggable={false} />
          <span className="juice-activity-time">{secs}с</span>
          <div className="juice-activity-track" style={{ background: JUICE_TRACK }}>
            <div className="juice-activity-fill" style={{ width: `${pct}%`, background: JUICE_RED }} />
          </div>
          <div className="juice-activity-score">
            <img src={juiceDropArtUrl} alt="" draggable={false} />
            <span>{catchCount}</span>
          </div>
        </div>
        <canvas
          ref={canvasRef}
          width={W}
          height={W}
          className="juice-activity-field"
          onMouseMove={onMouseMove}
        />
      </div>
      <img className="juice-activity-banner-art" src={juiceDropArtUrl} alt="" draggable={false} />

      {result && (
        <div
          className="mini-game-result"
          style={{ background: "#f7f1e4" }}
          onClick={() => onComplete(result.skillScore, result.catches)}
        >
          <span className="mini-game-result-emoji" aria-hidden="true">
            <img src={juiceDropArtUrl} alt="" width={56} height={56} draggable={false} />
          </span>
          <p className="mini-game-result-count" style={{ color: JUICE_RED }}>
            Поймано: {result.catches}
          </p>
        </div>
      )}
    </div>
  );
}
