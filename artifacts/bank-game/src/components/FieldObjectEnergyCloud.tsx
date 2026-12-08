/**
 * Stored-energy mark above a field object.
 * The beige pin stays as drawn. Only the groove, the pointer, and the bolt
 * take the tone. The fill starts at 12 o'clock and runs clockwise. The
 * pointer is the same sweep, so at half the stock its right half is colored
 * and the rest fills as the sweep passes the bottom.
 */

import { useId } from "react";
import cloudUrl from "@/assets/field-energy-cloud.webp";
import boltGoldUrl from "@/assets/field-energy-bolt-gold.webp";
import boltRedUrl from "@/assets/field-energy-bolt-red.webp";
import boltGrayUrl from "@/assets/field-energy-bolt-gray.webp";
import type { EnergyOutlineTone } from "@/lib/objectEnergyCloud";

/** Groove and pointer of field-energy-cloud.webp, in that file's pixels. */
export const FIELD_ENERGY_CLOUD_RING = {
  viewWidth: 788,
  viewHeight: 926,
  cx: 394,
  cy: 384,
  r: 294,
  stroke: 52,
} as const;

/**
 * Pie that covers the groove and the pointer tip. The mask, not this
 * circle, decides which pixels are visible. Its dash is the clockwise sweep.
 */
export const FIELD_ENERGY_CLOUD_SWEEP = {
  radius: 260,
  width: 520,
} as const;

/** Inner face of the pointer. Symmetric about the groove center. */
export const FIELD_ENERGY_CLOUD_POINTER = [
  [324, 676],
  [464, 676],
  [394, 888],
] as const;

export const FIELD_ENERGY_CLOUD_COLORS: Record<EnergyOutlineTone, string> = {
  gold: "#f8c018",
  red: "#ef4444",
  gray: "#8e929a",
};

const BOLT_URL: Record<EnergyOutlineTone, string> = {
  gold: boltGoldUrl,
  red: boltRedUrl,
  gray: boltGrayUrl,
};

export type FieldObjectEnergyCloudProps = {
  tone: EnergyOutlineTone;
  /** 0…1. Stock divided by that object's energy ceiling. */
  fillRatio: number;
};

export function fieldEnergyCloudRingOffset(fillRatio: number): {
  circumference: number;
  dashOffset: number;
} {
  const circumference = 2 * Math.PI * FIELD_ENERGY_CLOUD_SWEEP.radius;
  const fill = Math.min(1, Math.max(0, Number(fillRatio) || 0));
  return {
    circumference,
    dashOffset: circumference * (1 - fill),
  };
}

export default function FieldObjectEnergyCloud({
  tone,
  fillRatio,
}: FieldObjectEnergyCloudProps) {
  const ring = FIELD_ENERGY_CLOUD_RING;
  const sweep = FIELD_ENERGY_CLOUD_SWEEP;
  const { circumference, dashOffset } = fieldEnergyCloudRingOffset(fillRatio);
  const maskId = `energy-cloud-${useId().replace(/:/g, "")}`;
  const outer = ring.r + ring.stroke / 2;
  const inner = ring.r - ring.stroke / 2;
  const pointer = FIELD_ENERGY_CLOUD_POINTER.map(([x, y]) => `${x},${y}`).join(" ");
  return (
    <span
      className="field-object-energy-cloud"
      data-object-energy-cloud="true"
      data-energy-tone={tone}
      data-energy-fill={Math.min(1, Math.max(0, Number(fillRatio) || 0)).toFixed(4)}
    >
      <img
        className="field-object-energy-cloud-art"
        src={cloudUrl}
        alt=""
        draggable={false}
      />
      <svg
        className="field-object-energy-cloud-ring"
        viewBox={`0 0 ${ring.viewWidth} ${ring.viewHeight}`}
        aria-hidden="true"
      >
        <defs>
          <mask
            id={maskId}
            maskUnits="userSpaceOnUse"
            maskContentUnits="userSpaceOnUse"
            x="0"
            y="0"
            width={ring.viewWidth}
            height={ring.viewHeight}
          >
            <rect width={ring.viewWidth} height={ring.viewHeight} fill="black" />
            <circle cx={ring.cx} cy={ring.cy} r={outer} fill="white" />
            <circle cx={ring.cx} cy={ring.cy} r={inner} fill="black" />
            <polygon points={pointer} fill="white" />
          </mask>
        </defs>
        <g mask={`url(#${maskId})`}>
          <circle
            cx={ring.cx}
            cy={ring.cy}
            r={sweep.radius}
            fill="none"
            stroke={FIELD_ENERGY_CLOUD_COLORS[tone]}
            strokeWidth={sweep.width}
            strokeLinecap="butt"
            strokeDasharray={`${circumference} ${circumference}`}
            strokeDashoffset={dashOffset}
            transform={`rotate(-90 ${ring.cx} ${ring.cy})`}
          />
        </g>
      </svg>
      <img
        className="field-object-energy-cloud-bolt"
        src={BOLT_URL[tone]}
        alt=""
        draggable={false}
      />
    </span>
  );
}
