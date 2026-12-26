import { expect, it } from 'vitest';

import { parseWorkLimit, parseWorkPage } from '@/utils/workLimit';
it.each(['0', '-1', '2x', '1.5', '101', '', 'NaN'])(
  'rejects invalid work limit %s',
  (value) => expect(parseWorkLimit(value)).toBeNull(),
);
it('distinguishes the list from a bounded request', () => {
  expect(parseWorkLimit(null)).toBeUndefined();
  expect(parseWorkLimit('3')).toBe(3);
  expect(parseWorkLimit('100')).toBe(100);
});

it.each([
  'before=1',
  'limit=3&before=-1',
  'limit=1&limit=2',
  'limit=3&before=1&before=2',
  'limit=1&before=9007199254740992',
])('invalid page %s', (raw) => {
  expect(parseWorkPage(new URLSearchParams(raw))).toBeNull();
});
it('最初のページと続きと更新日順を区別する', () => {
  for (const before of [0, 15])
    expect(
      parseWorkPage(new URLSearchParams('limit=4&before=' + before)),
    ).toEqual({ limit: 4, before });
  expect(parseWorkPage(new URLSearchParams('limit=4'))).toEqual({ limit: 4 });
});
