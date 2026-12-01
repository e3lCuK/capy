/**
 * Compact capital counter on a field object (tree / warehouse / factory / vault).
 */

import objectCapitalBannerUrl from "@/assets/object-capital-banner.webp";

export const FIELD_OBJECT_CAPITAL_BOOT_URL = objectCapitalBannerUrl;
import { formatFarmCapitalAmount } from "@/lib/farmCapital";

type Props = {
  amount: number;
};

export default function FieldObjectCapital({ amount }: Props) {
  return (
    <span
      className="field-object-capital"
      data-field-object-capital="true"
      aria-hidden="true"
    >
      <img
        className="field-object-capital-art"
        data-field-boot-art=""
        src={FIELD_OBJECT_CAPITAL_BOOT_URL}
        alt=""
        draggable={false}
      />
      <span className="field-caption-value">
        {formatFarmCapitalAmount(amount)}
      </span>
    </span>
  );
}
