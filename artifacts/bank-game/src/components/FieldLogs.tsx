/**
 * Decorative log piles on free grass. Does not move farm objects,
 * stubs, paths, or lanterns.
 */

import logsUrl from "@/assets/field-logs.webp";

export const FIELD_LOG_BOOT_URL = logsUrl;
import IsoAnchorMarker from "@/components/IsoAnchorMarker";
import { fieldLogArtStyle } from "@/lib/fieldLogArt";
import {
  FIELD_LOG_SCALE,
  fieldLogSortZ,
  generateFieldLogSeats,
} from "@/lib/fieldLogs";
import { cellCenter, worldPointToCss } from "@/lib/isoGrid";
import { useMemo } from "react";

export default function FieldLogs() {
  const seats = useMemo(() => generateFieldLogSeats(), []);

  return (
    <div
      className="field-log-layer"
      data-field-log-layer="true"
      aria-hidden="true"
    >
      {seats.map((seat, index) => {
        const css = worldPointToCss(cellCenter(seat.cellX, seat.cellY));
        return (
          <div
            key={`${seat.cellX},${seat.cellY}`}
            className="field-log-host"
            data-field-log="true"
            data-iso-cell-x={seat.cellX}
            data-iso-cell-y={seat.cellY}
            style={{
              left: css.left,
              bottom: css.bottom,
              zIndex: fieldLogSortZ(seat.cellX, seat.cellY),
            }}
          >
            <img
              className="field-log-art"
              data-field-boot-art=""
              src={FIELD_LOG_BOOT_URL}
              alt=""
              draggable={false}
              aria-hidden="true"
              style={fieldLogArtStyle(
                FIELD_LOG_SCALE,
                seat.flip,
                seat.rotateDeg,
              )}
            />
            <IsoAnchorMarker
              cellX={seat.cellX}
              cellY={seat.cellY}
              index={index + 1}
              kind="log"
            />
          </div>
        );
      })}
    </div>
  );
}
