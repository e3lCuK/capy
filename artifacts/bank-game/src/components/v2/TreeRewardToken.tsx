/**
 * Activity rewards: apple, gold coin, and gear are the low-poly art.
 * Metelka coin stays the flat stone disc.
 */

import appleArtUrl from "@/assets/activity-reward-apple.webp";
import coinArtUrl from "@/assets/activity-reward-coin.webp";
import gearArtUrl from "@/assets/activity-reward-gear.webp";

type Kind = "apple" | "coin" | "gear";
/** Care reward = gold; Metelka / excess reward = stone grey. */
type Tone = "gold" | "stone";

type Props = {
  kind: Kind;
  tone?: Tone;
  className?: string;
};

const STONE_EDGE = "#57534e";
const STROKE = 1.05;
const STONE_COIN_FILL = "#cdc7bf";

export default function TreeRewardToken({
  kind,
  tone = "gold",
  className,
}: Props) {
  if (kind === "gear") {
    return (
      <img
        className={["tree-reward-token", "tree-reward-token--gear", className]
          .filter(Boolean)
          .join(" ")}
        src={gearArtUrl}
        alt=""
        draggable={false}
        data-reward-kind="gear"
      />
    );
  }

  if (kind === "coin" && tone !== "stone") {
    return (
      <img
        className={[
          "tree-reward-token",
          "tree-reward-token--coin",
          className,
        ]
          .filter(Boolean)
          .join(" ")}
        src={coinArtUrl}
        alt=""
        draggable={false}
        data-reward-tone={tone}
      />
    );
  }

  if (kind === "coin") {
    return (
      <svg
        className={[
          "tree-reward-token",
          "tree-reward-token--coin",
          "tree-reward-token--stone",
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
          fill={STONE_COIN_FILL}
          stroke={STONE_EDGE}
          strokeWidth={STROKE}
        />
        <circle
          cx="10"
          cy="10"
          r="5.2"
          fill="none"
          stroke={STONE_EDGE}
          strokeWidth={STROKE}
          opacity="0.55"
        />
      </svg>
    );
  }

  return (
    <img
      className={["tree-reward-token", "tree-reward-token--apple", className]
        .filter(Boolean)
        .join(" ")}
      src={appleArtUrl}
      alt=""
      draggable={false}
      data-reward-kind="apple"
    />
  );
}
