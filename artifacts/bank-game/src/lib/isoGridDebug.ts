/**
 * Debug-only isometric grid visibility.
 * Local debug panel toggles this; IsoGridOverlay subscribes.
 */

let visible = false;
const listeners = new Set<() => void>();

function emit() {
  for (const listener of listeners) listener();
}

export function isIsoGridVisible(): boolean {
  return visible;
}

export function setIsoGridVisible(next: boolean): void {
  const value = next === true;
  if (visible === value) return;
  visible = value;
  emit();
}

export function subscribeIsoGridVisible(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
