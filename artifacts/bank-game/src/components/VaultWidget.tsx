/**
 * Permanent vault (safe) on the play field, in front of the tree.
 * Holds starting capital until the tutorial drag-to-chest transfer.
 * Field art: isometric raster; HUD / help still use VaultSafeIcon.
 */

import { useRef, useState } from "react";
import { motion } from "framer-motion";
import vaultFieldUrl from "@/assets/vault-field.webp";

export const VAULT_FIELD_BOOT_URL = vaultFieldUrl;
import { tileCenterInBox } from "@/lib/isoTilePlatform";
import { vaultFieldArtImageStyle } from "@/lib/vaultFieldArt";

/** Same gold as flask rim / capital face. */
const FLASK_GOLD = "#c9920a";
/** Same rim weight as LevelWidget diamond outline. */
const SW = 1.05;
const SHELL = "rgba(255, 248, 236, 0.92)";

type Props = {
  /** Capital still in the vault (not yet in play). */
  vaultBalance: number;
  /**
   * Total deposit the player chose — denominator of `unused/total`.
   * e.g. unused 0 + total 100000 → `0/100к`.
   */
  totalCapital?: number;
  /** Tutorial capital-transfer step only. */
  dragEnabled?: boolean;
  dragging?: boolean;
  onDragActiveChange?: (active: boolean) => void;
  /** Called when drag ends over the chest clasp (or miss — still transfer). */
  onTransfer?: () => void;
  /** Opens the vault field mode (capital map). Hidden while dragging. */
  onClick?: () => void;
};

/** Compact amounts — 100000 → "100к". */
export function formatVaultAmount(n: number): string {
  if (!Number.isFinite(n) || n <= 0) return "0";
  if (n >= 1000) {
    return `${Math.round(n / 1000)}к`;
  }
  return String(Math.round(n));
}

/**
 * `unused/total` — unused = still in vault; total = chosen deposit.
 * Before transfer: `100к/100к`. After: `0/100к`.
 */
export function formatVaultChestLabel(
  unusedCapital: number,
  totalCapital: number,
): string {
  return `${formatVaultAmount(unusedCapital)}/${formatVaultAmount(totalCapital)}`;
}

/**
 * Outline safe — same silhouette as the field vault (body, dial, handle, feet).
 * Lucide stroke language for the vault cloud cell and the help button.
 */
export function VaultSafeIcon({
  size = 16,
  strokeWidth = 2.25,
}: {
  size?: number;
  strokeWidth?: number;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      data-vault-safe-icon="true"
      style={{ display: "block", overflow: "visible" }}
    >
      <rect
        x="3.5"
        y="4"
        width="17"
        height="13.5"
        rx="2"
        stroke="currentColor"
        strokeWidth={strokeWidth}
        strokeLinejoin="round"
      />
      <circle
        cx="9.4"
        cy="10.8"
        r="3.1"
        stroke="currentColor"
        strokeWidth={strokeWidth}
      />
      <circle cx="9.4" cy="10.8" r="0.85" fill="currentColor" />
      <circle
        cx="16.1"
        cy="10.8"
        r="2.15"
        stroke="currentColor"
        strokeWidth={strokeWidth}
      />
      <path
        d="M16.1 8.3v5"
        stroke="currentColor"
        strokeWidth={strokeWidth}
        strokeLinecap="round"
      />
      <path
        d="M6.4 17.5v2.2"
        stroke="currentColor"
        strokeWidth={strokeWidth}
        strokeLinecap="round"
      />
      <path
        d="M17.6 17.5v2.2"
        stroke="currentColor"
        strokeWidth={strokeWidth}
        strokeLinecap="round"
      />
    </svg>
  );
}

function VaultFieldArt() {
  return (
    <>
      <img
        className="vault-field-art"
        data-field-boot-art=""
        src={VAULT_FIELD_BOOT_URL}
        alt=""
        draggable={false}
        aria-hidden="true"
        style={vaultFieldArtImageStyle(tileCenterInBox("vault") ?? undefined)}
      />
    </>
  );
}

function WalletGlyph({ size = 28 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <rect
        x="2.5"
        y="6"
        width="19"
        height="13"
        rx="2.5"
        fill={SHELL}
        stroke={FLASK_GOLD}
        strokeWidth={SW}
        vectorEffect="non-scaling-stroke"
      />
      <path
        d="M2.5 10h19"
        stroke={FLASK_GOLD}
        strokeWidth={SW}
        vectorEffect="non-scaling-stroke"
      />
      <circle cx="16.5" cy="14.5" r="1.6" fill={FLASK_GOLD} />
    </svg>
  );
}

export default function VaultWidget({
  vaultBalance,
  totalCapital = 0,
  dragEnabled = false,
  onDragActiveChange,
  onTransfer,
  onClick,
}: Props) {
  const [dragging, setDragging] = useState(false);
  const dragLockRef = useRef(false);
  const lastPointRef = useRef<{ x: number; y: number } | null>(null);
  const unused = Math.max(0, Number(vaultBalance) || 0);
  const total = Math.max(unused, Number(totalCapital) || 0);
  const canDrag = dragEnabled && unused > 0 && !!onTransfer;
  const canOpen = !!onClick && !canDrag;

  const badge = <VaultFieldArt />;

  return (
    <div
      className={`vault-badge-wrap${canDrag ? " vault-badge-wrap--draggable" : ""}${
        dragging ? " vault-badge-wrap--dragging" : ""
      }${canOpen ? " vault-badge-wrap--open" : ""}`}
      data-vault-widget="true"
      data-vault-drag-enabled={canDrag ? "true" : "false"}
    >
      {canOpen ? (
        <button
          type="button"
          className="vault-badge vault-badge--open"
          data-testid="vault-open"
          aria-label="Сейф"
          title="Распределение капитала"
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            onClick?.();
          }}
        >
          {badge}
        </button>
      ) : (
        <div
          className="vault-badge"
          aria-hidden={canDrag ? undefined : true}
          title={`Не в игре ${formatVaultAmount(unused)} / всего ${formatVaultAmount(total)}`}
        >
          {badge}
        </div>
      )}

      {canDrag ? (
        <>
          {dragging ? (
            <div className="vault-drag-ghost" aria-hidden="true">
              <WalletGlyph size={26} />
            </div>
          ) : null}
          <motion.div
            role="button"
            tabIndex={0}
            aria-label="Перенесите капитал — перетащите кошелёк в сундук"
            className={`vault-drag-token${dragging ? " vault-drag-token--dragging" : ""}`}
            data-vault-drag-token="true"
            drag
            dragMomentum={false}
            dragElastic={0}
            dragSnapToOrigin={false}
            whileDrag={{ scale: 1.08, zIndex: 80, cursor: "grabbing" }}
            onDragStart={() => {
              if (dragLockRef.current) return;
              dragLockRef.current = true;
              setDragging(true);
              onDragActiveChange?.(true);
            }}
            onDrag={(_, info) => {
              lastPointRef.current = {
                x: info.point.x,
                y: info.point.y,
              };
            }}
            onDragEnd={() => {
              setDragging(false);
              onDragActiveChange?.(false);
              dragLockRef.current = false;
              lastPointRef.current = null;
              // Miss still credits — same as Care coin UX.
              onTransfer?.();
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                onTransfer?.();
              }
            }}
          >
            <WalletGlyph size={dragging ? 28 : 26} />
          </motion.div>
        </>
      ) : null}
    </div>
  );
}
