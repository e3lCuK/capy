import { useEffect, useState } from "react";
import type { EconomyV2ExcessSessionState } from "@/lib/api";
import { computeExcessCleaningRemainingMs } from "@/lib/excessCleaningCountdown";
import hourglassArtUrl from "@/assets/dvorishche-timer-hourglass.webp";
import webArtUrl from "@/assets/excess-web.webp";

type Props = {
  session?: EconomyV2ExcessSessionState | null;
};

/**
 * Compact cleaning countdown — only while session.active.
 * Remaining time is always derived from startedAt + presetSeconds.
 */
export default function ExcessCleaningTimer({ session }: Props) {
  const active = session?.active === true;
  const startedAt = session?.startedAt ?? null;
  const presetSeconds = session?.presetSeconds ?? null;

  const [remainingMs, setRemainingMs] = useState(() =>
    active ? computeExcessCleaningRemainingMs(session) : 0,
  );

  useEffect(() => {
    if (!active) {
      setRemainingMs(0);
      return;
    }
    if (
      startedAt == null ||
      !Number.isFinite(Number(startedAt)) ||
      presetSeconds == null ||
      !Number.isFinite(Number(presetSeconds))
    ) {
      setRemainingMs(0);
      return;
    }

    const locked: EconomyV2ExcessSessionState = {
      active: true,
      startedAt: Number(startedAt),
      presetSeconds: Number(presetSeconds),
      sourceSeconds: session?.sourceSeconds ?? null,
      rate: session?.rate ?? null,
    };

    let frame = 0;
    const tick = () => {
      setRemainingMs(computeExcessCleaningRemainingMs(locked));
      frame = window.requestAnimationFrame(tick);
    };
    frame = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(frame);
    };
  }, [active, startedAt, presetSeconds, session?.sourceSeconds, session?.rate]);

  if (!active) return null;

  const remainingSeconds = Math.max(0, Math.ceil(remainingMs / 1000));
  const clearedWebs = Math.max(
    0,
    Math.floor(Number(session?.clearedWebCount) || 0),
  );
  const urgent = remainingSeconds > 0 && remainingSeconds <= 3;
  const atZero = remainingSeconds === 0;
  const totalMs = Math.max(0, Number(presetSeconds) || 0) * 1000;
  const ratio =
    totalMs > 0 ? Math.min(1, Math.max(0, remainingMs / totalMs)) : 0;

  return (
    <div
      className="excess-cleaning-timer"
      data-excess-cleaning-timer="true"
      data-excess-cleaning-remaining={remainingSeconds}
    >
      <div
        className={[
          "excess-cleaning-timer-capsule",
          urgent ? "excess-cleaning-timer-capsule--urgent" : "",
          atZero ? "excess-cleaning-timer-capsule--zero" : "",
        ]
          .filter(Boolean)
          .join(" ")}
        role="timer"
        aria-live="polite"
        aria-label={`До завершения уборки: ${remainingSeconds} секунд`}
      >
        <img
          className="excess-cleaning-timer-flask"
          src={hourglassArtUrl}
          alt=""
          draggable={false}
          data-excess-cleaning-flask="true"
        />
        <span
          className="excess-cleaning-timer-seconds"
          data-excess-cleaning-seconds="true"
        >
          {remainingSeconds}с
        </span>
        <span
          className="excess-cleaning-timer-bar"
          data-excess-cleaning-bar={ratio.toFixed(2)}
          aria-hidden="true"
        >
          <span
            className="excess-cleaning-timer-bar-fill"
            style={{ width: `${ratio * 100}%` }}
          />
        </span>
        <span
          className="excess-cleaning-timer-score"
          data-excess-cleaning-score="true"
        >
          <img src={webArtUrl} alt="" draggable={false} />
          <span data-excess-cleaning-caught="true">{clearedWebs}</span>
        </span>
      </div>
    </div>
  );
}
