import '@/styles/workThreeDGlobal.css';

import { redirect } from 'next/navigation';

import WorkThreeDClient from '@/components/works/workThreeD/WorkThreeDClient';
import { portfolioDetail } from '@/services/portfolio';
import { readDetail as getWorkDetail } from '@/services/works';
import { type WorkDetail } from '@/types/api';
export default async function WorkPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;

  const data = await getWorkDetail(slug);
  const content = data.find((item: WorkDetail) => item.slug === `3d/${slug}`);

  /** 存在しない slug の場合は works にリダイレクト */
  if (!content) {
    redirect('/works');
  }

  return <WorkThreeDClient content={portfolioDetail(content)} />;
}
