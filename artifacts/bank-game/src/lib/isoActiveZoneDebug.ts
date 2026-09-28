/**
 * Debug-only Active Grid visualization.
 * Local debug panel toggles this; IsoGridOverlay subscribes.
 */

let visible = false;
const listeners = new Set<() => void>();

function emit() {
  for (const listener of listeners) listener();
}

export function isIsoActiveGridVisible(): boolean {
  return visible;
}

export function setIsoActiveGridVisible(next: boolean): void {
  const value = next === true;
  if (visible === value) return;
  visible = value;
  emit();
}

export function subscribeIsoActiveGridVisible(
  listener: () => void,
): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
