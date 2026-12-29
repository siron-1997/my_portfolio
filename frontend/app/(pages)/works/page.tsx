import WorksClient from '@/components/works/WorksClient';
import { portfolioCards, sortWorks } from '@/services/portfolio';
import { websiteMetadata } from '@/services/workMetadata';
import { getWorks } from '@/services/works';

// Keep failure fallbacks out of the full route cache.
export const dynamic = 'force-dynamic';

export const generateMetadata = websiteMetadata(
  '/works',
  'Works',
  '3DCGとWeb制作の作品一覧。ブラウザで操作できる3D作品と制作ノートを掲載しています。',
);

export default async function Works() {
  const cards = portfolioCards(await getWorks());
  return <WorksClient worksDatum={sortWorks(cards)} />;
}
