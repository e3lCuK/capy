/**
 * Temporary field overlay for mountain-render diagnosis.
 * Hidden unless debug-panel «Диагностика горы» is on.
 * Does not move the mountain, camera, or WORLD.
 */

import { useEffect, useState, useSyncExternalStore } from "react";
import { WORLD_HEIGHT, WORLD_WIDTH, cameraViewWorldRect, worldToViewport } from "@/lib/fieldWorld";
import { MOUNTAIN_VISUAL_OFFSET } from "@/lib/mountainFieldArt";
import {
  isMountainDebugVisible,
  subscribeMountainDebugVisible,
} from "@/lib/mountainDebug";
import {
  boxIntersectsWorld,
  formatBox,
  formatWorldPoint,
  mountainImageWorldBox,
  mountainWorldAnchorTopLeft,
  mountainWrapWorldBox,
  nativeVisibleBoxToWorld,
  probeMountainDom,
  visibleBoundsFromRgba,
  type MountainDomProbe,
  type VisibleRgbaBounds,
} from "@/lib/mountainDebugLayout";

function scanImgVisibleBounds(img: HTMLImageElement): VisibleRgbaBounds | null {
  if (!img.complete || !(img.naturalWidth > 0)) return null;
  const canvas = document.createElement("canvas");
  canvas.width = img.naturalWidth;
  canvas.height = img.naturalHeight;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return null;
  try {
    ctx.drawImage(img, 0, 0);
    const data = ctx.getImageData(0, 0, canvas.width, canvas.height);
    return visibleBoundsFromRgba(canvas.width, canvas.height, data.data);
  } catch {
    return null;
  }
}

