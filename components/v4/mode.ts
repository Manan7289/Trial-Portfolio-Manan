/**
 * Whether the immersive 3D runs, as an external store for useSyncExternalStore.
 * By default 3D runs wherever the browser has WebGL 2 (Manan's choice, 2026-12-11: always open in 3D, also with
 * prefers-reduced-motion; reduced motion only skips the intro animation). The header toggle overrides that: "off"
 * gives the still version until it is turned back on.
 */
export type Mode = 'pending' | '3d' | 'still';

const KEY = 'v4-3d';
const EVENT = 'v4-mode';
let webgl: boolean | null = null;

export function hasWebGL2() {
  if (webgl === null) {
    try {
      const c = document.createElement('canvas');
      const gl = c.getContext('webgl2');
      webgl = !!gl;
      gl?.getExtension('WEBGL_lose_context')?.loseContext();
    } catch {
      webgl = false;
    }
  }
  return webgl;
}

export function getMode(): Mode {
  let pref: string | null = null;
  try {
    pref = localStorage.getItem(KEY);
  } catch {}
  if (pref === 'off') return 'still';
  return hasWebGL2() ? '3d' : 'still';
}

export const getServerMode = (): Mode => 'pending';

export function subscribe(cb: () => void) {
  window.addEventListener('storage', cb);
  window.addEventListener(EVENT, cb);
  return () => {
    window.removeEventListener('storage', cb);
    window.removeEventListener(EVENT, cb);
  };
}

export function setPreference(on: boolean) {
  try {
    localStorage.setItem(KEY, on ? 'on' : 'off');
  } catch {}
  window.dispatchEvent(new Event(EVENT));
}
