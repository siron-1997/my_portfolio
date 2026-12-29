'use client';

import { useEffect, useRef, ViewTransition } from 'react';
import Link from 'next/link';

import cn from 'classnames';

import Tile from '@/components/works/WorkCard';
import type { WorkCard } from '@/services/portfolio';
import s from '@/styles/home.module.css';
import list from '@/styles/works.module.css';

export default function Works({
  data,
  compact,
}: {
  data: WorkCard[];
  compact?: boolean;
}) {
  const grid = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = grid.current;
    if (!el || !('IntersectionObserver' in window)) return;
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        el.dataset.enter = 'true';
        observer.disconnect();
      }
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  return (
    <section
      className={cn(list.page, s.works, compact && s.compact)}
      aria-labelledby="works-title"
    >
      <div className={list.inner}>
        <div className={list.heading}>
          <ViewTransition
            name="works-heading"
            default="none"
            share="works-title"
          >
            <h2 id="works-title" tabIndex={-1}>
              Works
            </h2>
          </ViewTransition>
          <Link href="/works" className={s.seeAll}>
            すべての作品を見る <span aria-hidden>↗</span>
          </Link>
        </div>
        <div ref={grid} id="works-cards" className={cn(list.featured, s.cards)}>
          {data.map((card, index) => (
            <Tile
              key={card.slug}
              card={card}
              index={index}
              total={data.length}
              home
            />
          ))}
        </div>
      </div>
    </section>
  );
}
