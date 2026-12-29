import type { MetadataRoute } from 'next';

import { site } from '@/configs/site';
import { readWorks } from '@/services/works';

export const dynamic = 'force-dynamic';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const paths = new Set([
    '/',
    '/about',
    '/works',
    '/contact',
    '/works/rc-plane-2',
    '/works/symphony',
    '/works/3d/ar400',
    '/works/ar400',
    '/works/3d/rc_plane',
  ]);
  for (const { slug } of await readWorks()) {
    if (/^3d\/[A-Za-z0-9_-]+$/.test(slug)) paths.add('/works/' + slug);
  }
  return Array.from(paths, (path) => ({ url: new URL(path, site).href }));
}
