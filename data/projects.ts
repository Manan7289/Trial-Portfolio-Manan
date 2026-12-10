/** Project index. Order is the site's hierarchy; dronecore is the flagship. */
export type Project = {
  slug: string;
  title: string;
  /** one line a recruiter can read in five seconds */
  line: string;
  domain: string;
  period: string;
  role: string;
  evidence: string;
  /** image used for the shared-element transition between the index and the case study */
  media?: { src: string; alt: string; width: number; height: number };
  repo?: string;
};

export const PROJECTS: Project[] = [
  {
    slug: 'dronecore',
    title: 'dronecore',
    line: 'Onboard autonomy for multirotors: navigation, health monitoring, mission decisions and recovery, run against real autopilot firmware in SITL.',
    domain: 'Autonomous systems',
    period: 'Jun 2026 – present',
    role: 'Designed and built; personal project',
    evidence: 'Simulation and SITL. Not yet flown.',
  },
  {
    slug: 'gnss-denied-navigation',
    title: 'Navigation without GNSS',
    line: 'dronecore’s onboard navigator: a stereo-inertial error-state filter with an integrity guard, extended to long range with downward flow and map matching.',
    domain: 'State estimation',
    period: 'Nov 2026 – present',
    role: 'Designed and built; part of dronecore',
    evidence: 'Recorded data (EuRoC), simulation and SITL. Not yet flown.',
  },
  {
    slug: 'cadastraai',
    title: 'CadastraAI',
    line: 'Drone orthoimagery to building footprints, land use and parcel polygons for cadastral mapping, reviewed in a web workbench and exported to GIS.',
    domain: 'Geospatial computer vision',
    period: 'Aug – Dec 2026',
    role: 'Frontend, backend integration and model improvement; Team ELAVI',
    evidence: 'Held-out test sets; Smart India Hackathon 2026, college round, Rank 1.',
    media: { src: '/work/cadastraai/inria-3-image.webp', alt: 'Aerial image of a suburban block from the Inria test set', width: 366, height: 366 },
    repo: 'https://github.com/Manan7289/Aiml_project',
  },
  {
    slug: 'depth-wizard',
    title: 'Depth Wizard',
    line: 'Above-ground height from a single satellite image: Depth Anything V2 fine-tuned on GAMUS and scored against LiDAR.',
    domain: 'Monocular height estimation',
    period: 'Sep 2026',
    role: 'Built with one teammate across the whole pipeline',
    evidence: 'GAMUS held-out test split, 2,861 tiles.',
    media: { src: '/work/depth-wizard/PHL_4529-rgb.webp', alt: 'Satellite tile of Philadelphia from the GAMUS test split', width: 512, height: 512 },
  },
];

export function neighbours(slug: string) {
  const i = PROJECTS.findIndex((p) => p.slug === slug);
  return {
    prev: i > 0 ? PROJECTS[i - 1] : null,
    next: i < PROJECTS.length - 1 ? PROJECTS[i + 1] : PROJECTS[0],
  };
}
