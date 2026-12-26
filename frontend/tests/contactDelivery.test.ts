import { NextRequest } from 'next/server';

import { afterEach, expect, test, vi } from 'vitest';

import { POST } from '@/app/api/contact/route';

const send = vi.hoisted(() => vi.fn());
vi.mock('resend', () => ({
  Resend: class {
    emails = { send };
  },
}));
vi.mock('@/constants/common', () => ({ IS_DEV: false }));
afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  send.mockReset();
});
test.each([0, 1, 2])(
  '問い合わせの送信が%d件成功した時の結果',
  async (count) => {
    vi.stubEnv('RESEND_API_KEY', 'test-only');
    vi.spyOn(console, 'info').mockImplementation(() => {});
    const ok = { error: null };
    for (let i = 0; i < count; i++) send.mockResolvedValueOnce(ok);
    send.mockResolvedValueOnce({ error: { message: 'provider error' } });
    const response = await POST(
      new NextRequest('http://localhost/api/contact', {
        method: 'POST',
        body: JSON.stringify({
          name: 'Test',
          email: 'test@example.invalid',
          message: 'test',
        }),
      }),
    );
    expect(send).toHaveBeenCalledTimes(Math.min(count + 1, 2));
    expect(response.status).toBe(count === 2 ? 200 : 500);
  },
);

test('自動返信が遅れても通知を重複送信せず、個人情報を記録しない', async () => {
  vi.stubEnv('RESEND_API_KEY', 'test-only');
  const info = vi.spyOn(console, 'info').mockImplementation(() => {});
  const log = vi.spyOn(console, 'error').mockImplementation(() => {});
  const email = 'private@example.invalid';
  const pending = Promise.withResolvers<{ error: null }>();
  send
    .mockReturnValueOnce(pending.promise)
    .mockRejectedValueOnce(new Error(email));
  const response = POST(
    new NextRequest('http://localhost/api/contact', {
      method: 'POST',
      body: JSON.stringify({ email, message: 'private-text' }),
    }),
  );
  await vi.waitFor(() => expect(send).toHaveBeenCalledTimes(1));
  pending.resolve({ error: null });
  expect((await response).status).toBe(500);
  expect(send).toHaveBeenCalledTimes(2);
  expect(JSON.stringify([info.mock.calls, log.mock.calls])).not.toMatch(
    /private/,
  );
});
