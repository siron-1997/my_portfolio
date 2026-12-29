import { describe, expect, it } from 'vitest';

import {
  portfolioCards,
  sortWorks,
  workCategories,
} from '@/services/portfolio';

const card = (slug: string, id = 1, created_at = '2026-01-01') => ({
  ...portfolioCards([])[0],
  slug,
  id,
  created_at,
});

describe('Works一覧', () => {
  it('Homeの並びを変えず、補完した作品を含めて優先順にする', () => {
    const cards = portfolioCards([
      { ...card('extra'), created: '' },
      { ...card('3d/rc_plane'), created: '' },
    ]);
    expect(sortWorks(cards).map((c) => c.slug)).toEqual([
      '3d/rc_plane',
      '3d/ar400',
      'symphony',
      'extra',
    ]);
    expect(cards.map((c) => c.slug)).toEqual([
      'extra',
      '3d/ar400',
      '3d/rc_plane',
      'symphony',
    ]);
  });
  it('空のときや固定作品が欠けているときも詰めて並べる', () => {
    expect(sortWorks([])).toEqual([]);
    expect(
      sortWorks([card('other'), card('symphony')]).map((c) => c.slug),
    ).toEqual(['symphony', 'other']);
  });
  it('作成日時、同時刻ならIDの降順にする', () => {
    const cards = [
      card('old', 4),
      card('a', 1, '2026-02-01T00:00:00Z'),
      card('b', 2, '2026-02-01T09:00:00+09:00'),
    ];
    expect(sortWorks(cards).map((c) => c.slug)).toEqual(['b', 'a', 'old']);
  });
  it('表示用データから3D、Web、その他の出現順で件数を求める', () => {
    const print = {
      ...card('paper'),
      category_key: 'print',
      category_name: 'Print',
    };
    const web = { ...card('web'), category_key: 'web', category_name: 'Web' };
    const music = {
      ...card('music'),
      category_key: 'music',
      category_name: 'Music',
    };
    expect(
      workCategories([print, web, music, ...portfolioCards([])]).map((c) => [
        c.label,
        c.count,
      ]),
    ).toEqual([
      ['3D', 1],
      ['Web', 2],
      ['Print', 1],
      ['Music', 1],
    ]);
  });
});
