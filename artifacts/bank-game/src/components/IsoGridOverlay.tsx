/**
 * Debug isometric grid over the 1920×1080 field world.
 * Hidden unless the debug-panel «Сетка» toggle is on.
 */

import { useSyncExternalStore } from "react";
import { WORLD_HEIGHT, WORLD_WIDTH } from "@/lib/fieldWorld";
import { buildIsoGridPath } from "@/lib/isoGrid";
import {
  isIsoGridVisible,
  subscribeIsoGridVisible,
} from "@/lib/isoGridDebug";

export default function IsoGridOverlay() {
  const visible = useSyncExternalStore(
    subscribeIsoGridVisible,
    isIsoGridVisible,
    isIsoGridVisible,
  );

  if (!visible) return null;

  const d = buildIsoGridPath(WORLD_HEIGHT);

  return (
    <div
      className="iso-grid-overlay"
      data-iso-grid-overlay="true"
      aria-hidden="true"
    >
      {d ? (
        <svg
          className="iso-grid-overlay-svg"
          width={WORLD_WIDTH}
          height={WORLD_HEIGHT}
          viewBox={`0 0 ${WORLD_WIDTH} ${WORLD_HEIGHT}`}
          xmlns="http://www.w3.org/2000/svg"
        >
          <path className="iso-grid-overlay-path" d={d} />
        </svg>
      ) : null}
    </div>
  );
}
