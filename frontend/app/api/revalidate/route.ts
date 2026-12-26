import { revalidateTag } from 'next/cache';

import { timingSafeEqual } from 'node:crypto';

/** Strapi の公開状態変更時に一覧とカテゴリを同時に失効させる。 */
export async function POST(request: Request) {
  const secret = process.env.WORKS_REVALIDATE_SECRET;
  if (!secret || secret.length < 32) return new Response(null, { status: 503 });
  const expected = Buffer.from('Bearer ' + secret);
  const actual = Buffer.from(request.headers.get('authorization') ?? '');
  if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) {
    return new Response(null, { status: 401 });
  }
  revalidateTag('works', { expire: 0 });
  return new Response(null, { status: 204 });
}
