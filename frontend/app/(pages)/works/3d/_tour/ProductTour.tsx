'use client';
import {
  type ReactNode,
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';
import Link from 'next/link';

import Loading from '@/components/common/Loading';

import {
  chapterStops,
  nearest,
  nextStop,
  type Start,
  type TourInput,
} from './tour';
import s from './tour.module.css';

type Props = {
  name: string;
  poster: string;
  notes: string;
  next: { title: string; href: string };
  theme: { [key: string]: string };
  before?: ReactNode;
  children: ReactNode;
  load: () => Promise<{ start: Start }>;
  chapters: number[];
  titles: string[];
  stops: number[];
  holds: number[];
  buttons: string[];
  hint: string;
  compareAt?: number;
};
const loading = '読み込んでいます…';
const number = (value: number) => String(value).padStart(2, '0');

function Arrow({ back = false }: { back?: boolean }) {
  return (
    <svg
      aria-hidden="true"
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      style={{ transform: back ? 'rotate(180deg)' : undefined }}
    >
      <path d="M4 12h16m-7-7 7 7-7 7" />
    </svg>
  );
}

export default function ProductTour({
  name,
  poster,
  theme,
  before,
  children,
  load,
  chapters,
  titles,
  stops,
  holds,
  buttons,
  hint,
  notes,
  next,
  compareAt,
}: Props) {
  const root = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const first = useRef<HTMLButtonElement>(null);
  const rotate = useRef<HTMLButtonElement>(null);
  const forward = useRef<HTMLButtonElement>(null);
  const focus = useRef<'panel' | 'next' | 'compare' | null>(null);
  const [chapter, setChapter] = useState(0);
  const [atStart, setAtStart] = useState(true);
  useEffect(() => {
    const update = () =>
      setAtStart((root.current?.getBoundingClientRect().top ?? 0) >= -10);
    update();
    window.addEventListener('scroll', update, { passive: true });
    return () => window.removeEventListener('scroll', update);
  }, []);
  const [status, setStatus] = useState(loading);
  const [percent, setPercent] = useState(0);
  const [pressed, setPressed] = useState(buttons.map(() => false));
  const input = useRef<TourInput>({
    buttons: pressed,
    seek: 0,
    track: null,
    played: '0%',
  });
  // The first frame can precede the nav mount, including a restored scroll.
  const setTrack = useCallback((track: HTMLDivElement | null) => {
    input.current.track = track;
    track?.style.setProperty('--played', input.current.played);
  }, []);
  const last = chapters.length - 1;
  const length = stops[stops.length - 1];
  const failed = status !== '' && status !== loading;
  const end = chapter === last && !status;
  const free = end && pressed[buttons.length - 1];
  const starts = chapterStops(chapters, stops);

  useEffect(() => {
    input.current.buttons = pressed;
  }, [pressed]);
  useEffect(() => {
    let closed = false;
    let dispose: (() => void) | undefined;
    load()
      .then(({ start }) => {
        if (!closed && root.current && canvas.current) {
          dispose = start(
            root.current,
            canvas.current,
            input.current,
            (n) => {
              setChapter(n);
              if (n !== last && input.current.buttons.some(Boolean)) {
                input.current.buttons = input.current.buttons.map(() => false);
                setPressed(input.current.buttons);
              }
            },
            setStatus,
            (event) => {
              if (!closed && event.total)
                setPercent(
                  Math.min(100, Math.floor((100 * event.loaded) / event.total)),
                );
            },
          );
        }
      })
      .catch(() => {
        if (!closed) setStatus('3D表示を開始できませんでした');
      });
    return () => {
      closed = true;
      dispose?.();
    };
  }, [load, last]);

  useEffect(() => {
    const target = focus.current;
    if (target === 'panel' && end)
      first.current?.focus({ preventScroll: true });
    else if (target === 'next' && !end)
      forward.current?.focus({ preventScroll: true });
    else if (target === 'compare' && chapter === last - 1)
      root.current
        ?.querySelector<HTMLInputElement>('[data-split] input')
        ?.focus({ preventScroll: true });
    else return;
    focus.current = null;
  }, [chapter, end, last]);
  useEffect(() => {
    if (free) canvas.current?.focus({ preventScroll: true });
  }, [free]);

  function go(to: number, instant = true) {
    const el = root.current;
    if (!el || status) return;
    const rect = el.getBoundingClientRect();
    const travel = el.offsetHeight - (el.firstElementChild?.clientHeight ?? 0);
    if (travel <= 0) return;
    if (instant) input.current.seek++;
    if (to === 0 || to === length || end) {
      const off = buttons.map(() => false);
      input.current.buttons = off;
      setPressed(off);
    }
    focus.current =
      to === length
        ? 'panel'
        : to === compareAt && end
          ? 'compare'
          : end
            ? 'next'
            : null;
    window.scrollTo({
      top: scrollY + rect.top + (travel * to) / length,
      behavior: 'instant',
    });
  }
  function step(direction: 1 | -1) {
    const el = root.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const travel = el.offsetHeight - (el.firstElementChild?.clientHeight ?? 0);
    if (travel <= 0) return;
    const raw = Math.min(length, Math.max(0, (-rect.top * length) / travel));
    const pos = matchMedia('(prefers-reduced-motion: reduce)').matches
      ? nearest(holds, raw)
      : raw;
    const to = nextStop(stops, end ? length : pos, direction);
    go(to, to === 0 || end);
  }
  function toggle(i: number) {
    setPressed((old) =>
      old.map((v, k) => {
        if (i === k) return !v;
        // 分解と装着は同時には行わない。
        return compareAt !== undefined && i < 2 && k < 2 ? false : v;
      }),
    );
    if (free && i === buttons.length - 1)
      rotate.current?.focus({ preventScroll: true });
  }
  return (
    <div
      ref={root}
      className={theme.track}
      data-product-tour=""
      data-failed={failed}
      style={{ height: failed ? '100svh' : (length + 1) * 100 + 'svh' }}
      onKeyDown={(event) => {
        if (free && event.key === 'Escape') {
          event.preventDefault();
          toggle(buttons.length - 1);
        }
      }}
    >
      {!failed && (
        <Loading
          title={name}
          background="black"
          active={status === loading}
          percent={percent || undefined}
          message={
            percent === 100
              ? '3D表示を準備しています…'
              : '3Dモデルを読み込んでいます'
          }
        />
      )}
      <div
        className={theme.stage + ' ' + s.stage}
        data-end={end}
        data-plain={failed}
      >
        {before}
        <canvas
          ref={canvas}
          role="img"
          aria-label={name + ' の3Dモデル'}
          data-free={free}
          tabIndex={free ? 0 : -1}
          aria-describedby={free ? 'orbit-help' : undefined}
        />
        {children}
        {failed && (
          <div
            className={s.wait}
            style={{
              backgroundImage:
                'linear-gradient(#0005,#000a),url(' + poster + ')',
            }}
          >
            <strong>{name}</strong>
            <p role="status">{status}</p>
            <div>
              <Link href="/works">← 作品一覧</Link>
              <button type="button" onClick={() => location.reload()}>
                再読み込み
              </button>
            </div>
          </div>
        )}
        {end && (
          <section className={s.panel} data-controls="" aria-label="モデル操作">
            <h2>
              動かして見る
              <span className={s.endCount}>
                {number(last + 1)} / {number(titles.length)}
              </span>
            </h2>
            <p id="orbit-help">
              {free ? 'ドラッグか矢印キーで回転。再タップかEscで解除。' : hint}
            </p>
            <div className={s.grid}>
              {buttons.map((text, i) => (
                <button
                  key={text}
                  ref={
                    i === 0
                      ? first
                      : i === buttons.length - 1
                        ? rotate
                        : undefined
                  }
                  type="button"
                  aria-pressed={pressed[i]}
                  onClick={() => toggle(i)}
                >
                  <i aria-hidden="true" />
                  {text}
                </button>
              ))}
              {compareAt !== undefined && (
                <button
                  type="button"
                  className={s.compare}
                  onClick={() => go(compareAt)}
                >
                  <svg
                    width="18"
                    height="18"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                    fill="none"
                    strokeWidth="1.6"
                    aria-hidden="true"
                  >
                    <path d="M12 1v22M9 5H3v14h6m6-14h6v14h-6" />
                  </svg>
                  反射を見比べる
                </button>
              )}
            </div>
          </section>
        )}
        {!status && (
          <nav className={s.dock} aria-label="3D作品のナビゲーション">
            <div ref={setTrack} className={s.track} aria-hidden="true">
              {titles.map((label) => (
                <i key={label} />
              ))}
            </div>
            <div className={s.scene}>
              <span aria-hidden="true">
                <b>{number(chapter + 1)}</b> / {number(chapters.length)}
              </span>
              <strong aria-live="polite" aria-atomic="true">
                {titles[chapter]}
              </strong>
              <svg
                aria-hidden="true"
                width="12"
                height="12"
                viewBox="0 0 12 12"
              >
                <path
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  d="m1 4 5 5 5-5"
                />
              </svg>
              <select
                aria-label="シーンを選択"
                value={chapter}
                onChange={(event) => go(starts[Number(event.target.value)])}
              >
                {titles.map((title, i) => (
                  <option value={i} key={title}>
                    {number(i + 1)}　{title}
                  </option>
                ))}
              </select>
            </div>
            {atStart && chapter === 0 && (
              <span className={s.scroll} aria-hidden="true">
                スクロールで進む ↓
              </span>
            )}
            <button
              type="button"
              className={s.step}
              aria-label="前へ"
              disabled={atStart}
              onClick={() => step(-1)}
            >
              <Arrow back />
              <span>前へ</span>
            </button>
            {end ? (
              <>
                <button type="button" onClick={() => go(0)}>
                  最初へ
                </button>
                <Link href="/works">作品一覧</Link>
                <Link href={notes}>
                  制作ノート<span className={s.long}>を読む</span>
                </Link>
                <Link href={next.href} className={s.next}>
                  次の作品<span className={s.long}>{next.title}</span>
                  <Arrow />
                </Link>
              </>
            ) : (
              <>
                <button
                  type="button"
                  ref={forward}
                  className={s.step}
                  aria-label="次へ"
                  onClick={() => step(1)}
                >
                  <span>次へ</span>
                  <Arrow />
                </button>
                <button
                  type="button"
                  className={s.action}
                  aria-label="動かして見る"
                  onClick={() => go(length)}
                >
                  <svg
                    width="17"
                    height="17"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                    strokeWidth="1.6"
                    fill="none"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M12 1 22 6.5v11L12 23 2 17.5v-11L12 1Zm0 22V12L2 6.5M12 12l10-5.5" />
                  </svg>
                  <span className={s.long}>動かして見る</span>
                  <span className={s.short}>操作へ</span>
                </button>
              </>
            )}
          </nav>
        )}
      </div>
    </div>
  );
}
