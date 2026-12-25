import { expect, it } from 'vitest';

import { parseWorkLimit } from '@/utils/workLimit';
it.each(['0', '-1', '2x', '1.5', '101', '', 'NaN'])(
  'rejects invalid work limit %s',
  (value) => expect(parseWorkLimit(value)).toBeNull(),
);
it('distinguishes the list from a bounded request', () => {
  expect(parseWorkLimit(null)).toBeUndefined();
  expect(parseWorkLimit('3')).toBe(3);
  expect(parseWorkLimit('100')).toBe(100);
});
