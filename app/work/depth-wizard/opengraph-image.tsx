import { ogCard, OG_SIZE } from '@/lib/og';

export const alt = 'Depth Wizard case study';
export const size = OG_SIZE;
export const contentType = 'image/png';

export default function Image() {
  return ogCard({ kicker: 'Monocular height estimation · SIH 2026', title: 'Depth Wizard', line: 'Height from one satellite image: 1.68 m MAE on 2,861 GAMUS test tiles, against 4.43 m for predicting zero.', foot: 'GAMUS test split and LiDAR' });
}
