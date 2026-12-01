import type { ButtonHTMLAttributes } from "react";
import HudNoticeOutline from "@/components/HudNoticeOutline";

type HudIconButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  artUrl: string;
  notice?: boolean;
};

/** Shared plate for both HUD columns. Size, hit box, and rest state live in `.hud-icon-btn`. */
export default function HudIconButton({
  artUrl,
  notice = false,
  className,
  type = "button",
  ...rest
}: HudIconButtonProps) {
  return (
    <button
      type={type}
      className={className ? `hud-icon-btn ${className}` : "hud-icon-btn"}
      {...rest}
    >
      <img className="game-hud-art" src={artUrl} alt="" draggable={false} />
      {notice ? <HudNoticeOutline /> : null}
    </button>
  );
}
