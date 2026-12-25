import { type Metadata } from 'next';

import { Container } from '@/components/common';
import { Portal, WorksClient } from '@/components/works';
import { WORKS_PORTAL_TITLE } from '@/constants/works';
import { portfolioCards } from '@/services/portfolio';
import { getWorkCategories, getWorks } from '@/services/works';

// Keep failure fallbacks out of the full route cache.
export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: WORKS_PORTAL_TITLE,
};

export default async function Works() {
  const [worksData, workCategoriesData] = await Promise.all([
    getWorks(),
    getWorkCategories(),
  ]);

  return (
    <div className="root_container">
      <Container className="top_container">
        {/** タイトル */}
        <Portal title={WORKS_PORTAL_TITLE} />
        {/** カテゴリフィルターとコンテンツ表示 */}
        <WorksClient
          worksDatum={portfolioCards(worksData)}
          workCategoriesDatum={workCategoriesData}
        />
      </Container>
    </div>
  );
}
