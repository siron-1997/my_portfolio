import { SITE_MAP } from '@/constants/common';

/** 作品の詳細では、一覧そのものを指す aria-current="page" と区別する。 */
export function currentLink(path: string, href: string) {
  if (path === href) return 'page';
  if (href === '/works' && path.startsWith('/works/')) return 'true';
  return undefined;
}

const pages = [{ href: '/', title: 'Home' }, ...SITE_MAP];

export function footerFor(path: string) {
  const index = pages.findIndex(({ href }) => href === path);
  return {
    compact: path.startsWith('/works/3d/'),
    next: index < 0 ? undefined : pages[(index + 1) % pages.length],
  };
}
