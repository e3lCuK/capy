/**
 * Seeded lantern props on free grass beside the path network.
 * Does not move farm objects, stubs, or path cells.
 */

import lanternUrl from "@/assets/field-lantern.webp";

export const FIELD_LANTERN_BOOT_URL = lanternUrl;
import IsoAnchorMarker from "@/components/IsoAnchorMarker";
import { fieldLanternArtStyle } from "@/lib/fieldLanternArt";
import {
  FIELD_LANTERN_SCALE,
  fieldLanternSortZ,
  generateFieldLanternSeats,
} from "@/lib/fieldLanterns";
import { cellCenter, worldPointToCss } from "@/lib/isoGrid";
import { useMemo } from "react";

export default function FieldLanterns() {
  const seats = useMemo(() => generateFieldLanternSeats(), []);
  const art = fieldLanternArtStyle(FIELD_LANTERN_SCALE);

  return (
    <div
      className="field-lantern-layer"
      data-field-lantern-layer="true"
      aria-hidden="true"
    >
      {seats.map((seat, index) => {
        const css = worldPointToCss(cellCenter(seat.cellX, seat.cellY));
        return (
          <div
            key={`${seat.cellX},${seat.cellY}`}
            className="field-lantern-host"
            data-field-lantern="true"
            data-iso-cell-x={seat.cellX}
            data-iso-cell-y={seat.cellY}
            style={{
              left: css.left,
              bottom: css.bottom,
              zIndex: fieldLanternSortZ(seat.cellX, seat.cellY),
            }}
          >
            <img
              className="field-lantern-art"
              data-field-boot-art=""
              src={FIELD_LANTERN_BOOT_URL}
              alt=""
              draggable={false}
              aria-hidden="true"
              style={art}
            />
            <IsoAnchorMarker
              cellX={seat.cellX}
              cellY={seat.cellY}
              index={index + 1}
              kind="lantern"
            />
          </div>
        );
      })}
    </div>
  );
}
