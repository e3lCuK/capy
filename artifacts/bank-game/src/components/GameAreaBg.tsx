import worldGroundUrl from "@/assets/world-ground.webp";

export const WORLD_GROUND_BOOT_URL = worldGroundUrl;
import { WORLD_HEIGHT, WORLD_WIDTH } from "@/lib/fieldWorld";

export default function GameAreaBg() {
  return (
    <>
      <div className="game-area-bg-wrap">
        <div className="game-area-bg-sky" aria-hidden="true" />
      </div>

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
