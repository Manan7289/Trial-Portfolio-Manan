'use client';
import dynamic from 'next/dynamic';
import { Component, type ReactNode, useLayoutEffect, useRef, useSyncExternalStore } from 'react';
import type { GnssLabelText } from './gnss';
import { getMode, getMotion, hasWebGL2, isReduced, serverMode, serverMotion, setMotion, setView, showStillAfterError, subscribe } from './mode';

const World = dynamic(() => import('./World'), { ssr: false });

class SceneBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch() { showStillAfterError(); }
  render() { return this.state.failed ? null : this.props.children; }
}

export default function Experience({ gnssLabels }: { gnssLabels?: GnssLabelText }) {
  const mode = useSyncExternalStore(subscribe, getMode, serverMode);
  const reduced = useSyncExternalStore(subscribe, isReduced, () => false);
  const initialized = useRef(false);
  useLayoutEffect(() => {
    if (mode === 'pending') return;
    const root = document.documentElement;
    root.dataset.v4 = mode;
    root.dataset.v4Motion = reduced ? 'reduced' : 'full';
    if (!initialized.current) {
      initialized.current = true;
      const target = document.getElementById(location.hash.slice(1));
      // Respect a history entry whose scroll position is already restored.
      if (target && !window.scrollY) target.scrollIntoView({ behavior: 'instant' });
    }
    return () => {
      delete root.dataset.v4;
      delete root.dataset.v4Motion;
    };
  }, [mode, reduced]);
  return mode === '3d' ? <SceneBoundary><World reduced={reduced} gnssLabels={gnssLabels} /></SceneBoundary> : null;
}

export function ViewOptions() {
  const mode = useSyncExternalStore(subscribe, getMode, serverMode);
  const motion = useSyncExternalStore(subscribe, getMotion, serverMotion);
  const available = mode !== 'pending' && hasWebGL2();
  function toggleView() {
    // Keep the same project in view when changing between the tall journey and the editorial layout.
    const sections = document.querySelectorAll<HTMLElement>('[data-chapter]');
    const active = Array.from(sections).find(el => el.getBoundingClientRect().bottom > innerHeight / 2);
    setView(mode !== '3d');
    requestAnimationFrame(() => active?.scrollIntoView({ behavior: 'instant' }));
  }
  return (
    <>
      <button type="button" className="v4-toggle" popoverTarget="v4-view-options" disabled={mode === 'pending'}>
        View options
      </button>
      <div id="v4-view-options" className="v4-options" popover="auto">
        <fieldset>
          <legend>Motion</legend>
          {([['auto', 'Auto'], ['full', 'Full Motion'], ['reduced', 'Reduced Motion']] as const).map(([value, label]) => (
            <label key={value}>
              <input type="radio" name="v4-motion" value={value} checked={motion === value}
                onChange={() => setMotion(value)} />
              {label}
            </label>
          ))}
          <small>Auto follows your device setting.</small>
        </fieldset>
        <button type="button" className="v4-toggle" onClick={toggleView} disabled={!available}>
          {mode === '3d' ? 'Light version' : '3D version'}
        </button>
      </div>
    </>
  );
}
