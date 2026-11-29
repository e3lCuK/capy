import {
  V3_SEGMENT_SECONDS,
  type RootKind,
} from "./economy-v3-roots";

export class EconomyV3RootsTransferError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = "EconomyV3RootsTransferError";
    this.status = status;
    this.code = code;
  }
}

export type RootTransferRequest = {
  root: unknown;
  options: {
    segment: boolean;
    seconds?: number;
    preserveFertilizerRow: boolean;
    preserveSunRow: boolean;
  };
};

/**
 * Route boundary for POST /game/v3/roots/transfer.
 * A segment is 1–5 seconds. Flags are only booleans here; the transfer
 * applies a preserved row only during the tutorial and only for its root.
 */
export function parseRootTransferBody(body: unknown): RootTransferRequest {
  const record =
    body != null && typeof body === "object"
      ? (body as Record<string, unknown>)
      : {};
  const segment = record.segment === true;
  let seconds: number | undefined;
  if (segment && record.seconds != null && record.seconds !== "") {
    const n =
      typeof record.seconds === "number"
        ? record.seconds
        : Number(record.seconds);
    if (!Number.isInteger(n) || n < 1 || n > V3_SEGMENT_SECONDS) {
      throw new EconomyV3RootsTransferError(
        400,
        "invalid_segment",
        `Segment collect must be 1–${V3_SEGMENT_SECONDS} seconds`,
      );
    }
    seconds = n;
  }
  return {
    root: record.root,
    options: {
      segment,
      ...(seconds != null ? { seconds } : {}),
      preserveFertilizerRow: record.preserveFertilizerRow === true,
      preserveSunRow: record.preserveSunRow === true,
    },
  };
}

/**
 * Tutorial accelerator: after settle, put the chosen root back to the
 * seconds it had before this request so the collect does not keep a refill.
 * Outside the tutorial the flags do nothing.
 */
export function rootSecondsAfterTutorialPreserve(input: {
  tutorialActive: boolean;
  segment: boolean;
  root: RootKind;
  preserveFertilizerRow: boolean;
  preserveSunRow: boolean;
  before: { water: number; sun: number; fertilizer: number };
  after: { water: number; sun: number; fertilizer: number };
}): { water: number; sun: number; fertilizer: number } {
  const next = { ...input.after };
  if (!input.tutorialActive || !input.segment) return next;
  if (input.root === "fertilizer" && input.preserveFertilizerRow) {
    next.fertilizer = input.before.fertilizer;
  }
  if (input.root === "sun" && input.preserveSunRow) {
    next.sun = input.before.sun;
  }
  return next;
}
