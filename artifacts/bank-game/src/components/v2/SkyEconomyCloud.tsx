/**
 * One sky puff behind the HUD row (chest → flask → energy → activity).
 * White fill, cool-grey rim.
 * Rim is a dilated silhouette (no per-lobe strokes), so nothing shows inside.
 */

import { useId } from "react";

const FILL = "#ffffff";
const EDGE = "#7a8fa0";

type Lobe = { cx: number; cy: number; rx: number; ry: number };

/**
 * Three wide puffs + a soft belly. Few arcs, full width — no mid pinch.
 * viewBox 480×150 so none-stretch stays closer to the HUD box.
 */
const LOBES: Lobe[] = [
  { cx: 240, cy: 88, rx: 200, ry: 46 },
  { cx: 108, cy: 72, rx: 108, ry: 58 },
  { cx: 240, cy: 58, rx: 118, ry: 62 },
  { cx: 372, cy: 72, rx: 108, ry: 58 },
];

export default function SkyEconomyCloud({
  className,
}: {
  className?: string;
}) {
  const rawId = useId();
  const rimId = `v3-sky-cloud-rim-${rawId.replace(/:/g, "")}`;

  return (
    <div
      className={["v3-sky-cloud", className].filter(Boolean).join(" ")}
      data-v3-sky-cloud="true"
      aria-hidden="true"
    >
      <svg
        className="v3-sky-cloud-art"
        viewBox="0 0 480 150"
        preserveAspectRatio="none"
        overflow="visible"
      >
        <defs>
          <filter
            id={rimId}
            x="-10%"
            y="-22%"
            width="120%"
            height="144%"
            data-v3-sky-cloud-rim="true"
          >
            <feMorphology
              in="SourceAlpha"
              operator="dilate"
              radius="1.4"
              result="spread"
            />
            <feFlood floodColor={EDGE} result="rimColor" />
            <feComposite
              in="rimColor"
              in2="spread"
              operator="in"
              result="rim"
            />
            <feMerge>
              <feMergeNode in="rim" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>
        <g filter={`url(#${rimId})`} data-v3-sky-cloud-fill="true">
          {LOBES.map((lobe, i) => (
            <ellipse
              key={i}
              cx={lobe.cx}
              cy={lobe.cy}
              rx={lobe.rx}
              ry={lobe.ry}
              fill={FILL}
            />
          ))}
        </g>
      </svg>
    </div>
  );
}
