'use client';

import '@/styles/footerTransitions.css';

import { useLayoutEffect, useRef, useState, ViewTransition } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

import s from '@/styles/layout.module.css';

import Ring from './Ring';
import SiteInfo from './SiteInfo';
import { footerFor } from './siteNavigation';

type NextPageProps = {
  href: string;
  title: string;
  onNavigate: () => void;
};

function NextPage({ href, title, onNavigate }: NextPageProps) {
  const [moving, setMoving] = useState(false);
  const label = useRef<HTMLSpanElement>(null);
  const ring = useRef<HTMLSpanElement>(null);
  const target = href.slice(1);

  function navigate() {
    onNavigate();
    if (!target || matchMedia('(prefers-reduced-motion: reduce)').matches)
      return;
    // 同じ行き先でも、ヘッダーからの遷移にフッターを参加させない。
    const visible = [label.current, ring.current].every((element) => {
      if (!element) return false;
      const rect = element.getBoundingClientRect();
      return rect.top >= 0 && rect.bottom <= innerHeight;
    });
    setMoving(visible);
  }

  return (
    <Link
      className={s.next}
      href={href}
      prefetch={href === '/contact' ? false : undefined}
      aria-label={'次のページ ' + title}
      onNavigate={navigate}
      transitionTypes={target ? ['footer-next'] : undefined}
    >
      <span className={s.callout}>
        <span>
          <span className={s.label}>次のページ</span>
          <ViewTransition
            name={moving ? target + '-heading' : 'auto'}
            default="none"
            share="footer-title"
          >
            <span className={s.title} ref={label}>
              {title}
            </span>
          </ViewTransition>
        </span>
        <ViewTransition
          name={moving ? target + '-ring' : 'auto'}
          default="none"
          share="footer-ring"
          exit={
            target === 'works'
              ? { default: 'none', 'footer-next': 'footer-fade' }
              : 'none'
          }
          onShare={({ name }) => {
            // 読み込みを経ずに本文が現れる場合にも、既存の輪の描画を引き継ぐ。
            document.getElementById(name)?.setAttribute('data-shared', '');
          }}
        >
          <span className={s.destination} ref={ring} aria-hidden="true">
            <Ring arrow />
          </span>
        </ViewTransition>
      </span>
    </Link>
  );
}

export default function Footer() {
  const path = usePathname();
  const { compact, next } = footerFor(path);
  const destination = useRef<string | null>(null);

  // 短いページへの移動では、Next.js のスクロール保持で末尾に残る場合がある。
  useLayoutEffect(() => {
    if (path === destination.current) window.scrollTo(0, 0);
    destination.current = null;
  }, [path]);

  return (
    <footer className={compact ? s.footer + ' ' + s.compact : s.footer}>
      {next && (
        <nav aria-label="次のページ">
          <NextPage
            key={path}
            {...next}
            onNavigate={() => {
              destination.current = next.href;
            }}
          />
        </nav>
      )}
      <div className={s.lower}>
        <SiteInfo compact={compact} />
      </div>
    </footer>
  );
}
