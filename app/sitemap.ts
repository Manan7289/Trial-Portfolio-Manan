import type { MetadataRoute } from 'next';
import { SITE_URL } from '@/data/site';
import { PROJECTS } from '@/data/projects';
import { NOTES } from '@/data/notes';

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: SITE_URL, changeFrequency: 'monthly', priority: 1 },
    ...PROJECTS.map((p) => ({ url: `${SITE_URL}/work/${p.slug}`, changeFrequency: 'monthly' as const, priority: p.slug === 'dronecore' ? 0.9 : 0.8 })),
    { url: `${SITE_URL}/notes`, changeFrequency: 'monthly', priority: 0.6 },
    ...NOTES.map((n) => ({ url: `${SITE_URL}/notes/${n.slug}`, changeFrequency: 'yearly' as const, priority: 0.5 })),
  ];
}
