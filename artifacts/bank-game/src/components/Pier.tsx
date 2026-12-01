/**
 * Decorative pier planted on the WORLD bottom-left corner.
 * Screen = world − camera. Not pinned to the browser corner.
 */

import pierFieldUrl from "@/assets/pier-field.webp";

export const PIER_BOOT_URL = pierFieldUrl;
import IsoAnchorMarker from "@/components/IsoAnchorMarker";
import { pierFieldArtImageStyle } from "@/lib/pierFieldArt";
import { fieldIsoHostAttrs } from "@/lib/fieldIsoObjects";

export default function Pier() {
  return (
    <div
      className="pier-host"
      data-pier-host="true"
      {...fieldIsoHostAttrs("pier")}
    >
      <IsoAnchorMarker objectId="pier" />
      <span className="pier-art-wrap" aria-hidden="true">
        <img
          className="pier-field-art"
          data-field-boot-art=""
          src={PIER_BOOT_URL}
          alt=""
          draggable={false}
          aria-hidden="true"
          style={pierFieldArtImageStyle()}
        />
      </span>
    </div>
  );
}
