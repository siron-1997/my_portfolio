import { afterEach, beforeEach, expect, test, vi } from 'vitest';

import disableScroll from '@/utils/disableScroll';

const html = { overflow: '' };
const body = { overflow: '' };
const scrollTo = vi.fn();

beforeEach(() => {
  html.overflow = body.overflow = '';
  scrollTo.mockClear();
  vi.stubGlobal('document', {
    documentElement: { style: html },
    body: { style: body },
  });
  vi.stubGlobal('window', { scrollTo });
});
afterEach(() => vi.unstubAllGlobals());

test('読み込み中はスクロールを止め、終わると指定を残さない', () => {
  const release = disableScroll(true);
  expect([html.overflow, body.overflow]).toEqual(['hidden', 'hidden']);
  expect(scrollTo).toHaveBeenCalledWith(0, 0);
  release();
  expect([html.overflow, body.overflow]).toEqual(['', '']);
});

test('止める前に指定があれば、その値へ戻す', () => {
  html.overflow = 'clip';
  body.overflow = 'visible';
  disableScroll(true)();
  expect([html.overflow, body.overflow]).toEqual(['clip', 'visible']);
});

test.each([
  ['先に始まった方から', [0, 1]],
  ['後に始まった方から', [1, 0]],
])('読み込み画面が重なり、%s終わっても元に戻る', (_, order) => {
  const releases = [disableScroll(true), disableScroll(true)];
  releases[order[0]]();
  expect([html.overflow, body.overflow]).toEqual(['hidden', 'hidden']);
  releases[order[1]]();
  expect([html.overflow, body.overflow]).toEqual(['', '']);
});

test('読み込み中でなければ何も変えない', () => {
  html.overflow = 'clip';
  disableScroll(false)();
  expect([html.overflow, body.overflow]).toEqual(['clip', '']);
  expect(scrollTo).not.toHaveBeenCalled();
});
