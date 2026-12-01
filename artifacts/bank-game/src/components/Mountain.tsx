/**
 * Decorative mountain planted on the WORLD top-right corner.
 * Screen = world − camera. Not pinned to the browser corner.
 */

import { useSyncExternalStore } from "react";
import mountainFieldUrl from "@/assets/mountain-field.webp";

export const MOUNTAIN_BOOT_URL = mountainFieldUrl;
import IsoAnchorMarker from "@/components/IsoAnchorMarker";
import { mountainFieldArtImageStyle } from "@/lib/mountainFieldArt";
import { fieldIsoHostAttrs } from "@/lib/fieldIsoObjects";
import {
  isMountainDebugVisible,
  subscribeMountainDebugVisible,
} from "@/lib/mountainDebug";

function MountainDebugAnchor() {
  const visible = useSyncExternalStore(
    subscribeMountainDebugVisible,
    isMountainDebugVisible,
    isMountainDebugVisible,
  );
  if (!visible) return null;
  return (
    <span
      className="mountain-debug-anchor"
      data-mountain-debug-anchor="true"
      aria-hidden="true"
    >
      <span className="mountain-debug-anchor-dot" />
      <span className="mountain-debug-anchor-label">ANCHOR MINE</span>
    </span>
  );
}

export default function Mountain() {
  return (
    <div
      className="mountain-host"
      data-mountain-host="true"
      {...fieldIsoHostAttrs("mountain")}
    >
      <IsoAnchorMarker objectId="mountain" />
      <MountainDebugAnchor />
      <span className="mountain-art-wrap" aria-hidden="true">
        <img
          className="mountain-field-art"
          data-field-boot-art=""
          src={MOUNTAIN_BOOT_URL}
          alt=""
          draggable={false}
          aria-hidden="true"
          style={mountainFieldArtImageStyle()}
        />
      </span>
    </div>
  );
}
