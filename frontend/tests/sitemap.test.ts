import { afterEach, expect, test, vi } from 'vitest';

import sitemap from '@/app/sitemap';

const readWorks = vi.hoisted(() => vi.fn());
vi.mock('@/services/works', () => ({ readWorks }));

afterEach(() => vi.restoreAllMocks());

test('作品を取得できなくても固定ページを返す', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  readWorks.mockRejectedValueOnce(new Error('offline'));
  const failed = (await sitemap()).map(({ url }) => new URL(url).pathname);
  expect(failed).toContain('/works/3d/ar400');
  readWorks.mockResolvedValueOnce([{ slug: '3d/new_model' }]);
  const paths = (await sitemap()).map(({ url }) => new URL(url).pathname);
  expect(paths).toEqual([...failed, '/works/3d/new_model']);
});
