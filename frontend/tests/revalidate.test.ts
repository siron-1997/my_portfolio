import { revalidateTag } from 'next/cache';

import { afterEach, expect, test, vi } from 'vitest';

import { POST } from '@/app/api/revalidate/route';

vi.mock('next/cache', () => ({ revalidateTag: vi.fn() }));
afterEach(() => {
  vi.unstubAllEnvs();
  vi.clearAllMocks();
});

test('公開設定の変更は認証済みの通知だけで即時反映する', async () => {
  const request = (value: string) =>
    new Request('http://localhost/api/revalidate', {
      method: 'POST',
      headers: { authorization: 'Bearer ' + value },
    });
  const token = 'x'.repeat(40);
  vi.stubEnv('WORKS_REVALIDATE_SECRET', '');
  expect((await POST(request(token))).status).toBe(503);
  vi.stubEnv('WORKS_REVALIDATE_SECRET', token);
  for (const value of ['', 'z'.repeat(40)])
    expect((await POST(request(value))).status).toBe(401);
  expect(revalidateTag).not.toHaveBeenCalled();
  expect((await POST(request(token))).status).toBe(204);
  expect(revalidateTag).toHaveBeenCalledWith('works', { expire: 0 });
});
