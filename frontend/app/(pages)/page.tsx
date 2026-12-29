import { Suspense } from 'react';

import { HomeClient } from '@/components/home';
import Works from '@/components/home/Works';
import { portfolioCards } from '@/services/portfolio';
import { websiteMetadata } from '@/services/workMetadata';
import { getWorks } from '@/services/works';

// Keep failure fallbacks out of the full route cache.
export const dynamic = 'force-dynamic';

export const generateMetadata = websiteMetadata('/');

async function FeaturedWorks() {
  const data = await getWorks({ limit: 3 });
  return <Works data={portfolioCards(data, 3)} />;
}

export default function Home() {
  // 作品の取得を待たずに3Dを開始し、読み込み表示を途中で作り直さない。
  return (
    <>
      <HomeClient />
      <Suspense fallback={<Works data={[]} />}>
        <FeaturedWorks />
      </Suspense>
    </>
  );
}
