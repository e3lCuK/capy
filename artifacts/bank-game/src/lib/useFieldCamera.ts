/**
 * Camera is a window over the 1920×1080 world.
 * screen = world − camera. Pointer pan on world X/Y (desktop and mobile).
 * Clamp includes WORLD top-left (cameraY = 0), so the top-right mountain
 * band (world y = 0…330) is reachable.
 */

import { useCallback, useEffect, useRef, useState } from "react";
import {
  FIELD_DESKTOP_MQ,
  WORLD_HEIGHT,
  WORLD_WIDTH,
  clampFieldCamera,
  fieldCameraStart,
  isFieldDesktopLayout,
  type FieldCamera,
  type FieldLayout,
} from "@/lib/fieldWorld";

const PAN_IGNORE =
  "[data-field-level-host], [data-field-level-badge-stack], [data-v3-sky-row], [data-field-settings], [data-field-debug], [data-v3-underground-stack], [data-v3-sky-hud-panel], button, a, input, textarea, [role='slider']";

type PanState = {
  pointerId: number;
  startClientX: number;
  startClientY: number;
  startCamera: FieldCamera;
};

function viewSize(area: HTMLElement | null): { w: number; h: number } {
  if (area) {
    return { w: area.clientWidth, h: area.clientHeight };
  }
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
  const [camera, setCamera] = useState<FieldCamera>(() =>
    typeof window !== "undefined"
      ? fieldCameraStart(window.innerWidth, window.innerHeight)
      : fieldCameraStart(WORLD_WIDTH, WORLD_HEIGHT),
  );
  const layoutRef = useRef<FieldLayout>(layout);
  const cameraRef = useRef(camera);
  const panRef = useRef<PanState | null>(null);

  const applyLayout = useCallback((desktop: boolean) => {
    const next = isFieldDesktopLayout(desktop);
    layoutRef.current = next;
    setLayout(next);
    const { w, h } = viewSize(areaRef.current);
    const start = fieldCameraStart(w, h);
    cameraRef.current = start;
    setCamera(start);
  }, [areaRef]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const mq = window.matchMedia(FIELD_DESKTOP_MQ);
    applyLayout(mq.matches);
    const onChange = () => applyLayout(mq.matches);
    mq.addEventListener("change", onChange);

    const syncViewport = () => {
      const { w, h } = viewSize(areaRef.current);
      const next = clampFieldCamera(cameraRef.current, w, h);
      cameraRef.current = next;
      setCamera(next);
    };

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
  }, [applyLayout, areaRef]);

  useEffect(() => {
    const el = areaRef.current;
    if (!el) return;

    const onDown = (e: PointerEvent) => {
      if (e.pointerType === "mouse" && e.button !== 0) return;
      const t = e.target;
      if (t instanceof Element && t.closest(PAN_IGNORE)) return;
      panRef.current = {
        pointerId: e.pointerId,
        startClientX: e.clientX,
        startClientY: e.clientY,
        startCamera: cameraRef.current,
      };
    };

    const onMove = (e: PointerEvent) => {
      const pan = panRef.current;
      if (!pan || pan.pointerId !== e.pointerId) return;
      const { w, h } = viewSize(el);
      const next = clampFieldCamera(
        {
          x: pan.startCamera.x - (e.clientX - pan.startClientX),
          y: pan.startCamera.y - (e.clientY - pan.startClientY),
        },
        w,
        h,
      );
      cameraRef.current = next;
      setCamera(next);
    };

    const onUp = (e: PointerEvent) => {
      if (panRef.current?.pointerId === e.pointerId) {
        panRef.current = null;
      }
    };

    el.addEventListener("pointerdown", onDown);
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
    return () => {
      el.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
    };
  }, [areaRef]);

  return { layout, cameraX: camera.x, cameraY: camera.y, camera };
}
