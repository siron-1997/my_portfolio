import type { Metadata } from 'next';

import WorksClient from '@/components/works/WorksClient';
import { portfolioCards, sortWorks } from '@/services/portfolio';
import { getWorks } from '@/services/works';

// Keep failure fallbacks out of the full route cache.
export const dynamic = 'force-dynamic';

export const metadata: Metadata = { title: 'Works' };

export default async function Works() {
  const cards = portfolioCards(await getWorks());
  return <WorksClient worksDatum={sortWorks(cards)} />;
}
