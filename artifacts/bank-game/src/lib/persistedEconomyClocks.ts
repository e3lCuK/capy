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

export function clearPersistedEconomyClocks(): void {
  clearTutorialWaitClock();
  clearTutorialFastFillUsed();
  clearTutorialCompensationClock();
  clearV3RootWaitClocks();
  resetMetelkaFinancialLive();
  clearPersistedAppleProgress();
}
