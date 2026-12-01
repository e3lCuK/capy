import { useState, useEffect, useLayoutEffect, useRef, type ReactNode } from "react";
import { motion } from "framer-motion";
import levelBadgeHexUrl from "@/assets/level-badge-hex.webp";
import levelXpTrackUrl from "@/assets/level-xp-track.webp";
import levelXpFillUrl from "@/assets/level-xp-fill.webp";
import { getLevelProgress } from "@/lib/levels";

interface Props {
  totalXP: number;
  level: number;
  /** Triggers pulse; +XP label lives in field-level-xp-popup (cream pill). */
  xpGain?: number | null;
  onClick?: () => void;
  children?: ReactNode;
}

function formatXp(n: number): string {
  return n.toLocaleString("ru-RU");
}

export default function LevelWidget({
  totalXP,
  xpGain,
  onClick,
  children,
}: Props) {
  const [showGain, setShowGain] = useState(false);
  const prog = getLevelProgress(totalXP);
  const pct = prog.isMax
    ? 100
    : prog.xpNeeded
      ? Math.min(100, Math.max(0, (prog.xpInLevel / prog.xpNeeded) * 100))
      : 100;
  const xpLabel = prog.isMax
    ? `${formatXp(prog.xpInLevel)} · MAX`
    : `${formatXp(prog.xpInLevel)} / ${formatXp(prog.xpNeeded ?? 0)}`;
  const wrapRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const slotRef = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const wrap = wrapRef.current;
    const track = trackRef.current;
    const slot = slotRef.current;
    if (!wrap || !track || !slot) return;
    const place = () => {
      const bar = track.getBoundingClientRect();
      const host = wrap.getBoundingClientRect();
      slot.style.left = `${bar.left + bar.width / 2 - host.left}px`;
    };
    let frame = 0;
    const follow = () => {
      place();
      frame = slot.querySelector("[data-field-level-xp-popup]")
        ? window.requestAnimationFrame(follow)
        : 0;
    };
    const start = () => {
      if (frame) return;
      frame = window.requestAnimationFrame(follow);
    };
    place();
    const resizeObserver = new ResizeObserver(place);
    resizeObserver.observe(track);
    const mutationObserver = new MutationObserver(start);
    mutationObserver.observe(slot, { childList: true });
    window.addEventListener("resize", place);
    return () => {
      resizeObserver.disconnect();
      mutationObserver.disconnect();
      window.removeEventListener("resize", place);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, []);

  useEffect(() => {
    if (xpGain != null && xpGain > 0) {
      setShowGain(true);
      const t = setTimeout(() => setShowGain(false), 550);
      return () => clearTimeout(t);
    }
    return undefined;
  }, [xpGain]);

  return (
    <div
      ref={wrapRef}
      className="lvl-badge-wrap"
      data-level-widget="true"
      aria-label={`Уровень ${prog.level}, опыт ${xpLabel}`}
      onClick={onClick}
    >
      <motion.div
        className="lvl-badge"
        animate={showGain ? { scale: [1, 1.06, 1] } : { scale: 1 }}
        transition={{ duration: 0.55, ease: "easeOut" }}
      >
        <span className="lvl-badge-num" data-level-number="true">
          <img
            className="lvl-badge-hex"
            src={levelBadgeHexUrl}
            alt=""
            draggable={false}
            aria-hidden="true"
          />
          {prog.level}
        </span>
        <div ref={trackRef} className="lvl-xp-track" data-level-xp-bar="true">
          <img
            className="lvl-xp-track-art"
            src={levelXpTrackUrl}
            alt=""
            draggable={false}
            aria-hidden="true"
          />
          <div className="lvl-xp-well" aria-hidden="true">
            <motion.div
              className="lvl-xp-fill"
              data-level-xp-fill={pct.toFixed(1)}
              initial={false}
              animate={{ width: `${pct}%` }}
              transition={{ type: "spring", stiffness: 60, damping: 18 }}
            >
              <img
                className="lvl-xp-fill-art"
                src={levelXpFillUrl}
                alt=""
                draggable={false}
              />
            </motion.div>
          </div>
          <span className="lvl-xp-label" data-level-xp-label="true">
            {xpLabel}
          </span>
        </div>
      </motion.div>
      <div ref={slotRef} className="lvl-xp-popup-slot" data-xp-popup-slot="true">
        {children}
      </div>
    </div>
  );
}
