import '@/styles/workThreeDGlobal.css';

import { cache, Suspense } from 'react';
import { notFound } from 'next/navigation';

import PageLoading from '@/components/common/PageLoading';
import WorkThreeDClient from '@/components/works/workThreeD/WorkThreeDClient';
import { portfolioDetail } from '@/services/portfolio';
import { workMetadata } from '@/services/workMetadata';
import { readDetail } from '@/services/works';
import { type WorkDetail } from '@/types/api';
type Props = { params: Promise<{ slug: string }> };

const getWork = cache(async (slug: string) => {
  if (!/^[a-zA-Z0-9_-]+$/.test(slug)) return;
  const data = await readDetail(slug);
  const item = data.find((work: WorkDetail) => work.slug === '3d/' + slug);
  return item && portfolioDetail(item);
});

export async function generateMetadata({ params }: Props) {
  const work = await getWork((await params).slug);
  if (!work) return { robots: { index: false } };
  return workMetadata(
    '/works/' + work.slug,
    work.title,
    work.description,
    '/api/supabase/image/' + work.slug,
  );
}

export default async function WorkPage({ params }: Props) {
  // loading.tsx の外で存在を確かめ、配信開始前に 404 を確定する。
  const content = await getWork((await params).slug);
  if (!content) notFound();

  return (
    <Suspense fallback={<PageLoading />}>
      <WorkThreeDClient content={content} />
    </Suspense>
  );
}
