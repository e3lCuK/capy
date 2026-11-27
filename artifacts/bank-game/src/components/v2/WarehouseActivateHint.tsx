/**
 * The care hint sits under the gear progress. Clearing it used to pull
 * the activate button up. The sizer keeps that line in the layout.
 * A hidden hint is aria-hidden so it is not announced.
 */

import { useRef } from "react";
import { V3_CARE_NEED_SECONDS_HINT } from "@/lib/v3CareClient";

type Props = {
  hint: string | null;
};

export default function WarehouseActivateHint({ hint }: Props) {
  const reserveRef = useRef(V3_CARE_NEED_SECONDS_HINT);
  if (hint) reserveRef.current = hint;
  const hidden = hint == null;
  return (
    <span
      className="warehouse-window-activate-hint"
      data-warehouse-activate-hint="true"
      data-warehouse-activate-hint-hidden={hidden ? "true" : "false"}
      aria-hidden={hidden ? true : undefined}
    >
      <span className="warehouse-window-activate-hint-sizer" aria-hidden="true">
        {hint ?? reserveRef.current}
      </span>
      {hint ? (
        <span className="warehouse-window-activate-hint-text" role="status">
          {hint}
        </span>
      ) : null}
    </span>
  );
}
