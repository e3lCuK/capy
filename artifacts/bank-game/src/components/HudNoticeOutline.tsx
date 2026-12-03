/**
 * Glossy red notice on a HUD plate button.
 * The pulse is the same opacity breath as Max's tutorial line.
 * The dot sits on the top-right corner and does not take clicks.
 */

import dotUrl from "@/assets/hud-notice-dot.webp";

export default function HudNoticeOutline() {
  return (
    <span
      className="hud-notice-outline"
      data-hud-notice-outline="true"
      aria-hidden="true"
    >
      <img className="hud-notice-dot" src={dotUrl} alt="" draggable={false} />
    </span>
  );
}
