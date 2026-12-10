import { ogCard, OG_SIZE } from '@/lib/og';

export const alt = 'Manan Garg: robotics and autonomy software';
export const size = OG_SIZE;
export const contentType = 'image/png';

export default function Image() {
  return ogCard({ kicker: 'Robotics and autonomy software', title: 'Manan Garg', line: 'Navigation, health monitoring and mission decisions for drones, run against real PX4 and ArduPilot firmware in SITL.', foot: 'Not yet flown' });
}
