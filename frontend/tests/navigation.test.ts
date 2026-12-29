import { expect, test } from 'vitest';

import { currentLink, footerFor } from '@/components/layout/siteNavigation';

test.each([
  ['/', undefined, undefined],
  ['/about', '/about', 'page'],
  ['/works', '/works', 'page'],
  ['/works/3d/rc_plane', '/works', 'true'],
  ['/works/3d/ar400', '/works', 'true'],
  ['/works/symphony', '/works', 'true'],
  ['/works/rc-plane-2', '/works', 'true'],
  ['/works/ar400', '/works', 'true'],
  ['/contact', '/contact', 'page'],
  ['/works-missing', undefined, undefined],
  ['/missing', undefined, undefined],
])('%s では現在地のリンクだけを示す', (path, href, value) => {
  for (const link of ['/about', '/works', '/contact']) {
    expect(currentLink(path, link)).toBe(link === href ? value : undefined);
  }
});

test.each([
  ['/', '/about', 'About'],
  ['/about', '/works', 'Works'],
  ['/works', '/contact', 'Contact'],
  ['/contact', '/', 'Home'],
])('%s の案内は次のページを指す', (path, href, title) => {
  expect(footerFor(path)).toEqual({ compact: false, next: { href, title } });
});

test.each([
  '/works/rc-plane-2',
  '/works/ar400',
  '/works/symphony',
  '/missing',
  '/works/3d-print',
])('%s では下段だけを表示する', (path) => {
  expect(footerFor(path)).toEqual({ compact: false, next: undefined });
});

test.each(['/works/3d/rc_plane', '/works/3d/ar400'])(
  '%s では3D用の低いフッターを表示する',
  (path) => {
    expect(footerFor(path)).toEqual({ compact: true, next: undefined });
  },
);
