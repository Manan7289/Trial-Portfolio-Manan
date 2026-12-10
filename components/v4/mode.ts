/**
 * Whether the immersive 3D runs, as an external store for useSyncExternalStore.
 * By default 3D runs only with WebGL 2, without prefers-reduced-motion, without Save-Data, on a device with more than
 * two cores and more than 2 GB of memory (where the browser says). The header toggle overrides that either way: "off"
 * always gives the still version; "on" is an explicit opt-in that still requires WebGL 2.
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

export function deviceCapable() {
  const nav = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } };
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return false;
  if (nav.connection?.saveData) return false;
  if ((nav.hardwareConcurrency ?? 4) <= 2) return false;
  if ((nav.deviceMemory ?? 4) <= 2) return false;
  return hasWebGL2();
}

export function getMode(): Mode {
  let pref: string | null = null;
  try {
    pref = localStorage.getItem(KEY);
  } catch {}
  if (pref === 'off') return 'still';
  if (pref === 'on') return hasWebGL2() ? '3d' : 'still';
  return deviceCapable() ? '3d' : 'still';
}

export const getServerMode = (): Mode => 'pending';

export function subscribe(cb: () => void) {
  const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
  mq.addEventListener('change', cb);
  window.addEventListener('storage', cb);
  window.addEventListener(EVENT, cb);
  return () => {
    mq.removeEventListener('change', cb);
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
