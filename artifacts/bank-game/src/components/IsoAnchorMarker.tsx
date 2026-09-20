/**
 * Debug-only: dot + cell label at an object's ground anchor.
 * Visible only while the isometric grid overlay is on.
 */

import { useSyncExternalStore } from "react";
import {
  FIELD_ISO_OBJECTS,
  type FieldIsoObjectId,
} from "@/lib/fieldIsoObjects";
import {
  isIsoGridVisible,
  subscribeIsoGridVisible,
} from "@/lib/isoGridDebug";

export default function IsoAnchorMarker({
  objectId,
}: {
  objectId: FieldIsoObjectId;
}) {
  const visible = useSyncExternalStore(
    subscribeIsoGridVisible,
    isIsoGridVisible,
    isIsoGridVisible,
  );
  if (!visible) return null;
  const { cellX, cellY } = FIELD_ISO_OBJECTS[objectId];
  return (
    <span
      className="iso-anchor-marker"
      data-iso-anchor-marker="true"
      data-iso-anchor-object={objectId}
      aria-hidden="true"
    >
      <span className="iso-anchor-marker-dot" />
      <span className="iso-anchor-marker-label">
        {cellX},{cellY}
      </span>
    </span>
  );
}
