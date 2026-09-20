/**
 * Visual flight helpers for Economy v3 root → activity-reserve transfer.
 * Coordinates come from live DOM rects — no hard-coded scene positions.
 */

import type { EconomyV3RootKind } from "@/lib/api";
import { V3_ACTIVITY_ENERGY_COLORS } from "@/lib/v3ActivityColors";

export type V3TransferFlightKind = EconomyV3RootKind | "excess";

/** Soft flight blob colors — same tokens as root filled energy. */
export const V3_TRANSFER_FLIGHT_COLORS: Record<EconomyV3RootKind, string> =
  V3_ACTIVITY_ENERGY_COLORS;

export const V3_ACTIVITY_CARD_SELECTOR = (kind: EconomyV3RootKind) =>
  `[data-v3-activity-card="${kind}"]`;

export const V3_ACTIVITY_RESERVE_SELECTOR = (kind: EconomyV3RootKind) =>
  `[data-v3-activity-reserve-fill="${kind}"]`;

export const V3_ROOT_SELECTOR = (kind: EconomyV3RootKind) =>
  `[data-v3-root="${kind}"]`;

/** Overlay host — same box as the 430px phone column (`position: relative`). */
export const V3_TRANSFER_FLIGHT_HOST_SELECTOR = ".bank-app";

/**
 * CSS gap between the pill’s bottom edge and the activity button top.
 * Must match `--v3-flight-gap` in bank.css (phone media query may be larger).
 */
export const V3_TRANSFER_LABEL_GAP_PX = 8;

export const DVORISHCHE_EXCESS_STEM_SELECTOR =
  '[data-dvorishche-excess-stem="true"]';
export const METELKA_CARD_SELECTOR = '[data-game-metelka="true"]';
/** Grey stem → Metelka pill — same stone family as the excess column wash. */
export const V3_EXCESS_TRANSFER_FLIGHT_COLOR = "#8a847c";

export type V3TransferFlightPoints = {
  kind: V3TransferFlightKind;
  fromX: number;
  fromY: number;
  midX: number;
  midY: number;
  toX: number;
  toY: number;
  color: string;
};

function centerOf(rect: DOMRect): { x: number; y: number } {
  return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
}

/** Map viewport (client) coordinates into the flight overlay host. */
export function toFlightHostPoint(
  clientX: number,
  clientY: number,
  host: Pick<DOMRect, "left" | "top"> | null | undefined,
): { x: number; y: number } {
  if (!host) return { x: clientX, y: clientY };
  return { x: clientX - host.left, y: clientY - host.top };
}

export function resolveV3TransferFlightHost(
  doc: Document = document,
): HTMLElement | null {
  const app = doc.querySelector(V3_TRANSFER_FLIGHT_HOST_SELECTOR);
  if (app instanceof HTMLElement) return app;
  return doc.body instanceof HTMLElement ? doc.body : null;
}

/**
 * Button-top landing in client space. CSS sits the pill *fully* above this
 * line (`translate Y = y − 100% − gap`) so phone font scaling cannot cover
 * the cube the way a 20px top-edge fudge did.
 */
export function activityCardTopAnchor(rect: DOMRect): { x: number; y: number } {
  return {
    x: rect.left + rect.width / 2,
    y: rect.top,
  };
}

/** Resolve the activity button element used as the flight landing target. */
export function resolveV3ActivityFlightTarget(
  kind: EconomyV3RootKind,
  doc: Document = document,
): Element | null {
  return (
    doc.querySelector(V3_ACTIVITY_CARD_SELECTOR(kind)) ??
    doc.querySelector(V3_ACTIVITY_RESERVE_SELECTOR(kind))?.closest("button") ??
    null
  );
}

/**
 * Measure flight path from the chosen root to above its activity card.
 * `hostRect` is the overlay box (`.bank-app`); omit for viewport space (tests).
 * Returns null only when the root itself is missing.
 * If the activity card is unmounted (Metelka row / ghost), arcs upward from the root
 * so the `+X с` collect cue still plays.
 */
export function measureV3TransferFlight(
  kind: EconomyV3RootKind,
  doc: Document = document,
  hostRect?: Pick<DOMRect, "left" | "top"> | null,
): V3TransferFlightPoints | null {
  const fromEl = doc.querySelector(V3_ROOT_SELECTOR(kind));
  if (!fromEl) return null;

  const fromClient = centerOf(fromEl.getBoundingClientRect());
  const from = toFlightHostPoint(fromClient.x, fromClient.y, hostRect);
  const toEl = resolveV3ActivityFlightTarget(kind, doc);
  let to: { x: number; y: number };
  if (toEl) {
    const anchor = activityCardTopAnchor(toEl.getBoundingClientRect());
    to = toFlightHostPoint(anchor.x, anchor.y, hostRect);
  } else {
    to = { x: from.x, y: from.y - 96 };
  }
  // Soft arc that peaks above the button, then settles above its top edge.
  const midX = from.x + (to.x - from.x) * 0.45;
  const midY = Math.min(from.y, to.y) - Math.abs(to.y - from.y) * 0.28 - 24;

  return {
    kind,
    fromX: from.x,
    fromY: from.y,
    midX,
    midY,
    toX: to.x,
    toY: to.y,
    color: V3_TRANSFER_FLIGHT_COLORS[kind],
  };
}

