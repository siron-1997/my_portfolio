/** この順番で一覧の先頭に固定する。未掲載の作品は飛ばす。 */
export const FEATURED_SLUGS: readonly string[] = [
  '3d/rc_plane',
  '3d/ar400',
  'symphony',
];
export const WORKS_PAGE_SIZE = 12;

export const SYMPHONY_COVER = {
  src: '/images/notes/symphony-cover.webp',
  alt: '月明かりの森で、川のそばに立つ木の扉が手前に開く様子',
  width: 3240,
  height: 1080,
} as const;
