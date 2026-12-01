/**
 * Seconds credit — same chip and rise-and-fly as coin, gear, and XP.
 * Clock sits left of `+n`.
 *
 * Consecutive cell taps share one chip (`burstKey` stays put) so the label
 * grows +5 → +10 instead of exiting and starting over.
 */

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import creditSecondsArtUrl from "@/assets/credit-seconds-icon.webp";
import {
  EMPTY_SECONDS_CREDIT_BURST,
  SECONDS_CREDIT_HOLD_MS,
  pushSecondsCredit,
  secondsCreditAmount,
  settleSecondsCredit,
  type SecondsCreditBurst,
} from "@/lib/secondsCreditBurst";
import { REWARD_CREDIT_FLOAT } from "@/lib/warehouse";

type Props = {
  amount: number | null;
  /** Stable while a run of taps is adding onto the same chip. */
  burstKey?: number;
  /** Yard transfer uses its own marker; object windows use the warehouse one. */
  marker?: "warehouse" | "dvorishche";
};

export function useSecondsCreditBurst() {
  const [burst, setBurst] = useState<SecondsCreditBurst>(EMPTY_SECONDS_CREDIT_BURST);
  const [burstKey, setBurstKey] = useState(0);
  const burstRef = useRef(burst);
  const timerRef = useRef<number | null>(null);
  burstRef.current = burst;

  const clearTimer = () => {
    if (timerRef.current != null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  };

  const scheduleHide = (next: SecondsCreditBurst) => {
    clearTimer();
    if (next.inFlight > 0 || next.total <= 0) return;
    timerRef.current = window.setTimeout(() => {
      timerRef.current = null;
      const hidden = EMPTY_SECONDS_CREDIT_BURST;
      burstRef.current = hidden;
      setBurst(hidden);
    }, SECONDS_CREDIT_HOLD_MS);
  };

  useEffect(() => () => clearTimer(), []);

  const push = (seconds: number) => {
    clearTimer();
    const prev = burstRef.current;
    const next = pushSecondsCredit(prev, seconds);
    if (next === prev) return;
    if (prev.total <= 0) setBurstKey((key) => key + 1);
    burstRef.current = next;
    setBurst(next);
  };

  const settle = (ok: boolean, seconds: number) => {
    const next = settleSecondsCredit(burstRef.current, ok, seconds);
    burstRef.current = next;
    setBurst(next);
    scheduleHide(next);
  };

  return { amount: secondsCreditAmount(burst), burstKey, push, settle };
}

export default function SecondsCreditFlash({
  amount,
  burstKey,
  marker = "warehouse",
}: Props) {
  const n = Math.max(0, Math.floor(Number(amount) || 0));
  return (
    <span className="warehouse-window-cell-gain-slot">
      <AnimatePresence>
        {n > 0 ? (
          <motion.span
            key={burstKey != null ? `burst-${burstKey}` : n}
            className="warehouse-window-cell-gain"
            data-warehouse-cell-gain={marker === "warehouse" ? "true" : undefined}
            data-dvorishche-transfer-gain={
              marker === "dvorishche" ? "true" : undefined
            }
            initial={REWARD_CREDIT_FLOAT.initial}
            animate={REWARD_CREDIT_FLOAT.animate}
            exit={REWARD_CREDIT_FLOAT.exit}
            transition={REWARD_CREDIT_FLOAT.transition}
          >
            <span
              className="reward-credit-seconds-icon"
              aria-hidden="true"
              style={{
                width: 18,
                height: 18,
                minWidth: 18,
                flex: "0 0 18px",
                backgroundImage: `url(${creditSecondsArtUrl})`,
                backgroundSize: "contain",
                backgroundRepeat: "no-repeat",
                backgroundPosition: "center",
              }}
            />
            +{n}
          </motion.span>
        ) : null}
      </AnimatePresence>
    </span>
  );
}
