'use client';
import { useState } from 'react';

/**
 * dronecore's onboard pipeline as it runs against autopilot firmware, from docs/SYSTEM_ARCHITECTURE.md
 * sections 2, 8 and 9 and the package layout in src/dronecore/. Each stage can be inspected.
 */
type Node = { id: string; stage: string; pkg: string; rate: string; does: string; modules: string[]; out: string };

const NODES: Node[] = [
  {
    id: 'sense',
    stage: 'Sense',
    pkg: 'backends/',
    rate: '10–200 Hz',
    does: 'Reads the autopilot’s estimate, attitude, GNSS report, health bits and estimator test ratios over MAVLink. In SITL, the lidar and cameras are dronecore’s sensor models placed at the simulator’s true pose; that is the only module allowed to read it.',
    modules: ['backends/mavlink.py', 'backends/sitl_sensors.py'],
    out: 'readings',
  },
  {
    id: 'nav',
    stage: 'Navigate',
    pkg: 'nav/',
    rate: '10 Hz out',
    does: 'With GNSS available, one confidence grade from the autopilot’s own estimate. Without it, a stereo-inertial error-state Kalman filter, or downward flow and map fixes at height, watched by an integrity guard that grades NOMINAL, DEGRADED or LOST.',
    modules: ['nav/eskf.py', 'nav/guard.py', 'nav/downflow.py', 'nav/mapmatch.py', 'core/confidence.py'],
    out: 'pose, σ, grade',
  },
  {
    id: 'judge',
    stage: 'Judge',
    pkg: 'judgement/',
    rate: '10 Hz',
    does: 'Turns the state into hazards in one shared vocabulary: navigation confidence, sensor and motor health, energy reserve, wind. Lists the options still feasible for this airframe and battery.',
    modules: ['judgement/hazards.py', 'judgement/feasibility.py', 'judgement/propulsion.py'],
    out: 'hazards, options',
  },
  {
    id: 'decide',
    stage: 'Decide',
    pkg: 'engine/ · judgement/policy',
    rate: 'on event',
    does: 'A pure mission state machine picks continue, HOLD, DIVERT, RTL or LAND with one selection rule and a severity ladder. Every choice, and every option rejected, is written as a decision record.',
    modules: ['engine/', 'judgement/policy.py', 'judgement/records.py', 'autonomy/manager.py'],
    out: 'decision record',
  },
  {
    id: 'plan',
    stage: 'Plan',
    pkg: 'planning/ · flight/trajectory',
    rate: '10 Hz checks',
    does: 'Routes over terrain and around mapped and sensed obstacles, re-plans locally, and shapes minimum-jerk segments scaled until speed, acceleration, jerk and tilt are feasible.',
    modules: ['planning/', 'flight/planner.py', 'flight/trajectory.py'],
    out: 'trajectory',
  },
  {
    id: 'vehicle',
    stage: 'Command',
    pkg: 'vehicle/',
    rate: 'setpoint stream',
    does: 'Streams position, velocity and acceleration setpoints in GUIDED (ArduCopter) or OFFBOARD (PX4). Plans are kept geodetically, and a frame guard turns an estimator reset into a committed stop rather than a setpoint jump.',
    modules: ['vehicle/mavlink_vehicle.py', 'vehicle/mavlink/setpoint_stream.py', 'core/frame_guard.py'],
    out: 'MAVLink',
  },
  {
    id: 'ap',
    stage: 'Autopilot',
    pkg: 'ArduCopter 4.7.2 · PX4 1.16',
    rate: 'firmware',
    does: 'Unmodified autopilot firmware in software-in-the-loop does the position and attitude control and its own land detection; the last metre of every landing is the autopilot’s LAND.',
    modules: ['SITL (ArduCopter)', 'SIH (PX4)'],
    out: '',
  },
];

