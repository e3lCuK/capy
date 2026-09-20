/**
 * Match-3 tile silhouettes: chestnut granules (tutorial Care) and
 * filled cogs (warehouse). Fill is a single flat color.
 */

type Props = {
  size?: number;
  className?: string;
  color?: string;
};

export default function FertilizerGranuleIcon({
  size = 36,
  className,
  color = "currentColor",
}: Props) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
      style={{ display: "block", overflow: "visible" }}
    >
      {/* Sharp tip → wide belly → gently flattened base */}
      <path
        fill={color}
        d="M12 1.4
           C13.1 3.8 15.8 6.6 17.4 9.8
           C19.2 13.4 19.85 16.7 18.35 19.15
           C16.95 21.4 14.55 22.55 12 22.55
           C9.45 22.55 7.05 21.4 5.65 19.15
           C4.15 16.7 4.8 13.4 6.6 9.8
           C8.2 6.6 10.9 3.8 12 1.4Z"
      />
    </svg>
  );
}

const GEAR_TILE_D = (() => {
  const teeth = 8;
  const cx = 12;
  const cy = 12;
  const outer = 10.6;
  const inner = 7.05;
  const hole = 3.05;
  const step = (Math.PI * 2) / teeth;
  const halfTooth = step * 0.18;
  const pts: string[] = [];
  for (let i = 0; i < teeth; i += 1) {
    const a = -Math.PI / 2 + i * step;
    const a0 = a - step / 2 + 0.06;
    const a1 = a - halfTooth;
    const a2 = a + halfTooth;
    const a3 = a + step / 2 - 0.06;
    const polar = (r: number, ang: number) =>
      `${(cx + r * Math.cos(ang)).toFixed(2)} ${(cy + r * Math.sin(ang)).toFixed(2)}`;
    pts.push(
      `${i === 0 ? "M" : "L"}${polar(inner, a0)} L${polar(outer, a1)} L${polar(outer, a2)} L${polar(inner, a3)}`,
    );
  }
  pts.push("Z");
  pts.push(
    `M${(cx + hole).toFixed(2)} ${cy.toFixed(2)} A${hole} ${hole} 0 1 0 ${(cx - hole).toFixed(2)} ${cy.toFixed(2)} A${hole} ${hole} 0 1 0 ${(cx + hole).toFixed(2)} ${cy.toFixed(2)} Z`,
  );
  return pts.join(" ");
})();

/** Flat filled cog for the warehouse match-3. */
export function GearTileIcon({
  size = 36,
  className,
  color = "currentColor",
}: Props) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
      data-gear-tile="true"
      style={{ display: "block", overflow: "visible" }}
    >
      <path fill={color} fillRule="evenodd" d={GEAR_TILE_D} />
    </svg>
  );
}
