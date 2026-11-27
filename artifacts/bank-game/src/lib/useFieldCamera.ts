/**
 * Camera is a window over the 1920×1080 world.
 * screen = (world − camera) × scale. Pointer pan on world X/Y.
 * The looked-at world point stays put across resizes. Farm centering
 * runs on the first open and on resetCamera, not on every resize.
 * Pinch zoom changes scale around the gesture center and is stored
 * relative to the height-based base scale. A resize keeps that ratio
 * and the looked-at world point. It does not move world coordinates.
 * One pointer still pans. HUD is outside this layer.
 */

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  FIELD_DESKTOP_MQ,
  WORLD_HEIGHT,
  WORLD_WIDTH,
  fieldCameraBaseScale,
  fieldCameraCenter,
  fieldCameraForCenter,
  fieldCameraPanPastThreshold,
  fieldCameraScaleForUserZoom,
  fieldCameraStart,
  fieldCameraUserZoom,
  panFieldCamera,
  zoomFieldCamera,
  isFieldDesktopLayout,
  type FieldCamera,
  type FieldCameraCenter,
  type FieldLayout,
} from "@/lib/fieldWorld";

const PAN_IGNORE =
  "[data-field-level-host], [data-field-level-badge-stack], [data-v3-sky-row], [data-field-settings], [data-field-debug], [data-v3-underground-stack], [data-v3-sky-hud-panel], button, [role='button'], a, input, textarea, [role='slider']";

type ViewSize = { w: number; h: number };

type PanState = {
  pointerId: number;
  startClientX: number;
  startClientY: number;
  startCamera: FieldCamera;
  dragging: boolean;
};

type TrackedPointer = {
  clientX: number;
  clientY: number;
  x: number;
  y: number;
};

type PinchState = {
  startDistance: number;
  startScale: number;
  worldX: number;
  worldY: number;
};

function viewSize(area: HTMLElement | null): ViewSize {
  if (area) {
    return { w: area.clientWidth, h: area.clientHeight };
  }
  if (typeof window === "undefined") {
    return { w: WORLD_WIDTH, h: WORLD_HEIGHT };
  }
  return { w: window.innerWidth, h: window.innerHeight };
}

function initialView(): ViewSize {
  if (typeof window === "undefined") {
    return { w: WORLD_WIDTH, h: WORLD_HEIGHT };
  }
  return { w: window.innerWidth, h: window.innerHeight };
}

