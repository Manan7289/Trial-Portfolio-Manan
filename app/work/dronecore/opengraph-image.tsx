import { ogCard, OG_SIZE } from '@/lib/og';

export const alt = 'dronecore case study';
export const size = OG_SIZE;
export const contentType = 'image/png';

export default function Image() {
  return ogCard({ kicker: 'Flagship · case study', title: 'dronecore', line: 'Onboard autonomy for multirotors. 48/48 SITL demonstrations, 17/17 safety cases, on ArduCopter and PX4.', foot: 'Simulation and SITL · not yet flown' });
}
