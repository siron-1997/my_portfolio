import { HomeClient } from '@/components/home';
import { portfolioCards } from '@/services/portfolio';
import { websiteMetadata } from '@/services/workMetadata';
import { getWorks } from '@/services/works';

// Keep failure fallbacks out of the full route cache.
export const dynamic = 'force-dynamic';

export const generateMetadata = websiteMetadata('/');

export default async function Home() {
  /** 取得した作品データ (最大3件) */
  const data = await getWorks({ limit: 3 });

  return <HomeClient worksData={portfolioCards(data, 3)} />;
}
