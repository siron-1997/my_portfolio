import 'server-only';

import { unstable_cache } from 'next/cache';

import { supabase } from '@/services/supabase';
import type {
  GetWorksParams,
  WorkCategory,
  WorkDetail,
  WorkSummary,
} from '@/types/api';

export async function readWorks(
  limit?: number,
  before?: number,
): Promise<WorkSummary[]> {
  if (
    limit !== undefined &&
    (!Number.isInteger(limit) || limit < 1 || limit > 100)
  )
    throw new RangeError('Invalid work limit');
  let query = supabase
    .from('v_works')
    .select(
      'id,title,description,slug,created,created_at,image_url,alternative_text,category_key,category_name',
    );
  /** ページングを明示した場合だけ、一意なIDの降順で取得する。 */
  if (before !== undefined) {
    if (!Number.isSafeInteger(before) || before < 0 || limit === undefined)
      throw new RangeError('Invalid cursor');
    query = query.order('id', { ascending: false });
    if (before > 0) query = query.lt('id', before);
  }
  if (limit !== undefined) query = query.limit(limit);
  const { data, error } = await query;
  if (error) throw error;
  return data.map((row) => ({
    id: row.id,
    title: row.title,
    description: row.description,
    slug: row.slug,
    created: row.created,
    created_at: row.created_at,
    alternative_text: row.alternative_text,
    category_key: row.category_key,
    category_name: row.category_name,
    image_url: row.image_url
      ? '/api/supabase/image/' + row.slug
      : row.image_url,
  }));
}
export async function readCategories(): Promise<WorkCategory[]> {
  const { data, error } = await supabase
    .from('v_work_categories')
    .select('id,key,name');
  if (error) throw error;
  return data.map(({ id, key, name }) => ({ id, key, name }));
}
export async function readDetail(key: string): Promise<WorkDetail[]> {
  const { data, error } = await supabase
    .from('v_work_detail')
    .select(
      'id,key,title,description,slug,created_at,introduction_title,introduction_description,controls_title,controls_description,controls',
    )
    .eq('key', key);
  if (error) throw error;
  return data.map(
    ({
      id,
      key,
      title,
      description,
      slug,
      created_at,
      introduction_title,
      introduction_description,
      controls_title,
      controls_description,
      controls,
    }) => ({
      id,
      key,
      title,
      description,
      slug,
      created_at,
      introduction_title,
      introduction_description,
      controls_title,
      controls_description,
      controls: (controls ?? []).map(
        ({
          title,
          description,
          animation_name,
          is_loop,
        }: WorkDetail['controls'][number]) => ({
          title,
          description,
          animation_name,
          is_loop,
        }),
      ),
    }),
  );
}
// Cache only successful public results. Keep the fallback outside the cache.
const cachedWorks = unstable_cache(readWorks, ['works-public-v2'], {
  revalidate: 3600,
  tags: ['works'],
});
const cachedCategories = unstable_cache(
  readCategories,
  ['categories-public-v2'],
  {
    revalidate: 3600,
    tags: ['works'],
  },
);
export async function getWorks({ limit }: GetWorksParams = {}) {
  return cachedWorks(limit).catch(() => {
    console.error('Works lookup failed');
    return [];
  });
}
export async function getWorkCategories() {
  return cachedCategories().catch(() => {
    console.error('Category lookup failed');
    return [];
  });
}
