'use client';

import '@/styles/worksTransitions.css';

import {
  addTransitionType,
  startTransition,
  useLayoutEffect,
  useRef,
  useState,
  ViewTransition,
} from 'react';

import { observeCards } from '@/animations/works';
import { WORKS_PAGE_SIZE } from '@/constants/works';
import {
  type WorkCard,
  workCategories,
  workCategory,
} from '@/services/portfolio';
import s from '@/styles/works.module.css';

import Tile from './WorkCard';

type Props = { worksDatum: WorkCard[] };

export default function WorksClient({ worksDatum }: Props) {
  const [filteredOnce, setFilteredOnce] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);
  const [limit, setLimit] = useState(WORKS_PAGE_SIZE);
  const grid = useRef<HTMLDivElement>(null);
  const focusIndex = useRef<number | null>(null);
  const groups = workCategories(worksDatum);
  const filters = [
    { key: null, label: 'すべて', count: worksDatum.length },
    ...groups,
  ];
  const filtered =
    selected === null
      ? worksDatum
      : worksDatum.filter((card) => workCategory(card).key === selected);
  const visible = filtered.slice(0, limit);
  const remaining = filtered.length - visible.length;

  function select(key: string | null) {
    if (selected === key) return;
    startTransition(() => {
      if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches)
        addTransitionType('filter-works');
      setFilteredOnce(true);
      setSelected(key);
      setLimit(WORKS_PAGE_SIZE);
    });
  }

  function showMore() {
    focusIndex.current = visible.length;
    setLimit((value) => value + WORKS_PAGE_SIZE);
  }

  function tile(card: WorkCard, index: number) {
    return (
      <Tile key={card.slug} card={card} index={index} total={visible.length} />
    );
  }

  useLayoutEffect(() => {
    const list = grid.current;
    if (!list) return;
    if (focusIndex.current !== null) {
      list.querySelectorAll('a')[focusIndex.current]?.focus();
      focusIndex.current = null;
    }
    return observeCards(list);
  }, [limit, selected]);

  return (
    <div className={s.page}>
      <div className={s.inner}>
        <div className={s.heading}>
          <ViewTransition
            name="works-heading"
            default="none"
            share="works-title"
          >
            <h1>Works</h1>
          </ViewTransition>
          {groups.length > 1 && (
            <div className={s.filters} role="group" aria-label="作品の分類">
              {filters.map(({ key, label, count }) => (
                <button
                  key={key ?? 'all-works'}
                  type="button"
                  aria-pressed={key === selected}
                  onClick={() => select(key)}
                >
                  {label} <span>{count}</span>
                </button>
              ))}
            </div>
          )}
        </div>
        <div ref={grid}>
          {visible.length === 0 ? (
            <p>現在表示できる作品はありません。</p>
          ) : (
            <div className={s.featured} data-enter={!filteredOnce || undefined}>
              {visible.slice(0, 3).map(tile)}
            </div>
          )}
          {visible.length > 3 && (
            <div className={s.rest}>
              {visible.slice(3).map((card, i) => tile(card, i + 3))}
            </div>
          )}
        </div>
        {remaining > 0 && (
          <button className={s.more} type="button" onClick={showMore}>
            もっと見る（残り{remaining}）
          </button>
        )}
      </div>
    </div>
  );
}
