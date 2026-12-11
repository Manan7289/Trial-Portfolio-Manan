export type Mode = 'pending' | '3d' | 'still';
export type Motion = 'auto' | 'full' | 'reduced';

const VIEW = 'v4-3d';
const MOTION = 'v4-motion';
const EVENT = 'v4-preference';
const QUERY = '(prefers-reduced-motion: reduce)';
const session = new Map<string, string>();
let webgl: boolean | undefined;
let rendererFailed = false;

function read(key: string) {
  if (session.has(key)) return session.get(key);
  try {
    return localStorage.getItem(key);
  } catch {
    return session.get(key);
  }
}

function write(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
    session.delete(key);
  } catch {
    session.set(key, value);
  }
  window.dispatchEvent(new Event(EVENT));
}

export function hasWebGL2() {
  if (webgl === undefined) {
    try {
      const gl = document.createElement('canvas').getContext('webgl2');
      webgl = !!gl;
      gl?.getExtension('WEBGL_lose_context')?.loseContext();
    } catch {
      webgl = false;
    }
  }
  return webgl;
}

export function getMode(): Mode {
  return !rendererFailed && read(VIEW) !== 'off' && hasWebGL2() ? '3d' : 'still';
}

export function getMotion(): Motion {
  const value = read(MOTION);
  return value === 'full' || value === 'reduced' ? value : 'auto';
}

export function isReduced() {
  const motion = getMotion();
  return motion === 'reduced' || (motion === 'auto' && matchMedia(QUERY).matches);
}

export function setView(on: boolean) {
  rendererFailed = false;
  write(VIEW, on ? 'on' : 'off');
}

export function showStillAfterError() {
  rendererFailed = true;
  window.dispatchEvent(new Event(EVENT));
}
export const setMotion = (motion: Motion) => write(MOTION, motion);
export const serverMode = (): Mode => 'pending';
export const serverMotion = (): Motion => 'auto';

export function subscribe(cb: () => void) {
  const media = matchMedia(QUERY);
  media.addEventListener('change', cb);
  window.addEventListener('storage', cb);
  window.addEventListener(EVENT, cb);
  return () => {
    media.removeEventListener('change', cb);
    window.removeEventListener('storage', cb);
    window.removeEventListener(EVENT, cb);
  };
}
