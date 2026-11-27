/**
 * Debug wrench and the game share no React tree.
 * Opening asks the game to close other windows first; the game can close the wrench.
 */

export type DebugPanelDecision =
  | { ok: true }
  | { ok: false; message: string };

type Prepare = () => DebugPanelDecision;

let prepare: Prepare | null = null;
let open = false;
const listeners = new Set<() => void>();

export function debugOpenBlockedReason(input: {
  minigame: boolean;
  cleaning: boolean;
  resultOpen: boolean;
}): string | null {
  if (input.minigame) return "Сначала закончите мини-игру";
  if (input.cleaning) return "Сначала закончите уборку";
  if (input.resultOpen) return "Сначала закройте результат уборки";
  return null;
}

export function registerDebugPanelPrepare(fn: Prepare | null) {
  prepare = fn;
}

export function requestDebugPanelOpen(): DebugPanelDecision {
  if (!prepare) return { ok: true };
  return prepare();
}

export function subscribeDebugPanelOpen(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function getDebugPanelOpen() {
  return open;
}

export function setDebugPanelOpen(next: boolean) {
  if (open === next) return;
  open = next;
  listeners.forEach((listener) => listener());
}

export function closeDebugPanel() {
  setDebugPanelOpen(false);
}
