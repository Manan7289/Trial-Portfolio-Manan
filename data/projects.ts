/**
 * Projects shown in the Work section. Every figure is traced in the resume's SOURCES table
 * (internship workspace, resume_v5/README.md): dronecore's signed evidence matrix, the Aiml_project (CadastraAI)
 * README and the Depth Wizard (SIH_P2) README.
 */

export const CAPABILITIES = [
  'Autonomy and decisions',
  'State estimation',
  'Planning and control',
  'MAVLink, PX4, ArduPilot',
  'Validation and testing',
  'Computer vision',
  'Geospatial',
  'Backend and APIs',
] as const;

export type Capability = (typeof CAPABILITIES)[number];

export interface Project {
  id: 'dronecore' | 'onboard-nav' | 'cadastra' | 'depth';
  /** Shows a "Currently working on" badge on the row */
  inProgress?: boolean;
  n: string;
  title: string;
  tag: string;
  summary: string;
  role: string;
  tech: string[];
  metrics: string[];
  capabilities: Capability[];
  /** Case-study page; projects without one open in a dialog */
  href?: string;
  /** Preview image shown in the project row */
  thumb?: { src: string; alt: string; width: number; height: number };
  repo?: string;
}

export const PROJECTS: Project[] = [
  {
    id: 'dronecore',
    n: '01',
    title: 'Autonomous drone software: dronecore',
    tag: 'Personal project · simulation and SITL, not yet flown',
    summary:
      'Onboard autonomy and validation engine for multirotors. It grades how well the aircraft knows where it is, detects sensor, motor and battery faults, estimates wind, and chooses between returning, diverting or landing, recording why. The same navigator flies a 6-DOF simulation and real PX4 and ArduPilot firmware in software-in-the-loop.',
    role: 'Personal project, Jun 2026 – present',
    tech: ['Python', 'MAVLink v2', 'PX4', 'ArduPilot', 'NumPy', 'three.js'],
    metrics: ['48/48 SITL demo runs', '17/17 SITL safety cases', '2,500+ tests'],
    capabilities: ['Autonomy and decisions', 'State estimation', 'Planning and control', 'MAVLink, PX4, ArduPilot', 'Validation and testing'],
    href: '/work/dronecore',
    thumb: {
      src: '/dronecore/demo-2-urban.png',
      alt: 'dronecore flying a simulated quadrotor over a mapped power line, avoiding an unmapped crane found by lidar',
      width: 1280,
      height: 720,
    },
  },
  {
    id: 'onboard-nav',
    n: '02',
    title: 'GPS-denied onboard navigation',
    tag: 'Personal project · part of dronecore · simulation and SITL, not yet flown',
    inProgress: true,
    summary:
      'Lets the drone fly with GNSS off. A stereo-inertial error-state Kalman filter with an OpenCV front end estimates position onboard, an integrity guard grades the estimate and lands when vision is lost, and ArduCopter (through ROS 2 Jazzy nodes) and PX4 fly on the result in SITL over MAVLink. PX4 passed 5 of 5 trials, but only 2 of 5 on a later re-flight with a new clock-synchronisation option on. A newer long-range mode (downward optical flow, map matching, spoofing checks) passes 9 of 12 conditions in simulation; its 1 km SITL legs have not passed yet. Next: fix that, then a bench test on real hardware.',
    role: 'Personal project, Nov 2026 – present',
    tech: ['Python', 'NumPy', 'OpenCV', 'ROS 2 Jazzy', 'Gazebo', 'MAVLink', 'ArduPilot', 'PX4'],
    metrics: ['0.05–0.15 m ATE on EuRoC', '3/3 GNSS-off squares within 0.85 m (SITL, ROS 2)', '9/12 GNSS-denied conditions (simulation)'],
    capabilities: ['State estimation', 'Computer vision', 'MAVLink, PX4, ArduPilot', 'Validation and testing'],
  },
  {
    id: 'cadastra',
    n: '03',
    title: 'CadastraAI',
    tag: 'Team ELAVI · Smart India Hackathon 2026, college round Rank 1',
    summary:
      'Turns drone orthoimagery into building footprints, roads, land use and parcel polygons, flags encroachments, and exports GIS files after review in a web workbench. I built the Flask backend and integrated the team’s models.',
    role: 'Backend and model integration (team of students)',
    tech: ['Python', 'PyTorch', 'Mask R-CNN', 'SegFormer', 'U-Net', 'Flask', 'Leaflet'],
    metrics: ['Building IoU 0.52 → 0.81', 'Inria IoU 0.748 → 0.795', 'UAVid mIoU 0.634 → 0.700'],
    capabilities: ['Computer vision', 'Geospatial', 'Backend and APIs'],
    repo: 'https://github.com/Manan7289/Aiml_project',
  },
  {
    id: 'depth',
    n: '04',
    title: 'Depth Wizard',
    tag: 'Two-person team · Smart India Hackathon problem 26175',
    summary:
      'Predicts surface height from a single RGB satellite image by fine-tuning Depth Anything V2 on the GAMUS dataset, then shows it as navigable 3D terrain. Evaluated once on a held-out test split against LiDAR-derived heights and three baselines.',
    role: 'Team of two',
    tech: ['Python', 'PyTorch', 'Depth Anything V2', 'FastAPI', 'three.js'],
    metrics: ['1.41 m MAE', '3.10 m RMSE', 'r = 0.905'],
    capabilities: ['Computer vision', 'Geospatial', 'Validation and testing'],
  },
];
