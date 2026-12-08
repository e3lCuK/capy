/**
 * One energy cloud per planted field object, in the scaled world.
 * The pin is the same size on every object. Its tip sits just above the art.
 */

import FieldObjectEnergyCloud from "@/components/FieldObjectEnergyCloud";
import type { EnergyOutlineTone } from "@/lib/objectEnergyCloud";

export type FieldEnergyCloudId = "tree" | "warehouse" | "factory" | "dvorishche";

export type FieldEnergyCloudItem = {
  tone: EnergyOutlineTone;
  fillRatio: number;
};

/**
 * Opaque art height above the feet, in field pixels, plus a small gap.
 * The field sprites do not change height between stages, so one lift
 * per object keeps the pin on the canopy at every stage.
 */
const CLOUD_LIFT_PX: Record<FieldEnergyCloudId, number> = {
  tree: 85,
  warehouse: 78,
  factory: 72,
  dvorishche: 59,
};

const CLOUD_IDS: readonly FieldEnergyCloudId[] = [
  "tree",
  "warehouse",
  "factory",
  "dvorishche",
];

export default function FieldObjectEnergyCloudLayer({
  hiddenIds = [],
  clouds,
}: {
  hiddenIds?: readonly string[];
  /** Absent while the tutorial owns the field. Null hides that object. */
  clouds?: Partial<Record<FieldEnergyCloudId, FieldEnergyCloudItem | null>>;
}) {
  if (!clouds) return null;
  const hidden = new Set(hiddenIds);
  return (
    <div
      className="field-object-energy-cloud-layer"
      data-field-object-energy-cloud-layer="true"
      aria-hidden="true"
    >
      {CLOUD_IDS.map((id) => {
        const item = clouds[id];
        if (!item || hidden.has(id)) return null;
        return (
          <div
            key={id}
            className="field-object-energy-cloud-seat"
            data-object-energy-cloud-seat={id}
            style={{
              left: `calc(var(--field-world-${id}-x) - var(--field-camera-x))`,
              bottom: `calc(var(--field-iso-${id}-bottom) + var(--field-world-y-shift) + ${CLOUD_LIFT_PX[id]}px)`,
            }}
          >
            <FieldObjectEnergyCloud tone={item.tone} fillRatio={item.fillRatio} />
          </div>
        );
      })}
    </div>
  );
}
