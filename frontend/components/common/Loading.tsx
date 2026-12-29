'use client';

import {
  type ReactNode,
  useLayoutEffect,
  useState,
  ViewTransition,
} from 'react';

import s from '@/styles/common.module.css';
import disableScroll from '@/utils/disableScroll';

type Props = {
  title: string;
  message: string;
  background: 'black' | 'purple';
  /** 実測値がない場合は回転のみ。 */
  percent?: number;
  /** 一覧の h1 と対応する場合だけ、見出しを引き継ぐ。 */
  worksHeading?: boolean;
  /** 3D描画の準備が完了したら false に切り替える。 */
  active?: boolean;
  children?: ReactNode;
};

function Ring({ percent }: { percent?: number }) {
  return (
    <div
      className={s.ring}
      role="progressbar"
      aria-label="読み込みの進み具合"
      aria-valuenow={percent}
    >
      <svg
        viewBox="0 0 100 100"
        aria-hidden
        className={percent === undefined ? s.spin : undefined}
      >
        <circle
          cx="50"
          cy="50"
          r="47.5"
          fill="none"
          stroke="#33296b"
          strokeWidth="5"
        />
        <circle
          cx="50"
          cy="50"
          r="47.5"
          fill="none"
          stroke="currentColor"
          strokeWidth="5"
          strokeLinecap="round"
          pathLength="100"
          transform="rotate(-90 50 50)"
          strokeDasharray={percent === undefined ? '30 20' : percent + ' 100'}
        />
      </svg>
      {percent !== undefined && (
        <span aria-hidden>
          {percent}
          <small>%</small>
        </span>
      )}
    </div>
  );
}

export default function Loading({
  title,
  message,
  background,
  percent,
  worksHeading = false,
  active = true,
  children,
}: Props) {
  const [shown, setShown] = useState(false);
  const works = worksHeading && shown;
  useLayoutEffect(() => {
    if (background === 'purple') return disableScroll(true);
  }, [background]);
  useLayoutEffect(() => {
    if (!active) window.dispatchEvent(new Event('works-model-ready'));
  }, [active]);

  // 150ms以内に完了したときは、退場アニメーションも出さない。
  if (!active && !shown) return null;
  return (
    <div
      className={s.loading}
      data-background={background}
      data-works-heading={works || undefined}
      data-done={!active || undefined}
      inert={!active}
      onAnimationEnd={(e) => {
        if (!active && e.target === e.currentTarget) setShown(false);
      }}
    >
      <div
        className={s.content}
        onAnimationStart={(e) => {
          if (e.currentTarget === e.target) setShown(true);
        }}
      >
        <div className={s.caption}>
          <ViewTransition
            name={works ? 'works-heading' : 'auto'}
            default="none"
            share={works ? 'works-title' : 'none'}
          >
            <strong>{title}</strong>
          </ViewTransition>
          <div className={s.message} role="status">
            {message}
          </div>
          {children}
        </div>
        <Ring percent={percent} />
      </div>
    </div>
  );
}
