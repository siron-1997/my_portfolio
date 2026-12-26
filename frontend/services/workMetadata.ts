import type { Metadata } from 'next';

import { site } from '@/configs/site';

/** OGPと検索結果に同じ公開情報だけを使う。 */
export function workMetadata(
  path: string,
  title: string,
  description: string,
  image: string,
): Metadata {
  const url = new URL(path, site);
  const images = [new URL(image, site)];
  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: {
      type: 'article',
      title,
      description,
      url,
      images,
      locale: 'ja_JP',
    },
    twitter: { card: 'summary_large_image', title, description, images },
  };
}
