import fillUrl from "@/assets/build-lot-fill.webp";
import frameUrl from "@/assets/build-lot-frame.webp";
import hammerUrl from "@/assets/build-lot-hammer.webp";
import stubLotUrl from "@/assets/stub-lot-field.webp";

/** Same bindings the construction <img> elements use, so the boot preload hits the cache. */
export const FIELD_BUILD_FRAME_BOOT_URL = frameUrl;
export const FIELD_BUILD_FILL_BOOT_URL = fillUrl;
export const FIELD_BUILD_HAMMER_BOOT_URL = hammerUrl;
import { stubLotFieldArtImageStyle } from "@/lib/stubLotFieldArt";
import {
  BUILD_BAR_CANVAS,
  BUILD_BAR_INNER,
  TUTORIAL_BUILD_FILL_MS,
  TUTORIAL_BUILD_REVEAL_MS,
  buildBarFillWindow,
  buildBarHammerShift,
  buildLotArtStyle,
  type TutorialBuildObjectId,
} from "@/lib/tutorialBuildProgress";

/**
 * One construction lot for every tutorial build.
 * The locked stub stays put. The empty trough fades in on top of it,
 * the gold fill is clipped from empty to full, and the hammer rides that edge.
 */
export default function FieldBuildProgress({
  id,
  progress = 0,
  animate = false,
  fadeOut = false,
}: {
  id: TutorialBuildObjectId;
  progress?: number;
  /** Linear 3000ms fill. The orange clip and the hammer share one clock. */
  animate?: boolean;
  /** Dissolve into the finished building on the same clock as its reveal. */
  fadeOut?: boolean;
}) {
  const shown = animate ? 0 : progress;
  const fill = buildBarFillWindow(shown);
  const shift = buildBarHammerShift(shown);
  const fillEnd = buildBarFillWindow(1);
  const art = buildLotArtStyle();
  return (
    <div
      className={`field-build-progress${animate ? " field-build-progress--run" : ""}${fadeOut ? " field-build-progress--out" : ""}`}
      data-field-build-progress={id}
      data-build-progress={animate ? "run" : progress.toFixed(4)}
      style={{
        left: `calc(var(--field-world-${id}-x) - var(--field-camera-x))`,
        bottom: `calc(var(--field-iso-${id}-bottom) + var(--field-world-y-shift))`,
        ["--field-build-progress-ms" as string]: `${TUTORIAL_BUILD_FILL_MS}ms`,
        ["--field-build-fill-end" as string]: `${fillEnd.width * 100}%`,
        ["--field-build-hammer-from" as string]: `${buildBarHammerShift(0) * 100}%`,
        ["--field-build-hammer-to" as string]: `${buildBarHammerShift(1) * 100}%`,
        ...(fadeOut
          ? {
              animation: `field-object-appear ${TUTORIAL_BUILD_REVEAL_MS}ms ease-in-out reverse both`,
            }
          : {}),
      }}
    >
      {animate ? (
        <img
          className="field-stub-art field-build-progress-from"
          src={stubLotUrl}
          alt=""
          draggable={false}
          style={stubLotFieldArtImageStyle()}
        />
      ) : null}
      <div className="field-build-progress-art" style={art}>
        <img className="field-build-progress-track" src={stubLotUrl} alt="" draggable={false} />
        <img className="field-build-progress-frame" src={frameUrl} alt="" draggable={false} />
        <div
          className="field-build-progress-fill"
          data-build-progress-fill="true"
          style={{
            left: `${fill.left * 100}%`,
            top: `${fill.top * 100}%`,
            width: `${fill.width * 100}%`,
            height: `${fill.height * 100}%`,
          }}
        >
          {animate || fill.width > 0 ? (
            <img
              src={fillUrl}
              alt=""
              draggable={false}
              style={{
                width: art.width,
                height: art.height,
                left: -((art.width as number) * BUILD_BAR_INNER.x) / BUILD_BAR_CANVAS.w,
                top: -((art.height as number) * BUILD_BAR_INNER.y) / BUILD_BAR_CANVAS.h,
              }}
            />
          ) : null}
        </div>
        <img
          className="field-build-progress-hammer"
          src={hammerUrl}
          alt=""
          draggable={false}
          style={{ left: `${shift * 100}%` }}
        />
      </div>
    </div>
  );
}
