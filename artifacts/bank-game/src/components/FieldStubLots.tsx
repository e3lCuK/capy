/**
 * Locked-lot stubs behind farm sprites. Decorative only.
 */

import stubLotUrl from "@/assets/stub-lot-field.webp";

export const FIELD_STUB_BOOT_URL = stubLotUrl;
import IsoAnchorMarker from "@/components/IsoAnchorMarker";
import { capyStubIsReplaced } from "@/lib/capyEnclosure";
import { FIELD_STUB_SEATS } from "@/lib/fieldStubs";
import { stubLotFieldArtImageStyle } from "@/lib/stubLotFieldArt";
import { cellCenter, worldPointToCss } from "@/lib/isoGrid";

export default function FieldStubLots() {
  return (
    <div
      className="field-stub-layer"
      data-field-stub-layer="true"
      aria-hidden="true"
    >
      {FIELD_STUB_SEATS.filter((seat) => !capyStubIsReplaced(seat)).map((seat, index) => {
        const css = worldPointToCss(cellCenter(seat.cellX, seat.cellY));
        return (
          <div
            key={`${seat.cellX},${seat.cellY}`}
            className="field-stub-host"
            data-field-stub="true"
            data-iso-cell-x={seat.cellX}
            data-iso-cell-y={seat.cellY}
            style={{ left: css.left, bottom: css.bottom }}
          >
            <img
              className="field-stub-art"
              data-field-boot-art=""
              data-grid-platform="true"
              src={FIELD_STUB_BOOT_URL}
              alt=""
              draggable={false}
              style={stubLotFieldArtImageStyle()}
            />
            <IsoAnchorMarker
              cellX={seat.cellX}
              cellY={seat.cellY}
              index={index + 1}
              kind="stub"
            />
          </div>
        );
      })}
    </div>
  );
}
