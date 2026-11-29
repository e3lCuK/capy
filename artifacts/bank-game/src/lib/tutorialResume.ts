/**
 * A refresh keeps the speech this browser already saved.
 * Server inventory does not choose another screen.
 * This never rewinds the tutorial and never gathers capital into the safe.
 */

import {
  loadTutorialPlace,
  type TutorialPlace,
} from "@/lib/tutorialPlace";

export type TutorialResumeDecision = {
  rewind: false;
  gatherCapital: false;
  place: TutorialPlace;
};

/** Saved speech only. An empty place stays at the greeting. */
export function prepareTutorialResume(): TutorialResumeDecision {
  return {
    rewind: false,
    gatherCapital: false,
    place: loadTutorialPlace(),
  };
}
