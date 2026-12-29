'use client';

import { type KeyboardEvent, useLayoutEffect, useRef, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

import s from '@/styles/layout.module.css';

import Navigation from './Navigation';
import Ring from './Ring';
import SiteInfo from './SiteInfo';

export default function Header() {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const header = useRef<HTMLElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);

  function close() {
    setOpen(false);
  }

  function dismiss() {
    close();
    toggle.current?.focus({ preventScroll: true });
  }

  useLayoutEffect(() => {
    if (!open) return;
    const desktop = matchMedia('(min-width: 768px)');
    const panel = header.current?.querySelector('#site-menu');
    const background = document.querySelectorAll<HTMLElement>(
      'body > :is(main, footer):not([inert])',
    );
    background.forEach((element) => {
      element.inert = true;
    });
    panel?.scrollTo(0, 0);
    panel
      ?.querySelector<HTMLAnchorElement>('nav a')
      ?.focus({ preventScroll: true });
    desktop.addEventListener('change', close);
    window.addEventListener('popstate', close);
    return () => {
      desktop.removeEventListener('change', close);
      window.removeEventListener('popstate', close);
      background.forEach((element) => {
        element.inert = false;
      });
    };
  }, [open]);

  function handleKey(event: KeyboardEvent<HTMLElement>) {
    if (!open) return;
    // 3Dビューアなど、背面のキーボード操作に渡さない。
    event.stopPropagation();
    if (event.key === 'Escape') {
      event.preventDefault();
      dismiss();
    } else if (event.key === 'Tab') {
      const links = event.currentTarget.querySelectorAll('a');
      const first = links[0];
      const last = links[links.length - 1];
      if (event.shiftKey ? event.target === first : event.target === last) {
        event.preventDefault();
        (event.shiftKey ? last : first).focus();
      }
    }
  }

  return (
    <header
      ref={header}
      className={s.header}
      data-open={open}
      onKeyDown={handleKey}
    >
      <div className={s.bar}>
        <Link
          className={s.logo}
          href="/"
          aria-label="Junpei Oue ホーム"
          onNavigate={close}
        >
          <Image src="/icons/logo.svg" alt="" width={150} height={30} preload />
        </Link>
        <button
          ref={toggle}
          type="button"
          className={s.toggle}
          aria-label={open ? 'メニューを閉じる' : 'メニューを開く'}
          aria-expanded={open}
          aria-controls="site-menu"
          onClick={open ? dismiss : () => setOpen(true)}
        >
          <Ring />
          <span aria-hidden="true" />
        </button>
        <div id="site-menu" className={s.menu}>
          <Navigation path={path} onNavigate={close} />
          <SiteInfo />
        </div>
      </div>
    </header>
  );
}
