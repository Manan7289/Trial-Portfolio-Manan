/**
 * Whether something covers the page (the résumé dialog), so the 3D scene should stop drawing. The dialog sets it; the
 * scene subscribes and switches its render loop off and back on. Nothing about the scene's state changes.
 */
let paused = false;
const listeners = new Set<() => void>();

export const isScenePaused = () => paused;

export function setScenePaused(value: boolean) {
  if (value === paused) return;
  paused = value;
  for (const listener of listeners) listener();
}

export function subscribeScenePause(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
