import 'server-only';

import { unstable_cache } from 'next/cache';

import { supabase } from '@/services/supabase';
import type {
  GetWorksParams,
  WorkCategory,
  WorkDetail,
  WorkSummary,
} from '@/types/api';

export async function readWorks(limit?: number): Promise<WorkSummary[]> {
  let query = supabase.from('v_works').select('*');
  if (limit !== undefined) query = query.limit(limit);
  const { data, error } = await query;
  if (error) throw error;
  return data.map((row) => ({
    ...row,
    image_url: row.image_url
      ? '/api/supabase/image/' + row.slug
      : row.image_url,
  }));
}
export async function readCategories(): Promise<WorkCategory[]> {
  const { data, error } = await supabase.from('v_work_categories').select('*');
  if (error) throw error;
  return data;
}
export async function readDetail(key: string): Promise<WorkDetail[]> {
  const { data, error } = await supabase
    .from('v_work_detail')
    .select('*')
    .eq('key', key);
  if (error) throw error;
  return data.map(({ model_url: _removed, ...row }) => row as WorkDetail);
}
// Cache only successful public results. Keep the fallback outside the cache.
const cachedWorks = unstable_cache(readWorks, ['works-v1'], {
  revalidate: 3600,
  tags: ['works'],
});
const cachedCategories = unstable_cache(readCategories, ['categories-v1'], {
  revalidate: 3600,
  tags: ['works'],
});
export async function getWorks({ limit }: GetWorksParams = {}) {
  return cachedWorks(limit).catch((e) => {
    console.error('Works lookup failed', e.message);
    return [];
  });
}
export async function getWorkCategories() {
  return cachedCategories().catch((e) => {
    console.error('Category lookup failed', e.message);
    return [];
  });
}
