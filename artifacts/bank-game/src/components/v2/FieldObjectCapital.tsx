/**
 * Compact capital counter on a field object (tree / warehouse / factory).
 */

import { formatFarmCapitalAmount } from "@/lib/farmCapital";

type Props = {
  amount: number;
};

export default function FieldObjectCapital({ amount }: Props) {
  return (
    <span
      className="field-caption-badge field-object-capital"
      data-field-object-capital="true"
      aria-hidden="true"
    >
      <span className="field-caption-value">
        {formatFarmCapitalAmount(amount)}
      </span>
    </span>
  );
}