export default function MountainDebugOverlay({
  cameraX,
  cameraY,
  viewWidth,
  viewHeight,
}: {
  cameraX: number;
  cameraY: number;
  viewWidth?: number;
  viewHeight?: number;
}) {
  const visible = useSyncExternalStore(
    subscribeMountainDebugVisible,
    isMountainDebugVisible,
    isMountainDebugVisible,
  );
  const [probe, setProbe] = useState<MountainDomProbe | null>(null);
  const [nativeVisible, setNativeVisible] = useState<VisibleRgbaBounds | null>(
    null,
  );
  const [probedView, setProbedView] = useState({ w: 0, h: 0 });

  useEffect(() => {
    if (!visible) {
      setProbe(null);
      setNativeVisible(null);
      return;
    }
    let cancelled = false;
    const tick = () => {
      if (cancelled) return;
      const next = probeMountainDom();
      setProbe(next);
      const area = document.querySelector<HTMLElement>(".game-area");
      if (area) {
        setProbedView({ w: area.clientWidth, h: area.clientHeight });
      }
      const img = document.querySelector<HTMLImageElement>(
        "[data-mountain-host='true'] .mountain-field-art",
      );
      if (img) setNativeVisible(scanImgVisibleBounds(img));
    };
    tick();
    const id = window.setInterval(tick, 250);
    return () => {
      cancelled = true;
      window.clearInterval(id);
    };
  }, [visible]);

  if (!visible) return null;

  const camera = { x: cameraX, y: cameraY };
  const vw = viewWidth ?? probedView.w;
  const vh = viewHeight ?? probedView.h;
  const worldView = cameraViewWorldRect(camera, vw, vh);
  const world = mountainWorldAnchorTopLeft();
  const screen = worldToViewport(world, camera);
  const wrap = mountainWrapWorldBox();
  const image = mountainImageWorldBox();
  const visibleWorld = nativeVisible
    ? nativeVisibleBoxToWorld(nativeVisible, image)
    : null;
  const wrapInWorld = boxIntersectsWorld(wrap);
  const imageInWorld = boxIntersectsWorld(image);
  const wrapInView =
    vw > 0 && vh > 0
      ? wrap.right > worldView.left &&
        wrap.left < worldView.right &&
        wrap.bottom > worldView.top &&
        wrap.top < worldView.bottom
      : false;

  return (
    <>
      <div
        className="mountain-debug-world"
        data-mountain-debug-world="true"
        aria-hidden="true"
      >
        <svg
          className="mountain-debug-world-svg"
          width={WORLD_WIDTH}
          height={WORLD_HEIGHT}
          viewBox={`0 0 ${WORLD_WIDTH} ${WORLD_HEIGHT}`}
          overflow="visible"
        >
          <rect
            className="mountain-debug-world-rect"
            x={0}
            y={0}
            width={WORLD_WIDTH}
            height={WORLD_HEIGHT}
          />
          <rect
            className="mountain-debug-view-rect"
            x={worldView.left}
            y={worldView.top}
            width={worldView.width}
            height={worldView.height}
          />
          <rect
            className="mountain-debug-wrap-rect"
            x={wrap.left}
            y={wrap.top}
            width={wrap.width}
            height={wrap.height}
          />
          <rect
            className="mountain-debug-img-rect"
            x={image.left}
            y={image.top}
            width={image.width}
            height={image.height}
          />
          {visibleWorld ? (
            <rect
              className="mountain-debug-visible-rect"
              x={visibleWorld.left}
              y={visibleWorld.top}
              width={visibleWorld.width}
              height={visibleWorld.height}
            />
          ) : null}
          <circle
            className="mountain-debug-corner-dot"
            cx={WORLD_WIDTH}
            cy={0}
            r={10}
          />
          <circle
            className="mountain-debug-anchor-dot"
            cx={world.x}
            cy={world.y}
            r={6}
          />
        </svg>
        <div
          className="mountain-debug-world-label"
          style={{ left: world.x, top: world.y }}
        >
          🔴 ANCHOR MINE
          <br />
          WORLD: {formatWorldPoint(world)}
          <br />
          SCREEN: {formatWorldPoint(screen)}
        </div>
      </div>
      <div className="mountain-debug-hud" data-mountain-debug-hud="true">
        <div className="mountain-debug-hud-title">Диагностика горы</div>
        <div>Гора в DOM: {probe?.hostMounted ? "ДА" : "НЕТ"}</div>
        <div>IMG в DOM: {probe?.imgMounted ? "ДА" : "НЕТ"}</div>
        <div>
          Ассет:{" "}
          {probe?.imgComplete && probe.imgNaturalWidth > 0
            ? `ДА ${probe.imgNaturalWidth}×${probe.imgNaturalHeight}`
            : probe?.imgMounted
              ? "грузится / ошибка"
              : "НЕТ"}
        </div>
        <div>
          Host {probe?.hostClientWidth ?? "—"}×{probe?.hostClientHeight ?? "—"} display=
          {probe?.hostDisplay ?? "—"} vis={probe?.hostVisibility ?? "—"} op=
          {probe?.hostOpacity ?? "—"} z={probe?.hostZIndex ?? "—"}
        </div>
        <div>
          Wrap {probe?.wrapClientWidth ?? "—"}×{probe?.wrapClientHeight ?? "—"}
        </div>
        <div>WORLD: {formatWorldPoint(world)}</div>
        <div>
          visual offset: {MOUNTAIN_VISUAL_OFFSET.x}, {MOUNTAIN_VISUAL_OFFSET.y}
        </div>
        <div>SCREEN: {formatWorldPoint(screen)}</div>
        <div>
          cameraX: {Math.round(cameraX)} cameraY: {Math.round(cameraY)}
        </div>
        <div>
          viewport: {Math.round(vw)}×{Math.round(vh)}
        </div>
        <div>WORLD view: {formatBox(worldView)}</div>
        <div>WRAP BBOX: {formatBox(wrap)}</div>
        <div>IMG BBOX: {formatBox(image)}</div>
        <div>
          PNG visible:{" "}
          {nativeVisible
            ? `${nativeVisible.minX},${nativeVisible.minY} → ${nativeVisible.maxX},${nativeVisible.maxY}`
            : "—"}
        </div>
        <div>WRAP ∩ WORLD: {wrapInWorld ? "ДА" : "НЕТ"}</div>
        <div>IMG ∩ WORLD: {imageInWorld ? "ДА" : "НЕТ"}</div>
        <div>WRAP ∩ VIEW: {wrapInView ? "ДА" : "НЕТ"}</div>
        {probe?.overflowClip.length ? (
          <div>overflow:hidden: {probe.overflowClip.join(" > ")}</div>
        ) : null}
      </div>
    </>
  );
}
