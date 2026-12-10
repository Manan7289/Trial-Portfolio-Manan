import { ogCard, OG_SIZE } from '@/lib/og';

export const alt = 'Navigation without GNSS case study';
export const size = OG_SIZE;
export const contentType = 'image/png';

export default function Image() {
  return ogCard({ kicker: 'Research · part of dronecore', title: 'Navigation without GNSS', line: 'Stereo-inertial error-state filter with an integrity guard. 0.05–0.15 m ATE on EuRoC; 9 of 12 conditions met in simulation.', foot: 'Recorded data, simulation, SITL' });
}
