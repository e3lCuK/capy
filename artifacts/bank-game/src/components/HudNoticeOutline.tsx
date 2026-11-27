/**
 * Red notice stroke for a HUD plate button.
 * The plates are chamfered squares. The pulse is Max's tutorial line.
 * The viewBox has room around the octagon so the stroke stays inside the svg;
 * CSS places that octagon half a stroke outside the button.
 */

/** Corner cut of hud-medal / scroll / trophy / book, as a share of the plate. */
const PLATE_CHAMFER = 18;

const PLATE_OUTLINE = [
  `${PLATE_CHAMFER},0`,
  `${100 - PLATE_CHAMFER},0`,
  `100,${PLATE_CHAMFER}`,
  `100,${100 - PLATE_CHAMFER}`,
  `${100 - PLATE_CHAMFER},100`,
  `${PLATE_CHAMFER},100`,
  `0,${100 - PLATE_CHAMFER}`,
  `0,${PLATE_CHAMFER}`,
].join(" ");

export default function HudNoticeOutline() {
  return (
    <span
      className="hud-notice-outline"
      data-hud-notice-outline="true"
      aria-hidden="true"
    >
      <svg viewBox="-8 -8 116 116" preserveAspectRatio="none">
        <polygon points={PLATE_OUTLINE} />
      </svg>
    </span>
  );
}
