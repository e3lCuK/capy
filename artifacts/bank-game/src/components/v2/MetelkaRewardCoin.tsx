/**
 * Metelka pending reward coin — same click-to-collect as Care reward coin
 * (`tree-apple` + `tree-apple-coin` + TreeRewardToken). Claim on click.
 */

import { motion } from "framer-motion";
import TreeRewardToken from "@/components/v2/TreeRewardToken";
import {
  WAREHOUSE_REWARD_DROP_S,
  WAREHOUSE_REWARD_DROP_Y,
  warehouseRewardTokenOffset,
} from "@/lib/warehouse";

type Props = {
  /** Tree overlay size — same as Care apples overlay (STAGE_DIMS). */
  overlayWidth?: number;
  overlayHeight?: number;
  /** Coin slot on the tree (Care uses index 3 of APPLE_POSITIONS). */
  xPct?: number;
  yPct?: number;
  /** Pixel radius — Care coin uses Math.round(APPLE_SIZES[stage] * 1.3). */
  radius: number;
  claiming: boolean;
  disabled?: boolean;
  error?: string | null;
  /** Credit / API claim — called on click. */
  onClaim: () => void;
  /** Yard icon: sit in the dvorishche coin slot, not on the tree. */
  placement?: "tree" | "dvorishche";
  /** Viewport-adjusted flight into the field vault, in the coin's local px. */
  flyTo?: { x: number; y: number } | null;
};

export default function MetelkaRewardCoin({
  overlayWidth = 40,
  overlayHeight = 40,
  xPct = 50,
  yPct = 50,
  radius,
  claiming,
  disabled = false,
  error = null,
  onClaim,
  placement = "tree",
  flyTo = null,
}: Props) {
  const busy = claiming || disabled;
  const onYard = placement === "dvorishche";

  const yardPos = warehouseRewardTokenOffset({
    kind: "coin",
    paired: true,
    radius,
  });
  const tokenStyle = onYard
    ? {
        width: radius * 2,
        height: radius * 2,
        left: yardPos.left + 10,
        top: yardPos.top,
        marginLeft: yardPos.marginLeft,
        marginTop: yardPos.topMargin,
      }
    : {
        width: radius * 2,
        height: radius * 2,
        left: `${xPct}%`,
        top: `${yPct}%`,
        marginLeft: -radius,
        marginTop: -radius,
      };

  return (
    <>
      <div
        className="tree-apples-overlay tree-apples-overlay-active"
        data-metelka-reward-coin="true"
        data-metelka-reward-placement={placement}
        data-metelka-reward-claiming={claiming ? "true" : "false"}
        style={
          onYard
            ? { width: radius * 2, height: radius * 2 }
            : { width: overlayWidth, height: overlayHeight }
        }
      >
        <motion.div
          role="button"
          tabIndex={busy ? -1 : 0}
          aria-label="Забрать награду Метёлки"
          aria-busy={claiming || undefined}
          data-metelka-reward-coin-btn="true"
          className="tree-apple tree-apple-pending warehouse-reward-drop tree-apple-coin"
          whileTap={busy ? undefined : { scale: 1.12 }}
          onClick={() => {
            if (busy) return;
            onClaim();
          }}
          onKeyDown={(e) => {
            if (busy) return;
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              onClaim();
            }
          }}
          initial={{ opacity: 1, y: WAREHOUSE_REWARD_DROP_Y }}
          animate={{ opacity: 1, y: 0 }}
          exit={{
            opacity: 0,
            scale: 0.2,
            x: onYard ? 0 : (flyTo?.x ?? 0),
            y: onYard ? -56 : (flyTo?.y ?? 120),
            transition: { duration: 0.42, ease: "easeIn" },
          }}
          transition={{
            duration: WAREHOUSE_REWARD_DROP_S,
            ease: [0.22, 0.8, 0.36, 1],
          }}
          style={{
            ...tokenStyle,
            pointerEvents: busy ? "none" : "all",
          }}
        >
          <TreeRewardToken kind="coin" />
        </motion.div>
      </div>
      {error ? (
        <p className="metelka-reward-coin-error" role="alert">
          {error}
        </p>
      ) : null}
    </>
  );
}
