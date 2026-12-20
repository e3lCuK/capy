/**
 * Pen, capybara, and the front fence. The pet moves only in this component.
 */

import { useEffect, useRef, useState } from "react";
import {
  CAPY_CLIPS,
  CAPY_FENCE_URL,
  CAPY_FLOOR_URL,
  CAPY_HOLE,
  capyFenceStyle,
  capyFloorStyle,
  capyFrameIndex,
  capyHoldAnchor,
  capyShownFootprint,
  capySpriteStyle,
  type CapyClipName,
  type CapyHold,
} from "@/lib/capyArt";
import { CAPY_ENCLOSURE_CELL, CAPY_LAYER_Z } from "@/lib/capyEnclosure";
import { cellCenter, worldPointToCss } from "@/lib/isoGrid";
import {
  createCapyPose,
  stepCapyPose,
  type CapyFacing,
  type CapyPose,
} from "@/lib/capyWander";

export type { CapyHold };

function holdClip(hold: CapyHold): { name: CapyClipName; facing: CapyFacing } {
  if (hold === "left" || hold === "right") return { name: "walk", facing: hold };
  if (hold === "eat" || hold === "drink") return { name: hold, facing: "right" };
  return { name: "idle", facing: "away" };
}

function parkedPose(hold: CapyHold): CapyPose {
  const anchor = capyHoldAnchor(hold);
  const { facing } = holdClip(hold);
  return {
    x: anchor.x,
    y: anchor.y,
    tx: anchor.x,
    ty: anchor.y,
    mode: "idle",
    facing,
    remainingMs: 0,
  };
}

/** Standing uses the rear clip. A step plays the profile only, never the idle clip. */
function clipFor(pose: CapyPose, hold: CapyHold | null): CapyClipName {
  if (hold) return holdClip(hold).name;
  if (pose.mode === "walk" && (pose.facing === "left" || pose.facing === "right")) {
    return "walk";
  }
  return "idle";
}

type CapyEnclosureProps = {
  /** When set, the pet stays centered and loops this pose. Null wanders. */
  hold?: CapyHold | null;
};

export default function CapyEnclosure({ hold = null }: CapyEnclosureProps) {
  const [pose, setPose] = useState<CapyPose>(() =>
    hold ? parkedPose(hold) : createCapyPose(CAPY_HOLE, Math.random),
  );
  const [frame, setFrame] = useState(0);
  const poseRef = useRef(pose);
  const holdRef = useRef(hold);

  useEffect(() => {
    holdRef.current = hold;
    const next = hold
      ? parkedPose(hold)
      : createCapyPose(CAPY_HOLE, Math.random);
    poseRef.current = next;
    setPose(next);
  }, [hold]);

  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    const elapsed = { ms: 0 };
    const tick = (now: number) => {
      const dt = now - last;
      last = now;
      elapsed.ms += dt;
      const current = holdRef.current
        ? parkedPose(holdRef.current)
        : stepCapyPose(
            poseRef.current,
            dt,
            CAPY_HOLE,
            capyShownFootprint,
            Math.random,
          );
      poseRef.current = current;
      const name = clipFor(current, holdRef.current);
      setPose(current);
      setFrame(capyFrameIndex(CAPY_CLIPS[name], elapsed.ms));
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  const name = clipFor(pose, hold);
  const clip = CAPY_CLIPS[name];
  const facing = hold ? holdClip(hold).facing : pose.facing;
  const anchor = worldPointToCss(
    cellCenter(CAPY_ENCLOSURE_CELL.cellX, CAPY_ENCLOSURE_CELL.cellY),
  );
  const pet = worldPointToCss({
    x: cellCenter(CAPY_ENCLOSURE_CELL.cellX, CAPY_ENCLOSURE_CELL.cellY).x + pose.x,
    bottom:
      cellCenter(CAPY_ENCLOSURE_CELL.cellX, CAPY_ENCLOSURE_CELL.cellY).bottom +
      pose.y,
  });

  return (
    <div className="capy-enclosure" data-capy-enclosure="true" aria-hidden="true">
      <div
        className="capy-host"
        data-capy-layer="ground"
        style={{ ...anchor, zIndex: CAPY_LAYER_Z.ground }}
      >
        <img
          className="capy-sprite"
          src={CAPY_FLOOR_URL}
          alt=""
          draggable={false}
          style={capyFloorStyle()}
        />
        <img
          className="capy-sprite"
          data-capy-fence="far"
          src={CAPY_FENCE_URL}
          alt=""
          draggable={false}
          style={capyFenceStyle("far")}
        />
      </div>
      <div
        className="capy-host"
        data-capy-layer="pet"
        data-capy-clip={name}
        data-capy-facing={facing}
        data-capy-mode={hold ? "hold" : pose.mode}
        data-capy-hold={hold ?? "wander"}
        style={{ ...pet, zIndex: CAPY_LAYER_Z.pet }}
      >
        <img
          className="capy-sprite"
          src={clip.urls[frame] ?? clip.urls[0]}
          alt=""
          draggable={false}
          style={capySpriteStyle(clip, facing === "left" && name === "walk")}
        />
      </div>
      <div
        className="capy-host"
        data-capy-layer="near"
        style={{ ...anchor, zIndex: CAPY_LAYER_Z.near }}
      >
        <img
          className="capy-sprite"
          data-capy-fence="near"
          src={CAPY_FENCE_URL}
          alt=""
          draggable={false}
          style={capyFenceStyle("near")}
        />
      </div>
    </div>
  );
}
