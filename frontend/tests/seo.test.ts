import { renderToStaticMarkup } from 'react-dom/server';

import type { ResolvingMetadata } from 'next';
import { expect, test, vi } from 'vitest';

import AboutPage, { generateMetadata as about } from '@/app/(pages)/about/page';
import { generateMetadata as contact } from '@/app/(pages)/contact/page';
import { generateMetadata as home } from '@/app/(pages)/page';
import { generateMetadata as works } from '@/app/(pages)/works/page';
import robots from '@/app/robots';
import WorkPage, { generateMetadata as work } from '@/app/works/3d/[slug]/page';
import { site } from '@/configs/site';
import { readDetail } from '@/services/works';

vi.mock('@/components/about/About', () => ({ default: () => null }));
vi.mock('@/components/contact', () => ({ ContactClient: () => null }));
vi.mock('@/components/home', () => ({ HomeClient: () => null }));
vi.mock('@/components/works/WorksClient', () => ({ default: () => null }));
vi.mock('@/components/works/workThreeD/WorkThreeDClient', () => ({
  default: () => null,
}));
vi.mock('@/components/common/PageLoading', () => ({ default: () => null }));
vi.mock('@/services/works', () => ({ readDetail: vi.fn() }));

test('robots は共有画像の API も許可し、公開サイトの sitemap を案内する', () => {
  expect(robots()).toEqual({
    rules: { userAgent: '*', allow: '/' },
    sitemap: new URL('/sitemap.xml', site).href,
  });
});

const image = new URL('/og', site).href;
const parent = Promise.resolve({
  title: { absolute: 'Junpei Oue', template: 'Junpei Oue | %s' },
  description: '共通の紹介文',
  openGraph: { images: [{ url: image }] },
  twitter: { images: [{ url: image }] },
} as Awaited<ResolvingMetadata>);

test.each([
  ['/', home, '', '共通の紹介文'],
  [
    '/about',
    about,
    'About',
    'Junpei Oueのプロフィール。経歴、個人開発、使っている技術を紹介します。',
  ],
  [
    '/works',
    works,
    'Works',
    '3DCGとWeb制作の作品一覧。ブラウザで操作できる3D作品と制作ノートを掲載しています。',
  ],
  [
    '/contact',
    contact,
    'Contact',
    '質問や制作の依頼を受け付ける、お問い合わせフォームです。',
  ],
] as const)(
  '%s の検索・共有情報',
  async (path, generate, title, description) => {
    const metadata = await generate({}, parent);
    const url = new URL(path, site);
    const shared = {
      title: title ? 'Junpei Oue | ' + title : 'Junpei Oue',
      description,
      images: [{ url: image }],
    };
    expect(metadata.title).toEqual(title || { absolute: 'Junpei Oue' });
    expect(metadata.description).toBe(description);
    expect(metadata.alternates?.canonical).toEqual(url);
    expect(metadata.openGraph).toMatchObject({
      ...shared,
      type: 'website',
      url,
    });
    expect(metadata.twitter).toMatchObject({
      ...shared,
      card: 'summary_large_image',
    });
  },
);

const props = (slug: string) => ({ params: Promise.resolve({ slug }) });

test('未登録の作品はリダイレクトせず 404 になり、検索対象から外れる', async () => {
  vi.mocked(readDetail).mockResolvedValue([]);
  await expect(WorkPage(props('missing'))).rejects.toMatchObject({
    digest: 'NEXT_HTTP_ERROR_FALLBACK;404',
  });
  expect(await work(props('missing'))).toEqual({ robots: { index: false } });
});

test('作品の取得エラーを未登録として扱わない', async () => {
  const error = new Error('lookup failed');
  vi.mocked(readDetail).mockRejectedValue(error);
  await expect(WorkPage(props('unavailable'))).rejects.toBe(error);
  await expect(work(props('unavailable'))).rejects.toBe(error);
});

test('About の構造化データは公開名とフッターの3リンクだけを含む', () => {
  const html = renderToStaticMarkup(AboutPage());
  const scripts = [
    ...html.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/g),
  ];
  expect(scripts).toHaveLength(1);
  expect(JSON.parse(scripts[0][1])).toEqual({
    '@context': 'https://schema.org',
    '@type': 'Person',
    name: 'Junpei Oue',
    sameAs: [
      'https://twitter.com/Jsiron2029',
      'https://www.instagram.com/shiron50',
      'https://github.com/siron-1997',
    ],
  });
});

test('公開済みの3D作品では作品固有の URL、article、共有画像を保つ', async () => {
  const item = {
    id: 1,
    key: 'test',
    slug: '3d/test',
    title: 'Test',
    description: '作品の紹介文',
    created_at: '',
    introduction_title: '',
    introduction_description: '',
    controls_title: '',
    controls_description: '',
    controls: [],
  };
  vi.mocked(readDetail).mockResolvedValue([item]);
  await expect(WorkPage(props(item.key))).resolves.toBeDefined();
  const url = new URL('/works/3d/test', site);
  const images = [new URL('/api/supabase/image/3d/test', site)];
  expect(await work(props(item.key))).toMatchObject({
    title: item.title,
    description: item.description,
    alternates: { canonical: url },
    openGraph: { type: 'article', url, images },
    twitter: { card: 'summary_large_image', images },
  });
});
