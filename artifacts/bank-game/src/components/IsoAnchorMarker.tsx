/**
 * Debug-only: dot + cell label at a ground anchor.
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
  cellX: cellXProp,
  cellY: cellYProp,
  index,
  kind,
}: {
  objectId?: FieldIsoObjectId;
  cellX?: number;
  cellY?: number;
  index?: number;
  kind?: "stub" | "lantern" | "log" | "stump" | "grove" | "rock" | "fence" | "grass";
}) {
  const visible = useSyncExternalStore(
    subscribeIsoGridVisible,
    isIsoGridVisible,
    isIsoGridVisible,
  );
  if (!visible) return null;
  const cellX =
    objectId != null ? FIELD_ISO_OBJECTS[objectId].cellX : cellXProp;
  const cellY =
    objectId != null ? FIELD_ISO_OBJECTS[objectId].cellY : cellYProp;
  if (cellX == null || cellY == null) return null;
  const label =
    index != null ? `${cellX},${cellY} (${index})` : `${cellX},${cellY}`;
  return (
    <span
      className="iso-anchor-marker"
      data-iso-anchor-marker="true"
      data-iso-anchor-object={objectId}
      data-iso-anchor-kind={kind}
      data-iso-anchor-index={index}
      aria-hidden="true"
    >
      <span className="iso-anchor-marker-dot" />
      <span className="iso-anchor-marker-label">{label}</span>
    </span>
  );
}
