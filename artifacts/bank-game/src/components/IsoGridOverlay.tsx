/**
 * Debug isometric grid over the 1920×1080 field world.
 * Hidden unless the debug-panel «Сетка» / Active Grid toggle is on.
 */

import { useMemo, useSyncExternalStore } from "react";
import { WORLD_HEIGHT, WORLD_WIDTH } from "@/lib/fieldWorld";
import { buildIsoGridPath } from "@/lib/isoGrid";
import { buildActiveZoneOverlayPaths } from "@/lib/isoActiveZone";
import {
  isIsoGridVisible,
  subscribeIsoGridVisible,
} from "@/lib/isoGridDebug";
import {
  isIsoActiveGridVisible,
  subscribeIsoActiveGridVisible,
} from "@/lib/isoActiveZoneDebug";

export default function IsoGridOverlay() {
  const gridVisible = useSyncExternalStore(
    subscribeIsoGridVisible,
    isIsoGridVisible,
    isIsoGridVisible,
  );
  const activeVisible = useSyncExternalStore(
    subscribeIsoActiveGridVisible,
    isIsoActiveGridVisible,
    isIsoActiveGridVisible,
  );

  const gridPath = useMemo(
    () => (gridVisible ? buildIsoGridPath(WORLD_HEIGHT) : ""),
    [gridVisible],
  );
  const zonePaths = useMemo(
    () =>
      activeVisible ? buildActiveZoneOverlayPaths(WORLD_HEIGHT) : null,
    [activeVisible],
  );

  if (!gridVisible && !activeVisible) return null;

  return (
    <div
      className="iso-grid-overlay"
      data-iso-grid-overlay="true"
      data-iso-active-grid={activeVisible ? "true" : undefined}
      aria-hidden="true"
    >
      <svg
        className="iso-grid-overlay-svg"
        width={WORLD_WIDTH}
        height={WORLD_HEIGHT}
        viewBox={`0 0 ${WORLD_WIDTH} ${WORLD_HEIGHT}`}
        xmlns="http://www.w3.org/2000/svg"
      >
        {zonePaths ? (
          <>
            {zonePaths.inactive ? (
              <path
                className="iso-active-grid-inactive"
                d={zonePaths.inactive}
              />
            ) : null}
            {zonePaths.active ? (
              <path
                className="iso-active-grid-active"
                d={zonePaths.active}
              />
            ) : null}
            {zonePaths.outline ? (
              <path
                className="iso-active-grid-outline"
                d={zonePaths.outline}
              />
            ) : null}
          </>
        ) : null}
        {gridPath ? (
          <path className="iso-grid-overlay-path" d={gridPath} />
        ) : null}
      </svg>
    </div>
  );
}
