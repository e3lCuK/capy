/**
 * Decorative stumps on free grass. Does not move farm objects,
 * stubs, paths, lanterns, or logs.
 */

import stumpUrl from "@/assets/field-stump.webp";

export const FIELD_STUMP_BOOT_URL = stumpUrl;
import IsoAnchorMarker from "@/components/IsoAnchorMarker";
import { fieldStumpArtStyle } from "@/lib/fieldStumpArt";
import {
  FIELD_STUMP_SCALE,
  fieldStumpSortZ,
  generateFieldStumpSeats,
} from "@/lib/fieldStumps";
import { cellCenter, worldPointToCss } from "@/lib/isoGrid";
import { useMemo } from "react";

export default function FieldStumps() {
  const seats = useMemo(() => generateFieldStumpSeats(), []);

  return (
    <div
      className="field-stump-layer"
      data-field-stump-layer="true"
      aria-hidden="true"
    >
      {seats.map((seat, index) => {
        const css = worldPointToCss(cellCenter(seat.cellX, seat.cellY));
        return (
          <div
            key={`${seat.cellX},${seat.cellY}`}
            className="field-stump-host"
            data-field-stump="true"
            data-iso-cell-x={seat.cellX}
            data-iso-cell-y={seat.cellY}
            style={{
              left: css.left,
              bottom: css.bottom,
              zIndex: fieldStumpSortZ(seat.cellX, seat.cellY),
            }}
          >
            <img
              className="field-stump-art"
              data-field-boot-art=""
              src={FIELD_STUMP_BOOT_URL}
              alt=""
              draggable={false}
              aria-hidden="true"
              style={fieldStumpArtStyle(FIELD_STUMP_SCALE, seat.flip)}
            />
            <IsoAnchorMarker
              cellX={seat.cellX}
              cellY={seat.cellY}
              index={index + 1}
              kind="stump"
            />
          </div>
        );
      })}
    </div>
  );
}
