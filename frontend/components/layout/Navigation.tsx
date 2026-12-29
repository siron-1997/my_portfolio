import Link from 'next/link';

import { SITE_MAP } from '@/constants/common';
import s from '@/styles/layout.module.css';

import Ring from './Ring';
import { currentLink } from './siteNavigation';

type Props = {
  path: string;
  onNavigate: () => void;
};

export default function Navigation({ path, onNavigate }: Props) {
  return (
    <nav className={s.navigation} aria-label="メインメニュー">
      <ul>
        {SITE_MAP.map(({ href, title }) => (
          <li key={href}>
            <Link
              href={href}
              prefetch={href === '/contact' ? false : undefined}
              aria-current={currentLink(path, href)}
              onNavigate={onNavigate}
            >
              <Ring />
              {title}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
