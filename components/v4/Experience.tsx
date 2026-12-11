'use client';
import dynamic from 'next/dynamic';
import { useEffect, useSyncExternalStore } from 'react';
import { getMode, hasWebGL2, getServerMode, setPreference, subscribe } from './mode';

// three, React Three Fiber and GSAP live in this chunk; it is requested only when the 3D will run.
const World = dynamic(() => import('./World'), { ssr: false });

let fragmentRestored = false;

/** Decides between the live 3D world and the still version, and marks the choice on <html> for the CSS. */
export default function Experience() {
  const mode = useSyncExternalStore(subscribe, getMode, getServerMode);
  useEffect(() => {
    // an inline script in the page set the flag before first paint; leave it until the mode is known
    if (mode === 'pending') return;
    document.documentElement.dataset.v4 = mode;
    // The 3D layout is taller than the still one. If the page opened at a #fragment, keep the visitor there.
    const id = decodeURIComponent(location.hash.slice(1));
    if (id && !fragmentRestored) {
      fragmentRestored = true;
      document.getElementById(id)?.scrollIntoView({ behavior: 'instant' });
    }
    return () => {
      delete document.documentElement.dataset.v4;
    };
  }, [mode]);
  return mode === '3d' ? <World /> : null;
}

/** Header control: turn the 3D off (remembered) or back on. */
export function ThreeToggle() {
  const mode = useSyncExternalStore(subscribe, getMode, getServerMode);
  // the placeholder holds the button's size so the header does not shift when it appears
  const ph = (
    <span className="v4-toggle v4-toggle-ph" aria-hidden>
      Light version
    </span>
  );
  if (mode === 'pending') return ph;
  const on = mode === '3d';
  // nothing to turn on without WebGL 2
  if (!on && !hasWebGL2()) return ph;
  return (
    <button
      type="button"
      className="v4-toggle"
      onClick={() => setPreference(!on)}
      title={on ? 'The same page without the 3D scene: lighter and still' : 'Show the 3D scene again'}
    >
      {on ? 'Light version' : '3D version'}
    </button>
  );
}
