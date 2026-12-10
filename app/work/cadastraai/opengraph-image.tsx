import { ogCard, OG_SIZE } from '@/lib/og';

export const alt = 'CadastraAI case study';
export const size = OG_SIZE;
export const contentType = 'image/png';

export default function Image() {
  return ogCard({ kicker: 'Geospatial computer vision · SIH 2026', title: 'CadastraAI', line: 'Segmentation study: Inria building IoU 0.748 → 0.789 and UAVid mIoU 0.643 → 0.702 under the same test rules.', foot: 'Held-out test sets' });
}
