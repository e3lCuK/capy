/**
 * Care / Metelka / warehouse collectible — flat fill + thin outline
 * (same language as basket apples / wood chrome).
 */

type Kind = "apple" | "coin" | "gear";
/** Care reward = gold; Metelka / excess reward = stone grey. */
type Tone = "gold" | "stone";

type Props = {
  kind: Kind;
  tone?: Tone;
  className?: string;
};

const WOOD = "#5c3a1a";
const STONE_EDGE = "#57534e";
const LEAF = "#2f5c0e";
/** Cool steel — not Metelka stone `#cdc7bf` / `#57534e`, not coin gold. */
const GEAR_STEEL = "#7a8490";
const STROKE = 1.05;
const COIN_FILL: Record<Tone, string> = {
  gold: "#f0b429",
  stone: "#cdc7bf",
};

/** 8-tooth cog in the same 20×20 box as the coin (outer ~r=8). */
const GEAR_BODY_D =
  "M8.63 4.52L8.91 2.23L11.09 2.23L11.37 4.52L12.91 5.16L14.72 3.73L16.27 5.28L14.84 7.09L15.48 8.63L17.77 8.91L17.77 11.09L15.48 11.37L14.84 12.91L16.27 14.72L14.72 16.27L12.91 14.84L11.37 15.48L11.09 17.77L8.91 17.77L8.63 15.48L7.09 14.84L5.28 16.27L3.73 14.72L5.16 12.91L4.52 11.37L2.23 11.09L2.23 8.91L4.52 8.63L5.16 7.09L3.73 5.28L5.28 3.73L7.09 5.16Z";
/** Even-odd hole so the hub is empty against the field. */
const GEAR_HOLE_D =
  "M10 10m-3.2 0a3.2 3.2 0 1 1 6.4 0a3.2 3.2 0 1 1-6.4 0";

export default function TreeRewardToken({
  kind,
  tone = "gold",
  className,
}: Props) {
  if (kind === "gear") {
    return (
      <svg
        className={["tree-reward-token", "tree-reward-token--gear", className]
          .filter(Boolean)
          .join(" ")}
        viewBox="0 0 20 20"
        width="100%"
        height="100%"
        aria-hidden="true"
        focusable="false"
        data-reward-kind="gear"
      >
        <path
          fillRule="evenodd"
          d={`${GEAR_BODY_D}${GEAR_HOLE_D}`}
          fill={GEAR_STEEL}
          stroke={WOOD}
          strokeWidth={STROKE}
          strokeLinejoin="round"
        />
        <circle
          cx="10"
          cy="10"
          r="5.2"
          fill="none"
          stroke={WOOD}
          strokeWidth={STROKE}
          opacity="0.55"
        />
      </svg>
    );
  }

  if (kind === "coin") {
    const edge = tone === "stone" ? STONE_EDGE : WOOD;
    return (
      <svg
        className={[
          "tree-reward-token",
          "tree-reward-token--coin",
          tone === "stone" ? "tree-reward-token--stone" : "",
          className,
        ]
          .filter(Boolean)
          .join(" ")}
        viewBox="0 0 20 20"
        width="100%"
        height="100%"
        aria-hidden="true"
        focusable="false"
        data-reward-tone={tone}
      >
        <circle
          cx="10"
          cy="10"
          r="8"
          fill={COIN_FILL[tone]}
          stroke={edge}
          strokeWidth={STROKE}
        />
        <circle
          cx="10"
          cy="10"
          r="5.2"
          fill="none"
          stroke={edge}
          strokeWidth={STROKE}
          opacity="0.55"
        />
      </svg>
    );
  }

  return (
    <svg
      className={["tree-reward-token", "tree-reward-token--apple", className]
        .filter(Boolean)
        .join(" ")}
      viewBox="0 0 20 20"
      width="100%"
      height="100%"
      aria-hidden="true"
      focusable="false"
    >
      <circle
        cx="10"
        cy="11"
        r="7.2"
        fill="#c0392b"
        stroke={WOOD}
        strokeWidth={STROKE}
      />
      <path
        d="M10 4.5 Q11.1 3 12.6 2.6"
        fill="none"
        stroke={LEAF}
        strokeWidth={STROKE}
        strokeLinecap="round"
      />
    </svg>
  );
}
