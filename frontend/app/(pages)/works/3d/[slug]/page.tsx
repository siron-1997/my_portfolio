import '@/styles/workThreeDGlobal.css';

import { cache } from 'react';
import { redirect } from 'next/navigation';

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
  const content = await getWork((await params).slug);
  /** 存在しない slug の場合は works にリダイレクト */
  if (!content) {
    redirect('/works');
  }

  return <WorkThreeDClient content={content} />;
}
