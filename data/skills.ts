/**
 * Skills for the homepage helix: only entries from the SKILLS section of the résumé (public/Manan_Garg_Resume.pdf)
 * that one of this site's projects demonstrates. Each evidence line restates the résumé's project text or a fact
 * already in docs/PROJECT_FACTS.md; nothing here is new. Listed on the résumé but not shown by a project here:
 * RESUME_ONLY (the homepage names them under the helix, so the list stays complete).
 */
export type Skill = {
  name: string;
  area: 'UAV and autonomy' | 'Programming' | 'Vision and geospatial' | 'Tools';
  project: 'dronecore' | 'gnss-denied-navigation' | 'cadastraai' | 'depth-wizard';
  evidence: string;
};

export const SKILLS: readonly Skill[] = [
  { name: 'SITL', area: 'UAV and autonomy', project: 'dronecore', evidence: '48/48 demonstrations on two autopilots' },
  { name: 'MAVLink v2', area: 'UAV and autonomy', project: 'dronecore', evidence: 'commands both autopilots in SITL' },
  { name: 'ArduPilot', area: 'UAV and autonomy', project: 'dronecore', evidence: 'ArduCopter 4.7.2 SITL' },
  { name: 'PX4', area: 'UAV and autonomy', project: 'dronecore', evidence: 'PX4 1.16 SIH' },
  { name: 'ROS 2', area: 'UAV and autonomy', project: 'dronecore', evidence: 'simulated ArduCopter under ROS 2' },
  { name: 'Gazebo', area: 'UAV and autonomy', project: 'dronecore', evidence: 'in dronecore’s simulation stack' },
  { name: 'State estimation', area: 'UAV and autonomy', project: 'dronecore', evidence: 'Mahony and Kalman filters' },
  { name: 'Sensor fusion', area: 'UAV and autonomy', project: 'gnss-denied-navigation', evidence: 'stereo-inertial error-state filter' },
  { name: 'Visual-inertial odometry', area: 'UAV and autonomy', project: 'gnss-denied-navigation', evidence: 'EuRoC error 0.053–0.154 m RMSE' },
  { name: 'Optical flow', area: 'UAV and autonomy', project: 'gnss-denied-navigation', evidence: 'downward flow for long range' },
  { name: 'Map matching', area: 'UAV and autonomy', project: 'gnss-denied-navigation', evidence: 'map fixes on the 1 km leg' },
  { name: 'A* path planning', area: 'UAV and autonomy', project: 'dronecore', evidence: '3D A* with replanning' },
  { name: 'Trajectory generation', area: 'UAV and autonomy', project: 'dronecore', evidence: 'minimum-jerk trajectories' },
  { name: 'PID and cascaded control', area: 'UAV and autonomy', project: 'dronecore', evidence: '0.40 m RMS tracking at 3 m/s, SITL' },
  { name: 'Python', area: 'Programming', project: 'dronecore', evidence: 'dronecore and CadastraAI' },
  { name: 'OpenCV', area: 'Vision and geospatial', project: 'gnss-denied-navigation', evidence: 'the vision front end' },
  { name: 'PyTorch', area: 'Vision and geospatial', project: 'cadastraai', evidence: 'retrained U-Net and SegFormer' },
  { name: 'Segmentation', area: 'Vision and geospatial', project: 'cadastraai', evidence: 'Inria building IoU 0.748 → 0.795' },
  { name: 'Monocular depth estimation', area: 'Vision and geospatial', project: 'depth-wizard', evidence: 'MAE 1.68 m on GAMUS' },
  { name: 'GeoJSON', area: 'Vision and geospatial', project: 'cadastraai', evidence: 'GIS export from the workbench' },
  { name: 'pytest', area: 'Tools', project: 'dronecore', evidence: '2,800+ automated tests' },
  { name: 'Linux', area: 'Tools', project: 'dronecore', evidence: 'in dronecore’s stack' },
  { name: 'Flask', area: 'Tools', project: 'cadastraai', evidence: 'backend integration, with two teammates' },
];

export const RESUME_ONLY = ['C++', 'TypeScript', 'JavaScript', 'GeoTIFF', 'Git', 'GitHub Actions', 'FastAPI'] as const;
