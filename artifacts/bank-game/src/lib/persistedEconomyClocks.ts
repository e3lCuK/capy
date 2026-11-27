/**
 * Client clocks that survive F5 / a closed tab. Debug wipe and a new account
 * must drop them together — otherwise T(0) resumes at ~56:00 and Metelka
 * keeps leftover financial time (5s excess → ~4h to T=6).
 */

import { resetMetelkaFinancialLive } from "@/lib/metelkaFinancialLive";
import { clearTutorialCompensationClock } from "@/lib/tutorialCompensationClock";
import {
  clearTutorialFastFillUsed,
  clearTutorialWaitClock,
} from "@/lib/tutorialWaitClock";
import { clearV3RootWaitClocks } from "@/lib/v3RootWaitTimerClockStorage";
import { clearPersistedAppleProgress } from "@/lib/appleProgressStorage";
import { resetTutorialWarehouseClock } from "@/lib/tutorialWarehouseClock";
import { resetTutorialTreeClock } from "@/lib/tutorialTreeClock";
import { resetTutorialFactoryClock } from "@/lib/tutorialFactoryClock";
import { clearTutorialPlace } from "@/lib/tutorialPlace";
import { clearSkyHudClosed } from "@/lib/skyHudClosed";
import { clearDvorishcheYardUi } from "@/lib/dvorishcheYardUi";
import { clearMetelkaPendingClientFlags } from "@/lib/metelkaPendingRewardUi";

const ACCOUNT_WIPE_KEYS = ["streak_widget_date", "tutorial-place"];

function shouldWipeAccountKey(key: string): boolean {
  return (
    key.startsWith("rostok.") ||
    key.startsWith("tutorial-warehouse-") ||
    key.startsWith("tutorial-factory-") ||
    key.startsWith("metelka-") ||
    key.startsWith("treebank_") ||
    ACCOUNT_WIPE_KEYS.includes(key)
  );
}

function wipeAccountStore(store: Storage | undefined) {
  if (!store) return;
  const drop: string[] = [];
  for (let i = 0; i < store.length; i += 1) {
    const key = store.key(i);
    if (key && shouldWipeAccountKey(key)) drop.push(key);
  }
  for (const key of drop) {
    try {
      store.removeItem(key);
    } catch {
      // ignore
    }
  }
}

export function clearPersistedEconomyClocks(): void {
  clearTutorialWaitClock();
  clearTutorialFastFillUsed();
  clearTutorialCompensationClock();
  clearV3RootWaitClocks();
  resetMetelkaFinancialLive();
  clearPersistedAppleProgress();
  resetTutorialWarehouseClock();
  resetTutorialTreeClock();
  resetTutorialFactoryClock();
  clearTutorialPlace();
  clearSkyHudClosed();
  clearDvorishcheYardUi();
  clearMetelkaPendingClientFlags();
  wipeAccountStore(typeof localStorage === "undefined" ? undefined : localStorage);
  wipeAccountStore(typeof sessionStorage === "undefined" ? undefined : sessionStorage);
}
