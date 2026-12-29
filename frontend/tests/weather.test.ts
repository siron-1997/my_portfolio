import { NextRequest } from 'next/server';

import axios from 'axios';
import { afterEach, expect, test, vi } from 'vitest';

import { POST } from '@/app/api/getCurrentWeather/route';
import { useCreateStore } from '@/components/home/World/debug';
import { roundWeatherCoordinates } from '@/utils/world/roundWeatherCoordinates';

const flags = vi.hoisted(() => ({ dev: true }));
vi.mock('@/constants/common', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  get IS_DEV() {
    return flags.dev;
  },
}));
afterEach(() => {
  flags.dev = true;
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});
function request(latitude = 35, longitude = 135) {
  return POST(
    new NextRequest('http://localhost/api/getCurrentWeather', {
      method: 'POST',
      body: JSON.stringify({ latitude, longitude }),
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
const observation = {
  weather: [{ main: 'Clear', description: 'clear sky' }],
  timezone: 0,
  sys: {
    sunrise: Date.parse('2026-10-02T06:00:00Z') / 1000,
    sunset: Date.parse('2026-10-02T18:00:00Z') / 1000,
  },
};

function mockWeather() {
  flags.dev = false;
  vi.stubEnv('OPEN_WEATHER_API_KEY', crypto.randomUUID());
  return vi
    .spyOn(axios, 'get')
    .mockResolvedValue({ status: 200, data: observation });
}

test('送信側と受信側で小数第2位までに丸め、範囲外は丸める前に拒否する', async () => {
  const get = mockWeather();
  const rounded = roundWeatherCoordinates(1.2341, -2.3487);
  expect(rounded).toEqual({ latitude: 1.23, longitude: -2.35 });
  expect((await request(90.001)).status).toBe(400);
  expect((await request(0, -180.001)).status).toBe(400);
  expect(get).not.toHaveBeenCalled();
  expect((await request(1.2341, -2.3487)).status).toBe(200);
  const params = get.mock.calls[0][1]?.params;
  expect(params).toMatchObject({
    lat: rounded.latitude,
    lon: rounded.longitude,
  });
  await request(1.2312, -2.351);
  expect(get).toHaveBeenCalledTimes(1);
  await request(1.236, -2.351);
  await request(1.2312, -2.359);
  expect(get).toHaveBeenCalledTimes(3);
});

test('観測値だけを10分間共有し、日没をまたぐと時間帯を再計算する', async () => {
  vi.useFakeTimers();
  const get = mockWeather();
  const start = Date.parse('2026-10-02T17:59:00Z');
  vi.setSystemTime(start);
  const first = await request(3);
  expect((await first.json()).data.timePoint).toBe('lunch');
  vi.setSystemTime(start + 599999);
  const second = await request(3);
  expect((await second.json()).data.timePoint).toBe('evening');
  expect(get).toHaveBeenCalledTimes(1);
  vi.setSystemTime(start + 600000);
  await request(3);
  expect(get).toHaveBeenCalledTimes(2);
});

test('同じ地点の同時取得をまとめ、通信失敗や壊れた応答は次回再取得する', async () => {
  const get = mockWeather()
    .mockRejectedValueOnce(new Error('network'))
    .mockResolvedValueOnce({ status: 200, data: {} });
  expect((await request(4)).status).toBe(500);
  expect((await request(4)).status).toBe(500);
  const pair = await Promise.all([request(4.001), request(4.002)]);
  expect(pair.map((res) => res.status)).toEqual([200, 200]);
  expect(get).toHaveBeenCalledTimes(3);
});

test('開発時も通信エラーの詳細、座標、認証情報をログに残さない', async () => {
  const get = mockWeather();
  flags.dev = true;
  const info = vi.spyOn(console, 'info').mockImplementation(() => {});
  const error = vi.spyOn(console, 'error').mockImplementation(() => {});
  const secret = process.env.OPEN_WEATHER_API_KEY!;
  const detail = `?lat=5.1234&appid=${secret}`;
  get.mockRejectedValueOnce(new Error(detail)).mockRejectedValueOnce({
    isAxiosError: true,
    config: { url: 'https://api.example.invalid/weather' + detail },
    response: { status: 503, statusText: detail },
  });
  expect((await request(5.1234)).status).toBe(500);
  expect((await request(5.1234)).status).toBe(503);
  const logs = JSON.stringify([info.mock.calls, error.mock.calls]);
  expect(logs.includes(secret)).toBe(false);
  expect(logs.includes('5.12')).toBe(false);
});

test('開発時以外は Home のストアを作らない', () => {
  expect(useCreateStore()).toBeUndefined();
});