const SUPERVISOR: Node = {
  id: 'sup',
  stage: 'Independent supervisor',
  pkg: 'supervisor/',
  rate: 'separate process',
  does: 'Trusts nothing the core computes. It watches the autopilot’s own position, altitude and battery, the core’s 10 Hz heartbeat and a copy of every setpoint. When a bound is crossed (fence less braking distance, altitude band, energy floor, three missed heartbeats, a setpoint step too large) it asks the autopilot for HOLD, RTL or LAND. It never sends setpoints. Standard library and pymavlink only.',
  modules: ['supervisor/bounds.py', 'supervisor/__init__.py'],
  out: '',
};

export default function ArchitectureDiagram() {
  const [sel, setSel] = useState<string>('nav');
  const all = [...NODES, SUPERVISOR];
  const cur = all.find((n) => n.id === sel)!;
  const idx = NODES.findIndex((n) => n.id === sel);

  return (
    <div className="plate survey border border-plate-rule rounded-[2px] p-4 sm:p-6">
      <ol className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-7 gap-2 lg:gap-0" aria-label="Onboard pipeline, in data-flow order">
        {NODES.map((n, i) => {
          const on = n.id === sel;
          const lit = idx >= 0 && (i === idx - 1 || i === idx);
          return (
            <li key={n.id} className="relative lg:pr-5">
              <button
                type="button"
                onClick={() => setSel(n.id)}
                onMouseEnter={() => setSel(n.id)}
                aria-pressed={on}
                className={`w-full h-full text-left px-3 py-3 border rounded-[2px] transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-accent-light ${
                  on ? 'border-accent-light bg-plate-2 text-plate-ink' : 'border-plate-rule text-plate-ink-2 hover:text-plate-ink hover:border-plate-ink-2'
                }`}
              >
                <span className="block t-data text-[11px] opacity-70">{String(i + 1).padStart(2, '0')}</span>
                <span className="block font-medium text-[0.95rem] mt-0.5">{n.stage}</span>
                <span className="block t-data text-[11px] mt-1 break-words">{n.pkg}</span>
              </button>
              {n.out && (
                <span aria-hidden className="hidden lg:flex absolute right-0 top-1/2 -translate-y-1/2 w-5 items-center justify-center">
                  <svg viewBox="0 0 20 10" className="w-5 h-2.5">
                    <path
                      d="M1 5H17M13 1.5L17 5L13 8.5"
                      fill="none"
                      stroke={lit && i === idx ? 'var(--color-accent-light)' : 'var(--color-plate-rule)'}
                      strokeWidth={1.4}
                      className={lit && i === idx ? 'flow-edge' : ''}
                    />
                  </svg>
                </span>
              )}
            </li>
          );
        })}
      </ol>

      <div className="mt-3 relative">
        <span aria-hidden className="hidden lg:block absolute -top-3 left-[calc(100%*13/14)] h-3 border-l border-dashed border-plate-ink-2" />
        <button
          type="button"
          onClick={() => setSel('sup')}
          onMouseEnter={() => setSel('sup')}
          aria-pressed={sel === 'sup'}
          className={`w-full text-left px-3 py-3 border border-dashed rounded-[2px] transition-colors duration-200 flex flex-wrap gap-x-4 gap-y-1 items-baseline ${
            sel === 'sup' ? 'border-accent-light bg-plate-2 text-plate-ink' : 'border-plate-ink-2/60 text-plate-ink-2 hover:text-plate-ink'
          }`}
        >
          <span className="font-medium text-[0.95rem]">{SUPERVISOR.stage}</span>
          <span className="t-data text-[11px]">{SUPERVISOR.pkg} · watches the autopilot and the core · may only ask for HOLD, RTL or LAND</span>
        </button>
      </div>

      <div className="mt-5 grid md:grid-cols-[1fr_15rem] gap-6 border-t border-plate-rule pt-5" aria-live="polite">
        <div>
          <p className="text-plate-ink font-medium">
            {cur.stage} <span className="t-data text-[12px] text-plate-ink-2 ml-2">{cur.rate}</span>
          </p>
          <p className="t-body text-plate-ink-2 mt-2 max-w-[44rem]">{cur.does}</p>
        </div>
        <div>
          <p className="t-small text-plate-ink-2">Modules</p>
          <ul className="mt-1 t-data text-[12px] text-plate-ink space-y-0.5">
            {cur.modules.map((m) => (
              <li key={m}>{m}</li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
