import { expect, test } from 'vitest';

import { LOGO_HEIGHT, LOGO_PIECES, LOGO_WIDTH, logoFrame } from '@/utils/logo';

const coordinates = (d: string) =>
  d
    .slice(1)
    .split('L')
    .map((point) => point.split(' ').map(Number));

test('うさぎと名前を同じ24個の部品で組む', () => {
  expect(LOGO_PIECES).toHaveLength(24);
  const colors = (progress: number) =>
    logoFrame(progress)
      .map(({ color }) => color)
      .sort();
  expect(colors(0)).toEqual(colors(1));
});

test.each([0, 1])('静止した形 (%d) は表示領域に収まる', (progress) => {
  for (const { d, width } of logoFrame(progress)) {
    for (const [x, y] of coordinates(d)) {
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x).toBeLessThanOrEqual(LOGO_WIDTH);
      expect(y - width / 2).toBeGreaterThanOrEqual(0);
      expect(y + width / 2).toBeLessThanOrEqual(LOGO_HEIGHT);
    }
  }
});

test('組み替えの途中でも座標が途切れない', () => {
  for (let i = 0; i <= 20; i++)
    for (const { d, width } of logoFrame(i / 20)) {
      expect(coordinates(d).flat().every(Number.isFinite)).toBe(true);
      expect(width).toBeGreaterThan(0);
    }
});
