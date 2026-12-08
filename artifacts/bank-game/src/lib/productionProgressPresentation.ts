import { recoverProductionProgressFraction } from "@/components/v2/ProductionProgressGain";

/**
 * A finish response older than the snapshot already on screen, or an
 * unversioned body after the client has a revision. Equal revisions are the
 * same commit and may still paint a label that has not been shown.
 */
export function productionFinishFreshness(
  currentRevision: number | null,
  incomingRevision: number | null,
): "stale" | "same" | "new" {
  if (
    currentRevision != null &&
    (incomingRevision == null || incomingRevision < currentRevision)
  ) {
    return "stale";
  }
  if (
    incomingRevision != null &&
    (currentRevision == null || incomingRevision > currentRevision)
  ) {
    return "new";
  }
  return "same";
}

/**
 * Open-window production readout for one finish.
 *
 * A stored whole resource keeps the click-to-reveal sequence: the remainder
 * and the label wait for that token. A partial award, or a resource that was
 * produced and lost, publishes the remainder immediately and shows the full
 * awarded share once. The share includes completed cycles, so 80 → 25 with
 * one resource is +45%, not the difference of the two numbers on screen.
 */
export function resolveOpenProductionProgress(input: {
  before: unknown;
  after: unknown;
  stored: unknown;
  discarded: unknown;
  gainAlreadyShown: boolean;
}): {
  publishRemainder: number | null;
  gainFraction: number;
  showGainNow: boolean;
} {
  const stored = Math.max(0, Math.floor(Number(input.stored) || 0));
  const discarded = Math.max(0, Math.floor(Number(input.discarded) || 0));
  const gainFraction = recoverProductionProgressFraction({
    before: input.before,
    after: input.after,
    whole: stored + discarded,
  });
  if (stored > 0) {
    return { publishRemainder: null, gainFraction, showGainNow: false };
  }
  const after = Number(input.after);
  const publishRemainder = Number.isFinite(after) ? after : null;
  return {
    publishRemainder,
    gainFraction,
    showGainNow: gainFraction > 0 && input.gainAlreadyShown !== true,
  };
}