export function useFieldCamera(areaRef: { current: HTMLElement | null }) {
  const [layout, setLayout] = useState<FieldLayout>(() =>
    typeof window !== "undefined" &&
    window.matchMedia(FIELD_DESKTOP_MQ).matches
      ? "desktop"
      : "mobile",
  );
  const [camera, setCamera] = useState<FieldCamera>(() => {
    const view = initialView();
    return fieldCameraStart(view.w, view.h, fieldCameraBaseScale(view.w, view.h));
  });
  const scaleRef = useRef(fieldCameraBaseScale(initialView().w, initialView().h));
  const userZoomRef = useRef(1);
  const viewRef = useRef<ViewSize>(initialView());
  const centerRef = useRef<FieldCameraCenter>(
    fieldCameraCenter(camera, viewRef.current.w, viewRef.current.h, scaleRef.current),
  );
  const layoutRef = useRef<FieldLayout>(layout);
  const cameraRef = useRef(camera);
  const panRef = useRef<PanState | null>(null);
  const pointersRef = useRef(new Map<number, TrackedPointer>());
  const pinchRef = useRef<PinchState | null>(null);
  const suppressClickUntilRef = useRef(0);
  const paintFrameRef = useRef<number | null>(null);

  const paintCamera = useCallback((next: FieldCamera) => {
    const el = areaRef.current;
    if (!el) return;
    el.style.setProperty("--field-camera-x", `${next.x}px`);
    el.style.setProperty("--field-camera-y", `${next.y}px`);
    el.style.setProperty("--field-camera-scale", String(scaleRef.current));
  }, [areaRef]);

  const schedulePaint = useCallback(() => {
    if (paintFrameRef.current != null) return;
    paintFrameRef.current = requestAnimationFrame(() => {
      paintFrameRef.current = null;
      paintCamera(cameraRef.current);
    });
  }, [paintCamera]);

  const applySizedCamera = useCallback((nextView: ViewSize) => {
    const scale = fieldCameraScaleForUserZoom(
      userZoomRef.current,
      nextView.w,
      nextView.h,
    );
    scaleRef.current = scale;
    const next = fieldCameraForCenter(
      centerRef.current,
      nextView.w,
      nextView.h,
      scale,
    );
    viewRef.current = nextView;
    cameraRef.current = next;
    setCamera(next);
    paintCamera(next);
  }, [paintCamera]);

  useLayoutEffect(() => {
    paintCamera(cameraRef.current);
  });

  const resetCamera = useCallback(() => {
    const { w, h } = viewSize(areaRef.current);
    userZoomRef.current = 1;
    scaleRef.current = fieldCameraBaseScale(w, h);
    const start = fieldCameraStart(w, h, scaleRef.current);
    centerRef.current = fieldCameraCenter(start, w, h, scaleRef.current);
    viewRef.current = { w, h };
    cameraRef.current = start;
    setCamera(start);
    paintCamera(start);
  }, [areaRef, paintCamera]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const mq = window.matchMedia(FIELD_DESKTOP_MQ);
    const applyLayout = (desktop: boolean) => {
      const next = isFieldDesktopLayout(desktop);
      layoutRef.current = next;
      setLayout(next);
    };
    applyLayout(mq.matches);
    const onChange = () => applyLayout(mq.matches);
    mq.addEventListener("change", onChange);

    const syncViewport = () => {
      const nextView = viewSize(areaRef.current);
      const prev = viewRef.current;
      if (panRef.current?.dragging || pinchRef.current) {
        centerRef.current = fieldCameraCenter(
          cameraRef.current,
          prev.w,
          prev.h,
          scaleRef.current,
        );
        panRef.current = null;
        pinchRef.current = null;
      }
      if (nextView.w === prev.w && nextView.h === prev.h) return;
      applySizedCamera(nextView);
    };

    syncViewport();
    window.addEventListener("resize", syncViewport);
    const area = areaRef.current;
    const ro =
      area && typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(syncViewport)
        : null;
    if (area && ro) ro.observe(area);

    return () => {
      mq.removeEventListener("change", onChange);
      window.removeEventListener("resize", syncViewport);
      ro?.disconnect();
    };
  }, [applySizedCamera, areaRef]);

  useEffect(() => {
    const el = areaRef.current;
    if (!el) return;

    const pointFromEvent = (e: PointerEvent): TrackedPointer => {
      const rect = el.getBoundingClientRect();
      return {
        clientX: e.clientX,
        clientY: e.clientY,
        x: e.clientX - rect.left,
        y: e.clientY - rect.top,
      };
    };

    const pointerPair = () => {
      const pts = [...pointersRef.current.values()].slice(0, 2);
      if (pts.length < 2) return null;
      return {
        midX: (pts[0].x + pts[1].x) / 2,
        midY: (pts[0].y + pts[1].y) / 2,
        dist: Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y),
      };
    };

    const beginPinch = () => {
      const pair = pointerPair();
      if (!pair) return;
      const scale = scaleRef.current;
      pinchRef.current = {
        startDistance: Math.max(pair.dist, 1),
        startScale: scale,
        worldX: cameraRef.current.x + pair.midX / scale,
        worldY: cameraRef.current.y + pair.midY / scale,
      };
      suppressClickUntilRef.current = performance.now() + 400;
    };

    const applyPinch = () => {
      const pinch = pinchRef.current;
      const pair = pointerPair();
      if (!pinch || !pair || pair.dist < 1) return;
      const { w, h } = viewRef.current;
      const raw = pinch.startScale * (pair.dist / pinch.startDistance);
      const zoomed = zoomFieldCamera(
        {
          x: pinch.worldX - pair.midX / pinch.startScale,
          y: pinch.worldY - pair.midY / pinch.startScale,
        },
        w,
        h,
        pinch.startScale,
        raw,
        pair.midX,
        pair.midY,
      );
      scaleRef.current = zoomed.scale;
      userZoomRef.current = fieldCameraUserZoom(
        zoomed.scale,
        viewRef.current.w,
        viewRef.current.h,
      );
      cameraRef.current = zoomed.camera;
      centerRef.current = fieldCameraCenter(
        zoomed.camera,
        w,
        h,
        zoomed.scale,
      );
      schedulePaint();
    };

    const commitView = () => {
      if (paintFrameRef.current != null) {
        cancelAnimationFrame(paintFrameRef.current);
        paintFrameRef.current = null;
      }
      const { w, h } = viewRef.current;
      centerRef.current = fieldCameraCenter(
        cameraRef.current,
        w,
        h,
        scaleRef.current,
      );
      paintCamera(cameraRef.current);
      setCamera(cameraRef.current);
    };

    const onDown = (e: PointerEvent) => {
      if (e.pointerType === "mouse" && e.button !== 0) return;
      const t = e.target;
      if (!(t instanceof Element) || !t.closest("[data-field-world]")) return;
      pointersRef.current.set(e.pointerId, pointFromEvent(e));
      if (pointersRef.current.size >= 2) {
        panRef.current = null;
        beginPinch();
        return;
      }
      if (t.closest(PAN_IGNORE)) return;
      panRef.current = {
        pointerId: e.pointerId,
        startClientX: e.clientX,
        startClientY: e.clientY,
        startCamera: cameraRef.current,
        dragging: false,
      };
    };

    const onMove = (e: PointerEvent) => {
      if (pointersRef.current.has(e.pointerId)) {
        pointersRef.current.set(e.pointerId, pointFromEvent(e));
      }
      if (pointersRef.current.size >= 2 && pointersRef.current.has(e.pointerId)) {
        if (!pinchRef.current) beginPinch();
        applyPinch();
        return;
      }
      const pan = panRef.current;
      if (!pan || pan.pointerId !== e.pointerId) return;
      if (!pan.dragging) {
        const dx = e.clientX - pan.startClientX;
        const dy = e.clientY - pan.startClientY;
        if (!fieldCameraPanPastThreshold(dx, dy)) return;
        pan.dragging = true;
        pan.startClientX = e.clientX;
        pan.startClientY = e.clientY;
        pan.startCamera = cameraRef.current;
        return;
      }
      const { w, h } = viewRef.current;
      const next = panFieldCamera(
        pan.startCamera,
        w,
        h,
        e.clientX - pan.startClientX,
        e.clientY - pan.startClientY,
        scaleRef.current,
      );
      cameraRef.current = next;
      schedulePaint();
    };

    const onUp = (e: PointerEvent) => {
      const tracked = pointersRef.current.has(e.pointerId);
      pointersRef.current.delete(e.pointerId);
      if (pinchRef.current && pointersRef.current.size < 2) {
        pinchRef.current = null;
        suppressClickUntilRef.current = performance.now() + 400;
        commitView();
        const remaining = pointersRef.current.entries().next().value as
          | [number, TrackedPointer]
          | undefined;
        if (remaining) {
          const [id, pt] = remaining;
          panRef.current = {
            pointerId: id,
            startClientX: pt.clientX,
            startClientY: pt.clientY,
            startCamera: cameraRef.current,
            dragging: true,
          };
        } else {
          panRef.current = null;
        }
        return;
      }
      if (!tracked && panRef.current?.pointerId !== e.pointerId) return;
      const pan = panRef.current;
      if (!pan || pan.pointerId !== e.pointerId) return;
      panRef.current = null;
      if (!pan.dragging) return;
      commitView();
    };

    const onClick = (e: MouseEvent) => {
      if (performance.now() >= suppressClickUntilRef.current) return;
      e.preventDefault();
      e.stopPropagation();
    };

    el.addEventListener("pointerdown", onDown);
    el.addEventListener("click", onClick, true);
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
    return () => {
      el.removeEventListener("pointerdown", onDown);
      el.removeEventListener("click", onClick, true);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
      pointersRef.current.clear();
      pinchRef.current = null;
      if (paintFrameRef.current != null) {
        cancelAnimationFrame(paintFrameRef.current);
        paintFrameRef.current = null;
      }
    };
  }, [areaRef, paintCamera, schedulePaint]);

  return { layout, cameraX: camera.x, cameraY: camera.y, camera, resetCamera };
}
