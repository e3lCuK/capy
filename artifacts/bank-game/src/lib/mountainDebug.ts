/**
 * Mountain overlay flag. The debug panel no longer exposes this toggle.
 */

let visible = false;
const listeners = new Set<() => void>();

function emit() {
  for (const listener of listeners) listener();
}

export function isMountainDebugVisible(): boolean {
  return visible;
}

export function setMountainDebugVisible(next: boolean): void {
  const value = next === true;
  if (visible === value) return;
  visible = value;
  emit();
}

export function subscribeMountainDebugVisible(
  listener: () => void,
): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