/**
 * Last-resort path when stem/Metelka rects are missing — still show `+X с`.
 */
export function fallbackV3TransferFlightPoints(
  kind: V3TransferFlightKind,
  hostRect?: Pick<DOMRect, "width" | "height"> | null,
): V3TransferFlightPoints {
  const w = Math.max(1, Number(hostRect?.width) || 430);
  const h = Math.max(1, Number(hostRect?.height) || 800);
  const fromX = w * 0.5;
  const fromY = h * 0.58;
  const toX = w * 0.5;
  const toY = h * 0.74;
  const midX = fromX;
  const midY = Math.min(fromY, toY) - 48;
  return {
    kind,
    fromX,
    fromY,
    midX,
    midY,
    toX,
    toY,
    color:
      kind === "excess"
        ? V3_EXCESS_TRANSFER_FLIGHT_COLOR
        : V3_TRANSFER_FLIGHT_COLORS[kind],
  };
}

/**
 * Yard excess column → Metelka button. Same cream `+X с` arc as Care roots.
 */
export function measureDvorishcheExcessTransferFlight(
  doc: Document = document,
  hostRect?: Pick<DOMRect, "left" | "top"> | null,
): V3TransferFlightPoints | null {
  const fromEl = doc.querySelector(DVORISHCHE_EXCESS_STEM_SELECTOR);
  if (!fromEl) return null;

  const fromClient = centerOf(fromEl.getBoundingClientRect());
  const from = toFlightHostPoint(fromClient.x, fromClient.y, hostRect);
  const toEl = doc.querySelector(METELKA_CARD_SELECTOR);
  let to: { x: number; y: number };
  if (toEl) {
    const anchor = activityCardTopAnchor(toEl.getBoundingClientRect());
    to = toFlightHostPoint(anchor.x, anchor.y, hostRect);
  } else {
    to = { x: from.x, y: from.y - 96 };
  }
  const midX = from.x + (to.x - from.x) * 0.45;
  const midY = Math.min(from.y, to.y) - Math.abs(to.y - from.y) * 0.28 - 24;

  return {
    kind: "excess",
    fromX: from.x,
    fromY: from.y,
    midX,
    midY,
    toX: to.x,
    toY: to.y,
    color: V3_EXCESS_TRANSFER_FLIGHT_COLOR,
  };
}

/** Map root kind → activity card kind (1:1 Water/Sun/Fertilizer). */
export function v3RootToActivityKind(
  kind: EconomyV3RootKind,
): EconomyV3RootKind {
  return kind;
}

/**
 * Floater label for root → activity transfer (`+10 с`).
 * Whole seconds only; empty when nothing transferable.
 */
export function formatV3TransferSecondsLabel(seconds: unknown): string {
  const n = Math.max(0, Math.floor(Number(seconds) || 0));
  if (n <= 0) return "";
  return `+${n} с`;
}

const pulseTimers = new WeakMap<Element, ReturnType<typeof setTimeout>>();

/** Brief receive pulse on the matching activity card (visual only). */
export function pulseV3ActivityReceive(
  kind: EconomyV3RootKind,
  doc: Document = document,
  durationMs = 420,
): void {
  const el = doc.querySelector(V3_ACTIVITY_CARD_SELECTOR(kind));
  if (!el) return;
  const prev = pulseTimers.get(el);
  if (prev != null && typeof globalThis.clearTimeout === "function") {
    globalThis.clearTimeout(prev);
    pulseTimers.delete(el);
  }
  el.classList.add("v3-activity-card--receive");
  if (typeof globalThis.setTimeout !== "function") return;
  const id = globalThis.setTimeout(() => {
    el.classList.remove("v3-activity-card--receive");
    pulseTimers.delete(el);
  }, durationMs);
  pulseTimers.set(el, id);
}

/** Brief receive pulse on the Metelka button after excess collect. */
export function pulseMetelkaReceive(
  doc: Document = document,
  durationMs = 420,
): void {
  const el = doc.querySelector(METELKA_CARD_SELECTOR);
  if (!el) return;
  const prev = pulseTimers.get(el);
  if (prev != null && typeof globalThis.clearTimeout === "function") {
    globalThis.clearTimeout(prev);
    pulseTimers.delete(el);
  }
  el.classList.add("v3-activity-card--receive");
  if (typeof globalThis.setTimeout !== "function") return;
  const id = globalThis.setTimeout(() => {
    el.classList.remove("v3-activity-card--receive");
    pulseTimers.delete(el);
  }, durationMs);
  pulseTimers.set(el, id);
}
