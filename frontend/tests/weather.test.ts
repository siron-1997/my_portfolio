import { NextRequest } from 'next/server';

import axios from 'axios';
import { afterEach, expect, test, vi } from 'vitest';

import { POST } from '@/app/api/getCurrentWeather/route';
import { useCreateStore } from '@/components/home/World/debug';

const flags = vi.hoisted(() => ({ dev: true }));
vi.mock('@/constants/common', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  get IS_DEV() {
    return flags.dev;
  },
}));
afterEach(() => {
  flags.dev = true;
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});
function request(latitude = 35) {
  return POST(
    new NextRequest('http://localhost/api/getCurrentWeather', {
      method: 'POST',
      body: JSON.stringify({ latitude, longitude: 135 }),
    }),
  );
}
test('API 未設定の開発環境では位置を検証し、外部通信せず 204 を返す', async () => {
  vi.stubEnv('OPEN_WEATHER_API_KEY', '');
  const get = vi
    .spyOn(axios, 'get')
    .mockRejectedValue(new Error('unexpected request'));
  expect((await request(91)).status).toBe(400);
  expect((await request()).status).toBe(204);
  expect(get).not.toHaveBeenCalled();
});
test('本番の設定漏れはエラーとして扱う', async () => {
  flags.dev = false;
  vi.stubEnv('OPEN_WEATHER_API_KEY', '');
  expect((await request()).status).toBe(500);
});
test('開発時以外は Home のストアを作らない', () => {
  expect(useCreateStore()).toBeUndefined();
});
