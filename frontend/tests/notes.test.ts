import { expect, test } from 'vitest';

import { projectNotes } from '@/constants/projectNotes';
import type { Chapter } from '@/types/notes';
import { chapterGroups, nextNote } from '@/utils/projectNotes';

test.each([
  ['plane', 'ar400'],
  ['polarizer', 'symphony'],
  ['sky', 'rc-plane-2'],
])('%s の次の制作ノートは %s', (id, slug) => {
  expect(nextNote(projectNotes, id)?.slug).toBe(slug);
});

test('1作品だけなら次の作品は表示しない', () => {
  expect(nextNote([projectNotes[0]], projectNotes[0].id)).toBeUndefined();
});

test('最後に追加した作品も一周の中に入る', () => {
  const notes = [
    ...projectNotes,
    { ...projectNotes[0], id: 'new', slug: 'new' },
  ];
  expect(nextNote(notes, 'sky')?.slug).toBe('new');
  expect(nextNote(notes, 'new')?.slug).toBe('rc-plane-2');
});

test.each([
  [
    '先頭',
    '-oo',
    [
      [1, 1],
      [2, 2],
    ],
  ],
  [
    '途中',
    'oo-oo',
    [
      [1, 2],
      [3, 1],
      [4, 2],
    ],
  ],
  [
    '最後',
    'oo-',
    [
      [1, 2],
      [3, 1],
    ],
  ],
  [
    '連続',
    'o--o',
    [
      [1, 1],
      [2, 1],
      [3, 1],
      [4, 1],
    ],
  ],
  [
    'すべて',
    '---',
    [
      [1, 1],
      [2, 1],
      [3, 1],
    ],
  ],
  ['なし', 'oooo', [[1, 4]]],
] as const)(
  '画像なしの章が%sの場合の固定範囲と開始番号',
  (_, pattern, expected) => {
    const chapters: Chapter[] = Array.from(pattern, (mark, i) => ({
      title: String(i),
      body: '本文',
      visual: mark === 'o' ? projectNotes[0].chapters[0].visual : undefined,
    }));
    const groups = chapterGroups(chapters);
    expect(groups.map((group) => [group.start, group.chapters.length])).toEqual(
      expected,
    );
    expect(groups.flatMap((group) => group.chapters)).toEqual(chapters);
  },
);
