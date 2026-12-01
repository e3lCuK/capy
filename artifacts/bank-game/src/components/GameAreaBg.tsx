import worldGroundUrl from "@/assets/world-ground.webp";

export const WORLD_GROUND_BOOT_URL = worldGroundUrl;
import { WORLD_HEIGHT, WORLD_WIDTH } from "@/lib/fieldWorld";

/** Grass band height (viewBox Y). Layout token — not a visible horizon. */
const GROUND_H = 220;
/** Same green as `.game-area` — one field, no sky or water. */
const GRASS = "#a0c250";

export default function GameAreaBg() {
  return (
    <>
      <div className="game-area-bg-wrap">
        <div className="game-area-bg-sky" aria-hidden="true" />
      </div>

      <svg
        className="game-area-bg-ground"
        width="100%"
        height={GROUND_H}
        viewBox={`0 0 430 ${GROUND_H}`}
        preserveAspectRatio="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        <rect
          className="bg-surface-earth"
          x="0"
          y="0"
          width="430"
          height={GROUND_H}
          fill={GRASS}
        />
      </svg>

      <div
        className="world-ground"
        data-world-ground="true"
        aria-hidden="true"
      >
        <img
          className="world-ground-art"
          data-field-boot-art=""
          src={WORLD_GROUND_BOOT_URL}
          alt=""
          width={WORLD_WIDTH}
          height={WORLD_HEIGHT}
          draggable={false}
          aria-hidden="true"
        />
      </div>
    </>
  );
}
