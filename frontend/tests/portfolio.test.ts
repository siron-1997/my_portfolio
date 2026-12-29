import sharp from 'sharp';
import { expect, test } from 'vitest';

import { projectNotes } from '@/constants/projectNotes';
import { portfolioCards, portfolioDetail } from '@/services/portfolio';

const plane = {
  id: 13,
  title: 'RC Plane 2',
  slug: '3d/rc_plane',
  description: 'text text  ',
  key: 'rc_plane',
  created: '',
  created_at: '',
  image_url: '/plane.png',
  alternative_text: 'rc_plane',
  category_key: 'three-d-1',
  category_name: '3D',
  introduction_title: 'Introduction',
  introduction_description: 'This is an introduction model.',
  controls_title: 'Controls',
  controls_description: 'This is a control model.',
  controls: [
    'Aileron',
    'VerticalStabilizer',
    'HorizontalStabilizer',
    'NavigationLight',
    'LandingGear',
  ].map((animation_name) => ({
    title: animation_name,
    description: 'text text',
    animation_name,
    is_loop: true,
  })),
};

test('replace only unfinished RC copy, matching animation names independently of order', () => {
  const result = portfolioDetail(plane);
  expect(JSON.stringify(result)).not.toMatch(/text text|This is a/);
  expect(result.controls.map((item) => item.description)).toEqual(
    ['エルロン', 'ラダー', 'エレベーター', '翼端', '車輪'].map((text) =>
      expect.stringContaining(text),
    ),
  );
  expect(portfolioCards([plane])[0].description).toBe(result.description);
  expect(plane.controls[0].description).toBe('text text');
});

test('keep published CMS fields and other projects intact', () => {
  const published = {
    ...plane,
    description: '本稿',
    controls: [{ ...plane.controls[0], description: '説明' }],
  };
  expect(portfolioDetail(published).controls).toEqual(published.controls);
  expect(portfolioCards([published])[0].description).toBe('本稿');
  const other = { ...plane, slug: '3d/other' };
  expect(portfolioDetail(other)).toBe(other);
});

test('keep Symphony discoverable without duplicate cards and respect the home limit', () => {
  expect(portfolioCards([])[0].slug).toBe('symphony');
  expect(
    portfolioCards([{ ...plane, slug: 'symphony' }]).map((card) => card.slug),
  ).toEqual(['symphony', '3d/ar400']);
  expect(portfolioCards([plane], 1)).toHaveLength(1);
});

test('Symphony cards and the note use the same Home render with the correct dimensions', async () => {
  const note = projectNotes.find((item) => item.slug === 'symphony')!;
  const cover = note.cover.image;
  const published = {
    ...plane,
    slug: note.slug,
    description: '公開済みの本文',
  };
  for (const records of [[], [published]]) {
    expect(portfolioCards(records)[0]).toMatchObject({
      image_url: cover.src,
      alternative_text: cover.alt,
    });
  }
  expect(portfolioCards([published])[0].description).toBe(
    published.description,
  );
  for (const picture of [cover, ...note.chapters.map((c) => c.visual.image)]) {
    expect(await sharp('public' + picture.src).metadata()).toMatchObject({
      format: 'webp',
      width: picture.width,
      height: picture.height,
    });
  }
});

test('AR400 appears once on Home and Works and uses the existing 3D filter', () => {
  const works = [plane, { ...plane, slug: '3d/other' }];
  const cards = portfolioCards(works, 3);
  expect(cards[1]).toMatchObject({
    slug: '3d/ar400',
    category_key: plane.category_key,
    image_url: '/images/ar400.webp',
  });
  const published = { ...plane, slug: '3d/ar400', title: 'AR400' };
  expect(
    portfolioCards([...works, published]).filter(
      (card) => card.slug === published.slug,
    ),
  ).toEqual([published]);
});
