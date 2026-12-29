import type { Metadata, ResolvingMetadata } from 'next';

import { site } from '@/configs/site';

/** OGPと検索結果に同じ公開情報だけを使う。 */
function sharedMetadata(path: string, title: string, description: string) {
  const url = new URL(path, site);
  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: { title, description, url, locale: 'ja_JP' },
    twitter: { card: 'summary_large_image' as const, title, description },
  };
}

export function workMetadata(
  path: string,
  title: string,
  description: string,
  image: string,
): Metadata {
  const fields = sharedMetadata(path, title, description);
  const images = [new URL(image, site)];
  return {
    ...fields,
    openGraph: { ...fields.openGraph, type: 'article', images },
    twitter: { ...fields.twitter, images },
  };
}

/** 共通レイアウトの /og 画像、サイト名、X のアカウントを引き継ぐ。 */
export function websiteMetadata(
  path: string,
  title?: string,
  description?: string,
) {
  return async (
    _props: unknown,
    parent: ResolvingMetadata,
  ): Promise<Metadata> => {
    const defaults = await parent;
    const name = defaults.title?.absolute ?? '';
    const fields = sharedMetadata(
      path,
      title ? `${name} | ${title}` : name,
      description ?? defaults.description ?? '',
    );
    return {
      ...fields,
      title: title ?? { absolute: name },
      openGraph: {
        ...defaults.openGraph,
        ...fields.openGraph,
        type: 'website',
      },
      twitter: { ...defaults.twitter, ...fields.twitter },
    };
  };
}
